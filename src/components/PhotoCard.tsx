'use client';

import { useEffect, useRef } from 'react';
import { Photo } from '@/lib/supabase';
import { THEME_PALETTES, ThemePaletteKey } from '@/lib/studio-types';
import { CheckSquare, Square, Trash2 } from 'lucide-react';

type Palette = (typeof THEME_PALETTES)[ThemePaletteKey];

interface PhotoCardProps {
  photo: Photo;
  manualTitle?: string;
  likeCount?: number;
  commentCount?: number;
  isLikedByUser?: boolean;
  palette: Palette;
  showDate?: boolean;
  isMasonry?: boolean;
  isUniform?: boolean;
  photoFirstMobile?: boolean;
  selectionMode: boolean;
  isSelected: boolean;
  canEdit: boolean;
  canDelete?: boolean;
  onSelect: () => void;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onToggleFav?: () => void;
}

export default function PhotoCard({
  photo,
  manualTitle = '',
  palette,
  isUniform = false,
  selectionMode,
  isSelected,
  canDelete = true,
  onSelect,
  onOpen,
  onDelete,
}: PhotoCardProps) {
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);
  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);

  const cleanAlt =
    manualTitle && !/^WA_/i.test(manualTitle) && !/^WhatsApp Image/i.test(manualTitle)
      ? manualTitle
      : photo.location || 'Momen Pixora';

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    touchStartPosRef.current = null;
  };

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) return;
    longPressTriggeredRef.current = false;
    touchStartPosRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };

    longPressTimerRef.current = setTimeout(() => {
      longPressTriggeredRef.current = true;
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(25);
      }
      onSelect();
    }, 450);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    if (!touchStartPosRef.current || e.touches.length !== 1) return;
    const dx = Math.abs(e.touches[0].clientX - touchStartPosRef.current.x);
    const dy = Math.abs(e.touches[0].clientY - touchStartPosRef.current.y);
    if (dx > 10 || dy > 10) {
      clearLongPress();
    }
  };

  const handleTouchEnd = () => {
    clearLongPress();
  };

  const handleCardClick = () => {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    onOpen();
  };

  return (
    <article
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/plain', photo.id)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={clearLongPress}
      onContextMenu={(e) => {
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
          e.preventDefault();
        }
      }}
      onClick={handleCardClick}
      className={`group relative overflow-hidden rounded-2xl cursor-pointer border transition-all duration-200 hover:shadow-xl touch-manipulation select-none [-webkit-touch-callout:none] ${
        isSelected ? `ring-2 ${palette.ring} border-transparent scale-[0.98]` : palette.border
      } ${isUniform ? 'aspect-[4/5] sm:aspect-square' : ''}`}
    >
      <img
        src={photo.url}
        alt={cleanAlt}
        loading="lazy"
        decoding="async"
        draggable={false}
        className={`block w-full ${
          isUniform ? 'h-full object-cover object-center' : 'h-auto object-cover'
        } tone-${photo.tone} group-hover:scale-105 transition-transform duration-500`}
      />

      {isSelected && (
        <div className="pointer-events-none absolute inset-0 bg-black/20 transition-opacity" />
      )}

      {/* Tombol Pilih (Desktop selalu ada saat hover/aktif; HP & Tablet pakai tahan lama) */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        title="Pilih Foto"
        className={`absolute top-2.5 left-2.5 z-10 w-8 h-8 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center transition-opacity cursor-pointer ${
          isSelected
            ? 'opacity-100'
            : selectionMode
              ? 'hidden lg:flex lg:opacity-100'
              : 'hidden lg:flex lg:opacity-0 lg:group-hover:opacity-100'
        }`}
      >
        {isSelected ? (
          <CheckSquare className="w-4 h-4 text-white drop-shadow" />
        ) : (
          <Square className="w-4 h-4 text-white drop-shadow" />
        )}
      </button>

      {/* Tombol Hapus (Ikon Edit hanya ada di dalam titik 3 saat preview foto) */}
      {canDelete && (
        <div
          className={`absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5 transition-opacity ${
            selectionMode
              ? 'opacity-0 pointer-events-none'
              : 'opacity-85 sm:opacity-0 sm:group-hover:opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            title="Hapus Momen"
            className="w-8 h-8 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center hover:bg-red-600/80 transition cursor-pointer"
          >
            <Trash2 className="w-4 h-4 text-white drop-shadow" />
          </button>
        </div>
      )}
    </article>
  );
}