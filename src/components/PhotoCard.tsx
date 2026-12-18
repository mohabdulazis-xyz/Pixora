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
  return (
    <article
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/plain', photo.id)}
      onClick={onOpen}
      className={`group ${palette.bgCard} rounded-2xl sm:rounded-3xl border overflow-hidden shadow-xs hover:shadow-xl hover:-translate-y-0.5 transition-[transform,box-shadow] duration-200 cursor-pointer flex flex-col touch-manipulation [-webkit-tap-highlight-color:transparent] ${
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

        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

        <button
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          title="Pilih Foto"
          className={`absolute top-2 left-2 sm:top-3 sm:left-3 z-10 p-1 flex items-center justify-center transition-opacity cursor-pointer ${
            selectionMode || isSelected ? 'opacity-100' : 'opacity-80 sm:opacity-0 sm:group-hover:opacity-100'
          }`}
        >
          {isSelected ? (
            <CheckSquare className={`w-4 h-4 sm:w-5 sm:h-5 ${palette.text} drop-shadow`} />
          ) : (
            <Square className={`w-4 h-4 sm:w-5 sm:h-5 ${palette.text} drop-shadow`} />
          )}
        </button>

        {canEdit && (
          <div className="absolute top-2 right-2 sm:top-3 sm:right-3 z-10 flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              title="Edit Momen"
              className="p-1 flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
            >
              <Pencil className={`w-4 h-4 ${palette.text} drop-shadow`} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              title="Hapus Momen"
              className="p-1 flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
            >
              <Trash2 className={`w-4 h-4 ${palette.text} drop-shadow`} />
            </button>
          </div>
        )}

        <div className="absolute bottom-2 left-2 right-2 sm:bottom-3 sm:left-3 sm:right-3 flex items-center justify-between gap-1 pointer-events-none">
          <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-xl bg-black/55 backdrop-blur-md border border-white/10 text-white text-[9px] sm:text-[10px] font-semibold truncate">
            {photo.category || 'Album'}
          </span>
          {showDate && !photoFirstMobile && (
            <span className="px-2.5 py-1 rounded-xl bg-white/85 dark:bg-zinc-900/75 backdrop-blur-md text-zinc-800 dark:text-zinc-100 text-[10px] font-semibold shadow-sm shrink-0">
              {formatTanggalIndo(photo.date, NAMA_BULAN)}
            </span>
          )}
        </div>
      </div>

      <div className={`${photoFirstMobile ? 'hidden sm:flex' : 'flex'} px-3.5 py-2.5 sm:px-4 sm:py-3 flex-1 flex-col justify-between bg-transparent`}>
        {(manualTitle || photo.description) && (
          <div className="mb-2">
            {manualTitle && (
              <h4 className={`font-bold text-sm sm:text-base ${palette.textPrimary} line-clamp-1`}>
                {manualTitle}
              </h4>
            )}
            {photo.description && (
              <p className={`text-xs ${palette.textSecondary} line-clamp-2 leading-relaxed ${manualTitle ? 'mt-1' : ''}`}>
                {photo.description}
              </p>
            )}
          </div>
        )}
        <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
          <span className="flex items-center gap-1 truncate min-w-0">
            <MapPin className={`w-3 h-3 ${palette.text} shrink-0`} />
            <span className="truncate">{photo.location}</span>
          </span>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFav();
              }}
              title="Tag Foto Favorit"
              className="inline-flex items-center p-0.5 cursor-pointer"
            >
              <Bookmark className={`w-3.5 h-3.5 ${photo.favorite ? `fill-current ${palette.text}` : palette.text}`} />
            </button>
            <span className="inline-flex items-center gap-1 font-mono text-[10px]">
              <Heart className={`w-3 h-3 ${isLikedByUser ? `fill-current ${palette.text}` : palette.text}`} />
              <span>{formatCountBadge(likeCount)}</span>
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[10px]">
              <MessageCircle className={`w-3 h-3 ${palette.text}`} />
              <span>{formatCountBadge(commentCount)}</span>
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}