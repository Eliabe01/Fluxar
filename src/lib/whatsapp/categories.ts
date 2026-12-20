export const EXPENSE_CATEGORIES: Record<string, string> = {
    food: 'Alimentação',
    transport: 'Transporte',
    shopping: 'Compras',
    housing: 'Moradia',
    bills: 'Contas e Serviços',
    leisure: 'Lazer',
    health: 'Saúde',
    education: 'Educação',
    other: 'Outros',
};

export const INCOME_CATEGORIES: Record<string, string> = {
    salary: 'Salário',
    investment: 'Investimentos',
    gift: 'Presente',
    extra: 'Renda Extra',
    other: 'Outros',
};

export const categoryLabel = (type: 'income' | 'expense', key: string) =>
    (type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES)[key] ?? 'Outros';
