'use client';

import { useEffect, useState } from 'react';
import { supabase, Profile } from '@/lib/supabase';
import AdminPanel from '@/components/AdminPanel';
import PixoraStudio from '@/components/PixoraStudio';
import { Aperture, Clock, Lock, Mail, User } from 'lucide-react';

export default function Home() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);

  // State Form Login / Daftar
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [authMsg, setAuthMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadUserProfile = async () => {
    setLoading(true);
    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
      setProfile(null);
      setLoading(false);
      return;
    }

    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single();

    setProfile((data as Profile) || null);
    setLoading(false);
  };

  useEffect(() => {
    loadUserProfile();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      loadUserProfile();
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setAuthMsg(null);

    if (isRegister) {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      });
      if (error) {
        setAuthMsg({ type: 'error', text: error.message });
      } else {
        setAuthMsg({
          type: 'success',
          text: 'Pendaftaran berhasil! Jika diminta konfirmasi email, cek inbox Anda atau langsung login.',
        });
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setAuthMsg({ type: 'error', text: 'Email atau password salah.' });
      }
    }
    setSubmitting(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setProfile(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-200 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Aperture className="w-10 h-10 text-indigo-500 animate-spin" />
          <p className="text-sm text-zinc-400">Memuat Pixora...</p>
        </div>
      </div>
    );
  }

  // 1. BELUM LOGIN -> TAMPILKAN HALAMAN LOGIN / DAFTAR
  if (!profile) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-zinc-900 border border-zinc-800 p-8 shadow-2xl">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center text-white shadow-lg mb-3">
              <Aperture className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Pixora</h1>
            <p className="text-xs text-zinc-400 mt-1">
              {isRegister ? 'Daftar untuk meminta izin akses galeri' : 'Masuk ke studio arsip visual bersama'}
            </p>
          </div>

          {authMsg && (
            <div
              className={`mb-4 p-3 rounded-xl text-xs ${
                authMsg.type === 'error'
                  ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                  : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
              }`}
            >
              {authMsg.text}
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-4">
            {isRegister && (
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Nama Lengkap</label>
                <div className="relative">
                  <User className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nama kamu"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Memproses...' : isRegister ? 'Daftar Sekarang' : 'Masuk'}
            </button>
          </form>

          <p className="text-center text-xs text-zinc-400 mt-6">
            {isRegister ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
            <button
              onClick={() => {
                setIsRegister(!isRegister);
                setAuthMsg(null);
              }}
              className="text-indigo-400 hover:underline font-semibold cursor-pointer"
            >
              {isRegister ? 'Masuk di sini' : 'Daftar di sini'}
            </button>
          </p>
        </div>
      </div>
    );
  }

  // 2. STATUS PENDING / REJECTED -> RUANG TUNGGU PERSETUJUAN ADMIN
  if (profile.status !== 'approved') {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-zinc-900 border border-zinc-800 p-8 text-center shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto mb-4">
            <Clock className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold">
            {profile.status === 'rejected' ? 'Akses Ditolak' : 'Menunggu Persetujuan Admin'}
          </h2>
          <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
            {profile.status === 'rejected'
              ? 'Maaf, permintaan akses akun Anda tidak disetujui oleh Admin Pixora.'
              : `Halo ${profile.full_name || profile.email}, akun Anda sudah terdaftar dan sedang menunggu persetujuan Admin sebelum bisa mengakses galeri.`}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              onClick={loadUserProfile}
              className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold transition cursor-pointer"
            >
              Cek Status Lagi
            </button>
            <button
              onClick={handleLogout}
              className="px-4 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white text-xs font-semibold transition cursor-pointer"
            >
              Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. STATUS APPROVED -> MASUK KE GALERI & KALENDER PIXORA
  return (
    <>
      <PixoraStudio
        profile={profile}
        onOpenAdmin={() => setShowAdmin(true)}
        onLogout={handleLogout}
      />
      {showAdmin && <AdminPanel onClose={() => setShowAdmin(false)} />}
    </>
  );
}