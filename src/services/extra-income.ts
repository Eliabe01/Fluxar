import { deleteRow, insertRow, listRows, watch } from '@/lib/db';
import { addTransaction, deleteTransaction } from './transactions';

export interface ExtraIncome {
    id: string;
    description: string;
    amount: number;
    date: Date;
    transactionId?: string;
}

export type NewExtraIncome = Omit<ExtraIncome, 'id' | 'transactionId'>;

export const addExtraIncome = async (userId: string, income: NewExtraIncome) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    // A transação correspondente faz o ganho entrar no saldo.
    const transactionId = await addTransaction(userId, {
        type: 'income',
        amount: income.amount,
        category: 'extra',
        description: income.description,
        date: income.date,
    });
    try {
        await insertRow('extra_incomes', { ...income, transactionId });
    } catch (error) {
        await deleteTransaction(userId, transactionId);
        throw error;
    }
};

export const getExtraIncomes = (userId: string, callback: (incomes: ExtraIncome[]) => void) => {
    if (!userId) {
        callback([]);
        return () => {};
    }
    return watch('extra_incomes', () => listRows<ExtraIncome>('extra_incomes', { orderBy: 'date' }), callback);
};

export const deleteExtraIncome = async (userId: string, incomeId: string) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    const [income] = await listRows<ExtraIncome>('extra_incomes', { match: { id: incomeId }, orderBy: 'date' });
    if (!income) return;
    if (income.transactionId) {
        await deleteTransaction(userId, income.transactionId);
    }
    await deleteRow('extra_incomes', incomeId);
};
