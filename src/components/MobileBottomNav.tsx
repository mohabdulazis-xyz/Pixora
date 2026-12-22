'use client';

import React, { useEffect, useRef, useState } from 'react';
import { LayoutGrid, Calendar, Plus, Search, Settings } from 'lucide-react';
import { THEME_PALETTES, ThemePaletteKey } from '@/lib/studio-types';

type Palette = (typeof THEME_PALETTES)[ThemePaletteKey];
type NavScrollState = 'normal' | 'shrunk' | 'hidden';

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
  const containerRef = useRef<HTMLDivElement>(null);
  const startXRef = useRef<number | null>(null);
  const hasDraggedRef = useRef(false);

  const lastScrollYRef = useRef(0);
  const downDistanceRef = useRef(0);
  const upDistanceRef = useRef(0);
  const restoreTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navStateRef = useRef<NavScrollState>('normal');

  const [dragging, setDragging] = useState(false);
  const [dragPercent, setDragPercent] = useState<number | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [navState, setNavState] = useState<NavScrollState>('normal');

  const updateNavState = (next: NavScrollState) => {
    if (navStateRef.current !== next) {
      navStateRef.current = next;
      setNavState(next);
    }
  };

  // Deteksi arah & jarak scroll di HP & tablet
  useEffect(() => {
    const getScrollTop = (target: EventTarget | null) => {
      if (target instanceof HTMLElement) {
        return target.scrollTop;
      }
      return window.scrollY || document.documentElement.scrollTop || 0;
    };

    const handleScroll = (e: Event) => {
      const currentY = getScrollTop(e.target);
      const delta = currentY - lastScrollYRef.current;
      lastScrollYRef.current = currentY;

      if (Math.abs(delta) < 2) return;

      if (restoreTimerRef.current) {
        clearTimeout(restoreTimerRef.current);
        restoreTimerRef.current = null;
      }

      // Jika sudah paling atas, selalu normal
      if (currentY <= 12) {
        downDistanceRef.current = 0;
        upDistanceRef.current = 0;
        updateNavState('normal');
        return;
      }

      if (delta > 0) {
        // Sedang scroll ke bawah
        upDistanceRef.current = 0;
        downDistanceRef.current += delta;

        if (downDistanceRef.current > 90) {
          // Lanjut scroll ke bawah -> menghilang
          updateNavState('hidden');
        } else if (downDistanceRef.current > 10) {
          // Mulai scroll ke bawah -> menyusut ke tengah
          updateNavState('shrunk');
        }
      } else {
        // Sedang scroll ke atas
        downDistanceRef.current = 0;
        upDistanceRef.current += Math.abs(delta);

        if (navStateRef.current === 'hidden') {
          // Muncul lagi dari tersembunyi dengan ukuran menyusut ke tengah
          updateNavState('shrunk');
        } else if (upDistanceRef.current > 24) {
          // Lanjut scroll ke atas -> kembali normal
          updateNavState('normal');
        }

        // Saat berhenti scroll setelah muncul, otomatis kembali ke ukuran normal
        restoreTimerRef.current = setTimeout(() => {
          if (navStateRef.current === 'shrunk') {
            updateNavState('normal');
          }
        }, 220);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true, capture: true });
    return () => {
      window.removeEventListener('scroll', handleScroll, { capture: true });
      if (restoreTimerRef.current) clearTimeout(restoreTimerRef.current);
    };
  }, []);

  if (!visible) return null;

  const actions = [
    onClickGallery,
    onClickCalendar,
    onClickUpload,
    onClickSearch,
    onClickSettings,
  ];

  const activeIndex = showSettings ? 4 : showMobileCalendar ? 1 : 0;

  const updatePointer = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const innerPadding = 8; // px-2
    const innerWidth = rect.width - innerPadding * 2;
    const relX = Math.max(0, Math.min(innerWidth, clientX - rect.left - innerPadding));
    const slotWidth = innerWidth / 5;

    const rawIndex = Math.max(0, Math.min(4, Math.floor(relX / slotWidth)));
    const clampedCenter = Math.max(0, Math.min(4, relX / slotWidth - 0.5));

    setHoverIndex(rawIndex);
    setDragPercent(clampedCenter * 100);
    return rawIndex;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    startXRef.current = e.clientX;
    hasDraggedRef.current = false;
    setDragging(true);
    updatePointer(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || startXRef.current === null) return;
    if (Math.abs(e.clientX - startXRef.current) > 8) {
      hasDraggedRef.current = true;
    }
    updatePointer(e.clientX);
  };

  const handlePointerUp = () => {
    if (!dragging) return;
    const targetIdx = hoverIndex;
    const wasDragging = hasDraggedRef.current;

    setDragging(false);
    setDragPercent(null);
    setHoverIndex(null);
    startXRef.current = null;
    hasDraggedRef.current = false;

    if (wasDragging && targetIdx !== null && actions[targetIdx]) {
      actions[targetIdx]();
    }
  };

  const displayPercent = dragPercent !== null ? dragPercent : activeIndex * 100;

  const effectiveState: NavScrollState = dragging ? 'normal' : navState;
  const stateClasses =
    effectiveState === 'hidden'
      ? 'scale-[0.65] opacity-0 translate-y-6 pointer-events-none'
      : effectiveState === 'shrunk'
        ? 'scale-[0.82] opacity-85 translate-y-0 pointer-events-auto'
        : 'scale-100 opacity-100 translate-y-0 pointer-events-auto';

  return (
    <nav className="lg:hidden fixed bottom-4 left-3 right-3 z-30 pb-0 pointer-events-none">
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          setDragging(false);
          setDragPercent(null);
          setHoverIndex(null);
          startXRef.current = null;
          hasDraggedRef.current = false;
        }}
        className={`relative max-w-[340px] sm:max-w-[380px] mx-auto px-2 py-2 rounded-full bg-white/15 dark:bg-zinc-950/35 backdrop-blur-2xl backdrop-saturate-150 border border-white/25 dark:border-white/15 shadow-[0_12px_36px_rgba(0,0,0,0.28),inset_0_1px_1px_rgba(255,255,255,0.28)] grid grid-cols-5 items-center text-white select-none touch-none origin-center transition-all duration-300 ease-out will-change-transform ${stateClasses}`}
      >
        {/* Kapsul Kaca yang Meluncur Halus Mengikuti Jari */}
        <div
          aria-hidden="true"
          style={{
            transform: `translate3d(${displayPercent}%, 0, 0)`,
            transition: dragging
              ? 'opacity 150ms ease'
              : 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease',
          }}
          className="pointer-events-none absolute top-1.5 bottom-1.5 left-2 w-[calc((100%-16px)/5)] rounded-full will-change-transform bg-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_4px_12px_rgba(0,0,0,0.18)]"
        />

        <button
          type="button"
          aria-label="Galeri"
          onClick={onClickGallery}
          className="relative z-10 flex items-center justify-center py-2.5 px-1 cursor-pointer"
        >
          <LayoutGrid className={`w-7 h-7 ${palette.text}`} />
        </button>

        <button
          type="button"
          aria-label="Kalender"
          onClick={onClickCalendar}
          className="relative z-10 flex items-center justify-center py-2.5 px-1 cursor-pointer"
        >
          <Calendar className={`w-7 h-7 ${palette.text}`} />
        </button>

        <button
          type="button"
          aria-label="Upload Momen Baru"
          onClick={onClickUpload}
          className="relative z-10 flex items-center justify-center py-2.5 px-1 cursor-pointer"
        >
          <Plus className={`w-7 h-7 ${palette.text}`} />
        </button>

        <button
          type="button"
          aria-label="Cari"
          onClick={onClickSearch}
          className="relative z-10 flex items-center justify-center py-2.5 px-1 cursor-pointer"
        >
          <Search className={`w-7 h-7 ${palette.text}`} />
        </button>

        <button
          type="button"
          aria-label="Pengaturan"
          onClick={onClickSettings}
          className="relative z-10 flex items-center justify-center py-2.5 px-1 cursor-pointer"
        >
          <Settings className={`w-7 h-7 ${palette.text}`} />
        </button>
      </div>
    </nav>
  );
}