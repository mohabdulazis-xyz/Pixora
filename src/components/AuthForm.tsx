'use client';

import React, { useState } from 'react';
import {
  LogIn,
  UserPlus,
  Mail,
  Lock,
  User,
  Loader2,
  AlertCircle,
  CheckCircle2,
  MessageCircle,
  Clock,
} from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';

interface AuthFormProps {
  supabase: SupabaseClient;
  defaultMode?: 'login' | 'register';
  onSuccess?: () => void;
}

const ADMIN_WA_NUMBER = '6282240032959';

export default function AuthForm({
  supabase,
  defaultMode = 'login',
  onSuccess,
}: AuthFormProps) {
  const [mode, setMode] = useState<'login' | 'register'>(defaultMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [pendingApproval, setPendingApproval] = useState(false);

  const waMessage = encodeURIComponent(
    `Halo Admin Pixora, saya sudah mengajukan pendaftaran akun dengan email ${
      email || '(email saya)'
    }. Mohon bantuannya untuk persetujuan akses. Terima kasih.`
  );
  const waLink = `https://wa.me/${ADMIN_WA_NUMBER}?text=${waMessage}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setPendingApproval(false);
    setIsLoading(true);

    try {
      if (mode === 'login') {
        const { data: authData, error: authError } =
          await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });

        if (authError) {
          throw new Error(authError.message || 'Email atau password salah.');
        }

        const userId = authData.user?.id;
        if (userId) {
          const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('is_approved, status, role')
            .eq('id', userId)
            .maybeSingle();

          if (!profileError && profile) {
            const isApproved =
              profile.role === 'admin' ||
              profile.is_approved === true ||
              profile.status === 'approved';

            if (!isApproved) {
              await supabase.auth.signOut();
              setPendingApproval(true);
              return;
            }
          }
        }

        if (onSuccess) onSuccess();
      } else {
        const { data: signUpData, error: signUpError } =
          await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              data: {
                full_name: fullName.trim() || email.split('@')[0],
              },
            },
          });

        if (signUpError) {
          throw new Error(signUpError.message || 'Gagal mengajukan pendaftaran.');
        }

        if (signUpData.user?.id) {
          await supabase.from('profiles').upsert({
            id: signUpData.user.id,
            full_name: fullName.trim() || email.split('@')[0],
            email: email.trim(),
            is_approved: false,
            status: 'pending',
          });
        }

        await supabase.auth.signOut();
        setPendingApproval(true);
        setSuccessMsg(
          'Pendaftaran berhasil dikirim. Akun kamu sedang menunggu persetujuan admin.'
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Terjadi kesalahan. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto pixora-glass rounded-2xl p-6 sm:p-8 text-zinc-100">
      <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-zinc-950/60 p-1 border border-white/10">
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setErrorMsg(null);
            setSuccessMsg(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
            mode === 'login'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <LogIn className="h-3.5 w-3.5" />
          Masuk Akun
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register');
            setErrorMsg(null);
            setSuccessMsg(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
            mode === 'register'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <UserPlus className="h-3.5 w-3.5" />
          Ajukan Akses
        </button>
      </div>

      <div className="mb-5">
        <h2 className="text-lg font-semibold text-white">
          {mode === 'login' ? 'Masuk ke Pixora' : 'Ajukan Akses Galeri'}
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          {mode === 'login'
            ? 'Masukkan email dan kata sandi akun yang sudah disetujui.'
            : 'Daftarkan akunmu. Admin akan memverifikasi sebelum kamu bisa masuk.'}
        </p>
      </div>

      {pendingApproval && (
        <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200 space-y-2.5">
          <div className="flex items-center gap-2 font-semibold text-amber-100">
            <Clock className="h-4 w-4 shrink-0 text-amber-300" />
            <span>Akun Sedang Menunggu Persetujuan</span>
          </div>
          <p className="leading-relaxed text-amber-200/90">
            Pendaftaran kamu sudah tercatat, namun akses ke galeri Pixora belum
            disetujui oleh admin. Silakan hubungi admin melalui WhatsApp agar
            akses segera diaktifkan.
          </p>
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 transition"
          >
            <MessageCircle className="h-4 w-4" />
            Chat WhatsApp Admin
          </a>
        </div>
      )}

      {errorMsg && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && !pendingApproval && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {mode === 'register' && (
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Nama Lengkap
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nama kamu"
                className="h-10 w-full rounded-xl border border-white/10 bg-zinc-950/70 pl-9 pr-3 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-300">
            Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="h-10 w-full rounded-xl border border-white/10 bg-zinc-950/70 pl-9 pr-3 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-300">
            Kata Sandi
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="h-10 w-full rounded-xl border border-white/10 bg-zinc-950/70 pl-9 pr-3 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-500 transition disabled:opacity-50"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Memproses...
            </>
          ) : mode === 'login' ? (
            <>
              <LogIn className="h-4 w-4" />
              Masuk ke Pixora
            </>
          ) : (
            <>
              <UserPlus className="h-4 w-4" />
              Daftar Sekarang
            </>
          )}
        </button>
      </form>
    </div>
  );
}