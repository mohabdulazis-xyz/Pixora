'use client';

import { useEffect, useState } from 'react';
import { supabase, Profile } from '@/lib/supabase';
import AdminPanel from '@/components/AdminPanel';
import PixoraStudio from '@/components/PixoraStudio';
import LandingPage from '@/components/LandingPage';
import { Aperture, Clock, Lock, Mail, User, ArrowRight, ArrowLeft } from 'lucide-react';

export default function Home() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);

  // Tampilkan Landing Page dulu; pindah ke Auth saat user klik Masuk / Ajukan Akses
  const [showAuth, setShowAuth] = useState(false);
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

  const handleOpenAuth = (mode: 'login' | 'register') => {
    setIsRegister(mode === 'register');
    setAuthMsg(null);
    setShowAuth(true);
  };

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
          text: 'Pendaftaran berhasil! Silakan login atau tunggu persetujuan Admin.',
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
    setShowAuth(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#09090B] text-zinc-200 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600/15 border border-indigo-500/30 flex items-center justify-center">
            <Aperture className="w-6 h-6 text-indigo-400 animate-spin" />
          </div>
          <p className="text-xs font-mono tracking-wider uppercase text-zinc-400">Memuat Pixora...</p>
        </div>
      </div>
    );
  }

  // 1. BELUM LOGIN -> TAMPILKAN LANDING PAGE ATAU HALAMAN LOGIN/DAFTAR
  if (!profile) {
    if (!showAuth) {
      return <LandingPage onOpenAuth={handleOpenAuth} />;
    }

    return (
      <div className="relative min-h-screen bg-[#09090B] text-zinc-100 flex items-center justify-center p-4 overflow-hidden">
        <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[560px] h-[560px] rounded-full bg-indigo-600/15 blur-[120px]" />

        <div className="relative w-full max-w-[420px] rounded-3xl bg-[#101013]/90 backdrop-blur-xl border border-zinc-800/90 p-8 shadow-2xl animate-modal">
          <button
            onClick={() => setShowAuth(false)}
            className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white mb-5 transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Beranda
          </button>

          <div className="flex flex-col items-center text-center mb-7">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center text-white shadow-lg shadow-indigo-600/25 mb-3.5">
              <Aperture className="w-6 h-6" />
            </div>
            <h1 className="font-editorial font-bold text-3xl tracking-tight text-white">Pixora</h1>
            <p className="text-xs text-zinc-400 mt-1.5">
              {isRegister ? 'Ajukan akses untuk bergabung ke galeri bersama' : 'Studio arsip visual & kalender editorial bersama'}
            </p>
          </div>

          {authMsg && (
            <div
              className={`mb-5 p-3.5 rounded-2xl text-xs leading-relaxed ${
                authMsg.type === 'error'
                  ? 'bg-rose-500/10 text-rose-300 border border-rose-500/25'
                  : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/25'
              }`}
            >
              {authMsg.text}
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-4">
            {isRegister && (
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1.5">Nama Lengkap</label>
                <div className="relative">
                  <User className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nama kamu"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#09090B] border border-zinc-800 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500 transition"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1.5">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#09090B] border border-zinc-800 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#09090B] border border-zinc-800 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-indigo-500 transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] text-white text-sm font-semibold shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              <span>{submitting ? 'Memproses...' : isRegister ? 'Daftar Sekarang' : 'Masuk ke Pixora'}</span>
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <p className="text-center text-xs text-zinc-400 mt-6 pt-5 border-t border-zinc-800/80">
            {isRegister ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
            <button
              onClick={() => {
                setIsRegister(!isRegister);
                setAuthMsg(null);
              }}
              className="text-indigo-400 hover:text-indigo-300 hover:underline font-semibold cursor-pointer"
            >
              {isRegister ? 'Masuk di sini' : 'Daftar di sini'}
            </button>
          </p>
        </div>
      </div>
    );
  }

  // 2. RUANG TUNGGU PERSETUJUAN ADMIN
  if (profile.status !== 'approved') {
    return (
      <div className="relative min-h-screen bg-[#09090B] text-zinc-100 flex items-center justify-center p-4 overflow-hidden">
        <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[500px] h-[500px] rounded-full bg-amber-500/10 blur-[120px]" />

        <div className="relative w-full max-w-md rounded-3xl bg-[#101013]/90 backdrop-blur-xl border border-zinc-800 p-8 text-center shadow-2xl animate-modal">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/25 text-amber-400 flex items-center justify-center mx-auto mb-5">
            <Clock className="w-7 h-7" />
          </div>
          <h2 className="font-editorial font-bold text-2xl text-white">
            {profile.status === 'rejected' ? 'Akses Ditolak' : 'Menunggu Persetujuan'}
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 mt-2.5 leading-relaxed">
            {profile.status === 'rejected'
              ? 'Maaf, permintaan akses akun Anda tidak disetujui oleh Admin Pixora.'
              : `Halo ${profile.full_name || profile.email}, akun Anda sudah terdaftar dan sedang menunggu persetujuan Admin sebelum bisa mengakses galeri.`}
          </p>
          <div className="mt-7 flex items-center justify-center gap-3">
            <button
              onClick={loadUserProfile}
              className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold transition cursor-pointer"
            >
              Cek Status Lagi
            </button>
            <button
              onClick={handleLogout}
              className="px-4 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/25 text-xs font-semibold transition cursor-pointer"
            >
              Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. GALERI & KALENDER PIXORA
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