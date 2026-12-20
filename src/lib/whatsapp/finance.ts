import { db } from '@/lib/firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { currentMonth } from './format';

/**
 * Operações financeiras usadas pelo bot, feitas com o Firebase Admin
 * (o bot roda no servidor, sem a sessão do usuário). Os cálculos seguem
 * a mesma regra do dashboard.
 */

export interface BankInfo {
    id: string;
    name: string;
    initialBalance: number;
}

const userRef = (uid: string) => db.collection('users').doc(uid);

const toDate = (value: any): Date =>
    value instanceof Timestamp ? value.toDate() : new Date(value);

export const listBanks = async (uid: string): Promise<BankInfo[]> => {
    const snap = await userRef(uid).collection('banks').get();
    return snap.docs.map((d) => ({
        id: d.id,
        name: d.data().name ?? '',
        initialBalance: Number(d.data().initialBalance) || 0,
    }));
};

export const addTransaction = async (
    uid: string,
    tx: { type: 'income' | 'expense'; amount: number; category: string; description: string; date: Date; bankId?: string },
) => {
    const data: Record<string, unknown> = {
        type: tx.type,
        amount: tx.amount,
        category: tx.category,
        description: tx.description,
        date: Timestamp.fromDate(tx.date),
        source: 'whatsapp',
        createdAt: FieldValue.serverTimestamp(),
    };
    if (tx.bankId) data.bankId = tx.bankId;
    const ref = await userRef(uid).collection('transactions').add(data);
    return ref.id;
};

export const deleteTransaction = (uid: string, txId: string) =>
    userRef(uid).collection('transactions').doc(txId).delete();

/** Saldo total (mesma regra do dashboard) e saldo por banco. */
export const getBalance = async (uid: string) => {
    const [banks, txSnap] = await Promise.all([listBanks(uid), userRef(uid).collection('transactions').get()]);
    const perBank: Record<string, number> = Object.fromEntries(banks.map((b) => [b.id, b.initialBalance]));
    let income = 0;
    let expense = 0;
    txSnap.forEach((doc) => {
        const t = doc.data();
        const amount = Number(t.amount) || 0;
        const sign = t.type === 'income' ? 1 : -1;
        if (t.type === 'income') income += amount;
        else expense += amount;
        if (t.bankId && perBank[t.bankId] !== undefined) perBank[t.bankId] += sign * amount;
    });
    const total = banks.length > 0 ? Object.values(perBank).reduce((s, v) => s + v, 0) : income - expense;
    return {
        total,
        banks: banks.map((b) => ({ name: b.name, balance: perBank[b.id] })),
    };
};

/** Receitas, despesas e gastos por categoria do mês corrente. */
export const getMonthSummary = async (uid: string, now = new Date()) => {
    const { start } = currentMonth(now);
    const snap = await userRef(uid)
        .collection('transactions')
        .where('date', '>=', Timestamp.fromDate(start))
        .get();
    let income = 0;
    let expense = 0;
    const byCategory: Record<string, number> = {};
    snap.forEach((doc) => {
        const t = doc.data();
        const amount = Number(t.amount) || 0;
        if (toDate(t.date) > now) return;
        if (t.type === 'income') income += amount;
        else {
            expense += amount;
            byCategory[t.category] = (byCategory[t.category] ?? 0) + amount;
        }
    });
    return { income, expense, byCategory };
};

/** Orçamentos do mês com o quanto já foi gasto em cada categoria. */
export const getBudgetStatus = async (uid: string, now = new Date()) => {
    const { key } = currentMonth(now);
    const [budgetSnap, summary] = await Promise.all([
        userRef(uid).collection('budgets').where('month', '==', key).get(),
        getMonthSummary(uid, now),
    ]);
    return budgetSnap.docs.map((d) => {
        const b = d.data();
        const amount = Number(b.amount) || 0;
        const spent = summary.byCategory[b.category] ?? 0;
        return { id: d.id, category: b.category as string, amount, spent, ratio: amount > 0 ? spent / amount : 0 };
    });
};

/** Contas pendentes que vencem até `days` dias a partir de agora (inclui vencidas). */
export const getUpcomingBills = async (uid: string, days = 7, now = new Date()) => {
    const limit = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    const snap = await userRef(uid)
        .collection('bills')
        .where('dueDate', '<=', Timestamp.fromDate(limit))
        .orderBy('dueDate', 'asc')
        .get();
    return snap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as any)
        .filter((b) => b.status === 'pending' || b.status === 'scheduled')
        .map((b) => ({
            id: b.id as string,
            description: b.description as string,
            value: Number(b.value) || 0,
            dueDate: toDate(b.dueDate),
            overdue: toDate(b.dueDate) < now,
        }));
};
