'use client';

import { Columns3, LayoutGrid, CalendarRange, Folder } from 'lucide-react';
import type { ThemePaletteSpec } from '@/lib/studio-types';
import type { StudioViewMode } from './GalleryFilterHeader';

interface GalleryHeaderDesktopProps {
  filterAlbumPills: string[];
  selectedAlbum: string;
  onSelectAlbum: (alb: string) => void;
  viewMode: StudioViewMode;
  onChangeViewMode: (mode: StudioViewMode) => void;
  palette: ThemePaletteSpec;
  children?: React.ReactNode;
}

const VIEW_MODE_OPTIONS = [
  ['masonry', Columns3, 'Masonry'],
  ['grid', LayoutGrid, 'Grid'],
  ['timeline', CalendarRange, 'Timeline'],
  ['hierarchy', Folder, 'Album'],
] as const;

export default function GalleryHeaderDesktop({
  filterAlbumPills,
  selectedAlbum,
  onSelectAlbum,
  viewMode,
  onChangeViewMode,
  palette,
  children,
}: GalleryHeaderDesktopProps) {
  return (
    <div className="hidden lg:flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 min-w-0 flex-1">
          {filterAlbumPills.map((alb) => (
            <button
              key={alb}
              type="button"
              onClick={() => onSelectAlbum(alb)}
              aria-pressed={selectedAlbum === alb}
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
                aria-pressed={active}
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

      {children && <div className="w-full min-w-0">{children}</div>}
    </div>
  );
}