import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured, openedFromPasswordRecoveryLink } from '../lib/supabase';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isGuest: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, name?: string) => Promise<{ error: string | null; requiresEmailConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  loginAsGuest: () => void;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  /** true quando a pessoa entrou pelo link de recuperação e ainda precisa criar a senha nova */
  isPasswordRecovery: boolean;
  updatePassword: (newPassword: string) => Promise<{ error: string | null }>;
  finishPasswordRecovery: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const GUEST_STORAGE_KEY = 'cronograma_is_guest_mode';

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isGuest, setIsGuest] = useState<boolean>(() => {
    return localStorage.getItem(GUEST_STORAGE_KEY) === 'true';
  });

  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(
    () => openedFromPasswordRecoveryLink && isSupabaseConfigured()
  );

  const isConfigured = isSupabaseConfigured();

  useEffect(() => {
    if (!isConfigured) {
      setLoading(false);
      return;
    }

    // Get current session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        setIsGuest(false);
        localStorage.removeItem(GUEST_STORAGE_KEY);
      }
      setLoading(false);
    }).catch(err => {
      console.error('Error fetching session:', err);
      setLoading(false);
    });

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        setIsGuest(false);
        localStorage.removeItem(GUEST_STORAGE_KEY);
      }
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [isConfigured]);

  const signIn = async (email: string, password: string) => {
    if (!isConfigured) {
      return { error: 'O Supabase ainda não foi configurado. Preencha as chaves no arquivo .env.local ou use o Modo Convidado.' };
    }

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        let msg = error.message;
        if (msg.includes('Invalid login credentials')) {
          msg = 'E-mail ou senha incorretos.';
        } else if (msg.includes('Email not confirmed')) {
          msg = 'Por favor, confirme seu e-mail antes de entrar.';
        }
        return { error: msg };
      }

      setIsGuest(false);
      localStorage.removeItem(GUEST_STORAGE_KEY);
      return { error: null };
    } catch (err: any) {
      return { error: err.message || 'Erro inesperado ao realizar login.' };
    }
  };

  const signUp = async (email: string, password: string, name?: string) => {
    if (!isConfigured) {
      return { error: 'O Supabase ainda não foi configurado. Preencha as chaves no arquivo .env.local ou use o Modo Convidado.' };
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            name: name || email.split('@')[0],
          }
        }
      });

      if (error) {
        let msg = error.message;
        if (msg.includes('User already registered')) {
          msg = 'Este e-mail já está cadastrado. Faça login ou recupere sua senha.';
        } else if (msg.includes('Password should be at least')) {
          msg = 'A senha deve ter pelo menos 6 caracteres.';
        }
        return { error: msg };
      }

      // Check if email confirmation is required
      const requiresEmailConfirmation = !data.session && Boolean(data.user);

      if (data.session) {
        setIsGuest(false);
        localStorage.removeItem(GUEST_STORAGE_KEY);
      }

      return { error: null, requiresEmailConfirmation };
    } catch (err: any) {
      return { error: err.message || 'Erro inesperado ao cadastrar usuário.' };
    }
  };

  const signOut = async () => {
    setIsPasswordRecovery(false);
    setIsGuest(false);
    localStorage.removeItem(GUEST_STORAGE_KEY);
    if (isConfigured) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setSession(null);
  };

  const loginAsGuest = () => {
    setIsGuest(true);
    localStorage.setItem(GUEST_STORAGE_KEY, 'true');
  };

  const resetPassword = async (email: string) => {
    if (!isConfigured) {
      return { error: 'O Supabase ainda não foi configurado.' };
    }

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      });

      if (error) {
        return { error: error.message };
      }

      return { error: null };
    } catch (err: any) {
      return { error: err.message || 'Erro ao enviar e-mail de recuperação.' };
    }
  };

  const updatePassword = async (newPassword: string) => {
    if (!isConfigured) {
      return { error: 'O Supabase ainda não foi configurado.' };
    }

    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        let msg = error.message;
        if (msg.includes('Password should be at least')) {
          msg = 'A senha deve ter pelo menos 6 caracteres.';
        } else if (msg.toLowerCase().includes('different from the old password')) {
          msg = 'Escolha uma senha diferente da anterior.';
        } else if (msg.toLowerCase().includes('session') || msg.toLowerCase().includes('jwt')) {
          msg = 'O link de recuperação expirou. Peça um novo link na tela de login.';
        }
        return { error: msg };
      }
      setIsPasswordRecovery(false);
      return { error: null };
    } catch (err: any) {
      return { error: err.message || 'Erro inesperado ao salvar a nova senha.' };
    }
  };

  const finishPasswordRecovery = () => {
    setIsPasswordRecovery(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        isGuest,
        isConfigured,
        signIn,
        signUp,
        signOut,
        loginAsGuest,
        resetPassword,
        isPasswordRecovery,
        updatePassword,
        finishPasswordRecovery,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
