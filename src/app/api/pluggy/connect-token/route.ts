import { NextRequest, NextResponse } from 'next/server';
import { getUidFromRequest } from '@/lib/verify-request';
import { getPluggyClient } from '@/lib/pluggy';
import { db } from '@/lib/firebase-admin';

/** Gera um connect token para abrir o widget Pluggy Connect (nova conexão ou atualização de uma existente). */
export async function POST(req: NextRequest) {
    const uid = await getUidFromRequest(req);
    if (!uid) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const itemId: string | undefined = typeof body?.itemId === 'string' ? body.itemId : undefined;

    if (itemId) {
        const conn = await db.collection('users').doc(uid).collection('bankConnections').doc(itemId).get();
        if (!conn.exists) return NextResponse.json({ error: 'Conexão não encontrada.' }, { status: 404 });
    }

    try {
        const appUrl = process.env.NEXT_PUBLIC_APP_URL;
        const secret = process.env.PLUGGY_WEBHOOK_SECRET;
        const webhookUrl = appUrl && secret && appUrl.startsWith('https://')
            ? `${appUrl.replace(/\/$/, '')}/api/pluggy/webhook?secret=${encodeURIComponent(secret)}`
            : undefined;
        const { accessToken } = await getPluggyClient().createConnectToken(itemId, {
            clientUserId: uid,
            ...(webhookUrl ? { webhookUrl } : {}),
        });
        return NextResponse.json({ accessToken });
    } catch (error: any) {
        console.error('Erro ao criar connect token da Pluggy:', error);
        return NextResponse.json({ error: 'Não foi possível iniciar a conexão com o banco.' }, { status: 500 });
    }
}
