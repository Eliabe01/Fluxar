"use client";

import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { updateUserStreak } from '@/services/gamification';
import { initializeOnboardingTasks } from '@/services/onboarding';
import { resetMyData } from '@/services/account';

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

interface AuthContextType {
  user: AppUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<{ needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
  updateUserProfile: (data: { displayName: string }) => Promise<void>;
  updateUserPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  sendPasswordResetEmail: (email: string) => Promise<void>;
  /** Define a senha de quem abriu o link de recuperação. */
  setNewPassword: (newPassword: string) => Promise<void>;
  resetUserData: () => Promise<void>;
  reauthenticate: (password: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const toAppUser = (user: User): AppUser => ({
  uid: user.id,
  email: user.email ?? null,
  displayName: user.user_metadata.display_name ?? null,
  photoURL: user.user_metadata.avatar_url ?? null,
});

const isSameUser = (a: AppUser | null, b: AppUser | null) =>
  a?.uid === b?.uid && a?.email === b?.email && a?.displayName === b?.displayName && a?.photoURL === b?.photoURL;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const uid = user?.uid;

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const { data } = getSupabase().auth.onAuthStateChange((_event, session) => {
      const next = session ? toAppUser(session.user) : null;
      // O evento repete a cada volta para a aba. Manter o mesmo objeto evita recarregar as telas.
      setUser((current) => (isSameUser(current, next) ? current : next));
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!uid) return;
    Promise.all([updateUserStreak(uid), initializeOnboardingTasks(uid)]).catch((error) => {
      console.error('Erro ao preparar os dados do usuário:', error);
    });
  }, [uid]);

  const signIn = async (email: string, password: string) => {
    const { error } = await getSupabase().auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const signUp = async (email: string, password: string) => {
    const { data, error } = await getSupabase().auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/dashboard` },
    });
    if (error) throw error;
    return { needsConfirmation: !data.session };
  };

  const signOut = async () => {
    // "local" encerra a sessão deste aparelho mesmo se a conta acabou de ser apagada.
    await getSupabase().auth.signOut({ scope: 'local' });
  };

  const updateUserProfile = async ({ displayName }: { displayName: string }) => {
    const { error } = await getSupabase().auth.updateUser({ data: { display_name: displayName } });
    if (error) throw error;
  };

  const reauthenticate = async (password: string) => {
    if (!user?.email) throw new Error("Usuário não autenticado.");
    await signIn(user.email, password);
  };

  const setNewPassword = async (newPassword: string) => {
    const { error } = await getSupabase().auth.updateUser({ password: newPassword });
    if (error) throw error;
  };

  const updateUserPassword = async (currentPassword: string, newPassword: string) => {
    await reauthenticate(currentPassword);
    await setNewPassword(newPassword);
  };

  const sendPasswordResetEmail = async (email: string) => {
    const { error } = await getSupabase().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  };

  const resetUserData = async () => {
    if (!user) throw new Error("Usuário não autenticado.");
    await resetMyData(user.uid);
  };

  if (!isSupabaseConfigured) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6 text-center">
        <p className="max-w-md">
          O Supabase ainda não está configurado. Defina <code>NEXT_PUBLIC_SUPABASE_URL</code> e{' '}
          <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> e publique o app de novo.
        </p>
      </main>
    );
  }

  const value: AuthContextType = {
    user,
    loading,
    signIn,
    signUp,
    signOut,
    updateUserProfile,
    updateUserPassword,
    sendPasswordResetEmail,
    setNewPassword,
    resetUserData,
    reauthenticate,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
