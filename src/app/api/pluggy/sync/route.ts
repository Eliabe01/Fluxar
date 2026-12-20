import { NextRequest, NextResponse } from 'next/server';
import { getUidFromRequest } from '@/lib/verify-request';
import { syncPluggyItem } from '@/lib/pluggy-sync';
import { db } from '@/lib/firebase-admin';

export const maxDuration = 60;

/**
 * Sincroniza uma conexão. Body: { itemId }.
 * Chamado logo após o widget conectar (onSuccess) e pelo botão "Sincronizar".
 */
export async function POST(req: NextRequest) {
    const uid = await getUidFromRequest(req);
    if (!uid) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const itemId = typeof body?.itemId === 'string' ? body.itemId : null;
    if (!itemId) return NextResponse.json({ error: 'itemId é obrigatório.' }, { status: 400 });

    try {
        const result = await syncPluggyItem(uid, itemId);
        return NextResponse.json(result);
    } catch (error: any) {
        console.error('Erro ao sincronizar item da Pluggy:', error);
        await db.collection('users').doc(uid).collection('bankConnections').doc(itemId)
            .set({ lastError: String(error?.message || error) }, { merge: true })
            .catch(() => {});
        return NextResponse.json({ error: 'Falha ao sincronizar com o banco.' }, { status: 500 });
    }
}
