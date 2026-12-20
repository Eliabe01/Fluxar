import { PluggyClient } from 'pluggy-sdk';

let client: PluggyClient | null = null;

/** Cliente Pluggy (apenas no servidor). Lê PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET. */
export function getPluggyClient(): PluggyClient {
    if (client) return client;
    const clientId = process.env.PLUGGY_CLIENT_ID;
    const clientSecret = process.env.PLUGGY_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
        throw new Error('PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET não estão definidos.');
    }
    client = new PluggyClient({ clientId, clientSecret });
    return client;
}

/** Converte a categoria da Pluggy para as categorias usadas no Fluxar. */
export function mapPluggyCategory(category: string | null | undefined, type: 'income' | 'expense'): string {
    const c = (category || '').toLowerCase();
    if (type === 'income') {
        if (c.includes('salary') || c.includes('salário') || c.includes('payroll')) return 'salary';
        if (c.includes('invest') || c.includes('interest') || c.includes('dividend')) return 'investment';
        return 'other';
    }
    const rules: [string[], string][] = [
        [['food', 'grocer', 'restaurant', 'eating', 'delivery', 'aliment'], 'food'],
        [['transport', 'taxi', 'ride', 'fuel', 'gas station', 'parking', 'toll', 'vehicle', 'automotive'], 'transport'],
        [['shopping', 'clothing', 'electronics', 'online shopping', 'compras'], 'shopping'],
        [['housing', 'rent', 'mortgage', 'moradia'], 'housing'],
        [['utilities', 'electricity', 'water', 'internet', 'telecom', 'phone', 'bill', 'tax', 'fee', 'service'], 'bills'],
        [['leisure', 'entertainment', 'travel', 'streaming', 'tickets', 'gaming', 'lazer'], 'leisure'],
        [['health', 'pharmacy', 'hospital', 'doctor', 'dentist', 'gym', 'wellness', 'saúde'], 'health'],
        [['education', 'school', 'university', 'course', 'book', 'educa'], 'education'],
    ];
    for (const [keys, cat] of rules) {
        if (keys.some(k => c.includes(k))) return cat;
    }
    return 'other';
}
