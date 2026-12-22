'use client';

import { Columns3, LayoutGrid, CalendarRange, Folder } from 'lucide-react';
import type { ThemePaletteSpec } from '@/lib/studio-types';
import type { StudioViewMode } from './GalleryFilterHeader';

interface GalleryHeaderTabletProps {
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

export default function GalleryHeaderTablet({
  viewMode,
  onChangeViewMode,
  palette,
  children,
}: GalleryHeaderTabletProps) {
  return (
    <div className="hidden sm:flex lg:hidden flex-col gap-2.5">
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {VIEW_MODE_OPTIONS.map(([mode, Icon, label]) => {
          const active = viewMode === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => onChangeViewMode(mode)}
              aria-pressed={active}
              className={`h-9 px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap border transition cursor-pointer touch-manipulation shrink-0 ${
                active
                  ? `${palette.bg} text-white border-transparent shadow-sm`
                  : `bg-white/15 dark:bg-zinc-950/35 backdrop-blur-2xl backdrop-saturate-150 border-white/25 dark:border-white/15 ${palette.textPrimary}`
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : palette.text}`} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {children && <div className="w-full min-w-0">{children}</div>}
    </div>
  );
}