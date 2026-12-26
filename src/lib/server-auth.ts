import { createClient, type User } from '@supabase/supabase-js';

/**
 * Valida no Supabase o access token enviado pelo cliente e devolve o usuário.
 *
 * Toda server action recebe chamadas HTTP de qualquer pessoa, então o
 * usuário precisa vir do token verificado, nunca de um userId enviado pelo
 * navegador.
 */
export async function requireUser(accessToken: string | undefined | null): Promise<User> {
  if (!accessToken) {
    throw new Error('Usuário não autenticado.');
  }
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
  const { data, error } = await supabase.auth.getUser(accessToken);
  if (error || !data.user) {
    throw new Error('Sessão inválida ou expirada. Entre novamente.');
  }
  return data.user;
}
