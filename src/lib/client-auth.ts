import { auth } from '@/lib/firebase';

/**
 * ID token do usuário logado, para enviar às server actions.
 * O objeto `user` do AuthProvider é uma cópia sem os métodos do Firebase,
 * então o token é lido de `auth.currentUser`.
 */
export async function getIdTokenOrThrow(): Promise<string> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Usuário não autenticado.');
  }
  return current.getIdToken();
}
