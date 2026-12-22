'use client';

import { Columns3, LayoutGrid, CalendarRange, Folder } from 'lucide-react';
import type { ThemePaletteSpec } from '@/lib/studio-types';
import type { StudioViewMode } from './GalleryFilterHeader';

interface GalleryHeaderMobileProps {
  filterAlbumPills: string[];
  allAlbumsCount: number;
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

export default function GalleryHeaderMobile({
  filterAlbumPills,
  allAlbumsCount,
  selectedAlbum,
  onSelectAlbum,
  viewMode,
  onChangeViewMode,
  palette,
  children,
}: GalleryHeaderMobileProps) {
  return (
    <div className="sm:hidden space-y-2">
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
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
              className={`h-9 flex-1 min-w-[44px] flex items-center justify-center rounded-xl border transition cursor-pointer touch-manipulation active:scale-95 ${
                active
                  ? `${palette.bg} text-white border-transparent shadow-sm`
                  : `bg-white/15 dark:bg-zinc-950/35 backdrop-blur-2xl backdrop-saturate-150 border-white/25 dark:border-white/15 shadow-[0_4px_16px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.22)] ${palette.textPrimary}`
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-white' : palette.text}`} />
            </button>
          );
        })}
      </div>

      {children && <div className="w-full min-w-0">{children}</div>}

      <div className="sr-only">
        <select
          value={selectedAlbum}
          onChange={(e) => onSelectAlbum(e.target.value)}
          aria-label="Filter Album Mobile"
        >
          {filterAlbumPills.map((alb) => (
            <option key={alb} value={alb}>
              {alb === 'Semua' ? `Album (${allAlbumsCount})` : alb}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}