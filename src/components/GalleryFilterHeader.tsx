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
      className={`shrink-0 ${palette.bgCard} rounded-2xl lg:rounded-3xl border ${palette.border} p-2 sm:p-2.5 lg:p-3.5 space-y-1.5 sm:space-y-2 lg:space-y-2.5 shadow-sm`}
    >
      {/* Baris 1: Album Pills (scroll horizontal di HP) + Switcher Mode Tampilan */}
      <div className="flex items-center justify-between gap-1.5 sm:gap-2 lg:gap-3">
        <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1">
          {filterAlbumPills.map((alb) => (
            <button
              key={alb}
              type="button"
              onClick={() => onSelectAlbum(alb)}
              className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-semibold whitespace-nowrap transition cursor-pointer touch-manipulation ${
                selectedAlbum === alb
                  ? `${palette.bg} text-white shadow-sm`
                  : `${palette.bgSoft} ${palette.textSecondary} hover:opacity-85`
              }`}
            >
              {alb}
            </button>
          ))}
        </div>

        {/* Di HP & Tablet: ikon saja agar rapat & muat lebih banyak album. Di lg+: ikon + label */}
        <div
          className={`${palette.bgSoft} p-0.5 sm:p-1 rounded-lg sm:rounded-xl flex items-center gap-0.5 border ${palette.border} shrink-0`}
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
                className={`flex items-center justify-center gap-1 px-1.5 sm:px-2 lg:px-2.5 py-1 sm:py-1.5 rounded-md sm:rounded-lg text-[10px] sm:text-xs font-semibold transition cursor-pointer touch-manipulation ${
                  active
                    ? `${palette.bg} text-white shadow-sm`
                    : `${palette.textSecondary} hover:opacity-85`
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : palette.text}`} />
                <span className="hidden lg:inline">{label}</span>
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