'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ArrowLeft, Mail, Lock, User, Loader2, LogIn, UserPlus, Eye, EyeOff } from 'lucide-react';

interface AuthFormProps {
  initialMode?: 'login' | 'register';
  onBack?: () => void;
  onAuthSuccess?: () => void;
}

type AccentKey = 'amber' | 'emerald' | 'indigo' | 'rose';

const ACCENTS: Record<AccentKey, {
  bg: string;
  text: string;
  border: string;
  softBg: string;
  glow: string;
  interactiveBtn: string;
}> = {
  indigo: {
    bg: 'bg-indigo-600',
    text: 'text-indigo-600 dark:text-indigo-400',
    border: 'border-indigo-500/35 dark:border-indigo-400/35',
    softBg: 'bg-indigo-500/15 dark:bg-indigo-500/20',
    glow: 'bg-indigo-500/25 dark:bg-indigo-600/30',
    interactiveBtn: 'hover:bg-indigo-600 hover:text-white hover:border-transparent active:bg-indigo-700 active:text-white'
  },
  emerald: {
    bg: 'bg-emerald-600',
    text: 'text-emerald-600 dark:text-emerald-400',
    border: 'border-emerald-500/35 dark:border-emerald-400/35',
    softBg: 'bg-emerald-500/15 dark:bg-emerald-500/20',
    glow: 'bg-emerald-500/25 dark:bg-emerald-600/30',
    interactiveBtn: 'hover:bg-emerald-600 hover:text-white hover:border-transparent active:bg-emerald-700 active:text-white'
  },
  amber: {
    bg: 'bg-amber-600',
    text: 'text-amber-600 dark:text-amber-400',
    border: 'border-amber-500/35 dark:border-amber-400/35',
    softBg: 'bg-amber-500/15 dark:bg-amber-500/20',
    glow: 'bg-amber-500/25 dark:bg-amber-600/30',
    interactiveBtn: 'hover:bg-amber-600 hover:text-white hover:border-transparent active:bg-amber-700 active:text-white'
  },
  rose: {
    bg: 'bg-rose-600',
    text: 'text-rose-600 dark:text-rose-400',
    border: 'border-rose-500/35 dark:border-rose-400/35',
    softBg: 'bg-rose-500/15 dark:bg-rose-500/20',
    glow: 'bg-rose-500/25 dark:bg-rose-600/30',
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
  const [showPassword, setShowPassword] = useState(false);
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
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password
      });

      if (error) {
        const msg = error.message.toLowerCase().includes('email not confirmed')
          ? 'Akun belum aktif. Tunggu persetujuan Admin Pixora.'
          : error.message;
        setMessage({ type: 'error', text: msg });
        setLoading(false);
        return;
      }

      // Cek status persetujuan Admin di tabel profiles
      if (data.user) {
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('status')
          .eq('id', data.user.id)
          .single();

        if (profileError || profile?.status !== 'approved') {
          await supabase.auth.signOut();
          setMessage({
            type: 'error',
            text:
              profile?.status === 'rejected'
                ? 'Mohon maaf, permintaan akses kamu ditolak oleh Admin Pixora.'
                : 'Akun kamu masih menunggu persetujuan Admin Pixora.'
          });
          setLoading(false);
          return;
        }
      }

      onAuthSuccess?.();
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
        // Pastikan status awal di profiles adalah 'pending'
        if (data?.user) {
          await supabase.from('profiles').upsert({
            id: data.user.id,
            full_name: fullName.trim(),
            email: email.trim(),
            status: 'pending'
          });
        }

        // Karena Confirm email dimatikan, signUp langsung membuat sesi login.
        // Logout otomatis agar user tetap menunggu persetujuan Admin dulu.
        await supabase.auth.signOut();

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
          text: 'Pendaftaran berhasil! Notifikasi WhatsApp telah dikirim ke Admin Pixora. Silakan tunggu persetujuan sebelum masuk.'
        });
      }
    }

    setLoading(false);
  };

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="relative min-h-[100dvh] w-full flex items-center justify-center bg-[#FAF9F6] dark:bg-[#09090D] text-zinc-900 dark:text-zinc-100 p-4 overflow-hidden transition-colors duration-300">
        {/* Ambient Glow Latar Belakang agar Efek Glass Terlihat Hidup */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className={`absolute -top-32 left-1/2 -translate-x-1/2 w-[520px] h-[360px] rounded-full ${theme.glow} blur-[120px] opacity-70`} />
          <div className={`absolute -bottom-32 right-1/4 w-[380px] h-[300px] rounded-full ${theme.glow} blur-[110px] opacity-50`} />
        </div>

        {/* Kartu Glassmorphism Utama */}
        <div className="relative z-10 w-full max-w-md rounded-3xl bg-white/75 dark:bg-zinc-900/55 backdrop-blur-2xl border border-zinc-200/90 dark:border-white/15 p-6 sm:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-[0_24px_70px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)]">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className={`group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/70 dark:bg-white/10 backdrop-blur-xl text-zinc-800 dark:text-zinc-100 border border-zinc-300/80 dark:border-white/15 transition-all duration-200 cursor-pointer mb-6 ${theme.interactiveBtn}`}
            >
              <ArrowLeft className={`w-3.5 h-3.5 ${theme.text} group-hover:text-white group-active:text-white transition-colors`} />
              <span>Kembali ke Beranda</span>
            </button>
          )}

          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-14 h-14 rounded-2xl overflow-hidden shadow-lg ring-1 ring-black/10 dark:ring-white/25 mb-3">
              <img src="/icon.jpg" alt="Pixora" className="w-full h-full object-cover" />
            </div>
            <h1 className="font-editorial font-bold text-2xl sm:text-3xl text-zinc-900 dark:text-white">
              Pixora
            </h1>
            <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1">
              Studio arsip visual &amp; kalender editorial bersama
            </p>
          </div>

          {/* Switch Tab Glass */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-zinc-200/60 dark:bg-black/35 backdrop-blur-xl border border-zinc-300/70 dark:border-white/10 mb-6">
            <button
              type="button"
              onClick={() => { setMode('login'); setMessage(null); }}
              className={`py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                mode === 'login'
                  ? `${theme.bg} text-white shadow-md`
                  : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setMessage(null); }}
              className={`py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                mode === 'register'
                  ? `${theme.bg} text-white shadow-md`
                  : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              Daftar
            </button>
          </div>

          {message && (
            <div
              className={`mb-4 p-3 rounded-2xl text-xs font-medium border backdrop-blur-xl ${
                message.type === 'error'
                  ? 'bg-rose-500/15 border-rose-500/35 text-rose-700 dark:text-rose-300'
                  : `${theme.softBg} ${theme.border} ${theme.text}`
              }`}
            >
              {message.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold mb-1.5 text-zinc-800 dark:text-zinc-200">
                  Nama Lengkap
                </label>
                <div className="relative">
                  <User className={`w-4 h-4 ${theme.text} absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10`} />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nama kamu"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-white/5 backdrop-blur-xl border border-zinc-300/80 dark:border-white/15 text-xs text-zinc-900 dark:text-white placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400/70 transition"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1.5 text-zinc-800 dark:text-zinc-200">
                Email
              </label>
              <div className="relative">
                <Mail className={`w-4 h-4 ${theme.text} absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10`} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Masukkan email kamu"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-white/5 backdrop-blur-xl border border-zinc-300/80 dark:border-white/15 text-xs text-zinc-900 dark:text-white placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400/70 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5 text-zinc-800 dark:text-zinc-200">
                Password
              </label>
              <div className="relative">
                <Lock className={`w-4 h-4 ${theme.text} absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10`} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white/80 dark:bg-white/5 backdrop-blur-xl border border-zinc-300/80 dark:border-white/15 text-xs text-zinc-900 dark:text-white placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400/70 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-10 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`group w-full flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-semibold border backdrop-blur-xl transition-all duration-200 cursor-pointer disabled:opacity-60 ${
                loading
                  ? `${theme.bg} text-white border-transparent`
                  : `bg-white/80 dark:bg-white/10 border-zinc-300/80 dark:border-white/15 text-zinc-900 dark:text-zinc-100 shadow-sm ${theme.interactiveBtn}`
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