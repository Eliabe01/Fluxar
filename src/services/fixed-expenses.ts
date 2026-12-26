import { callRpc, deleteRow, insertRow, listRows, watch } from '@/lib/db';

export interface FixedExpense {
    id: string;
    description: string;
    amount: number;
    category: string;
    createdAt: Date;
    lastPaidMonth?: string; // Format: YYYY-MM
}

export type NewFixedExpense = Omit<FixedExpense, 'id' | 'createdAt' | 'lastPaidMonth'>;

export const addFixedExpense = async (userId: string, expense: NewFixedExpense) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await insertRow('fixed_expenses', expense);
};

export const getFixedExpenses = (userId: string, callback: (expenses: FixedExpense[]) => void) => {
    if (!userId) {
        callback([]);
        return () => {};
    }
    return watch('fixed_expenses', () => listRows<FixedExpense>('fixed_expenses', { orderBy: 'created_at' }), callback);
};

export const payFixedExpense = async (userId: string, expense: FixedExpense, month: string, paymentDetails: { description?: string; date?: Date }) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await callRpc('pay_fixed_expense', {
        p_expense_id: expense.id,
        p_month: month,
        p_description: paymentDetails.description?.trim() || `Pagamento Fixo: ${expense.description}`,
        p_date: (paymentDetails.date || new Date()).toISOString(),
    }, ['fixed_expenses', 'transactions']);
};

export const payAllFixedExpenses = async (userId: string, month: string) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await callRpc('pay_all_fixed_expenses', { p_month: month }, ['fixed_expenses', 'transactions']);
};

export const deleteFixedExpense = async (userId: string, expenseId: string) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await deleteRow('fixed_expenses', expenseId);
};
