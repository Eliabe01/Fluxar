import { NextRequest, NextResponse } from 'next/server';
import { isAuthorized, parseIncoming } from '@/lib/whatsapp/gateway';
import { handleIncomingMessage } from '@/lib/whatsapp/bot';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Chamado pelo n8n a cada mensagem recebida na Evolution API.
 * Corpo: o evento "messages.upsert" da Evolution, ou { id, from, name, text }.
 * Resposta: { reply: string | null, to: string } — se reply vier preenchido,
 * o n8n envia esse texto para o número "to".
 */
export async function POST(req: NextRequest) {
    try {
        if (!isAuthorized(req.headers.get('authorization'))) {
            return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
        }
    } catch (error) {
        console.error('[WhatsApp]', error);
        return NextResponse.json({ error: 'Configuração do servidor incorreta.' }, { status: 500 });
    }

    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 });
    }

    const msg = parseIncoming(body);
    if (!msg) return NextResponse.json({ reply: null, ignored: true });

    const reply = await handleIncomingMessage(msg);
    return NextResponse.json({ reply, to: msg.from });
}
