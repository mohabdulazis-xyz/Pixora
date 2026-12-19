'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase, Profile } from '@/lib/supabase';
import LandingPage from '@/components/LandingPage';
import AuthForm from '@/components/AuthForm';
import PixoraStudio from '@/components/PixoraStudio';
import {
  Clock, ShieldCheck, LogOut, ArrowLeft, Check, X, RefreshCw, Users
} from 'lucide-react';

type AccentKey = 'indigo' | 'emerald' | 'amber' | 'rose';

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

export default function HomePage() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [showAdmin, setShowAdmin] = useState(false);

  // Admin state
  const [allProfiles, setAllProfiles] = useState<Profile[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(false);

  // Sinkron tema & aksen
  const [darkMode, setDarkMode] = useState(true);
  const [accent, setAccent] = useState<AccentKey>('indigo');
  const theme = ACCENTS[accent];

  useEffect(() => {
    const savedAccent = localStorage.getItem('pixora_accent') as AccentKey | null;
    const savedTheme = localStorage.getItem('pixora_theme');
    if (savedAccent && ACCENTS[savedAccent]) setAccent(savedAccent);
    if (savedTheme === 'light') setDarkMode(false);
  }, [showAuth, showAdmin, profile]);

  const loadUserProfile = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      setProfile(null);
      setLoading(false);
      return;
    }

    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single();

    if (data) {
      setProfile(data as Profile);
    } else {
      setProfile(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadUserProfile();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      loadUserProfile();
    });

    return () => subscription.unsubscribe();
  }, [loadUserProfile]);

  const loadAllProfiles = useCallback(async () => {
    setLoadingProfiles(true);
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (data) setAllProfiles(data as Profile[]);
    setLoadingProfiles(false);
  }, []);

  useEffect(() => {
    if (showAdmin && profile?.role === 'admin') {
      loadAllProfiles();
    }
  }, [showAdmin, profile?.role, loadAllProfiles]);

  const handleUpdateStatus = async (userId: string, status: 'approved' | 'rejected') => {
    const { error } = await supabase
      .from('profiles')
      .update({ status })
      .eq('id', userId);

    if (!error) {
      setAllProfiles((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, status } : u))
      );
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setShowAdmin(false);
    setShowAuth(false);
  };

  // 1. Layar Loading Awal
  if (loading) {
    return (
      <div className={darkMode ? 'dark' : ''}>
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAF9F6] dark:bg-[#09090B] text-zinc-500 gap-3">
          <div className="w-12 h-12 rounded-2xl overflow-hidden shadow-lg animate-pulse">
            <img src="/icon.jpg" alt="Pixora" className="w-full h-full object-cover" />
          </div>
          <span className="text-xs font-mono">Memuat Pixora...</span>
        </div>
      </div>
    );
  }

  // 2. Belum Login -> Landing Page atau AuthForm
  if (!profile) {
    if (showAuth) {
      return (
        <AuthForm
          initialMode={authMode}
          onBack={() => setShowAuth(false)}
          onAuthSuccess={() => {
            setShowAuth(false);
            loadUserProfile();
          }}
        />
      );
    }

    return (
      <LandingPage
        onOpenAuth={(mode) => {
          setAuthMode(mode);
          setShowAuth(true);
        }}
      />
    );
  }

  // 3. Sudah Login tapi Belum Disetujui Admin
  if (profile.status !== 'approved') {
    return (
      <div className={darkMode ? 'dark' : ''}>
        <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] dark:bg-[#09090B] text-zinc-800 dark:text-zinc-100 p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#101013] rounded-3xl border border-zinc-200 dark:border-zinc-800 p-8 text-center shadow-2xl space-y-5">
            <div className="w-14 h-14 rounded-2xl overflow-hidden shadow-lg mx-auto">
              <img src="/icon.jpg" alt="Pixora" className="w-full h-full object-cover" />
            </div>
            <div>
              <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${theme.softBg} ${theme.text} border ${theme.border} mb-3`}>
                <Clock className="w-3.5 h-3.5" />
                <span>{profile.status === 'rejected' ? 'Akses Ditolak' : 'Menunggu Persetujuan'}</span>
              </div>
              <h2 className="font-editorial font-bold text-2xl text-zinc-900 dark:text-white">
                Halo, {profile.full_name || profile.email}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">
                {profile.status === 'rejected'
                  ? 'Permintaan akses akunmu belum dapat disetujui oleh Admin Pixora.'
                  : 'Akunmu sedang dalam antrean verifikasi. Kamu bisa masuk ke galeri begitu Admin menyetujuinya.'}
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={loadUserProfile}
                className={`group flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-zinc-100 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 transition cursor-pointer ${theme.interactiveBtn}`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${theme.text} group-hover:text-white`} />
                <span>Cek Status</span>
              </button>
              <button
                onClick={handleLogout}
                className={`group flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-zinc-100 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 transition cursor-pointer ${theme.interactiveBtn}`}
              >
                <LogOut className={`w-3.5 h-3.5 ${theme.text} group-hover:text-white`} />
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4. Panel Admin
  if (showAdmin && profile.role === 'admin') {
    return (
      <div className={darkMode ? 'dark' : ''}>
        <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#09090B] text-zinc-800 dark:text-zinc-100 p-4 sm:p-8">
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowAdmin(false)}
                  className={`group flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#101013] border border-zinc-200 dark:border-zinc-800 transition cursor-pointer ${theme.interactiveBtn}`}
                >
                  <ArrowLeft className={`w-4 h-4 ${theme.text} group-hover:text-white`} />
                  <span>Kembali ke Galeri</span>
                </button>
                <div className="flex items-center gap-2">
                  <ShieldCheck className={`w-5 h-5 ${theme.text}`} />
                  <h1 className="font-editorial font-bold text-xl sm:text-2xl">Panel Admin Pixora</h1>
                </div>
              </div>
              <button
                onClick={loadAllProfiles}
                className={`group flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-[#101013] border border-zinc-200 dark:border-zinc-800 transition cursor-pointer ${theme.interactiveBtn}`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${theme.text} group-hover:text-white ${loadingProfiles ? 'animate-spin' : ''}`} />
                <span>Segarkan</span>
              </button>
            </div>

            <div className="bg-white dark:bg-[#101013] rounded-3xl border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Users className={`w-4 h-4 ${theme.text}`} /> Daftar Anggota ({allProfiles.length})
                </h2>
              </div>

              <div className="space-y-2.5">
                {allProfiles.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200/80 dark:border-zinc-800"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                          {u.full_name || 'Tanpa Nama'}
                        </p>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                          {u.role}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase ${
                          u.status === 'approved'
                            ? `${theme.softBg} ${theme.text}`
                            : u.status === 'rejected'
                            ? 'bg-rose-500/15 text-rose-500'
                            : 'bg-amber-500/15 text-amber-500'
                        }`}>
                          {u.status}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-zinc-500 truncate mt-0.5">{u.email}</p>
                    </div>

                    {u.role !== 'admin' && (
                      <div className="flex items-center gap-2 shrink-0">
                        {u.status !== 'approved' && (
                          <button
                            onClick={() => handleUpdateStatus(u.id, 'approved')}
                            className={`group flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-[#101013] border border-zinc-200 dark:border-zinc-800 transition cursor-pointer ${theme.interactiveBtn}`}
                          >
                            <Check className={`w-3.5 h-3.5 ${theme.text} group-hover:text-white`} />
                            <span>Setujui</span>
                          </button>
                        )}
                        {u.status !== 'rejected' && (
                          <button
                            onClick={() => handleUpdateStatus(u.id, 'rejected')}
                            className={`group flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-[#101013] border border-zinc-200 dark:border-zinc-800 transition cursor-pointer ${theme.interactiveBtn}`}
                          >
                            <X className={`w-3.5 h-3.5 ${theme.text} group-hover:text-white`} />
                            <span>Tolak</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 5. Studio Utama Pixora
  return (
    <PixoraStudio
      profile={profile}
      onOpenAdmin={() => setShowAdmin(true)}
      onLogout={handleLogout}
    />
  );
}