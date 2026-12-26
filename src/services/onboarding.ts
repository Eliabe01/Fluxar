import { listRows, notifyChange, toRow, watch } from '@/lib/db';
import { getSupabase } from '@/lib/supabase';
import { addBadge } from './badges';

export interface OnboardingTask {
    name: string;
    label: string;
    completed: boolean;
    completedAt?: Date;
}

const initialTasks: Pick<OnboardingTask, 'name' | 'label'>[] = [
    { name: 'add_fixed_income', label: 'Adicionar seu primeiro ganho fixo' },
    { name: 'add_first_expense', label: 'Registrar sua primeira despesa' },
    { name: 'explore_dashboard', label: 'Explorar o painel de controle' },
    { name: 'create_dream', label: 'Criar seu primeiro sonho financeiro' },
];

export const initializeOnboardingTasks = async (userId: string) => {
    if (!userId) return;
    // Só insere as que faltam; as já concluídas ficam como estão.
    const { error } = await getSupabase()
        .from('onboarding_tasks')
        .upsert(initialTasks.map((task) => ({ ...task, user_id: userId })), { onConflict: 'user_id,name', ignoreDuplicates: true });
    if (error) throw error;
};

export const getOnboardingTasks = (userId: string, callback: (tasks: OnboardingTask[]) => void) => {
    if (!userId) {
        callback([]);
        return () => {};
    }
    return watch(
        'onboarding_tasks',
        () => listRows<OnboardingTask>('onboarding_tasks', { orderBy: 'name', ascending: true }),
        callback
    );
};

export const updateOnboardingTask = async (userId: string, taskName: string) => {
    if (!userId) return;

    // O filtro por completed garante uma medalha só, mesmo com duas chamadas.
    const { data, error } = await getSupabase()
        .from('onboarding_tasks')
        .update(toRow({ completed: true, completedAt: new Date() }))
        .match({ user_id: userId, name: taskName, completed: false })
        .select('label');
    if (error) throw error;
    if (data.length === 0) return;
    notifyChange('onboarding_tasks');

    await addBadge(userId, {
        name: taskName,
        label: `Completou: ${data[0].label}`,
        awardedAt: new Date(),
    });
};
