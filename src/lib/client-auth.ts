import { getSupabase } from '@/lib/supabase';

/** Access token do usuário logado, para enviar às server actions. */
export async function getAccessTokenOrThrow(): Promise<string> {
  const { data } = await getSupabase().auth.getSession();
  if (!data.session) {
    throw new Error('Usuário não autenticado.');
  }
  return data.session.access_token;
}
