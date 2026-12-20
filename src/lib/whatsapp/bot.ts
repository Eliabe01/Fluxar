import { db } from '@/lib/firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { categoryLabel } from './categories';
import { formatBRL, formatDateBR, isoToDate, todayISO } from './format';
import { interpretMessage } from './interpret';
import * as finance from './finance';
import type { IncomingMessage } from './gateway';

/**
 * Lógica do bot: recebe uma mensagem, descobre de qual usuário é,
 * executa o que ele pediu e devolve o texto da resposta (o n8n envia).
 *
 * Coleções (acessadas só pelo servidor):
 * - whatsappLinks/{telefone}      -> { uid, linkedAt }
 * - whatsappLinkCodes/{código}    -> { uid, expiresAt }
 * - whatsappMessages/{id}         -> evita processar a mesma mensagem duas vezes
 * - users/{uid}.whatsapp          -> { phone, linkedAt, alertsEnabled, lastTransactionId, lastAlertDate }
 */

const HELP = `Oi! Eu sou o assistente do *Fluxar* 💙

Você pode me mandar coisas como:
• *gastei 45 no mercado*
• *uber 23,50 ontem*
• *recebi 300 de freela no Nubank*
• *saldo*
• *resumo* (receitas e gastos do mês)
• *contas* (o que vence nos próximos dias)
• *orçamentos*
• *desfazer* (apaga o último lançamento)`;

const NOT_LINKED = `Olá! Este número ainda não está ligado a uma conta do *Fluxar*.

Para vincular, abra o app em *Configurações → WhatsApp*, gere um código e me envie: *vincular 123456*`;

const LINK_RE = /^\s*vincular\s+(\d{6})\s*$/i;

export const linkCodeRef = (code: string) => db.collection('whatsappLinkCodes').doc(code);
export const phoneLinkRef = (phone: string) => db.collection('whatsappLinks').doc(phone);

/** Garante que cada mensagem seja processada uma única vez (a Meta reenvia webhooks). */
const claimMessage = async (id: string) => {
    try {
        await db.collection('whatsappMessages').doc(id).create({ createdAt: FieldValue.serverTimestamp() });
        return true;
    } catch (error: any) {
        if (error?.code === 6 /* ALREADY_EXISTS */) return false;
        throw error;
    }
};

const handleLink = async (msg: IncomingMessage, code: string) => {
    const codeSnap = await linkCodeRef(code).get();
    const data = codeSnap.data();
    if (!codeSnap.exists || !data || (data.expiresAt as Timestamp).toMillis() < Date.now()) {
        return 'Código inválido ou expirado. Gere um novo em *Configurações → WhatsApp* no app.';
    }
    const uid = data.uid as string;

    // Remove vínculo antigo do usuário (se ele trocou de número)
    const userSnap = await db.collection('users').doc(uid).get();
    const oldPhone = userSnap.data()?.whatsapp?.phone;

    const batch = db.batch();
    if (oldPhone && oldPhone !== msg.from) batch.delete(phoneLinkRef(oldPhone));
    batch.set(phoneLinkRef(msg.from), { uid, linkedAt: FieldValue.serverTimestamp() });
    batch.set(
        db.collection('users').doc(uid),
        { whatsapp: { phone: msg.from, linkedAt: FieldValue.serverTimestamp(), alertsEnabled: true } },
        { merge: true },
    );
    batch.delete(linkCodeRef(code));
    await batch.commit();

    return `Pronto${msg.name ? `, ${msg.name.split(' ')[0]}` : ''}! ✅ Seu WhatsApp está ligado ao Fluxar.\n\n${HELP}`;
};

const findBank = (banks: finance.BankInfo[], name?: string) => {
    if (!name) return undefined;
    const n = name.toLowerCase().trim();
    return banks.find((b) => b.name.toLowerCase().trim() === n) ?? banks.find((b) => b.name.toLowerCase().includes(n));
};

