import { callRpc, deleteRow, insertRow, listRows, updateRow, watch } from '@/lib/db';

export interface Installment {
    id: string;
    cardId: string;
    description: string;
    totalAmount: number;
    installmentsTotal: number;
    installmentsPaid: number;
    category: string;
    purchaseDate: Date;
    createdAt: Date;
    lastPaidMonth?: string; // Format: YYYY-MM
}

export type NewInstallment = Omit<Installment, 'id' | 'createdAt' | 'installmentsPaid' | 'lastPaidMonth'>;
export type InstallmentUpdate = Partial<Omit<Installment, 'id' | 'createdAt'>>;

export const addInstallment = async (userId: string, installment: NewInstallment) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await insertRow('installments', { ...installment, installmentsPaid: 0 });
};

export const getInstallments = (userId: string, callback: (installments: Installment[]) => void) => {
    if (!userId) {
        callback([]);
        return () => {};
    }
    return watch('installments', () => listRows<Installment>('installments', { orderBy: 'purchase_date' }), callback);
};

export const getInstallmentsByCard = (userId: string, cardId: string, callback: (installments: Installment[]) => void) => {
    if (!userId) {
        callback([]);
        return () => {};
    }
    return watch(
        'installments',
        () => listRows<Installment>('installments', { match: { card_id: cardId }, orderBy: 'purchase_date' }),
        callback
    );
};

export const updateInstallment = async (userId: string, installmentId: string, data: InstallmentUpdate) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await updateRow('installments', installmentId, data);
};

export const deleteInstallment = async (userId: string, installmentId: string) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await deleteRow('installments', installmentId);
};

/** Paga a parcela do mês de todas as compras do cartão e lança uma despesa com o total. */
export const payCardInvoice = async (userId: string, cardId: string, currentMonth: string) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await callRpc('pay_card_invoice', { p_card_id: cardId, p_month: currentMonth }, ['installments', 'transactions']);
};
