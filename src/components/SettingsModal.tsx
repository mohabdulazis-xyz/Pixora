'use client';

import type { Profile } from '@/lib/supabase';
import {
  Check,
  Folder,
  HardDrive,
  LogOut,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  PALETTE_KEYS,
  THEME_PALETTES,
  type ThemePaletteKey,
  type ThemePaletteSpec,
} from '@/lib/studio-types';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  palette: ThemePaletteSpec;
  paletteKey: ThemePaletteKey;
  neutralBtnClass: string;
  settingsTab: 'appearance' | 'profile' | 'albums' | 'sync';
  setSettingsTab: (tab: 'appearance' | 'profile' | 'albums' | 'sync') => void;
  onChangePalette: (key: ThemePaletteKey) => void;
  profile: Profile;
  canDelete?: boolean;
  displayName: string;
  setDisplayName: (val: string) => void;
  savingProfile: boolean;
  onSaveProfile: (e: React.FormEvent) => void;
  onLogout: () => void;
  allAlbums: string[];
  albumPhotoCounts: Record<string, number>;
  newAlbumInput: string;
  setNewAlbumInput: (val: string) => void;
  onAddAlbum: (name: string) => Promise<void> | void;
  editingAlbumName: string | null;
  setEditingAlbumName: (val: string | null) => void;
  editingAlbumValue: string;
  setEditingAlbumValue: (val: string) => void;
  savingAlbumAction: boolean;
  onRenameAlbum: (oldName: string, newName: string) => void;
  onDeleteAlbum: (albumName: string) => void;
  stats: { total: number; driveSynced: number };
  syncingDrive: boolean;
  onSyncDrive: () => void;
}

