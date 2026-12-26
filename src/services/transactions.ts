import { deleteRow, insertRow, listRows, watch, type ListOptions } from '@/lib/db';

export interface Transaction {
    id: string;
    type: 'income' | 'expense';
    amount: number;
    category: string;
    description: string;
    date: Date;
    bankId?: string;
}

export type NewTransaction = Omit<Transaction, 'id'>;

export const addTransaction = async (userId: string, transaction: NewTransaction): Promise<string> => {
    if (!userId) throw new Error("Usuário não autenticado.");
    return insertRow('transactions', transaction);
};

export const deleteTransaction = async (userId: string, transactionId: string) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await deleteRow('transactions', transactionId);
};

const watchTransactions = (
    userId: string,
    options: Omit<ListOptions, 'orderBy'>,
    callback: (transactions: Transaction[]) => void
) => {
    if (!userId) {
        callback([]);
        return () => {};
    }
    return watch('transactions', () => listRows<Transaction>('transactions', { ...options, orderBy: 'date' }), callback);
};

export const getTransactions = (userId: string, callback: (transactions: Transaction[]) => void) =>
    watchTransactions(userId, {}, callback);

export const getRecentTransactions = (userId: string, count: number, callback: (transactions: Transaction[]) => void) =>
    watchTransactions(userId, { limit: count }, callback);

export const getTransactionsForPeriod = (userId: string, startDate: Date, endDate: Date, callback: (transactions: Transaction[]) => void) =>
    watchTransactions(userId, { period: { start: startDate, end: endDate } }, callback);

/** Despesas do mês (YYYY-MM). */
export const getTransactionsForMonth = (userId: string, month: string, callback: (transactions: Transaction[]) => void) => {
    const [year, monthNumber] = month.split('-').map(Number);
    const start = new Date(year, monthNumber - 1, 1);
    const end = new Date(year, monthNumber, 0, 23, 59, 59, 999);
    return watchTransactions(userId, { match: { type: 'expense' }, period: { start, end } }, callback);
};
