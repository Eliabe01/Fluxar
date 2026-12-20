import { NextRequest } from 'next/server';
import { auth } from '@/lib/firebase-admin';

/** Valida o ID token do Firebase enviado no header Authorization e devolve o uid. */
export async function getUidFromRequest(req: NextRequest): Promise<string | null> {
    const header = req.headers.get('authorization') || '';
    const match = header.match(/^Bearer (.+)$/);
    if (!match) return null;
    try {
        const decoded = await auth.verifyIdToken(match[1]);
        return decoded.uid;
    } catch {
        return null;
    }
}
