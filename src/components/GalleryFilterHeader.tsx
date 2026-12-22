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
  /** Sembunyikan header filter saat scroll ke bawah di HP & tablet */
  hiddenOnMobile?: boolean;
  /** Slot untuk baris pencarian, filter album, urutan */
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
  hiddenOnMobile = false,
  children,
}: GalleryFilterHeaderProps) {
  return (
    <div
      className={`shrink-0 ${palette.bgCard} rounded-2xl lg:rounded-3xl border ${palette.border} p-2 sm:p-2.5 lg:p-3.5 space-y-1.5 sm:space-y-2 lg:space-y-2.5 shadow-sm transition-all duration-300 ease-out ${
        hiddenOnMobile
          ? 'opacity-0 -translate-y-4 pointer-events-none lg:opacity-100 lg:translate-y-0 lg:pointer-events-auto'
          : 'opacity-100 translate-y-0'
      }`}
    >
      {/* Baris 1: Desktop menampilkan Album Pills + Switcher */}
      <div className="hidden lg:flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1">
          {filterAlbumPills.map((alb) => (
            <button
              key={alb}
              type="button"
              onClick={() => onSelectAlbum(alb)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer touch-manipulation ${
                selectedAlbum === alb
                  ? `${palette.bg} text-white shadow-sm`
                  : `${palette.bgSoft} ${palette.textSecondary} hover:opacity-85`
              }`}
            >
              {alb}
            </button>
          ))}
        </div>

        <div
          className={`${palette.bgSoft} p-1 rounded-xl flex items-center gap-0.5 border ${palette.border} shrink-0`}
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
                className={`flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer touch-manipulation ${
                  active
                    ? `${palette.bg} text-white shadow-sm`
                    : `${palette.textSecondary} hover:opacity-85`
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : palette.text}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Baris Pencarian & Ikon */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <div className="flex-1 min-w-0">{children}</div>

        {/* Switcher Mode Tampilan khusus HP & Tablet (pembungkus per ikon bergaya glass) */}
        <div className="lg:hidden flex items-center gap-1.5 shrink-0">
          {VIEW_MODE_OPTIONS.map(([mode, Icon, label]) => {
            const active = viewMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeViewMode(mode)}
                title={label}
                aria-label={label}
                className={`h-9 w-9 flex items-center justify-center rounded-xl border transition cursor-pointer touch-manipulation active:scale-95 ${
                  active
                    ? `${palette.bg} text-white border-transparent shadow-sm`
                    : `bg-white/15 dark:bg-zinc-950/35 backdrop-blur-2xl backdrop-saturate-150 border-white/25 dark:border-white/15 shadow-[0_4px_16px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.22)] ${palette.textPrimary} hover:bg-white/25 dark:hover:bg-white/15`
                }`}
              >
                <Icon className={`w-4 h-4 sm:w-3.5 sm:h-3.5 ${active ? 'text-white' : palette.text}`} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}