import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/firebase-admin';
import * as finance from '@/lib/whatsapp/finance';
import { categoryLabel } from '@/lib/whatsapp/categories';
import { formatBRL, formatDateBR, todayISO } from '@/lib/whatsapp/format';
import { isAuthorized } from '@/lib/whatsapp/gateway';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Alertas diários (contas vencendo em até 3 dias e orçamentos acima de 80%).
 * O n8n chama este endpoint uma vez por dia e envia cada item pela Evolution API.
 * Resposta: { alerts: [{ to, text }] }. Cada usuário recebe no máximo um alerta por dia.
 */
export async function GET(req: NextRequest) {
    try {
        if (!isAuthorized(req.headers.get('authorization'))) {
            return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
        }
    } catch (error) {
        console.error('[WhatsApp]', error);
        return NextResponse.json({ error: 'Configuração do servidor incorreta.' }, { status: 500 });
    }

    const today = todayISO();
    const users = await db.collection('users').where('whatsapp.alertsEnabled', '==', true).get();
    const alerts: { to: string; text: string }[] = [];

    for (const userDoc of users.docs) {
        const wa = userDoc.data().whatsapp;
        if (!wa?.phone || wa.lastAlertDate === today) continue;

        try {
            const [bills, budgets] = await Promise.all([
                finance.getUpcomingBills(userDoc.id, 3),
                finance.getBudgetStatus(userDoc.id),
            ]);

            const lines: string[] = [];
            if (bills.length) {
                lines.push('🧾 *Contas a pagar*');
                for (const b of bills.slice(0, 5)) {
                    lines.push(`• ${b.description}: ${formatBRL(b.value)} — ${b.overdue ? '⚠️ venceu' : 'vence'} ${formatDateBR(b.dueDate)}`);
                }
                if (bills.length > 5) lines.push(`• e mais ${bills.length - 5}`);
            }
            const tight = budgets.filter((b) => b.ratio >= 0.8);
            if (tight.length) {
                if (lines.length) lines.push('');
                lines.push('🎯 *Orçamentos no limite*');
                for (const b of tight) {
                    lines.push(`${b.ratio >= 1 ? '🔴' : '🟡'} ${categoryLabel('expense', b.category)}: ${formatBRL(b.spent)} de ${formatBRL(b.amount)} (${Math.round(b.ratio * 100)}%)`);
                }
            }
            if (!lines.length) continue;

            alerts.push({ to: wa.phone, text: `Bom dia! Aqui é o *Fluxar* 💙\n\n${lines.join('\n')}` });
            await userDoc.ref.set({ whatsapp: { lastAlertDate: today } }, { merge: true });
        } catch (error) {
            console.error(`[WhatsApp] Falha ao montar alerta de ${userDoc.id}:`, error);
        }
    }

    return NextResponse.json({ alerts });
}
