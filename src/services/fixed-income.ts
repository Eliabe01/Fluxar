import { deleteRow, insertRow, listRows, watch } from '@/lib/db';

export interface FixedIncome {
    id: string;
    description: string;
    amount: number;
    frequency: 'monthly' | 'fortnightly';
    createdAt: Date;
}

export type NewFixedIncome = Omit<FixedIncome, 'id' | 'createdAt'>;

export const addFixedIncome = async (userId: string, income: NewFixedIncome) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await insertRow('fixed_incomes', income);
};

export const getFixedIncomes = (userId: string, callback: (incomes: FixedIncome[]) => void) => {
    if (!userId) {
        callback([]);
        return () => {};
    }
    return watch('fixed_incomes', () => listRows<FixedIncome>('fixed_incomes', { orderBy: 'created_at' }), callback);
};

export const deleteFixedIncome = async (userId: string, incomeId: string) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await deleteRow('fixed_incomes', incomeId);
};
