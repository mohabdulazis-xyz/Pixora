'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import type { Session } from '@supabase/supabase-js';
import { supabase, type Profile } from '@/lib/supabase';
import PixoraStudio from '@/components/PixoraStudio';

const LandingPage = dynamic(() => import('@/components/LandingPage'), {
  ssr: false,
});

const AdminPanel = dynamic(() => import('@/components/AdminPanel'), {
  ssr: false,
});

export default function HomePage() {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [showAdmin, setShowAdmin] = useState(false);
  const [, setAuthModalOpen] = useState(false);

  const loadProfile = useCallback(async (userId: string, email: string | undefined) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, full_name, role, status, created_at')
      .eq('id', userId)
      .maybeSingle();

    if (error || !data) {
      setProfile({
        id: userId,
        email: email || '',
        full_name: null,
        role: 'member',
        status: 'pending',
        created_at: new Date().toISOString(),
      });
      return;
    }

    setProfile(data as Profile);
  }, []);

  useEffect(() => {
    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const currentSession = data.session ?? null;
      setSession(currentSession);
      if (currentSession?.user) {
        void loadProfile(currentSession.user.id, currentSession.user.email);
      }
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession ?? null);
      if (nextSession?.user) {
        setAuthModalOpen(false);
        void loadProfile(nextSession.user.id, nextSession.user.email);
      } else {
        setProfile(null);
        setShowAdmin(false);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const handleLogout = useCallback(async () => {
    setShowAdmin(false);
    await supabase.auth.signOut();
  }, []);

  if (authLoading) {
    return (
      <main className="min-h-dvh flex items-center justify-center bg-[#080B0D] text-[#F4F4F5]">
        <div className="text-xs font-mono tracking-wider uppercase opacity-75">
          Memuat Pixora...
        </div>
      </main>
    );
  }

  const isApprovedMember =
    Boolean(session?.user) &&
    profile !== null &&
    (profile.status === 'approved' || profile.role === 'admin');

  if (!isApprovedMember) {
    return <LandingPage onOpenAuth={() => setAuthModalOpen(true)} />;
  }

  if (showAdmin && profile.role === 'admin') {
    return (
      <AdminPanel
        onBack={() => setShowAdmin(false)}
        onLogout={() => void handleLogout()}
      />
    );
  }

  return (
    <PixoraStudio
      profile={profile}
      onOpenAdmin={() => setShowAdmin(true)}
      onLogout={() => void handleLogout()}
    />
  );
}
