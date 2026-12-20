import { NextRequest, NextResponse } from 'next/server';
import { getUidFromRequest } from '@/lib/verify-request';
import { disconnectPluggyItem } from '@/lib/pluggy-sync';

/** Desconecta um banco. Body: { itemId }. Os dados já importados continuam no app. */
export async function DELETE(req: NextRequest) {
    const uid = await getUidFromRequest(req);
    if (!uid) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const itemId = typeof body?.itemId === 'string' ? body.itemId : null;
    if (!itemId) return NextResponse.json({ error: 'itemId é obrigatório.' }, { status: 400 });

    try {
        await disconnectPluggyItem(uid, itemId);
        return NextResponse.json({ ok: true });
    } catch (error: any) {
        console.error('Erro ao desconectar item da Pluggy:', error);
        return NextResponse.json({ error: 'Falha ao desconectar o banco.' }, { status: 500 });
    }
}
