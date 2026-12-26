import { fromRow, toRow } from '@/lib/db';
import { getSupabase } from '@/lib/supabase';
import { isSameDay, subDays } from 'date-fns';

export interface UserGamification {
    streakDays: number;
    level: number;
    lastUpdated: Date;
}

export const getUserGamification = async (userId: string): Promise<UserGamification> => {
    const table = getSupabase().from('user_gamification');
    // Cria a linha padrão no primeiro acesso, sem mexer em uma que já exista.
    const { error: insertError } = await table.upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true });
    if (insertError) throw insertError;
    const { data, error } = await getSupabase().from('user_gamification').select('*').eq('user_id', userId).single();
    if (error) throw error;
    return fromRow<UserGamification>(data);
};

export const updateUserStreak = async (userId: string) => {
    if (!userId) return;

    const { streakDays, lastUpdated } = await getUserGamification(userId);
    const today = new Date();

    // Do nothing if already updated today
    if (isSameDay(today, lastUpdated)) return;

    const continued = isSameDay(subDays(today, 1), lastUpdated);
    const { error } = await getSupabase()
        .from('user_gamification')
        .update(toRow({ streakDays: continued ? streakDays + 1 : 1, lastUpdated: today }))
        .eq('user_id', userId);
    if (error) throw error;
};
