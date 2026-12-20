import { db } from '@/lib/firebase-admin';
import { getPluggyClient, mapPluggyCategory } from '@/lib/pluggy';
import { getBankConfig } from '@/lib/banks-config';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';

/** Dias de histórico importados na primeira sincronização. */
const INITIAL_HISTORY_DAYS = 90;

export interface SyncResult {
    accounts: number;
    transactions: number;
}

const bankDocId = (accountId: string) => `pluggy_${accountId}`;
const txDocId = (transactionId: string) => `pluggy_${transactionId}`;

/**
 * Sincroniza um Item da Pluggy (uma conexão bancária) com o Firestore do usuário:
 * cria/atualiza um "banco" por conta corrente/poupança e importa as transações.
 * As escritas usam ids determinísticos, então rodar de novo não duplica nada.
 */
export async function syncPluggyItem(uid: string, itemId: string): Promise<SyncResult> {
    const pluggy = getPluggyClient();
    const item = await pluggy.fetchItem(itemId);

    if (item.clientUserId && item.clientUserId !== uid) {
        throw new Error('Esta conexão não pertence ao usuário.');
    }

    const userRef = db.collection('users').doc(uid);
    const connectionRef = userRef.collection('bankConnections').doc(itemId);
    const connectionSnap = await connectionRef.get();
    if (!item.clientUserId && !connectionSnap.exists) {
        // Sem clientUserId, só aceitamos itens que este usuário já registrou.
        throw new Error('Conexão desconhecida para este usuário.');
    }

    const lastSyncedAt: Date | undefined = connectionSnap.data()?.lastSyncedAt?.toDate?.();
    const from = lastSyncedAt
        ? new Date(lastSyncedAt.getTime() - 7 * 24 * 60 * 60 * 1000) // margem para lançamentos tardios
        : new Date(Date.now() - INITIAL_HISTORY_DAYS * 24 * 60 * 60 * 1000);
    const dateFrom = from.toISOString().slice(0, 10);

    const institutionName = item.connector?.name || 'Banco';
    const config = getBankConfig(institutionName);
    const color = config?.color || (item.connector?.primaryColor ? `#${item.connector.primaryColor.replace('#', '')}` : undefined);
    const logoUrl = config?.logoUrl || item.connector?.imageUrl || undefined;

    const accounts = (await pluggy.fetchAccounts(itemId, 'BANK')).results;
    let importedTransactions = 0;

    for (const account of accounts) {
        const bankId = bankDocId(account.id);
        const bankRef = userRef.collection('banks').doc(bankId);
        const existing = await bankRef.get();

        const suffix = account.number ? ` ·${account.number.slice(-4)}` : '';
        const label = account.subtype === 'SAVINGS_ACCOUNT' ? 'Poupança' : 'Conta';
        await bankRef.set({
            name: existing.data()?.name || `${institutionName} ${label}${suffix}`,
            ...(color ? { color } : {}),
            ...(logoUrl ? { logoUrl } : {}),
            source: 'pluggy',
            pluggyItemId: itemId,
            pluggyAccountId: account.id,
            syncedBalance: account.balance,
            lastSyncedAt: FieldValue.serverTimestamp(),
            ...(existing.exists ? {} : { createdAt: FieldValue.serverTimestamp(), initialBalance: 0 }),
        }, { merge: true });

        const transactions = await pluggy.fetchAllTransactions(account.id, { dateFrom });
        const txCol = userRef.collection('transactions');

        // Lotes de no máximo 500 escritas (limite do Firestore).
        for (let i = 0; i < transactions.length; i += 450) {
            const chunk = transactions.slice(i, i + 450).filter(t => t.status !== 'PENDING');
            if (chunk.length === 0) continue;
            const refs = chunk.map(t => txCol.doc(txDocId(t.id)));
            const snaps = await db.getAll(...refs);
            const batch = db.batch();
            chunk.forEach((t, idx) => {
                const type: 'income' | 'expense' = t.type === 'CREDIT' ? 'income' : 'expense';
                const isNew = !snaps[idx].exists;
                batch.set(refs[idx], {
                    type,
                    amount: Math.abs(t.amount),
                    description: t.description || t.descriptionRaw || 'Transação bancária',
                    date: Timestamp.fromDate(new Date(t.date)),
                    bankId,
                    source: 'pluggy',
                    externalId: t.id,
                    pluggyCategory: t.category || null,
                    // Categoria e criação só na primeira importação, para não desfazer ajustes do usuário.
                    ...(isNew ? { category: mapPluggyCategory(t.category, type), createdAt: FieldValue.serverTimestamp() } : {}),
                }, { merge: true });
                if (isNew) importedTransactions++;
            });
            await batch.commit();
        }

        // Ajusta o saldo inicial para que "inicial + transações" bata com o saldo real do banco.
        const linked = await txCol.where('bankId', '==', bankId).get();
        let net = 0;
        linked.forEach(doc => {
            const d = doc.data();
            net += d.type === 'income' ? (d.amount || 0) : -(d.amount || 0);
        });
        await bankRef.update({ initialBalance: account.balance - net });
    }

    await connectionRef.set({
        itemId,
        institution: institutionName,
        status: item.status,
        accountIds: accounts.map(a => a.id),
        lastSyncedAt: FieldValue.serverTimestamp(),
        ...(connectionSnap.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
    }, { merge: true });

    return { accounts: accounts.length, transactions: importedTransactions };
}

/** Remove a conexão na Pluggy. Mantém bancos e transações já importados, só desvincula. */
export async function disconnectPluggyItem(uid: string, itemId: string) {
    const userRef = db.collection('users').doc(uid);
    const connectionRef = userRef.collection('bankConnections').doc(itemId);
    const snap = await connectionRef.get();
    if (!snap.exists) throw new Error('Conexão não encontrada.');

    try {
        await getPluggyClient().deleteItem(itemId);
    } catch (e) {
        console.warn('Falha ao remover item na Pluggy (seguindo com a desconexão local):', e);
    }

    const banks = await userRef.collection('banks').where('pluggyItemId', '==', itemId).get();
    const batch = db.batch();
    banks.forEach(b => batch.update(b.ref, { source: 'manual', pluggyItemId: FieldValue.delete(), pluggyAccountId: FieldValue.delete() }));
    batch.delete(connectionRef);
    await batch.commit();
}
