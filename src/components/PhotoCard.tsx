'use client';

import {
  MapPin, Bookmark, Heart, MessageCircle,
  CheckSquare, Square, Pencil, Trash2
} from 'lucide-react';
import type { Photo } from '@/lib/supabase';
import { NAMA_BULAN, type ThemePaletteSpec } from '@/lib/studio-types';
import { formatCountBadge, formatTanggalIndo } from '@/lib/studio-helpers';

export interface PhotoCardProps {
  photo: Photo;
  manualTitle: string;
  likeCount: number;
  commentCount: number;
  isLikedByUser: boolean;
  palette: ThemePaletteSpec;
  showDate?: boolean;
  isMasonry?: boolean;
  isUniform?: boolean;
  photoFirstMobile?: boolean;
  selectionMode: boolean;
  isSelected: boolean;
  canEdit: boolean;
  onSelect: () => void;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onToggleFav: () => void;
}

export default function PhotoCard({
  photo,
  manualTitle,
  likeCount,
  commentCount,
  isLikedByUser,
  palette,
  showDate = false,
  isMasonry = false,
  isUniform = false,
  photoFirstMobile = false,
  selectionMode,
  isSelected,
  canEdit,
  onSelect,
  onOpen,
  onEdit,
  onDelete,
  onToggleFav,
}: PhotoCardProps) {
  const shortDate = formatTanggalIndo(photo.date, NAMA_BULAN);

  return (
    <article
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/plain', photo.id)}
      onClick={onOpen}
      className={`group ${palette.bgCard} rounded-2xl sm:rounded-3xl border overflow-hidden shadow-xs hover:shadow-xl sm:hover:-translate-y-0.5 transition-[transform,box-shadow] duration-200 cursor-pointer flex flex-col touch-manipulation [-webkit-tap-highlight-color:transparent] ${
        isSelected ? `ring-2 ${palette.ring} border-transparent` : palette.border
      }`}
    >
      <div
        className={`relative ${
          isMasonry ? 'w-full' : isUniform ? 'aspect-[4/3]' : 'aspect-[5/4]'
        } w-full overflow-hidden`}
      >
        <img
          src={photo.url}
          alt={manualTitle || photo.location || 'Foto'}
          loading="lazy"
          decoding="async"
          className={`w-full ${
            isMasonry ? 'h-auto block' : 'h-full object-cover object-[50%_22%]'
          } tone-${photo.tone} group-hover:scale-105 transition-transform duration-500`}
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-black/25 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200" />

        {/* Checkbox pilih */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          aria-label="Pilih Foto"
          title="Pilih Foto"
          className={`absolute top-2 left-2 sm:top-3 sm:left-3 z-10 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/45 backdrop-blur-md border border-white/15 flex items-center justify-center transition-opacity cursor-pointer touch-manipulation ${
            selectionMode || isSelected ? 'opacity-100' : 'opacity-85 sm:opacity-0 sm:group-hover:opacity-100'
          }`}
        >
          {isSelected ? (
            <CheckSquare className={`w-4 h-4 sm:w-5 sm:h-5 ${palette.text} drop-shadow`} />
          ) : (
            <Square className="w-4 h-4 sm:w-5 sm:h-5 text-white drop-shadow" />
          )}
        </button>

        {/* Aksi edit / hapus */}
        {canEdit && (
          <div className="absolute top-2 right-2 sm:top-3 sm:right-3 z-10 flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              aria-label="Edit Momen"
              title="Edit Momen"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/45 backdrop-blur-md border border-white/15 flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer touch-manipulation"
            >
              <Pencil className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${palette.text} drop-shadow`} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              aria-label="Hapus Momen"
              title="Hapus Momen"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/45 backdrop-blur-md border border-white/15 flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer touch-manipulation"
            >
              <Trash2 className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${palette.text} drop-shadow`} />
            </button>
          </div>
        )}

        {/* Badge album & tanggal */}
        <div className="absolute bottom-2 left-2 right-2 sm:bottom-3 sm:left-3 sm:right-3 flex items-center justify-between gap-1.5 pointer-events-none">
          <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-xl bg-black/60 backdrop-blur-md border border-white/15 text-white text-[9px] sm:text-[10px] font-semibold truncate max-w-[65%]">
            {photo.category || 'Album'}
          </span>
          {showDate && (
            <span
              className={`${
                photoFirstMobile ? 'inline-flex sm:hidden' : 'inline-flex'
              } px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-xl bg-black/55 sm:bg-white/85 sm:dark:bg-zinc-900/80 backdrop-blur-md text-white sm:text-zinc-800 sm:dark:text-zinc-100 text-[9px] sm:text-[10px] font-semibold shadow-sm shrink-0`}
            >
              {shortDate}
            </span>
          )}
        </div>
      </div>

      {/* Footer kartu */}
      <div className="px-2.5 py-2 sm:px-4 sm:py-3 flex-1 flex flex-col justify-between gap-1.5 sm:gap-2 bg-transparent min-w-0">
        {manualTitle && (
          <h4
            className={`font-bold text-xs sm:text-base ${palette.textPrimary} line-clamp-1 leading-snug`}
          >
            {manualTitle}
          </h4>
        )}

        {photo.description && (
          <p
            className={`${
              photoFirstMobile ? 'hidden sm:line-clamp-2' : 'line-clamp-1 sm:line-clamp-2'
            } text-xs ${palette.textSecondary} leading-relaxed`}
          >
            {photo.description}
          </p>
        )}

        <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px] text-zinc-400 pt-0.5 min-w-0">
          <span className="flex items-center gap-1 truncate min-w-0">
            {photo.location && (
              <>
                <MapPin className={`w-3 h-3 ${palette.text} shrink-0`} />
                <span className="truncate">{photo.location}</span>
              </>
            )}
          </span>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFav();
              }}
              aria-label="Tag Foto Favorit"
              title="Tag Foto Favorit"
              className="inline-flex items-center justify-center w-6 h-6 sm:w-auto sm:h-auto sm:p-0.5 rounded-lg hover:bg-white/10 cursor-pointer touch-manipulation"
            >
              <Bookmark
                className={`w-3.5 h-3.5 ${
                  photo.favorite ? `fill-current ${palette.text}` : palette.text
                }`}
              />
            </button>

            <span className="inline-flex items-center gap-0.5 sm:gap-1 font-mono text-[10px]">
              <Heart
                className={`w-3 h-3 ${
                  isLikedByUser ? `fill-current ${palette.text}` : palette.text
                }`}
              />
              <span>{formatCountBadge(likeCount)}</span>
            </span>

            <span className="inline-flex items-center gap-0.5 sm:gap-1 font-mono text-[10px]">
              <MessageCircle className={`w-3 h-3 ${palette.text}`} />
              <span>{formatCountBadge(commentCount)}</span>
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}