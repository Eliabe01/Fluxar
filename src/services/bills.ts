import { callRpc, deleteRow, insertRow, listRows, updateRow, watch } from '@/lib/db';

export interface Bill {
    id: string;
    description: string;
    value: number;
    dueDate: Date;
    barcode?: string;
    status: 'pending' | 'paid' | 'scheduled' | 'cancelled';
    recurrent: boolean;
    recurrenceEndDate?: Date;
    lastPaymentDate?: Date;
    scheduledPaymentDate?: Date;
    createdAt: Date;
}

export type NewBill = Omit<Bill, 'id' | 'createdAt' | 'lastPaymentDate'>;
export type BillUpdate = Partial<Omit<Bill, 'id' | 'createdAt'>>;

export const addBill = async (userId: string, bill: NewBill): Promise<string> => {
    if (!userId) throw new Error("Usuário não autenticado.");
    return insertRow('bills', bill);
};

export const getBills = (userId: string, callback: (bills: Bill[]) => void): (() => void) => {
    if (!userId) {
        callback([]);
        return () => {};
    }
    return watch('bills', () => listRows<Bill>('bills', { orderBy: 'due_date', ascending: true }), callback);
};

export const updateBill = async (userId: string, billId: string, data: BillUpdate) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await updateRow('bills', billId, data);
};

export const deleteBill = async (userId: string, billId: string) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await deleteRow('bills', billId);
};

/**
 * Lança a despesa, marca o boleto como pago e cria o próximo se for recorrente.
 * Devolve false se o boleto já estava pago.
 */
export const payBill = async (userId: string, bill: Bill): Promise<boolean> => {
    if (!userId) throw new Error("Usuário não autenticado.");
    return (await callRpc('pay_bill', { p_bill_id: bill.id }, ['bills', 'transactions'])) as boolean;
};
