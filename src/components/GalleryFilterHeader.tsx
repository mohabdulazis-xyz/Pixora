'use client';

import {
  Columns3,
  LayoutGrid,
  CalendarRange,
  Folder,
} from 'lucide-react';
import type { ThemePaletteSpec } from '@/lib/studio-types';

export type StudioViewMode = 'masonry' | 'grid' | 'timeline' | 'hierarchy';

interface GalleryFilterHeaderProps {
  filterAlbumPills: string[];
  selectedAlbum: string;
  onSelectAlbum: (alb: string) => void;
  viewMode: StudioViewMode;
  onChangeViewMode: (mode: StudioViewMode) => void;
  palette: ThemePaletteSpec;
  /** Slot untuk baris kedua (search, lokasi, urutan, + album) */
  children?: React.ReactNode;
}

const VIEW_MODE_OPTIONS = [
  ['masonry', Columns3, 'Masonry'],
  ['grid', LayoutGrid, 'Grid'],
  ['timeline', CalendarRange, 'Timeline'],
  ['hierarchy', Folder, 'Album'],
] as const;

export default function GalleryFilterHeader({
  filterAlbumPills,
  selectedAlbum,
  onSelectAlbum,
  viewMode,
  onChangeViewMode,
  palette,
  children,
}: GalleryFilterHeaderProps) {
  return (
    <div
      className={`shrink-0 ${palette.bgCard} rounded-2xl sm:rounded-3xl border ${palette.border} p-2.5 sm:p-4 space-y-2 sm:space-y-3 shadow-sm`}
    >
      {/* Baris 1: Album Pills (scroll horizontal di HP) + Switcher Mode Tampilan */}
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 min-w-0 flex-1">
          {filterAlbumPills.map((alb) => (
            <button
              key={alb}
              type="button"
              onClick={() => onSelectAlbum(alb)}
              className={`px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold whitespace-nowrap transition cursor-pointer touch-manipulation ${
                selectedAlbum === alb
                  ? `${palette.bg} text-white shadow-sm`
                  : `${palette.bgSoft} ${palette.textSecondary} hover:opacity-85`
              }`}
            >
              {alb}
            </button>
          ))}
        </div>

        {/* Di HP: ikon saja agar hemat tempat & tetap 1 baris dengan pills. Di sm+: ikon + label */}
        <div
          className={`${palette.bgSoft} p-1 rounded-xl flex items-center border ${palette.border} shrink-0`}
        >
          {VIEW_MODE_OPTIONS.map(([mode, Icon, label]) => {
            const active = viewMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeViewMode(mode)}
                title={label}
                aria-label={label}
                className={`flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-[10px] sm:text-xs font-semibold transition cursor-pointer touch-manipulation ${
                  active
                    ? `${palette.bg} text-white shadow-sm`
                    : `${palette.textSecondary} hover:opacity-85`
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : palette.text}`} />
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Baris 2 (search, lokasi, urutan, + album) */}
      {children}
    </div>
  );
}