import { auth } from '@/lib/firebase';

async function call<T>(path: string, method: 'POST' | 'DELETE', body?: unknown): Promise<T> {
    const user = auth.currentUser;
    if (!user) throw new Error('Usuário não autenticado.');
    const token = await user.getIdToken();
    const res = await fetch(path, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'Erro na comunicação com o servidor.');
    return data as T;
}

export const createConnectToken = (itemId?: string) =>
    call<{ accessToken: string }>('/api/pluggy/connect-token', 'POST', itemId ? { itemId } : {}).then(r => r.accessToken);

export const syncBankConnection = (itemId: string) =>
    call<{ accounts: number; transactions: number }>('/api/pluggy/sync', 'POST', { itemId });

export const disconnectBankConnection = (itemId: string) =>
    call<{ ok: true }>('/api/pluggy/item', 'DELETE', { itemId });
