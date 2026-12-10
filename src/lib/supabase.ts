import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = (): boolean => {
  return Boolean(
    supabaseUrl && 
    supabaseAnonKey && 
    supabaseUrl !== 'https://your-project.supabase.co' && 
    supabaseAnonKey !== 'your-anon-key'
  );
};

// O link de "Esqueci minha senha" volta com type=recovery na URL.
// Lemos isso antes de criar o cliente, porque o Supabase limpa a URL ao processar o link.
export const openedFromPasswordRecoveryLink: boolean = (() => {
  try {
    return /(^|[#&?])type=recovery(&|$)/.test(window.location.hash) ||
      /(^|[#&?])type=recovery(&|$)/.test(window.location.search);
  } catch {
    return false;
  }
})();

// Create client with fallback dummy values if not yet configured, preventing runtime throw
export const supabase: SupabaseClient = createClient(
  isSupabaseConfigured() ? supabaseUrl : 'https://placeholder.supabase.co',
  isSupabaseConfigured() ? supabaseAnonKey : 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  }
);
