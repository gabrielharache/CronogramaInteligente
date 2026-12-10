import React, { useState } from 'react';
import { BookOpen, Lock, Eye, EyeOff, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

/**
 * Tela aberta pelo link de "Esqueci minha senha".
 * O link já entra na conta; aqui a pessoa define a senha nova antes de seguir para o cronograma.
 */
export const UpdatePasswordPage: React.FC = () => {
  const { user, updatePassword, finishPasswordRecovery, signOut } = useAuth();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (password.length < 6) {
      setErrorMsg('A senha deve conter no mínimo 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('As senhas digitadas não coincidem.');
      return;
    }

    setLoading(true);
    const res = await updatePassword(password);
    setLoading(false);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setSaved(true);
  };

  const inputClass =
    'w-full pl-9 pr-10 py-2 bg-white border border-zinc-200 rounded-lg text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 transition-colors';

  // Ainda confirmando o link com o Supabase
  if (!user && !saved) {
    return (
      <div className="min-h-screen bg-[#f7f7f5] flex flex-col items-center justify-center text-zinc-900 font-sans px-4 text-center">
        <div className="w-8 h-8 border-2 border-zinc-300 border-t-zinc-900 rounded-full animate-spin mb-3" />
        <p className="text-zinc-500 text-sm font-medium">Confirmando o link de recuperação...</p>
        <button
          type="button"
          onClick={() => { void signOut(); }}
          className="mt-4 text-xs text-zinc-500 hover:text-zinc-900 underline underline-offset-2 cursor-pointer"
        >
          Voltar para o login
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f7f5] flex items-center justify-center px-4 py-10 font-sans">
      <div className="w-full max-w-sm bg-white border border-zinc-200/95 rounded-2xl p-6 sm:p-8 shadow-xs">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-lg bg-[#18181B] flex items-center justify-center text-white">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-zinc-900">Criar nova senha</h1>
            {user?.email && <span className="text-[11px] text-zinc-500">{user.email}</span>}
          </div>
        </div>

        {saved ? (
          <>
            <div
              role="status"
              className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
              <span className="leading-relaxed">Senha alterada. Use a senha nova no próximo login.</span>
            </div>
            <button
              type="button"
              onClick={finishPasswordRecovery}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <span>Ir para o cronograma</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </>
        ) : (
          <>
            <p className="text-xs text-zinc-500 mb-5">
              Você entrou pelo link de recuperação. Escolha a senha que vai usar daqui em diante.
            </p>

            {errorMsg && (
              <div
                role="alert"
                className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200/80 text-rose-800 text-xs flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <span className="leading-relaxed">{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="nova-senha" className="block text-xs font-medium text-zinc-700 mb-1">Nova senha</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="nova-senha"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="confirmar-senha" className="block text-xs font-medium text-zinc-700 mb-1">Confirme a nova senha</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="confirmar-senha"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className={inputClass}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {loading ? 'Salvando...' : 'Salvar nova senha'}
              </button>
            </form>

            <button
              type="button"
              onClick={finishPasswordRecovery}
              className="mt-4 w-full text-center text-xs text-zinc-500 hover:text-zinc-900 underline underline-offset-2 cursor-pointer"
            >
              Agora não, ir para o cronograma
            </button>
          </>
        )}
      </div>
    </div>
  );
};
