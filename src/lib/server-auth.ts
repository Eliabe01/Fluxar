import { auth as adminAuth } from '@/lib/firebase-admin';
import type { DecodedIdToken } from 'firebase-admin/auth';

/**
 * Valida o ID token do Firebase enviado pelo cliente e devolve o usuário.
 *
 * Toda server action recebe chamadas HTTP de qualquer pessoa, então o
 * usuário precisa vir do token verificado, nunca de um userId enviado pelo
 * navegador.
 */
export async function requireUser(idToken: string | undefined | null): Promise<DecodedIdToken> {
  if (!idToken) {
    throw new Error('Usuário não autenticado.');
  }
  try {
    return await adminAuth.verifyIdToken(idToken, true);
  } catch {
    throw new Error('Sessão inválida ou expirada. Entre novamente.');
  }
}

/** Igual a requireUser, mas exige a custom claim `admin`. */
export async function requireAdmin(idToken: string | undefined | null): Promise<DecodedIdToken> {
  const user = await requireUser(idToken);
  if (user.admin !== true) {
    throw new Error('Permissão negada.');
  }
  return user;
}