export default function SettingsModal({
  open,
  onClose,
  palette,
  paletteKey,
  neutralBtnClass,
  settingsTab,
  setSettingsTab,
  onChangePalette,
  profile,
  canDelete,
  displayName,
  setDisplayName,
  savingProfile,
  onSaveProfile,
  onLogout,
  allAlbums,
  albumPhotoCounts,
  newAlbumInput,
  setNewAlbumInput,
  onAddAlbum,
  editingAlbumName,
  setEditingAlbumName,
  editingAlbumValue,
  setEditingAlbumValue,
  savingAlbumAction,
  onRenameAlbum,
  onDeleteAlbum,
  stats,
  syncingDrive,
  onSyncDrive,
}: SettingsModalProps) {
  if (!open) return null;

  const allowDelete =
    canDelete !== undefined
      ? canDelete
      : profile.role === 'admin' || Boolean(profile.can_delete);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-xl p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div
        className={`${palette.bgCard} rounded-2xl sm:rounded-3xl max-w-xl w-full border ${palette.border} overflow-hidden shadow-2xl animate-modal max-h-[86dvh] flex flex-col`}
      >
        <div
          className={`px-4 sm:px-6 py-3.5 sm:py-4 border-b ${palette.border} flex items-center justify-between gap-3 shrink-0`}
        >
          <div className="flex items-center gap-2">
            <Settings className={`w-5 h-5 ${palette.text}`} />
            <h3 className="font-editorial font-bold text-base sm:text-xl">Pengaturan Pixora</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              setEditingAlbumName(null);
            }}
            className="p-2 rounded-xl hover:opacity-80 shrink-0 cursor-pointer"
          >
            <X className={`w-5 h-5 ${palette.text}`} />
          </button>
        </div>

        <div className="px-4 sm:px-6 pt-3.5 shrink-0">
          <div className={`grid grid-cols-4 gap-1 p-1 rounded-2xl ${palette.bgSoft} border ${palette.border}`}>
            {([
              ['appearance', Palette, 'Tema'],
              ['profile', User, 'Profil'],
              ['albums', Folder, 'Album'],
              ['sync', RefreshCw, 'Sinkron'],
            ] as const).map(([tabKey, Icon, label]) => {
              const active = settingsTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setSettingsTab(tabKey)}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-[11px] sm:text-xs font-semibold transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                    active ? `${palette.bg} text-white shadow-sm` : `${palette.textSecondary} hover:opacity-85`
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : palette.text}`} />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto">
          {settingsTab === 'appearance' && (
            <div>
              <label
                className={`block text-xs font-semibold ${palette.textSecondary} uppercase tracking-wider mb-2.5`}
              >
                Pilihan Tema ({PALETTE_KEYS.length} Palet)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PALETTE_KEYS.map((key) => {
                  const spec = THEME_PALETTES[key];
                  const active = paletteKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onChangePalette(key)}
                      className={`flex items-center justify-between gap-3 p-3 rounded-2xl border text-left transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                        active
                          ? `${spec.bg} text-white border-transparent shadow-sm`
                          : `${palette.bgSoft} ${palette.border} ${palette.textPrimary} hover:opacity-90`
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{spec.label}</p>
                        <p
                          className={`text-[10px] truncate mt-0.5 ${
                            active ? 'text-white/85' : palette.textSecondary
                          }`}
                        >
                          {spec.subtitle}
                        </p>
                      </div>
                      <span
                        className={`w-4 h-4 rounded-full shrink-0 border border-white/30 ${
                          active ? 'bg-white' : spec.dot
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {settingsTab === 'profile' && (
            <form onSubmit={onSaveProfile} className="space-y-4">
              <div className={`p-3.5 rounded-2xl ${palette.bgSoft} border ${palette.border} text-xs space-y-1`}>
                <div className="flex justify-between gap-2">
                  <span className={palette.textSecondary}>Email</span>
                  <span className="font-mono truncate">{profile.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className={palette.textSecondary}>Peran Akun</span>
                  <span className="font-mono uppercase font-semibold">{profile.role}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Nama Tampilan</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Nama lengkap kamu"
                  className={`w-full px-3.5 py-2.5 rounded-xl ${palette.bgSoft} border ${palette.border} text-xs focus:outline-none`}
                />
              </div>

              <div className={`flex items-center justify-between gap-2 pt-2 border-t ${palette.border}`}>
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar</span>
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className={`${neutralBtnClass} px-5 py-2 disabled:opacity-50 ${
                    savingProfile ? `${palette.bg} text-white border-transparent` : ''
                  }`}
                >
                  {savingProfile ? 'Menyimpan...' : 'Simpan Nama'}
                </button>
              </div>
            </form>
          )}

          {settingsTab === 'albums' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (newAlbumInput.trim()) {
                    await onAddAlbum(newAlbumInput);
                    setNewAlbumInput('');
                  }
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={newAlbumInput}
                  onChange={(e) => setNewAlbumInput(e.target.value)}
                  placeholder="Ketik nama album baru..."
                  className={`flex-1 px-3.5 py-2.5 rounded-xl ${palette.bgSoft} border ${palette.border} text-xs focus:outline-none`}
                />
                <button type="submit" className={`${neutralBtnClass} px-4 py-2.5 shrink-0`}>
                  <Plus className={`w-4 h-4 ${palette.text}`} /> Tambah
                </button>
              </form>

              <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                {allAlbums.length === 0 ? (
                  <p className={`text-center text-xs ${palette.textSecondary} py-6`}>
                    Belum ada album.
                  </p>
                ) : (
                  allAlbums.map((alb) => {
                    const count = albumPhotoCounts[alb] || 0;
                    const isEditing = editingAlbumName === alb;

                    return (
                      <div
                        key={alb}
                        className={`flex items-center justify-between gap-2 p-3 rounded-2xl ${palette.bgSoft} border ${palette.border}`}
                      >
                        {isEditing ? (
                          <div className="flex-1 flex items-center gap-2">
                            <input
                              type="text"
                              autoFocus
                              value={editingAlbumValue}
                              onChange={(e) => setEditingAlbumValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') onRenameAlbum(alb, editingAlbumValue);
                                if (e.key === 'Escape') setEditingAlbumName(null);
                              }}
                              className={`flex-1 px-2.5 py-1.5 rounded-lg ${palette.bgCard} border ${palette.border} text-xs focus:outline-none`}
                            />
                            <button
                              type="button"
                              disabled={savingAlbumAction}
                              onClick={() => onRenameAlbum(alb, editingAlbumValue)}
                              className={`p-1.5 rounded-lg border ${palette.border} hover:opacity-85 cursor-pointer disabled:opacity-50`}
                              title="Simpan"
                            >
                              <Check className={`w-4 h-4 ${palette.text}`} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingAlbumName(null)}
                              className="p-1.5 rounded-lg hover:opacity-85 cursor-pointer"
                              title="Batal"
                            >
                              <X className={`w-4 h-4 ${palette.text}`} />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="min-w-0">
                              <p className={`text-xs font-semibold ${palette.textPrimary} truncate`}>
                                {alb}
                              </p>
                              <p className={`text-[10px] font-mono ${palette.textSecondary}`}>
                                {count} foto
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={savingAlbumAction}
                                onClick={() => {
                                  setEditingAlbumName(alb);
                                  setEditingAlbumValue(alb);
                                }}
                                title="Ubah Nama Album"
                                className="p-2 rounded-xl hover:opacity-85 transition cursor-pointer"
                              >
                                <Pencil className={`w-3.5 h-3.5 ${palette.text}`} />
                              </button>
                              {allowDelete && (
                                <button
                                  type="button"
                                  disabled={savingAlbumAction}
                                  onClick={() => onDeleteAlbum(alb)}
                                  title="Hapus Album & Semua Fotonya (termasuk Google Drive)"
                                  className="p-2 rounded-xl hover:opacity-85 transition cursor-pointer"
                                >
                                  <Trash2 className={`w-3.5 h-3.5 ${palette.text}`} />
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {settingsTab === 'sync' && (
            <div className="space-y-4">
              <div className={`p-4 rounded-2xl ${palette.bgSoft} border ${palette.border} space-y-2`}>
                <div className="flex items-center justify-between text-xs">
                  <span className={`${palette.textSecondary} flex items-center gap-1.5`}>
                    <HardDrive className={`w-4 h-4 ${palette.text}`} /> Foto Terhubung Google Drive
                  </span>
                  <span className={`font-mono font-bold ${palette.textPrimary}`}>
                    {stats.driveSynced} / {stats.total} foto
                  </span>
                </div>
                <p className={`text-[11px] ${palette.textSecondary} leading-relaxed`}>
                  Sinkronisasi akan memeriksa foto baru atau perubahan folder di Google Drive agar
                  tetap selaras dengan database Pixora.
                </p>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={syncingDrive}
                  onClick={onSyncDrive}
                  className={`${neutralBtnClass} px-5 py-2.5 disabled:opacity-50`}
                >
                  <RefreshCw className={`w-4 h-4 ${palette.text} ${syncingDrive ? 'animate-spin' : ''}`} />
                  <span>{syncingDrive ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}