'use server';

import crypto from 'crypto';
import { auth as adminAuth, db as adminDb } from '@/lib/firebase-admin';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';

/**
 * Ações da tela de Configurações → WhatsApp.
 * Todas recebem o ID token do Firebase e validam no servidor quem é o usuário.
 */

const CODE_TTL_MINUTES = 15;

const uidFromToken = async (idToken: string) => {
    if (!idToken) throw new Error('Usuário não autenticado.');
    const decoded = await adminAuth.verifyIdToken(idToken);
    return decoded.uid;
};

export interface WhatsAppStatus {
    linked: boolean;
    phone?: string;
    alertsEnabled: boolean;
    botNumber: string | null;
}

export const getWhatsAppStatus = async (idToken: string): Promise<WhatsAppStatus> => {
    const uid = await uidFromToken(idToken);
    const snap = await adminDb.collection('users').doc(uid).get();
    const wa = snap.data()?.whatsapp;
    return {
        linked: !!wa?.phone,
        phone: wa?.phone,
        alertsEnabled: wa?.alertsEnabled !== false,
        botNumber: process.env.NEXT_PUBLIC_WHATSAPP_BOT_NUMBER?.replace(/\D/g, '') || null,
    };
};

/** Gera um código de 6 dígitos que o usuário envia ao bot ("vincular 123456"). */
export const createWhatsAppLinkCode = async (idToken: string) => {
    const uid = await uidFromToken(idToken);
    const expiresAt = Timestamp.fromMillis(Date.now() + CODE_TTL_MINUTES * 60 * 1000);

    // Apaga códigos anteriores do mesmo usuário
    const old = await adminDb.collection('whatsappLinkCodes').where('uid', '==', uid).get();
    const batch = adminDb.batch();
    old.forEach((d) => batch.delete(d.ref));
    await batch.commit();

    for (let attempt = 0; attempt < 5; attempt++) {
        const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
        try {
            await adminDb.collection('whatsappLinkCodes').doc(code).create({ uid, expiresAt });
            const botNumber = process.env.NEXT_PUBLIC_WHATSAPP_BOT_NUMBER?.replace(/\D/g, '');
            return {
                code,
                expiresAt: expiresAt.toMillis(),
                link: botNumber ? `https://wa.me/${botNumber}?text=${encodeURIComponent(`vincular ${code}`)}` : null,
            };
        } catch (error: any) {
            if (error?.code !== 6 /* ALREADY_EXISTS */) throw error;
        }
    }
    throw new Error('Não foi possível gerar o código. Tente novamente.');
};

export const setWhatsAppAlerts = async (idToken: string, enabled: boolean) => {
    const uid = await uidFromToken(idToken);
    await adminDb.collection('users').doc(uid).set({ whatsapp: { alertsEnabled: enabled } }, { merge: true });
};

export const unlinkWhatsApp = async (idToken: string) => {
    const uid = await uidFromToken(idToken);
    const ref = adminDb.collection('users').doc(uid);
    const phone = (await ref.get()).data()?.whatsapp?.phone;
    const batch = adminDb.batch();
    if (phone) batch.delete(adminDb.collection('whatsappLinks').doc(phone));
    batch.set(ref, { whatsapp: FieldValue.delete() }, { merge: true });
    await batch.commit();
};
