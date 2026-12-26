import type { RealtimeChannel } from '@supabase/supabase-js';
import { getSupabase } from '@/lib/supabase';

export type Table =
  | 'banks'
  | 'transactions'
  | 'bills'
  | 'budgets'
  | 'credit_cards'
  | 'installments'
  | 'fixed_expenses'
  | 'fixed_incomes'
  | 'extra_incomes'
  | 'dreams'
  | 'user_gamification'
  | 'onboarding_tasks'
  | 'badges';

type Row = Record<string, unknown>;

const DATE_COLUMNS = new Set([
  'date',
  'due_date',
  'recurrence_end_date',
  'last_payment_date',
  'scheduled_payment_date',
  'purchase_date',
  'created_at',
  'completed_at',
  'awarded_at',
  'last_updated',
]);

/** Linha do banco (snake_case) para objeto do app (camelCase, datas como Date, null como undefined). */
export function fromRow<T>(row: Row): T {
  const result: Row = {};
  for (const [column, value] of Object.entries(row)) {
    const key = column.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
    if (value === null) result[key] = undefined;
    else if (DATE_COLUMNS.has(column)) result[key] = new Date(value as string);
    else result[key] = value;
  }
  return result as T;
}

/** Objeto do app para linha do banco. Campos undefined viram null, para que limpar um campo funcione. */
export function toRow(data: object): Row {
  const row: Row = {};
  for (const [key, value] of Object.entries(data)) {
    const column = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
    row[column] = value === undefined ? null : value;
  }
  return row;
}

export interface ListOptions {
  /** Filtros de igualdade, com nomes de coluna do banco. */
  match?: Record<string, string>;
  /** Intervalo inclusivo na coluna `date`. */
  period?: { start: Date; end: Date };
  orderBy: string;
  ascending?: boolean;
  limit?: number;
}

// A API do Supabase devolve no máximo 1000 linhas por consulta. Sem paginar,
// os saldos ficariam errados em silêncio depois de 1000 transações.
const PAGE_SIZE = 1000;

export async function listRows<T>(table: Table, options: ListOptions): Promise<T[]> {
  const rows: Row[] = [];
  for (;;) {
    let query = getSupabase().from(table).select('*');
    if (options.match) query = query.match(options.match);
    if (options.period) {
      query = query
        .gte('date', options.period.start.toISOString())
        .lte('date', options.period.end.toISOString());
    }
    const size = options.limit ?? PAGE_SIZE;
    const { data, error } = await query
      .order(options.orderBy, { ascending: options.ascending ?? false })
      .order(table === 'onboarding_tasks' ? 'name' : 'id')
      .range(rows.length, rows.length + size - 1);
    if (error) throw error;
    rows.push(...data);
    if (options.limit || data.length < size) break;
  }
  return rows.map((row) => fromRow<T>(row));
}

export async function insertRow(table: Table, data: object): Promise<string> {
  const { data: row, error } = await getSupabase().from(table).insert(toRow(data)).select('id').single();
  if (error) throw error;
  notifyChange(table);
  return row.id;
}

export async function updateRow(table: Table, id: string, data: object): Promise<void> {
  const { error } = await getSupabase().from(table).update(toRow(data)).eq('id', id);
  if (error) throw error;
  notifyChange(table);
}

export async function deleteRow(table: Table, id: string): Promise<void> {
  const { error } = await getSupabase().from(table).delete().eq('id', id);
  if (error) throw error;
  notifyChange(table);
}

/** Chama uma função do banco e avisa as telas que dependem das tabelas alteradas. */
export async function callRpc(name: string, args: object, changed: Table[]): Promise<unknown> {
  const { data, error } = await getSupabase().rpc(name, args);
  if (error) throw new Error(error.message);
  notifyChange(...changed);
  return data;
}

// ---------------------------------------------------------------------------
// Atualização das telas
// ---------------------------------------------------------------------------

interface Subscription {
  listeners: Set<() => void>;
  channel: RealtimeChannel;
}

const subscriptions = new Map<Table, Subscription>();
let channelCount = 0;
let watchingVisibility = false;

/** Recarrega na hora as telas que mostram estas tabelas, sem esperar o tempo real. */
export function notifyChange(...tables: Table[]) {
  for (const table of tables) {
    subscriptions.get(table)?.listeners.forEach((listener) => listener());
  }
}

function subscribe(table: Table, listener: () => void): () => void {
  // Com a aba em segundo plano o tempo real pode cair, então recarregamos na volta.
  if (!watchingVisibility) {
    watchingVisibility = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') notifyChange(...subscriptions.keys());
    });
  }

  let subscription = subscriptions.get(table);
  if (!subscription) {
    const channel = getSupabase()
      .channel(`${table}-${++channelCount}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, () => notifyChange(table))
      .subscribe();
    subscription = { listeners: new Set(), channel };
    subscriptions.set(table, subscription);
  }
  const current = subscription;
  current.listeners.add(listener);

  return () => {
    current.listeners.delete(listener);
    if (current.listeners.size === 0 && subscriptions.get(table) === current) {
      subscriptions.delete(table);
      void getSupabase().removeChannel(current.channel);
    }
  };
}

/**
 * Carrega dados e recarrega sempre que a tabela muda. Devolve a função que
 * encerra o acompanhamento.
 */
export function watch<T>(table: Table, load: () => Promise<T[]>, callback: (data: T[]) => void): () => void {
  let active = true;
  let lastRequest = 0;
  let loaded = false;

  const refresh = async () => {
    const request = ++lastRequest;
    try {
      const data = await load();
      // Ignora respostas que chegam fora de ordem.
      if (!active || request !== lastRequest) return;
      loaded = true;
      callback(data);
    } catch (error) {
      console.error(`Erro ao buscar ${table}: `, error);
      // Se já há dados na tela, uma falha passageira não deve apagá-los.
      if (active && request === lastRequest && !loaded) callback([]);
    }
  };

  const unsubscribe = subscribe(table, refresh);
  void refresh();

  return () => {
    active = false;
    unsubscribe();
  };
}
