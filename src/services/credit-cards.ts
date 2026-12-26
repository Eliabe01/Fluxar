import { deleteRow, insertRow, listRows, notifyChange, watch } from '@/lib/db';

export interface CreditCard {
    id: string;
    name: string;
    brand: string;
    category: string;
    createdAt: Date;
}

export type NewCreditCard = Omit<CreditCard, 'id' | 'createdAt'>;

export const addCreditCard = async (userId: string, card: NewCreditCard): Promise<string> => {
    if (!userId) throw new Error("Usuário não autenticado.");
    return insertRow('credit_cards', card);
};

export const getCreditCards = (userId: string, callback: (cards: CreditCard[]) => void) => {
    if (!userId) {
        callback([]);
        return () => {};
    }
    return watch('credit_cards', () => listRows<CreditCard>('credit_cards', { orderBy: 'created_at' }), callback);
};

export const getCreditCard = async (userId: string, cardId: string): Promise<CreditCard | null> => {
    if (!userId) throw new Error("Usuário não autenticado.");
    const cards = await listRows<CreditCard>('credit_cards', { match: { id: cardId }, orderBy: 'created_at' });
    return cards[0] ?? null;
};

export const deleteCreditCard = async (userId: string, cardId: string) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    // O banco apaga as parcelas do cartão junto (on delete cascade).
    await deleteRow('credit_cards', cardId);
    notifyChange('installments');
};
