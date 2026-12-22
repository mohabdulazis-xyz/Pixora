'use client';

import React from 'react';
import { FolderPlus, X } from 'lucide-react';
import { THEME_PALETTES, ThemePaletteKey } from '@/lib/studio-types';

type Palette = (typeof THEME_PALETTES)[ThemePaletteKey];

interface AddAlbumModalProps {
  open: boolean;
  palette: Palette;
  albumName: string;
  setAlbumName: (val: string) => void;
  onClose: () => void;
  onSubmit: (cleanName: string) => Promise<void>;
}

export default function AddAlbumModal({
  open,
  palette,
  albumName,
  setAlbumName,
  onClose,
  onSubmit,
}: AddAlbumModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xl p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className={`${palette.bgCard} rounded-2xl max-w-[280px] w-full border ${palette.border} overflow-hidden shadow-2xl animate-modal flex flex-col`}>
        <div className={`px-3.5 py-2.5 border-b ${palette.border} flex items-center justify-between gap-2 shrink-0`}>
          <div className="flex items-center gap-1.5 min-w-0">
            <FolderPlus className={`w-4 h-4 text-black dark:text-white shrink-0`} />
            <h3 className="font-editorial font-bold text-sm truncate">Tambah Album Baru</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:opacity-80 shrink-0 cursor-pointer"
          >
            <X className={`w-3.5 h-3.5 text-black dark:text-white`} />
          </button>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const clean = albumName.trim();
            if (!clean) return;
            await onSubmit(clean);
          }}
          className="p-3.5 space-y-3"
        >
          <div>
            <label className="block text-[11px] font-semibold mb-1.5">Nama Album</label>
            <input
              type="text"
              required
              autoFocus
              value={albumName}
              onChange={(e) => setAlbumName(e.target.value)}
              placeholder="Masukkan nama album"
              className={`w-full h-9 px-3 rounded-xl ${palette.bgSoft} border ${palette.border} ${palette.textPrimary} text-xs focus:outline-none transition`}
            />
          </div>
          <div className={`pt-2.5 border-t ${palette.border} grid grid-cols-2 gap-2`}>
            <button
              type="button"
              onClick={onClose}
              className="w-full h-9 flex items-center justify-center rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white shadow-sm transition cursor-pointer touch-manipulation"
            >
              Batal
            </button>
            <button
              type="submit"
              className={`w-full h-9 flex items-center justify-center rounded-xl text-xs font-semibold ${palette.bg} text-white hover:opacity-90 shadow-sm transition cursor-pointer touch-manipulation`}
            >
              Simpan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}