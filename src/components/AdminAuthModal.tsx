import { FormEvent, useState } from 'react';
import { KeyRound, ShieldCheck, UserCheck, X } from 'lucide-react';

export interface AuthStatusInfo {
  adminConfigured: boolean;
  policyConfigured: boolean;
  expectedUsername: string;
}

interface AdminAuthModalProps {
  open: boolean;
  authStatus: AuthStatusInfo;
  onCredentialsLogin: (username: string, password: string) => Promise<void>;
  onBootstrap: (username: string, password: string, policyPasscode: string) => Promise<void>;
  onClose: () => void;
}

export function AdminAuthModal({
  open,
  authStatus,
  onCredentialsLogin,
  onBootstrap,
  onClose,
}: AdminAuthModalProps) {
  const [password, setPassword] = useState('');
  const [policyPasscode, setPolicyPasscode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const fixedAdminUsername = authStatus.expectedUsername || 'funup_admin';

  const handleCredSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      if (!authStatus.adminConfigured) {
        await onBootstrap(fixedAdminUsername, password, policyPasscode);
      } else {
        await onCredentialsLogin(fixedAdminUsername, password);
      }
      setPassword('');
      setPolicyPasscode('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Şifre doğrulanamadı.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="FUNUP Yönetim Paneli Login"
      className="fixed inset-0 z-50 bg-[#02050d]/92 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-white/15 bg-[#081022] p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-400/15 border border-amber-300/30 flex items-center justify-center text-amber-300 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display ny-title-3d text-lg font-bold">
                Yönetim Paneli Login
              </h2>
              <p className="text-xs text-slate-400">
                {authStatus.adminConfigured
                  ? 'Yönetim paneline girmek için şifreni gir.'
                  : 'İlk kurulum: Yönetim ve poliçe şifrelerini tanımla.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/5 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-rose-400/40 bg-rose-950/80 px-4 py-3 text-sm text-rose-200"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={(e) => void handleCredSubmit(e)} className="space-y-3.5">
          <div>
            <label htmlFor="admin-pass" className="block text-xs font-semibold text-slate-300 mb-1.5">
              {authStatus.adminConfigured ? 'Yönetici Şifresi' : 'Yeni Yönetici Şifresi Belirle'}
            </label>
            <input
              id="admin-pass"
              type="password"
              required
              autoFocus
              autoComplete={authStatus.adminConfigured ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Şifreni gir..."
              className="w-full min-h-[46px] rounded-xl border border-white/15 bg-[#040814] px-4 text-sm text-white placeholder:text-slate-500 focus:border-amber-300 focus:outline-none"
            />
          </div>

          {!authStatus.adminConfigured && (
            <div>
              <label
                htmlFor="bootstrap-policy-pass"
                className="block text-xs font-semibold text-teal-200 mb-1.5"
              >
                Poliçeler Bölümü Şifresi Belirle
              </label>
              <input
                id="bootstrap-policy-pass"
                type="password"
                required
                value={policyPasscode}
                onChange={(e) => setPolicyPasscode(e.target.value)}
                placeholder="Poliçe erişim şifresi..."
                className="w-full min-h-[46px] rounded-xl border border-teal-300/35 bg-[#040814] px-4 text-sm text-white placeholder:text-slate-500 focus:border-teal-300 focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-300 text-slate-950 text-sm font-bold inline-flex items-center justify-center gap-2 hover:brightness-105 disabled:opacity-60 cursor-pointer"
          >
            {authStatus.adminConfigured ? (
              <KeyRound className="w-4 h-4" />
            ) : (
              <UserCheck className="w-4 h-4" />
            )}
            <span>
              {loading
                ? 'Doğrulanıyor...'
                : authStatus.adminConfigured
                  ? 'Giriş Yap'
                  : 'Kurulumu Tamamla'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
