'use client';

import { LayoutGrid, Calendar, Plus, Search, Settings } from 'lucide-react';
import { THEME_PALETTES, ThemePaletteKey } from '@/lib/studio-types';

type Palette = (typeof THEME_PALETTES)[ThemePaletteKey];

interface MobileBottomNavProps {
  visible: boolean;
  palette: Palette;
  showMobileCalendar: boolean;
  showSettings: boolean;
  onClickGallery: () => void;
  onClickCalendar: () => void;
  onClickUpload: () => void;
  onClickSearch: () => void;
  onClickSettings: () => void;
}

export default function MobileBottomNav({
  visible,
  palette,
  showMobileCalendar,
  showSettings,
  onClickGallery,
  onClickCalendar,
  onClickUpload,
  onClickSearch,
  onClickSettings,
}: MobileBottomNavProps) {
  if (!visible) return null;

  return (
    <nav className="lg:hidden fixed bottom-1.5 left-2 right-2 z-30 pb-[max(0.15rem,env(safe-area-inset-bottom))] pointer-events-none">
      <div className="pointer-events-auto max-w-[340px] mx-auto px-1 py-1 rounded-full bg-zinc-900/70 dark:bg-zinc-900/75 backdrop-blur-2xl border border-white/20 shadow-[0_10px_28px_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.18)] grid grid-cols-5 items-center gap-0.5 text-white">
        <button
          onClick={onClickGallery}
          className={`flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-full text-[9px] font-semibold cursor-pointer touch-manipulation transition ${
            !showMobileCalendar ? 'bg-white/15 text-white' : 'text-zinc-300 hover:text-white'
          }`}
        >
          <LayoutGrid className={`w-4 h-4 ${palette.text}`} />
          <span>Galeri</span>
        </button>

        <button
          onClick={onClickCalendar}
          className={`flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-full text-[9px] font-semibold cursor-pointer touch-manipulation transition ${
            showMobileCalendar ? 'bg-white/15 text-white' : 'text-zinc-300 hover:text-white'
          }`}
        >
          <Calendar className={`w-4 h-4 ${palette.text}`} />
          <span>Kalender</span>
        </button>

        <button
          onClick={onClickUpload}
          aria-label="Upload Momen Baru"
          className="flex flex-col items-center justify-center cursor-pointer touch-manipulation"
        >
          <span className={`w-9 h-9 rounded-full ${palette.bg} text-white shadow-lg flex items-center justify-center ring-2 ring-white/25 transition active:scale-95`}>
            <Plus className="w-4.5 h-4.5 text-white" />
          </span>
        </button>

        <button
          onClick={onClickSearch}
          className="flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-full text-[9px] font-semibold text-zinc-300 hover:text-white cursor-pointer touch-manipulation transition"
        >
          <Search className={`w-4 h-4 ${palette.text}`} />
          <span>Cari</span>
        </button>

        <button
          onClick={onClickSettings}
          className={`flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-full text-[9px] font-semibold cursor-pointer touch-manipulation transition ${
            showSettings ? 'bg-white/15 text-white' : 'text-zinc-300 hover:text-white'
          }`}
        >
          <Settings className={`w-4 h-4 ${palette.text}`} />
          <span>Atur</span>
        </button>
      </div>
    </nav>
  );
}