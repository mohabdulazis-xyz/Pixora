'use client';

import { Bookmark, Trash2, X } from 'lucide-react';
import { THEME_PALETTES, ThemePaletteKey } from '@/lib/studio-types';
import { IndoDateInput, AlbumDropdown } from './StudioControls';

type Palette = (typeof THEME_PALETTES)[ThemePaletteKey];

interface BulkActionBarProps {
  selectedCount: number;
  palette: Palette;
  allAlbums: string[];
  onAddAlbum: (name: string) => Promise<void>;
  onBulkFavorite: () => void;
  onBulkMoveAlbum: (album: string) => void;
  onBulkChangeDate: (date: string) => void;
  onBulkDelete: () => void;
  onExit: () => void;
}

export default function BulkActionBar({
  selectedCount,
  palette,
  allAlbums,
  onAddAlbum,
  onBulkFavorite,
  onBulkMoveAlbum,
  onBulkChangeDate,
  onBulkDelete,
  onExit,
}: BulkActionBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div className="fixed bottom-4 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-40 flex items-center justify-start sm:justify-center gap-2 px-3 sm:px-4 py-2.5 sm:py-3 rounded-2xl bg-zinc-900/85 backdrop-blur-2xl text-white shadow-2xl border border-white/15 max-w-[calc(100vw-1.5rem)] sm:max-w-[95vw] overflow-x-auto no-scrollbar pb-[max(0.65rem,env(safe-area-inset-bottom))] animate-modal">
      <div className="flex items-center gap-2 pr-2 border-r border-white/15 shrink-0">
        <span className={`w-6 h-6 rounded-full ${palette.bg} text-xs font-mono font-bold flex items-center justify-center`}>
          {selectedCount}
        </span>
        <span className="text-xs font-semibold hidden sm:inline">Terpilih</span>
      </div>

      <button
        onClick={onBulkFavorite}
        className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-zinc-100 transition cursor-pointer shrink-0"
      >
        <Bookmark className={`w-3.5 h-3.5 ${palette.text}`} />
        <span>Favorit</span>
      </button>

      <div className="w-32 sm:w-44 shrink-0">
        <AlbumDropdown
          value=""
          albums={allAlbums}
          placeholder="Pindah Album..."
          direction="up"
          palette={palette}
          compact
          onAddAlbum={onAddAlbum}
          onChange={(val) => {
            if (val) onBulkMoveAlbum(val);
          }}
        />
      </div>

      <IndoDateInput
        value=""
        placeholder="Tanggal"
        iconClass={palette.text}
        onChange={(val) => {
          if (val) onBulkChangeDate(val);
        }}
        className="px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-zinc-100 shrink-0"
      />

      <button
        onClick={onBulkDelete}
        className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-zinc-100 transition cursor-pointer shrink-0"
      >
        <Trash2 className={`w-3.5 h-3.5 ${palette.text}`} />
        <span>Hapus</span>
      </button>

      <button onClick={onExit} className="p-1.5 rounded-xl hover:bg-white/10 cursor-pointer shrink-0">
        <X className={`w-4 h-4 ${palette.text}`} />
      </button>
    </div>
  );
}