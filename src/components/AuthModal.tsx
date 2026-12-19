import { useState } from 'react';
import { Database, LogIn, Mail, X } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccessNotice: (message: string) => void;
}

export function AuthModal({ open, onClose, onSuccessNotice }: AuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!open) return null;

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setLoading(true);
    setFeedback(null);

    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setFeedback(error.message);
          return;
        }
        onSuccessNotice('Supabase hesabınıza giriş yapıldı. Verileriniz eşitleniyor.');
        onClose();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) {
          setFeedback(error.message);
          return;
        }
        if (data.session) {
          onSuccessNotice('Hesabınız oluşturuldu ve bulut eşitleme başladı.');
          onClose();
        } else {
          setFeedback(
            'Kayıt oluşturuldu. E-posta adresinize gelen doğrulama bağlantısına tıklayıp giriş yapabilirsiniz.',
          );
        }
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleOAuth() {
    if (!supabase) return;
    setLoading(true);
    setFeedback(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}${window.location.pathname}`,
      },
    });
    if (error) {
      setFeedback(error.message);
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supabase-auth-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-5 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-teal-700">
              <Database className="w-3.5 h-3.5" />
              Supabase Bulut Eşitleme
            </div>
            <h2 id="supabase-auth-title" className="text-lg font-semibold text-slate-900">
              {isSupabaseConfigured
                ? mode === 'signin'
                  ? 'Hesabınıza Giriş Yapın'
                  : 'Yeni Hesap Oluşturun'
                : 'Supabase Bağlantı Kurulumu'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isSupabaseConfigured ? (
          <div className="space-y-4 text-sm text-slate-600 leading-relaxed">
            <p>
              Uygulama şu an tarayıcınızda <strong>yerel kayıt modunda</strong> tam işlevsel çalışıyor. Verilerinizi telefon ve bilgisayar arasında kendi <strong>Supabase</strong> veritabanınızla eşitlemek için:
            </p>
            <ol className="list-decimal list-inside space-y-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-4">
              <li>
                Projedeki <code className="font-mono-num text-slate-900">supabase/schema.sql</code> dosyasını Supabase Dashboard → <strong>SQL Editor</strong> bölümünde çalıştırın.
              </li>
              <li>
                <code className="font-mono-num text-slate-900">.env</code> (veya GitHub/Vercel ortam değişkenleri) içine <code className="font-mono-num text-slate-900">VITE_SUPABASE_URL</code> ve <code className="font-mono-num text-slate-900">VITE_SUPABASE_ANON_KEY</code> değerlerini ekleyin.
              </li>
              <li>
                Sayfayı yenileyip e-posta veya Google ile giriş yaptığınızda tüm verileriniz buluta senkronize olur.
              </li>
            </ol>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
              >
                Anladım, Yerel Modda Devam Et
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 p-1 bg-slate-100 border border-slate-200 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setFeedback(null);
                }}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                  mode === 'signin'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Giriş Yap
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setFeedback(null);
                }}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                  mode === 'signup'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Kayıt Ol
              </button>
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  E-posta
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ornek@eposta.com"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Şifre
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="En az 6 karakter"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              {feedback && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                  {feedback}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
              >
                <Mail className="w-4 h-4" />
                {loading
                  ? 'İşleniyor...'
                  : mode === 'signin'
                    ? 'E-posta ile Giriş Yap'
                    : 'Hesap Oluştur'}
              </button>
            </form>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-white px-2 text-slate-400">veya</span>
              </div>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleOAuth}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              Google ile Devam Et (Supabase OAuth)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
