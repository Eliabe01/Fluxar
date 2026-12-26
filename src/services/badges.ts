import { insertRow } from '@/lib/db';

export interface Badge {
    id: string;
    name: string;
    label: string;
    awardedAt: Date;
}

export type NewBadge = Omit<Badge, 'id'>;

export const addBadge = async (userId: string, badge: NewBadge) => {
    if (!userId) throw new Error("Usuário não autenticado.");
    await insertRow('badges', badge);
};
