'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase, type Profile } from '@/lib/supabase';
import { ShieldCheck, Check, X, Clock, UserCheck, UserX, RefreshCw, LogOut, Trash2 } from 'lucide-react';

export interface AdminPanelProps {
  profile?: Profile;
  onBack: () => void;
  onLogout: () => void;
}

export default function AdminPanel({ profile, onBack, onLogout }: AdminPanelProps) {
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      setUsers(data as Profile[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (!active) return;
      if (!error && Array.isArray(data)) {
        setUsers(data as Profile[]);
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, []);

  const updateStatus = async (id: string, status: 'approved' | 'rejected' | 'pending') => {
    setUpdatingId(id);
    const { error } = await supabase
      .from('profiles')
      .update({ status })
      .eq('id', id);

    if (!error) {
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, status } : u)));
    }
    setUpdatingId(null);
  };

  const toggleCanDelete = async (id: string, currentValue: boolean) => {
    const nextValue = !currentValue;
    setUpdatingId(id);
    const { error } = await supabase
      .from('profiles')
      .update({ can_delete: nextValue })
      .eq('id', id);

    if (!error) {
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, can_delete: nextValue } : u)));
    }
    setUpdatingId(null);
  };

  const pendingCount = users.filter((u) => u.status === 'pending').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden text-zinc-100">
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600/20 text-indigo-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-lg flex items-center gap-2 flex-wrap">
                <span>Panel Admin Pixora</span>
                {pendingCount > 0 && (
                  <span className="px-2 py-0.5 text-xs rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    {pendingCount} Menunggu
                  </span>
                )}
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                Kelola izin akses anggota galeri bersama
                {profile?.email ? ` • ${profile.email}` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchUsers()}
              className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition cursor-pointer"
              title="Muat Ulang"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition cursor-pointer"
              title="Keluar Akun"
            >
              <LogOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition cursor-pointer"
              title="Kembali ke Studio"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Daftar Pengguna */}
        <div className="p-6 max-h-[65vh] overflow-y-auto space-y-3">
          {loading ? (
            <p className="text-center text-sm text-zinc-400 py-8">Memuat daftar pengguna...</p>
          ) : users.length === 0 ? (
            <p className="text-center text-sm text-zinc-400 py-8">Belum ada pengguna terdaftar.</p>
          ) : (
            users.map((user) => {
              const hasDeletePerm = Boolean(user.can_delete);
              return (
                <div
                  key={user.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-zinc-950 border border-zinc-800"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-sm text-white truncate">
                        {user.full_name || 'Tanpa Nama'}
                      </p>
                      {user.role === 'admin' && (
                        <span className="px-2 py-0.5 text-[10px] font-semibold uppercase rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                          Admin
                        </span>
                      )}
                      {user.status === 'pending' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-amber-500/15 text-amber-300">
                          <Clock className="w-3 h-3" /> Menunggu
                        </span>
                      )}
                      {user.status === 'approved' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-500/15 text-emerald-300">
                          <UserCheck className="w-3 h-3" /> Disetujui
                        </span>
                      )}
                      {user.status === 'rejected' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-rose-500/15 text-rose-300">
                          <UserX className="w-3 h-3" /> Ditolak
                        </span>
                      )}
                      {user.role !== 'admin' && hasDeletePerm && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/25">
                          <Trash2 className="w-3 h-3" /> Izin Hapus
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400 truncate mt-0.5">{user.email}</p>
                  </div>

                  {user.role !== 'admin' && (
                    <div className="flex items-center flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={updatingId === user.id}
                        onClick={() => void toggleCanDelete(user.id, hasDeletePerm)}
                        title={hasDeletePerm ? 'Matikan izin hapus foto/album' : 'Izinkan hapus foto/album'}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer disabled:opacity-50 ${
                          hasDeletePerm
                            ? 'bg-rose-600/20 text-rose-300 border-rose-500/40 hover:bg-rose-600 hover:text-white'
                            : 'bg-zinc-900 text-zinc-400 border-zinc-700 hover:bg-zinc-800 hover:text-zinc-200'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{hasDeletePerm ? 'Boleh Hapus' : 'Tanpa Hapus'}</span>
                      </button>

                      {user.status !== 'approved' && (
                        <button
                          type="button"
                          disabled={updatingId === user.id}
                          onClick={() => void updateStatus(user.id, 'approved')}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" /> Setujui
                        </button>
                      )}
                      {user.status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={updatingId === user.id}
                          onClick={() => void updateStatus(user.id, 'rejected')}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 transition cursor-pointer disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" /> Tolak
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}