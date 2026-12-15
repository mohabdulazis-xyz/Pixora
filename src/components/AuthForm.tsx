'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ArrowLeft, Mail, Lock, User, Loader2, LogIn, UserPlus } from 'lucide-react';

interface AuthFormProps {
  initialMode?: 'login' | 'register';
  onBack?: () => void;
  onAuthSuccess?: () => void;
}

type AccentKey = 'amber' | 'emerald' | 'indigo' | 'rose';

const ACCENTS: Record<AccentKey, {
  bg: string; text: string; border: string; softBg: string; interactiveBtn: string;
}> = {
  indigo: {
    bg: 'bg-indigo-600', text: 'text-indigo-500', border: 'border-indigo-500/30', softBg: 'bg-indigo-500/15',
    interactiveBtn: 'hover:bg-indigo-600 hover:text-white hover:border-transparent active:bg-indigo-700 active:text-white'
  },
  emerald: {
    bg: 'bg-emerald-600', text: 'text-emerald-500', border: 'border-emerald-500/30', softBg: 'bg-emerald-500/15',
    interactiveBtn: 'hover:bg-emerald-600 hover:text-white hover:border-transparent active:bg-emerald-700 active:text-white'
  },
  amber: {
    bg: 'bg-amber-600', text: 'text-amber-500', border: 'border-amber-500/30', softBg: 'bg-amber-500/15',
    interactiveBtn: 'hover:bg-amber-600 hover:text-white hover:border-transparent active:bg-amber-700 active:text-white'
  },
  rose: {
    bg: 'bg-rose-600', text: 'text-rose-500', border: 'border-rose-500/30', softBg: 'bg-rose-500/15',
    interactiveBtn: 'hover:bg-rose-600 hover:text-white hover:border-transparent active:bg-rose-700 active:text-white'
  }
};

export default function AuthForm({ initialMode = 'login', onBack, onAuthSuccess }: AuthFormProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [darkMode, setDarkMode] = useState(true);
  const [accent, setAccent] = useState<AccentKey>('indigo');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const theme = ACCENTS[accent];

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    const savedAccent = localStorage.getItem('pixora_accent') as AccentKey | null;
    const savedTheme = localStorage.getItem('pixora_theme');
    if (savedAccent && ACCENTS[savedAccent]) setAccent(savedAccent);
    if (savedTheme === 'light') setDarkMode(false);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password
      });

      if (error) {
        setMessage({ type: 'error', text: error.message });
      } else {
        onAuthSuccess?.();
      }
    } else {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim() }
        }
      });

      if (error) {
        setMessage({ type: 'error', text: error.message });
      } else {
        try {
          const notifRes = await fetch('/api/notify-admin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: data?.user?.id || '',
              fullName: fullName.trim(),
              email: email.trim(),
            }),
          });
          const notifData = await notifRes.json().catch(() => ({}));
          if (!notifRes.ok || notifData?.ok === false) {
            setMessage({
              type: 'error',
              text: `Akun terdaftar, tapi notif WA gagal: ${notifData?.error || 'Cek token Fonnte'}`,
            });
            setLoading(false);
            return;
          }
        } catch {
          // Abaikan jika offline
        }

        setMessage({
          type: 'success',
          text: 'Pendaftaran berhasil! Notifikasi WhatsApp telah dikirim ke Admin Pixora.'
        });
        onAuthSuccess?.();
      }
    }

    setLoading(false);
  };

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="min-h-[100dvh] w-full flex items-center justify-center bg-[#FAF9F6] dark:bg-[#09090B] text-zinc-800 dark:text-zinc-100 p-4 transition-colors duration-300">
        <div className="w-full max-w-md bg-white dark:bg-[#101013] rounded-3xl border border-zinc-200/90 dark:border-zinc-800 p-6 sm:p-8 shadow-2xl">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className={`group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-100 dark:bg-[#09090B] text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800 transition-all duration-200 cursor-pointer mb-6 ${theme.interactiveBtn}`}
            >
              <ArrowLeft className={`w-3.5 h-3.5 ${theme.text} group-hover:text-white group-active:text-white transition-colors`} />
              <span>Kembali ke Beranda</span>
            </button>
          )}

          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-14 h-14 rounded-2xl overflow-hidden shadow-lg mb-3">
              <img src="/icon.jpg" alt="Pixora" className="w-full h-full object-cover" />
            </div>
            <h1 className="font-editorial font-bold text-2xl sm:text-3xl text-zinc-900 dark:text-white">
              Pixora
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Studio arsip visual &amp; kalender editorial bersama
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-zinc-100 dark:bg-[#09090B] border border-zinc-200/80 dark:border-zinc-800 mb-6">
            <button
              type="button"
              onClick={() => { setMode('login'); setMessage(null); }}
              className={`py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                mode === 'login'
                  ? `${theme.bg} text-white shadow-sm`
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setMessage(null); }}
              className={`py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                mode === 'register'
                  ? `${theme.bg} text-white shadow-sm`
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              Daftar
            </button>
          </div>

          {message && (
            <div
              className={`mb-4 p-3 rounded-2xl text-xs font-medium border ${
                message.type === 'error'
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-500'
                  : `${theme.softBg} ${theme.border} ${theme.text}`
              }`}
            >
              {message.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold mb-1.5">Nama Lengkap</label>
                <div className="relative">
                  <User className={`w-4 h-4 ${theme.text} absolute left-3.5 top-1/2 -translate-y-1/2`} />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nama kamu"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1.5">Email</label>
              <div className="relative">
                <Mail className={`w-4 h-4 ${theme.text} absolute left-3.5 top-1/2 -translate-y-1/2`} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Password</label>
              <div className="relative">
                <Lock className={`w-4 h-4 ${theme.text} absolute left-3.5 top-1/2 -translate-y-1/2`} />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`group w-full flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-semibold border transition-all duration-200 cursor-pointer disabled:opacity-60 ${
                loading
                  ? `${theme.bg} text-white border-transparent`
                  : `bg-zinc-100 dark:bg-[#09090B] border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-100 ${theme.interactiveBtn}`
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memproses...</span>
                </>
              ) : mode === 'login' ? (
                <>
                  <span>Masuk Pixora</span>
                  <LogIn className={`w-4 h-4 ${theme.text} group-hover:text-white group-active:text-white transition-colors`} />
                </>
              ) : (
                <>
                  <span>Daftar Sekarang</span>
                  <UserPlus className={`w-4 h-4 ${theme.text} group-hover:text-white group-active:text-white transition-colors`} />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}