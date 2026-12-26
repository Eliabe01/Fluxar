import { deleteRow, insertRow, listRows, updateRow, watch } from '@/lib/db';

export interface Budget {
    id: string;
    category: string;
    amount: number;
    month: string; // YYYY-MM
}

export type NewBudget = Omit<Budget, 'id'>;

const listBudgets = (match: Record<string, string>) =>
    listRows<Budget>('budgets', { match, orderBy: 'category', ascending: true });

// Check if a budget for the category and month already exists
export const checkBudgetExists = async (userId: string, category: string, month: string): Promise<boolean> => {
    return (await listBudgets({ category, month })).length > 0;
};

export const addBudget = async (userId: string, budget: NewBudget) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    const exists = await checkBudgetExists(userId, budget.category, budget.month);
    if (exists) {
        const categoryLabels: { [key: string]: string } = {
            food: 'Alimentação',
            transport: 'Transporte',
            shopping: 'Compras',
            housing: 'Moradia',
            bills: 'Contas e Serviços',
            leisure: 'Lazer',
            health: 'Saúde',
            education: 'Educação',
            other: 'Outros'
        };
        throw new Error(`Já existe um orçamento para a categoria "${categoryLabels[budget.category] || budget.category}" neste mês.`);
    }
    await insertRow('budgets', budget);
};

export const updateBudget = async (userId: string, budgetId: string, data: Partial<Omit<Budget, 'id' | 'month'>>) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await updateRow('budgets', budgetId, data);
};

export const getBudgets = (userId: string, month: string, callback: (budgets: Budget[]) => void) => {
    if (!userId) {
        callback([]);
        return () => {};
    }
    return watch('budgets', () => listBudgets({ month }), callback);
};

export const deleteBudget = async (userId: string, budgetId: string) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await deleteRow('budgets', budgetId);
};
