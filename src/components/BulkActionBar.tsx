'use client';

import { Bookmark, CheckCheck, Trash2, X } from 'lucide-react';
import { THEME_PALETTES, ThemePaletteKey } from '@/lib/studio-types';
import { IndoDateInput, AlbumDropdown } from './StudioControls';

type Palette = (typeof THEME_PALETTES)[ThemePaletteKey];

interface BulkActionBarProps {
  selectedCount: number;
  totalCount?: number;
  palette: Palette;
  allAlbums: string[];
  canDelete?: boolean;
  onAddAlbum: (name: string) => Promise<void>;
  onSelectAll?: () => void;
  onBulkFavorite: () => void;
  onBulkMoveAlbum: (album: string) => void;
  onBulkChangeDate: (date: string) => void;
  onBulkDelete: () => void;
  onExit: () => void;
}

export default function BulkActionBar({
  selectedCount,
  totalCount = 0,
  palette,
  allAlbums,
  canDelete = true,
  onAddAlbum,
  onSelectAll,
  onBulkFavorite,
  onBulkMoveAlbum,
  onBulkChangeDate,
  onBulkDelete,
  onExit,
}: BulkActionBarProps) {
  if (selectedCount === 0) return null;

  const isAllSelected = totalCount > 0 && selectedCount >= totalCount;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-fit max-w-[calc(100vw-1rem)] flex items-center justify-center gap-1 lg:gap-2 px-2.5 lg:px-3 py-2 lg:py-2 rounded-full lg:rounded-2xl bg-white/15 dark:bg-zinc-950/35 backdrop-blur-2xl backdrop-saturate-150 text-white shadow-[0_12px_36px_rgba(0,0,0,0.28),inset_0_1px_1px_rgba(255,255,255,0.28)] border border-white/25 dark:border-white/15 overflow-visible animate-modal"
    >
      {/* Jumlah Foto Terpilih (tanpa garis pemisah; hitam di mode terang, putih di mode gelap) */}
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="min-w-9 h-9 px-2 rounded-full lg:rounded-xl bg-white/10 border border-white/15 text-zinc-900 dark:text-white text-xs font-mono font-bold flex items-center justify-center tabular-nums shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
          {selectedCount}
        </span>
        <span className="text-xs font-semibold hidden lg:inline text-zinc-900 dark:text-white">
          Terpilih
        </span>
      </div>

      {/* Pilih Semua / Batal Semua (HP & Tablet hanya ikon) */}
      {onSelectAll && totalCount > 0 && (
        <button
          type="button"
          onClick={isAllSelected ? onExit : onSelectAll}
          title={isAllSelected ? 'Batal Semua' : 'Pilih Semua'}
          className="flex items-center justify-center gap-1 w-9 h-9 lg:w-auto lg:h-auto lg:px-3 lg:py-2 rounded-full lg:rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-zinc-100 transition cursor-pointer shrink-0"
        >
          <CheckCheck className={`w-7 h-7 lg:w-3.5 lg:h-3.5 ${palette.text}`} />
          <span className="hidden lg:inline">{isAllSelected ? 'Batal Semua' : 'Pilih Semua'}</span>
        </button>
      )}

      {/* Tombol Favorit (disembunyikan di HP & Tablet) */}
      <button
        type="button"
        onClick={onBulkFavorite}
        className="hidden lg:flex items-center gap-1 lg:px-3 lg:py-2 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-zinc-100 transition cursor-pointer shrink-0"
      >
        <Bookmark className={`w-3.5 h-3.5 ${palette.text}`} />
        <span>Favorit</span>
      </button>

      {/* Dropdown Album: z-50 & relative agar daftar nama album tampil di atas bar */}
      <div
        className="relative z-50 w-36 h-9 flex items-center shrink-0"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <AlbumDropdown
          value=""
          albums={allAlbums}
          placeholder="Album..."
          direction="up"
          palette={palette}
          compact
          onAddAlbum={onAddAlbum}
          onChange={(val) => {
            if (val) onBulkMoveAlbum(val);
          }}
        />
      </div>

      {canDelete && (
        <button
          type="button"
          onClick={onBulkDelete}
          title="Hapus Terpilih"
          className="flex items-center justify-center gap-1 w-9 h-9 lg:w-auto lg:h-auto lg:px-3 lg:py-2 rounded-full lg:rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-zinc-100 transition cursor-pointer shrink-0"
        >
          <Trash2 className={`w-7 h-7 lg:w-3.5 lg:h-3.5 ${palette.text}`} />
          <span className="hidden lg:inline">Hapus</span>
        </button>
      )}

      {/* Tombol Batalkan Seleksi */}
      <button
        type="button"
        onClick={onExit}
        title="Batalkan Pilihan"
        className="flex items-center justify-center gap-1 w-9 h-9 lg:w-auto lg:h-auto lg:px-3 lg:py-2 rounded-full lg:rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-zinc-100 transition cursor-pointer shrink-0"
      >
        <X className={`w-7 h-7 ${palette.text}`} />
        <span className="hidden lg:inline">Batal</span>
      </button>
    </div>
  );
}