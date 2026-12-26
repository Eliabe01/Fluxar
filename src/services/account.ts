import { callRpc } from '@/lib/db';
import { deleteAllDreamImages } from './dreams';

/** Apaga todos os dados financeiros e mantém o login. */
export const resetMyData = async (userId: string) => {
    await deleteAllDreamImages(userId);
    await callRpc('reset_my_data', {}, [
        'banks', 'transactions', 'bills', 'budgets', 'credit_cards', 'installments',
        'fixed_expenses', 'fixed_incomes', 'extra_incomes', 'dreams', 'user_gamification',
    ]);
};

/** Apaga a conta e tudo que pertence a ela. */
export const deleteMyAccount = async (userId: string) => {
    await deleteAllDreamImages(userId);
    await callRpc('delete_my_account', {}, []);
};