const handleCommand = async (uid: string, text: string): Promise<string> => {
    const banks = await finance.listBanks(uid);
    const today = todayISO();
    const intent = await interpretMessage(text, { today, banks: banks.map((b) => b.name) });

    switch (intent.intent) {
        case 'add_expense':
        case 'add_income': {
            const type = intent.intent === 'add_income' ? 'income' : 'expense';
            if (!intent.amount || intent.amount <= 0) return 'Não entendi o valor 🤔 Tente algo como *gastei 45,90 no mercado*.';
            const category = intent.category && categoryLabel(type, intent.category) !== 'Outros' ? intent.category : 'other';
            const date = intent.date && /^\d{4}-\d{2}-\d{2}$/.test(intent.date) ? intent.date : today;
            const bank = findBank(banks, intent.bankName);
            const description = intent.description?.trim() || categoryLabel(type, category);
            const id = await finance.addTransaction(uid, {
                type,
                amount: Math.round(intent.amount * 100) / 100,
                category,
                description,
                date: isoToDate(date),
                bankId: bank?.id,
            });
            await db.collection('users').doc(uid).set({ whatsapp: { lastTransactionId: id } }, { merge: true });
            const icon = type === 'income' ? '💰' : '💸';
            return [
                `${icon} ${type === 'income' ? 'Receita' : 'Despesa'} registrada!`,
                `*${description}*: ${formatBRL(intent.amount)}`,
                `Categoria: ${categoryLabel(type, category)}`,
                `Data: ${formatDateBR(isoToDate(date))}${bank ? ` · ${bank.name}` : ''}`,
                '',
                'Errou? Mande *desfazer*.',
            ].join('\n');
        }

        case 'undo': {
            const userSnap = await db.collection('users').doc(uid).get();
            const lastId = userSnap.data()?.whatsapp?.lastTransactionId;
            if (!lastId) return 'Não encontrei nenhum lançamento recente feito pelo WhatsApp.';
            await finance.deleteTransaction(uid, lastId);
            await db.collection('users').doc(uid).set({ whatsapp: { lastTransactionId: FieldValue.delete() } }, { merge: true });
            return '🗑️ Último lançamento apagado.';
        }

        case 'balance': {
            const { total, banks: perBank } = await finance.getBalance(uid);
            const lines = [`💳 Saldo total: *${formatBRL(total)}*`];
            if (perBank.length > 1) lines.push('', ...perBank.map((b) => `• ${b.name}: ${formatBRL(b.balance)}`));
            return lines.join('\n');
        }

        case 'month_summary': {
            const { income, expense, byCategory } = await finance.getMonthSummary(uid);
            const top = Object.entries(byCategory)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5)
                .map(([cat, v]) => `• ${categoryLabel('expense', cat)}: ${formatBRL(v)}`);
            return [
                '📊 *Resumo do mês*',
                `Receitas: ${formatBRL(income)}`,
                `Despesas: ${formatBRL(expense)}`,
                `Resultado: *${formatBRL(income - expense)}*`,
                ...(top.length ? ['', 'Onde mais gastou:', ...top] : []),
            ].join('\n');
        }

        case 'bills': {
            const bills = await finance.getUpcomingBills(uid, 7);
            if (!bills.length) return '✅ Nenhuma conta pendente para os próximos 7 dias.';
            return [
                '🧾 *Contas a pagar (próximos 7 dias)*',
                ...bills.map(
                    (b) => `• ${b.description}: ${formatBRL(b.value)} — ${b.overdue ? '⚠️ venceu' : 'vence'} ${formatDateBR(b.dueDate)}`,
                ),
            ].join('\n');
        }

        case 'budgets': {
            const budgets = await finance.getBudgetStatus(uid);
            if (!budgets.length) return 'Você não tem orçamentos para este mês. Crie um no app em *Orçamentos*.';
            return [
                '🎯 *Orçamentos do mês*',
                ...budgets.map((b) => {
                    const icon = b.ratio >= 1 ? '🔴' : b.ratio >= 0.8 ? '🟡' : '🟢';
                    return `${icon} ${categoryLabel('expense', b.category)}: ${formatBRL(b.spent)} de ${formatBRL(b.amount)} (${Math.round(b.ratio * 100)}%)`;
                }),
            ].join('\n');
        }

        case 'help':
            return HELP;

        default:
            return `Não entendi 😅\n\n${HELP}`;
    }
};

/**
 * Processa uma mensagem recebida e devolve a resposta.
 * Retorna null quando a mensagem já foi processada (reenvio).
 */
export const handleIncomingMessage = async (msg: IncomingMessage): Promise<string | null> => {
    if (!(await claimMessage(msg.id))) return null;

    try {
        if (!msg.text.trim()) return 'Por enquanto eu só entendo mensagens de texto 🙂';

        const linkMatch = msg.text.match(LINK_RE);
        if (linkMatch) return await handleLink(msg, linkMatch[1]);

        const link = await phoneLinkRef(msg.from).get();
        const uid = link.data()?.uid as string | undefined;
        return uid ? await handleCommand(uid, msg.text) : NOT_LINKED;
    } catch (error) {
        console.error('[WhatsApp] Erro ao processar mensagem:', error);
        return 'Tive um problema para processar sua mensagem. Tente de novo em instantes.';
    }
};
