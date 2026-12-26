import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// As duas variáveis são públicas: quem protege os dados é o RLS do banco.
// A chave service_role nunca deve aparecer aqui nem em variáveis NEXT_PUBLIC_*.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

/** Cliente do navegador. Criado na primeira chamada para não quebrar o build sem as variáveis. */
export function getSupabase(): SupabaseClient {
  if (!url || !key) {
    throw new Error('Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.');
  }
  client ??= createClient(url, key);
  return client;
}
