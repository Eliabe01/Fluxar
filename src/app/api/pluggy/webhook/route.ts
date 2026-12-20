import { NextRequest, NextResponse } from 'next/server';
import { getPluggyClient } from '@/lib/pluggy';
import { syncPluggyItem } from '@/lib/pluggy-sync';
import { db } from '@/lib/firebase-admin';

export const maxDuration = 60;

const SYNC_EVENTS = new Set(['item/created', 'item/updated', 'transactions/created', 'transactions/updated']);

/**
 * Webhook da Pluggy. A URL carrega ?secret=PLUGGY_WEBHOOK_SECRET (definida ao criar o connect token).
 * Não confiamos no corpo além do itemId: o dono vem do clientUserId que a própria API da Pluggy devolve.
 */
export async function POST(req: NextRequest) {
    const secret = process.env.PLUGGY_WEBHOOK_SECRET;
    if (!secret || req.nextUrl.searchParams.get('secret') !== secret) {
        return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }

    const payload = await req.json().catch(() => null);
    const event: string | undefined = payload?.event;
    const itemId: string | undefined = payload?.itemId;
    if (!event || !itemId) return NextResponse.json({ received: true });

    try {
        const item = await getPluggyClient().fetchItem(itemId);
        const uid = item.clientUserId;
        if (!uid) return NextResponse.json({ received: true });

        const connRef = db.collection('users').doc(uid).collection('bankConnections').doc(itemId);
        if (SYNC_EVENTS.has(event)) {
            await syncPluggyItem(uid, itemId);
        } else if (event === 'item/error' || event === 'item/waiting_user_input' || event === 'item/login_succeeded') {
            const conn = await connRef.get();
            if (conn.exists) await connRef.set({ status: item.status, lastError: item.error?.message || null }, { merge: true });
        }
        return NextResponse.json({ received: true });
    } catch (error) {
        console.error('Erro ao processar webhook da Pluggy:', error);
        // 200 para a Pluggy não reenviar em loop; o usuário ainda pode sincronizar manualmente.
        return NextResponse.json({ received: true });
    }
}
