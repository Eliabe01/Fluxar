import { deleteRow, insertRow, listRows, notifyChange, updateRow, watch } from '@/lib/db';

export interface Bank {
    id: string;
    name: string;
    initialBalance: number;
    color?: string;
    logoUrl?: string;
    createdAt?: Date;
}

export type NewBank = Omit<Bank, 'id' | 'createdAt'>;

export const addBank = async (userId: string, bank: NewBank): Promise<string> => {
    if (!userId) throw new Error("Usuário não autenticado.");
    return insertRow('banks', bank);
};

export const getBanks = (userId: string, callback: (banks: Bank[]) => void) => {
    if (!userId) {
        callback([]);
        return () => {};
    }
    return watch('banks', () => listRows<Bank>('banks', { orderBy: 'created_at' }), callback);
};

export const deleteBank = async (userId: string, bankId: string) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await deleteRow('banks', bankId);
    // As transações do banco continuam, mas perdem o vínculo com ele.
    notifyChange('transactions');
};

export const updateBank = async (userId: string, bankId: string, data: Partial<NewBank>) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await updateRow('banks', bankId, data);
};
