import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from './categories';

/**
 * Entende a mensagem do usuário no WhatsApp. Comandos simples são
 * reconhecidos sem IA; o resto vai para o Gemini.
 */

export const IntentSchema = z.object({
    intent: z.enum(['add_expense', 'add_income', 'balance', 'month_summary', 'bills', 'budgets', 'undo', 'help', 'unknown']),
    amount: z.number().optional().describe('Valor em reais, ex.: 45.9'),
    category: z.string().optional().describe('Chave da categoria'),
    description: z.string().optional().describe('Descrição curta, ex.: "Mercado"'),
    date: z.string().optional().describe('Data no formato YYYY-MM-DD'),
    bankName: z.string().optional().describe('Nome do banco/conta citado, exatamente como na lista'),
});

export type Intent = z.infer<typeof IntentSchema>;

const strip = (s: string) =>
    s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const KEYWORDS: [RegExp, Intent['intent']][] = [
    [/^(oi|ola|menu|ajuda|help|comandos|\?)$/, 'help'],
    [/^saldo$/, 'balance'],
    [/^(resumo|extrato|mes|resumo do mes)$/, 'month_summary'],
    [/^(contas|boletos|vencimentos)$/, 'bills'],
    [/^(orcamento|orcamentos)$/, 'budgets'],
    [/^(desfazer|apagar|cancelar|excluir)( ultim[ao])?$/, 'undo'],
];

export const matchKeyword = (text: string): Intent | null => {
    const t = strip(text).replace(/[!.]+$/, '');
    for (const [re, intent] of KEYWORDS) if (re.test(t)) return { intent };
    return null;
};

export const interpretMessage = async (text: string, opts: { today: string; banks: string[] }): Promise<Intent> => {
    const quick = matchKeyword(text);
    if (quick) return quick;

    const list = (cats: Record<string, string>) =>
        Object.entries(cats).map(([k, v]) => `${k} (${v})`).join(', ');

    const { output } = await ai.generate({
        prompt: `Você é o assistente financeiro do app Fluxar no WhatsApp. Classifique a mensagem do usuário e extraia os dados.

Hoje é ${opts.today} (fuso de Brasília).
Intenções:
- add_expense: registrar um gasto ("gastei 45 no mercado", "uber 23,50", "paguei a luz 180 ontem")
- add_income: registrar uma entrada ("recebi 300 de freela", "salário 4500")
- balance: perguntar o saldo
- month_summary: perguntar quanto gastou/recebeu no mês, resumo
- bills: perguntar sobre contas a pagar e vencimentos
- budgets: perguntar sobre orçamentos/limites
- undo: apagar o último lançamento
- help: cumprimento ou pedido de ajuda
- unknown: qualquer outra coisa

Para add_expense use uma destas categorias: ${list(EXPENSE_CATEGORIES)}.
Para add_income use uma destas categorias: ${list(INCOME_CATEGORIES)}.
Valores em formato brasileiro: "1.200,50" = 1200.5. "ontem", "sexta" etc. devem virar data YYYY-MM-DD; sem data, use hoje.
A descrição deve ser curta e com inicial maiúscula.
${opts.banks.length ? `Contas do usuário: ${opts.banks.join(', ')}. Se ele citar uma delas, preencha bankName com o nome exato.` : ''}

Mensagem: """${text.slice(0, 500)}"""`,
        output: { schema: IntentSchema },
        config: { temperature: 0 },
    });

    return output ?? { intent: 'unknown' };
};
