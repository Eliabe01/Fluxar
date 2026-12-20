export const TIME_ZONE = 'America/Sao_Paulo';

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const formatBRL = (value: number) => brl.format(value);

/** Data de hoje (YYYY-MM-DD) no fuso de São Paulo. */
export const todayISO = (now = new Date()) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(now);

/** Converte YYYY-MM-DD em Date ao meio-dia no horário de Brasília (evita virar o dia por fuso). */
export const isoToDate = (iso: string) => new Date(`${iso}T12:00:00-03:00`);

export const formatDateBR = (date: Date) =>
    new Intl.DateTimeFormat('pt-BR', { timeZone: TIME_ZONE, day: '2-digit', month: '2-digit' }).format(date);

/** Início do mês corrente (00:00 de Brasília) e chave YYYY-MM. */
export const currentMonth = (now = new Date()) => {
    const [y, m] = todayISO(now).split('-');
    return { key: `${y}-${m}`, start: new Date(`${y}-${m}-01T00:00:00-03:00`) };
};

/** Normaliza um telefone para apenas dígitos (formato usado pela API do WhatsApp). */
export const normalizePhone = (phone: string) => phone.replace(/\D/g, '');
