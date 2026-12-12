'use client';

import { useEffect, useState } from 'react';
import { supabase, Profile } from '@/lib/supabase';
import PixoraStudio from '@/components/PixoraStudio';
import { ShieldCheck, Check, X, Clock, UserCheck, UserX, RefreshCw } from 'lucide-react';

interface AdminPanelProps {
  onClose: () => void;
}

export default function AdminPanel({ onClose }: AdminPanelProps) {
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setUsers(data as Profile[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchUsers();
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

  const pendingCount = users.filter((u) => u.status === 'pending').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden text-zinc-100">
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600/20 text-indigo-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg flex items-center gap-2">
                Panel Admin Pixora
                {pendingCount > 0 && (
                  <span className="px-2 py-0.5 text-xs rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    {pendingCount} Menunggu
                  </span>
                )}
              </h2>
              <p className="text-xs text-zinc-400">Kelola izin akses anggota galeri bersama</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchUsers}
              className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition cursor-pointer"
              title="Muat Ulang"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition cursor-pointer"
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
            users.map((user) => (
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
                  </div>
                  <p className="text-xs text-zinc-400 truncate mt-0.5">{user.email}</p>
                </div>

                {user.role !== 'admin' && (
                  <div className="flex items-center gap-2 shrink-0">
                    {user.status !== 'approved' && (
                      <button
                        disabled={updatingId === user.id}
                        onClick={() => updateStatus(user.id, 'approved')}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" /> Setujui
                      </button>
                    )}
                    {user.status !== 'rejected' && (
                      <button
                        disabled={updatingId === user.id}
                        onClick={() => updateStatus(user.id, 'rejected')}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 transition cursor-pointer disabled:opacity-50"
                      >
                        <X className="w-3.5 h-3.5" /> Tolak
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}