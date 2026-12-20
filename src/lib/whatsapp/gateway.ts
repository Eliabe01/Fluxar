import crypto from 'crypto';
import { normalizePhone } from './format';

/**
 * O transporte das mensagens fica no n8n + Evolution API:
 * o n8n recebe a mensagem da Evolution, chama a API do Fluxar e envia a resposta.
 * Aqui ficam o formato dessas chamadas e a autenticação entre n8n e Fluxar.
 */

export interface IncomingMessage {
    id: string;
    from: string; // telefone só com dígitos, ex.: 5511999999999
    name?: string;
    text: string;
}

/** Valida o cabeçalho "Authorization: Bearer <WHATSAPP_API_SECRET>" enviado pelo n8n. */
export const isAuthorized = (authorization: string | null) => {
    const secret = process.env.WHATSAPP_API_SECRET;
    if (!secret) throw new Error('WHATSAPP_API_SECRET não está definido.');
    const expected = Buffer.from(`Bearer ${secret}`);
    const received = Buffer.from(authorization ?? '');
    return received.length === expected.length && crypto.timingSafeEqual(received, expected);
};

/**
 * Aceita tanto o formato simples ({ id, from, name, text }) quanto o evento
 * "messages.upsert" da Evolution API repassado sem alterações pelo n8n.
 */
export const parseIncoming = (body: any): IncomingMessage | null => {
    const data = body?.data ?? body;
    if (data?.key?.remoteJid) {
        const jid: string = data.key.remoteJid;
        if (data.key.fromMe || !jid.endsWith('@s.whatsapp.net')) return null; // ignora grupos e mensagens próprias
        const m = data.message ?? {};
        return {
            id: data.key.id,
            from: normalizePhone(jid.split('@')[0]),
            name: data.pushName,
            text: m.conversation ?? m.extendedTextMessage?.text ?? m.buttonsResponseMessage?.selectedDisplayText ?? m.listResponseMessage?.title ?? '',
        };
    }
    if (typeof data?.from === 'string' && typeof data?.text === 'string') {
        return {
            id: String(data.id ?? `${data.from}-${Date.now()}`),
            from: normalizePhone(data.from.split('@')[0]),
            name: data.name,
            text: data.text,
        };
    }
    return null;
};
