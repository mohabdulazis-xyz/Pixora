'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Photo, Profile } from '@/lib/supabase';
import {
  EMOTE_OPTIONS,
  EmoteOption,
  PhotoCommentItem,
  THEME_PALETTES,
  ThemePaletteKey,
  UserPhotoReaction,
} from '@/lib/studio-types';
import {
  formatCountBadge,
  formatTanggalIndo,
  formatTanggalLengkap,
  getManualPhotoTitle,
  getPhotoFileName,
} from '@/lib/studio-helpers';
import {
  X,
  ChevronLeft,
  ChevronRight,
  MapPin,
  ThumbsUp,
  MessageCircle,
  Forward,
  Bookmark,
  ExternalLink,
  Copy,
  Download,
  Loader2,
  Pencil,
  Trash2,
  MoreHorizontal,
  Send,
} from 'lucide-react';

type Palette = (typeof THEME_PALETTES)[ThemePaletteKey];

export type StudioCommentItem = PhotoCommentItem & {
  userId?: string;
};

interface PhotoPreviewModalProps {
  carouselIndex: number | null;
  filteredPhotos: Photo[];
  activeCarouselPhoto: Photo | null;
  driveFileNames: Record<string, string>;
  palette: Palette;
  profile: Profile;
  canDelete?: boolean;
  downloadingId: string | null;
  photoEmoteCounts: Record<string, Record<string, number>>;
  userReactions: Record<string, UserPhotoReaction>;
  photoComments: Record<string, StudioCommentItem[]>;
  activeCommentPhotoId: string | null;
  setActiveCommentPhotoId: React.Dispatch<React.SetStateAction<string | null>>;
  manuallyClosedCommentPhotoIdRef: React.MutableRefObject<string | null>;
  activeEmotePickerId: string | null;
  setActiveEmotePickerId: React.Dispatch<React.SetStateAction<string | null>>;
  activeShareMenuId: string | null;
  setActiveShareMenuId: React.Dispatch<React.SetStateAction<string | null>>;
  showMoreActionsMenu: boolean;
  setShowMoreActionsMenu: React.Dispatch<React.SetStateAction<boolean>>;
  commentInput: string;
  setCommentInput: (val: string) => void;
  editingCommentId: string | null;
  setEditingCommentId: (id: string | null) => void;
  editingCommentText: string;
  setEditingCommentText: (val: string) => void;
  carouselZoom: number;
  setCarouselZoom: React.Dispatch<React.SetStateAction<number>>;
  carouselPan: { x: number; y: number };
  setCarouselPan: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
  getReactionKeyForUser: (photoId: string) => string;
  getPhotoLikeCount: (photoOrId: Photo | string) => number;
  canModify: (photo: Photo) => boolean;
  onClose: () => void;
  onNavigate: (nextIdx: number) => void;
  onSelectEmote: (photo: Photo, emote: EmoteOption) => void;
  onQuickLikeClick: (photo: Photo) => void;
  onShareToSocial: (
    platform: 'whatsapp' | 'threads' | 'facebook' | 'instagram' | 'native' | 'copy',
    photo: Photo
  ) => void;
  onToggleFavorite?: (photo: Photo) => void;
  onDownloadPhoto: (photo: Photo) => void;
  onEditPhoto: (photo: Photo) => void;
  onDeletePhoto: (photo: Photo) => void;
  onAddComment: (photo: Photo, e: React.FormEvent) => void;
  onStartEditComment: (comment: StudioCommentItem) => void;
  onSaveEditComment: (photo: Photo, commentId: string, e: React.FormEvent) => void;
  onDeleteComment: (photo: Photo, commentId: string) => void;
}

export default function PhotoPreviewModal({
  carouselIndex,
  filteredPhotos,
  activeCarouselPhoto,
  driveFileNames,
  palette,
  profile,
  canDelete,
  downloadingId,
  photoEmoteCounts,
  userReactions,
  photoComments,
  activeCommentPhotoId,
  setActiveCommentPhotoId,
  manuallyClosedCommentPhotoIdRef,
  activeEmotePickerId,
  setActiveEmotePickerId,
  activeShareMenuId,
  setActiveShareMenuId,
  showMoreActionsMenu,
  setShowMoreActionsMenu,
  commentInput,
  setCommentInput,
  editingCommentId,
  setEditingCommentId,
  editingCommentText,
  setEditingCommentText,
  carouselZoom,
  setCarouselZoom,
  carouselPan,
  setCarouselPan,
  getReactionKeyForUser,
  getPhotoLikeCount,
  canModify,
  onClose,
  onNavigate,
  onSelectEmote,
  onQuickLikeClick,
  onShareToSocial,
  onToggleFavorite,
  onDownloadPhoto,
  onEditPhoto,
  onDeletePhoto,
  onAddComment,
  onStartEditComment,
  onSaveEditComment,
  onDeleteComment,
}: PhotoPreviewModalProps) {
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  const dragStartRef = useRef({ x: 0, y: 0 });
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);
  const lastTapRef = useRef<number>(0);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);
  const emoteHoverCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;

    const updateOffset = () => {
      const offset = Math.max(0, window.innerHeight - (vv.height + vv.offsetTop));
      setKeyboardOffset(offset < 40 ? 0 : offset);
    };

    updateOffset();
    vv.addEventListener('resize', updateOffset);
    vv.addEventListener('scroll', updateOffset);
    return () => {
      vv.removeEventListener('resize', updateOffset);
      vv.removeEventListener('scroll', updateOffset);
    };
  }, []);

  if (carouselIndex === null || !activeCarouselPhoto) return null;

  const allowDelete =
    canDelete !== undefined
      ? canDelete
      : profile.role === 'admin' || Boolean(profile.can_delete);

  const activeCommentList = photoComments[activeCarouselPhoto.id] || [];
  const isCommentFormOpen = activeCommentPhotoId === activeCarouselPhoto.id;

  const rawFileName = getPhotoFileName(activeCarouselPhoto, driveFileNames) || '';
  const shortFileName =
    rawFileName.length > 10 ? `${rawFileName.slice(0, 7)}...` : rawFileName;

  const closeCommentSheetOnly = () => {
    manuallyClosedCommentPhotoIdRef.current = activeCarouselPhoto.id;
    setActiveCommentPhotoId(null);
    setEditingCommentId(null);
    setEditingCommentText('');
    setKeyboardOffset(0);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const handleInputBlur = () => {
    setTimeout(() => {
      if (typeof window !== 'undefined' && window.visualViewport) {
        const vv = window.visualViewport;
        const offset = Math.max(0, window.innerHeight - (vv.height + vv.offsetTop));
        setKeyboardOffset(offset < 40 ? 0 : offset);
      } else {
        setKeyboardOffset(0);
      }
    }, 80);
  };

  const handleBackdropClick = () => {
    if (isCommentFormOpen) {
      closeCommentSheetOnly();
      return;
    }
    onClose();
  };

  const handlePhotoFrameClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (isCommentFormOpen) {
      closeCommentSheetOnly();
    }
  };

  const handleLikePointerDown = (photoId: string) => {
    longPressTriggeredRef.current = false;
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      longPressTriggeredRef.current = true;
      setActiveShareMenuId(null);
      setShowMoreActionsMenu(false);
      setActiveEmotePickerId(photoId);
    }, 420);
  };

  const handleLikePointerUpOrLeave = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleCarouselWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();

    const step = 0.25;
    setCarouselZoom((prev) => {
      const next = e.deltaY < 0 ? prev + step : prev - step;
      const clamped = Math.min(4, Math.max(1, Number(next.toFixed(2))));
      if (clamped === 1) setCarouselPan({ x: 0, y: 0 });
      return clamped;
    });
  };

  const handlePhotoMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (carouselZoom <= 1 || e.button !== 0) return;
    e.preventDefault();
    setIsDraggingPhoto(true);
    dragStartRef.current = {
      x: e.clientX - carouselPan.x,
      y: e.clientY - carouselPan.y,
    };
  };

  const handlePhotoMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingPhoto || carouselZoom <= 1) return;
    setCarouselPan({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    });
  };

  const handlePhotoMouseUp = () => {
    setIsDraggingPhoto(false);
  };

  const handleCarouselTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      pinchStartDistRef.current = dist;
      pinchStartZoomRef.current = carouselZoom;
      touchStartX.current = null;
      touchStartY.current = null;
      return;
    }

    if (e.touches.length === 1) {
      const nowTs = Date.now();
      if (nowTs - lastTapRef.current < 280) {
        setCarouselZoom((prev) => {
          const next = prev > 1.2 ? 1 : 2;
          if (next === 1) setCarouselPan({ x: 0, y: 0 });
          return next;
        });
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = nowTs;

      if (carouselZoom > 1) return;
      touchStartX.current = e.touches[0].clientX;
      touchStartY.current = e.touches[0].clientY;
    }
  };

  const handleCarouselTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartDistRef.current !== null) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const scale = dist / pinchStartDistRef.current;
      const nextZoom = Math.min(4, Math.max(1, Number((pinchStartZoomRef.current * scale).toFixed(2))));
      setCarouselZoom(nextZoom);
      if (nextZoom === 1) setCarouselPan({ x: 0, y: 0 });
    }
  };

  const handleCarouselTouchEnd = (e: React.TouchEvent) => {
    if (pinchStartDistRef.current !== null && e.touches.length < 2) {
      pinchStartDistRef.current = null;
      return;
    }

    if (
      carouselZoom > 1 ||
      touchStartX.current === null ||
      touchStartY.current === null ||
      filteredPhotos.length <= 1
    ) {
      touchStartX.current = null;
      touchStartY.current = null;
      return;
    }

    const diffX = touchStartX.current - e.changedTouches[0].clientX;
    const diffY = touchStartY.current - e.changedTouches[0].clientY;

    if (Math.abs(diffX) > 45 && Math.abs(diffX) > Math.abs(diffY) * 1.2) {
      const nextIdx =
        diffX > 0
          ? (carouselIndex + 1) % filteredPhotos.length
          : (carouselIndex - 1 + filteredPhotos.length) % filteredPhotos.length;
      onNavigate(nextIdx);
    }

    touchStartX.current = null;
    touchStartY.current = null;
  };

  const renderActionDock = (photo: Photo) => {
    const emoteMap = photoEmoteCounts[photo.id] || {};
    const likeDisplay = getPhotoLikeCount(photo);
    const userReact = userReactions[getReactionKeyForUser(photo.id)];
    const isLikedByUser = Boolean(userReact);
    const commentsList = photoComments[photo.id] || [];
    const hasComments = commentsList.length > 0;
    const isCommentOpen = activeCommentPhotoId === photo.id;
    const isEmoteOpen = activeEmotePickerId === photo.id;
    const isShareOpen = activeShareMenuId === photo.id;
    const isFavorite = Boolean(photo.favorite);
    const selectedEmoteObj = EMOTE_OPTIONS.find((em) => em.key === userReact?.emoteKey);
    const editable = canModify(photo);

    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-30 flex flex-col items-center gap-2 sm:gap-2.5 shrink-0"
      >
        {/* LIKE & EMOTE */}
        <div
          className="relative flex flex-col items-center"
          onMouseEnter={() => {
            if (emoteHoverCloseTimerRef.current) clearTimeout(emoteHoverCloseTimerRef.current);
            setActiveShareMenuId(null);
            setShowMoreActionsMenu(false);
            setActiveEmotePickerId(photo.id);
          }}
          onMouseLeave={() => {
            emoteHoverCloseTimerRef.current = setTimeout(() => {
              setActiveEmotePickerId((curr) => (curr === photo.id ? null : curr));
            }, 240);
          }}
        >
          {isEmoteOpen && (
            <div className="absolute right-full mr-2 bottom-0 z-50 grid grid-cols-3 lg:flex items-center gap-1 p-1.5 sm:p-2 rounded-2xl bg-zinc-900/90 lg:bg-zinc-900/60 backdrop-blur-2xl border border-white/20 shadow-[0_12px_32px_rgba(0,0,0,0.5)] w-max max-w-[72vw] animate-modal">
              {EMOTE_OPTIONS.map((emo) => {
                const count = emoteMap[emo.key] || 0;
                const isCurrentChoice = userReact?.emoteKey === emo.key;
                return (
                  <button
                    key={emo.key}
                    type="button"
                    onClick={() => onSelectEmote(photo, emo)}
                    title={emo.label}
                    className={`group/emo relative flex flex-col items-center px-2 py-1.5 rounded-xl hover:bg-white/15 active:scale-110 transition cursor-pointer ${
                      isCurrentChoice ? 'bg-white/15 ring-1 ring-white/20' : ''
                    }`}
                  >
                    <span className="text-lg leading-none">{emo.emoji}</span>
                    <span className="text-[9px] font-semibold text-zinc-200 mt-1 leading-none whitespace-nowrap">
                      {emo.label}
                    </span>
                    {count > 0 && (
                      <span className="text-[8px] font-mono text-zinc-400 mt-0.5 leading-none">
                        {formatCountBadge(count)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              if (longPressTriggeredRef.current) {
                longPressTriggeredRef.current = false;
                return;
              }
              onQuickLikeClick(photo);
            }}
            onPointerDown={() => handleLikePointerDown(photo.id)}
            onPointerUp={handleLikePointerUpOrLeave}
            onPointerCancel={handleLikePointerUpOrLeave}
            onContextMenu={(e) => {
              e.preventDefault();
              setActiveShareMenuId(null);
              setShowMoreActionsMenu(false);
              setActiveEmotePickerId((prev) => (prev === photo.id ? null : photo.id));
            }}
            title="Like (1 like per pengguna, tahan untuk emote, klik 2x untuk batal)"
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-black/35 sm:bg-transparent backdrop-blur-md sm:backdrop-blur-none flex items-center justify-center hover:scale-110 active:scale-95 transition cursor-pointer"
          >
            {selectedEmoteObj && isLikedByUser && selectedEmoteObj.key !== 'like' ? (
              <span className="text-lg leading-none drop-shadow">{selectedEmoteObj.emoji}</span>
            ) : (
              <ThumbsUp
                strokeWidth={2.2}
                className={`w-5 h-5 drop-shadow transition-colors ${
                  isLikedByUser ? `fill-current ${palette.text}` : 'text-white'
                }`}
              />
            )}
          </button>
          <span
            className={`text-[11px] font-mono font-bold leading-none -mt-0.5 drop-shadow transition-colors ${
              isLikedByUser ? palette.text : 'text-white'
            }`}
          >
            {formatCountBadge(likeDisplay)}
          </span>
        </div>

        {/* KOMENTAR */}
        <div className="flex flex-col items-center">
          <button
            type="button"
            onClick={() => {
              setActiveEmotePickerId(null);
              setActiveShareMenuId(null);
              setShowMoreActionsMenu(false);
              setEditingCommentId(null);
              setEditingCommentText('');
              setKeyboardOffset(0);
              setActiveCommentPhotoId((prev) => {
                if (prev === photo.id) {
                  manuallyClosedCommentPhotoIdRef.current = photo.id;
                  return null;
                }
                manuallyClosedCommentPhotoIdRef.current = null;
                return photo.id;
              });
            }}
            title={hasComments ? `${commentsList.length} Komentar` : 'Komentar'}
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-black/35 sm:bg-transparent backdrop-blur-md sm:backdrop-blur-none flex items-center justify-center hover:scale-110 active:scale-95 transition cursor-pointer"
          >
            <MessageCircle
              strokeWidth={2.2}
              className={`w-5 h-5 drop-shadow transition-colors ${
                isCommentOpen ? 'text-sky-400 fill-sky-400/20' : 'text-white'
              }`}
            />
          </button>
          <span
            className={`text-[11px] font-mono font-bold leading-none mt-0.5 drop-shadow transition-colors ${
              isCommentOpen ? 'text-sky-400' : 'text-white'
            }`}
          >
            {formatCountBadge(commentsList.length)}
          </span>
        </div>

        {/* SHARE */}
        <div className="relative flex flex-col items-center">
          {isShareOpen && (
            <div className="absolute right-full mr-2 bottom-0 z-50 w-[min(13.5rem,72vw)] rounded-2xl bg-zinc-900/90 lg:bg-zinc-900/60 backdrop-blur-2xl border border-white/20 p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.5)] space-y-0.5 animate-modal">
              <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                Bagikan ke
              </div>

              <button
                type="button"
                onClick={() => onShareToSocial('facebook', photo)}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-zinc-100 hover:bg-white/10 transition cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <svg viewBox="0 0 24 24" className="w-4 h-4 fill-[#1877F2] shrink-0" aria-hidden="true">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                  <span>Facebook</span>
                </span>
                <ExternalLink className={`w-3.5 h-3.5 ${palette.text}`} />
              </button>

              <button
                type="button"
                onClick={() => onShareToSocial('instagram', photo)}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-zinc-100 hover:bg-white/10 transition cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <svg viewBox="0 0 24 24" className="w-4 h-4 fill-[#E4405F] shrink-0" aria-hidden="true">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                  </svg>
                  <span>Instagram</span>
                </span>
                <ExternalLink className={`w-3.5 h-3.5 ${palette.text}`} />
              </button>

              <button
                type="button"
                onClick={() => onShareToSocial('threads', photo)}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-zinc-100 hover:bg-white/10 transition cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <svg viewBox="0 0 24 24" className="w-4 h-4 fill-white shrink-0" aria-hidden="true">
                    <path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32l-1.757-1.18c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z" />
                  </svg>
                  <span>Threads</span>
                </span>
                <ExternalLink className={`w-3.5 h-3.5 ${palette.text}`} />
              </button>

              <button
                type="button"
                onClick={() => onShareToSocial('whatsapp', photo)}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-zinc-100 hover:bg-white/10 transition cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <svg viewBox="0 0 24 24" className="w-4 h-4 fill-[#25D366] shrink-0" aria-hidden="true">
                    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.01c-.24.68-1.42 1.31-1.95 1.38-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.38-.14-.19-1.18-1.57-1.18-3 0-1.43.75-2.13 1.01-2.42.26-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2.01.89 2.15.07.15.12.32.02.51-.1.19-.15.32-.29.48-.15.17-.3.38-.43.51-.15.14-.3.3-.13.59.17.29.75 1.24 1.62 2.01 1.11.99 2.05 1.3 2.34 1.44.29.15.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38z" />
                  </svg>
                  <span>WhatsApp</span>
                </span>
                <ExternalLink className={`w-3.5 h-3.5 ${palette.text}`} />
              </button>

              <div className="pt-1 mt-1 border-t border-white/10 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onShareToSocial('copy', photo)}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-semibold bg-white/5 hover:bg-white/15 text-zinc-200 transition cursor-pointer"
                >
                  <Copy className={`w-3 h-3 ${palette.text}`} />
                  <span>Salin</span>
                </button>
                {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                  <button
                    type="button"
                    onClick={() => onShareToSocial('native', photo)}
                    className="flex-1 py-1.5 rounded-xl text-[11px] font-semibold bg-white/5 hover:bg-white/15 text-zinc-200 transition cursor-pointer"
                  >
                    Lainnya
                  </button>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setActiveEmotePickerId(null);
              setShowMoreActionsMenu(false);
              setActiveShareMenuId((prev) => (prev === photo.id ? null : photo.id));
            }}
            title="Bagikan Foto"
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-black/35 sm:bg-transparent backdrop-blur-md sm:backdrop-blur-none flex items-center justify-center hover:scale-110 active:scale-95 transition cursor-pointer"
          >
            <Forward
              strokeWidth={2.2}
              className={`w-5 h-5 drop-shadow transition-colors ${
                isShareOpen ? palette.text : 'text-white'
              }`}
            />
          </button>
        </div>

        {/* BOOKMARK / FAVORIT */}
        {onToggleFavorite && (
          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={() => {
                setActiveEmotePickerId(null);
                setActiveShareMenuId(null);
                setShowMoreActionsMenu(false);
                onToggleFavorite(photo);
              }}
              title={isFavorite ? 'Hapus dari Favorit' : 'Tandai sebagai Favorit'}
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-black/35 sm:bg-transparent backdrop-blur-md sm:backdrop-blur-none flex items-center justify-center hover:scale-110 active:scale-95 transition cursor-pointer"
            >
              <Bookmark
                strokeWidth={2.2}
                className={`w-5 h-5 drop-shadow transition-colors ${
                  isFavorite ? `fill-current ${palette.text}` : 'text-white'
                }`}
              />
            </button>
          </div>
        )}

        {/* TITIK 3 / OPSI LAINNYA */}
        <div className="relative flex flex-col items-center">
          {showMoreActionsMenu && (
            <div className="absolute right-full mr-2 bottom-0 z-50 w-[min(11rem,68vw)] rounded-2xl bg-zinc-900/90 lg:bg-zinc-900/60 backdrop-blur-2xl border border-white/20 p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.5)] space-y-0.5 animate-modal">
              <button
                type="button"
                disabled={downloadingId === photo.id}
                onClick={() => {
                  setShowMoreActionsMenu(false);
                  onDownloadPhoto(photo);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-100 hover:bg-white/10 transition cursor-pointer disabled:opacity-50"
              >
                {downloadingId === photo.id ? (
                  <Loader2 className={`w-4 h-4 animate-spin ${palette.text}`} />
                ) : (
                  <Download className={`w-4 h-4 ${palette.text}`} />
                )}
                <span>Download</span>
              </button>

              {editable && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreActionsMenu(false);
                    onClose();
                    onEditPhoto(photo);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-100 hover:bg-white/10 transition cursor-pointer"
                >
                  <Pencil className={`w-4 h-4 ${palette.text}`} />
                  <span>Edit</span>
                </button>
              )}

              {allowDelete && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreActionsMenu(false);
                    onDeletePhoto(photo);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-100 hover:bg-white/10 transition cursor-pointer"
                >
                  <Trash2 className={`w-4 h-4 ${palette.text}`} />
                  <span>Hapus</span>
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setActiveEmotePickerId(null);
              setActiveShareMenuId(null);
              setShowMoreActionsMenu((prev) => !prev);
            }}
            title="Opsi Lainnya"
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-black/35 sm:bg-transparent backdrop-blur-md sm:backdrop-blur-none flex items-center justify-center hover:scale-110 active:scale-95 transition cursor-pointer"
          >
            <MoreHorizontal
              strokeWidth={2.2}
              className={`w-5 h-5 drop-shadow transition-colors ${
                showMoreActionsMenu ? palette.text : 'text-white'
              }`}
            />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[80] h-[100dvh] w-screen bg-black/55 backdrop-blur-xl flex items-center justify-center p-0 lg:p-4 overflow-hidden"
      onClick={handleBackdropClick}
    >
      {/* Ambient Blur Glass Layer */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden will-change-transform">
        <img
          src={activeCarouselPhoto.url}
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover scale-110 blur-[10px] lg:blur-[14px] opacity-100 saturate-125 transition-all duration-500"
        />
        <div
          className={`absolute -top-24 left-1/2 -translate-x-1/2 w-[420px] h-[240px] rounded-full ${palette.glow} blur-[110px] opacity-70`}
        />
        <div className="absolute inset-0 bg-black/20" />
      </div>

      {/* Top Bar */}
      <div className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-3 right-3 sm:top-4 sm:left-4 sm:right-4 z-30 flex items-start justify-between gap-2 pointer-events-none">
        {/* Kiri Atas HP & Tablet: Nama File (maks 10 karakter), Tanggal, Lokasi */}
        <div className="flex flex-col items-start gap-1.5 min-w-0 max-w-[75vw] lg:max-w-none">
          <div className="lg:hidden pointer-events-none text-white space-y-0.5">
            <p className="font-mono font-bold text-xs sm:text-sm tracking-tight truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
              {shortFileName || 'Tanpa Nama'}
            </p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-zinc-100/95 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
              <span className="shrink-0">{formatTanggalIndo(activeCarouselPhoto.date)}</span>
              {activeCarouselPhoto.location && (
                <>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1 truncate min-w-0">
                    <MapPin className={`w-3 h-3 shrink-0 ${palette.text}`} />
                    <span className="truncate">{activeCarouselPhoto.location}</span>
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Reset Zoom (Desktop & Mobile) */}
          {carouselZoom > 1 && (
            <button
              type="button"
              onClick={() => {
                setCarouselZoom(1);
                setCarouselPan({ x: 0, y: 0 });
              }}
              className="pointer-events-auto px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 hover:bg-white/25 text-white text-[11px] font-mono cursor-pointer transition"
            >
              {Math.round(carouselZoom * 100)}% • Reset
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="pointer-events-auto p-2.5 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 text-white hover:bg-black/80 cursor-pointer shrink-0"
          title="Tutup"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigasi Prev / Next (Hanya Desktop; HP & Tablet pakai gestur swipe) */}
      {filteredPhotos.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNavigate((carouselIndex - 1 + filteredPhotos.length) % filteredPhotos.length);
            }}
            className="hidden lg:flex fixed left-5 top-1/2 -translate-y-1/2 z-30 p-2.5 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 text-white hover:bg-black/80 cursor-pointer items-center justify-center"
            title="Foto Sebelumnya"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNavigate((carouselIndex + 1) % filteredPhotos.length);
            }}
            className="hidden lg:flex fixed right-5 top-1/2 -translate-y-1/2 z-30 p-2.5 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 text-white hover:bg-black/80 cursor-pointer items-center justify-center"
            title="Foto Berikutnya"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </>
      )}

      {/* Wadah Bersama: Frame Foto + Bottom Sheet Komentar (HP & Tablet) / Side Panel (Desktop) */}
      <div
        className="relative z-10 flex flex-col lg:flex-row items-stretch justify-center w-full h-full lg:w-auto lg:h-auto max-w-none lg:max-w-[96vw] max-h-[100dvh] lg:max-h-[94dvh] rounded-none lg:rounded-2xl overflow-hidden shadow-none lg:shadow-[0_24px_80px_rgba(0,0,0,0.65)] ring-0 lg:ring-1 lg:ring-white/15"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Frame Foto */}
        <div
          className="relative flex-1 lg:flex-initial flex items-center justify-center bg-black/25 lg:bg-black/30 select-none overflow-hidden min-w-0 min-h-0"
          onClick={handlePhotoFrameClick}
          onWheel={handleCarouselWheel}
          onMouseDown={handlePhotoMouseDown}
          onMouseMove={handlePhotoMouseMove}
          onMouseUp={handlePhotoMouseUp}
          onMouseLeave={handlePhotoMouseUp}
          onTouchStart={handleCarouselTouchStart}
          onTouchMove={handleCarouselTouchMove}
          onTouchEnd={handleCarouselTouchEnd}
        >
          <img
            src={activeCarouselPhoto.url}
            alt={getManualPhotoTitle(activeCarouselPhoto, driveFileNames) || 'Foto'}
            draggable={false}
            style={{
              transform: `translate(${carouselPan.x}px, ${carouselPan.y}px) scale(${carouselZoom})`,
            }}
            className={`w-full h-full lg:w-auto lg:h-auto max-w-full ${
              isCommentFormOpen
                ? 'max-h-[100dvh] lg:max-h-[94dvh] lg:max-w-[68vw]'
                : 'max-h-[100dvh] lg:max-h-[94dvh] lg:max-w-[94vw]'
            } object-contain transition-transform duration-150 tone-${activeCarouselPhoto.tone} ${
              carouselZoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
            }`}
          />

          {/* Info di dalam frame foto (Hanya Desktop; HP & Tablet sudah dipindah ke kiri atas) */}
          {!isCommentFormOpen && carouselZoom <= 1.15 && (
            <div className="hidden lg:block pointer-events-none absolute left-4 right-16 bottom-4 z-20 text-white space-y-0.5">
              <p className="font-mono font-bold text-xs sm:text-sm tracking-tight truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                {shortFileName || 'Tanpa Nama'}
              </p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-zinc-100/95 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                <span className="shrink-0">{formatTanggalIndo(activeCarouselPhoto.date)}</span>
                {activeCarouselPhoto.location && (
                  <>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1 truncate min-w-0">
                      <MapPin className={`w-3 h-3 shrink-0 ${palette.text}`} />
                      <span className="truncate">{activeCarouselPhoto.location}</span>
                    </span>
                  </>
                )}
              </div>
            </div>
          )}

          <div
            className={`absolute right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] lg:bottom-3 z-20 scale-90 sm:scale-100 origin-bottom-right transition-opacity duration-150 ${
              carouselZoom > 1.15 ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            {renderActionDock(activeCarouselPhoto)}
          </div>
        </div>

        {/* Kolom Komentar */}
        {isCommentFormOpen && (
          <aside
            style={
              keyboardOffset > 0
                ? {
                    bottom: `${keyboardOffset}px`,
                    maxHeight: `calc(100dvh - ${keyboardOffset}px - 12px)`,
                  }
                : { bottom: '0px' }
            }
            className={`fixed inset-x-0 z-40 lg:static lg:z-auto w-full lg:w-[350px] shrink-0 bg-zinc-900/90 lg:bg-zinc-900/50 backdrop-blur-2xl border-t lg:border-t-0 lg:border-l border-white/15 rounded-t-3xl lg:rounded-none shadow-[0_-12px_40px_rgba(0,0,0,0.55)] lg:shadow-none text-white flex flex-col self-stretch min-h-0 max-h-[55dvh] sm:max-h-[50dvh] lg:max-h-[94dvh] ${
              keyboardOffset > 0 ? 'pb-0' : 'pb-[env(safe-area-inset-bottom)]'
            } lg:pb-0 transition-[bottom] duration-150 ease-out animate-modal`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="lg:hidden flex justify-center pt-2.5 pb-1 shrink-0">
              <div className="w-10 h-1 rounded-full bg-white/25" />
            </div>

            <div className="px-4 py-3 border-b border-white/10 flex items-start justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 shrink-0 text-sky-400" />
                  <h3 className="font-editorial font-bold text-sm text-white truncate">
                    Komentar
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white/10 text-zinc-200">
                    {activeCommentList.length}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-300/80 truncate mt-1">
                  {formatTanggalLengkap(activeCarouselPhoto.date)}
                </p>
              </div>

              <div className="flex flex-col items-end gap-1 shrink-0 max-w-[160px]">
                <span className="text-[10px] font-mono text-zinc-200">
                  {shortFileName || 'Tanpa Nama'}
                </span>
                {activeCarouselPhoto.location && (
                  <p className="text-[10px] text-zinc-200/85 flex items-center gap-1 truncate max-w-full">
                    <MapPin className="w-3 h-3 text-zinc-300 shrink-0" />
                    <span className="truncate">{activeCarouselPhoto.location}</span>
                  </p>
                )}
              </div>
            </div>

            {activeCarouselPhoto.description && (
              <div className="px-4 py-2 border-b border-white/10 shrink-0">
                <p className="text-xs text-zinc-200/85 leading-relaxed line-clamp-2 whitespace-pre-line">
                  {activeCarouselPhoto.description}
                </p>
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-2.5">
              {activeCommentList.length === 0 ? (
                <div className="h-full min-h-[96px] flex flex-col items-center justify-center text-center py-4">
                  <MessageCircle className="w-5 h-5 text-zinc-400/80 mb-1.5" />
                  <p className="text-xs text-zinc-200 font-medium">Belum ada komentar</p>
                  <p className="text-[11px] text-zinc-300/75 mt-0.5">
                    Tulis catatan pertama untuk momen ini.
                  </p>
                </div>
              ) : (
                activeCommentList.map((c) => {
                  const isEditing = editingCommentId === c.id;
                  const canEditComment = c.userId === profile.id;
                  const canDeleteComment = c.userId === profile.id || profile.role === 'admin';

                  return (
                    <div
                      key={c.id}
                      className="group p-2.5 rounded-2xl bg-white/[0.06] border border-white/10 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white truncate">{c.author}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] font-mono text-zinc-300/75">
                            {c.createdAt}
                          </span>
                          {!isEditing && (canEditComment || canDeleteComment) && (
                            <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                              {canEditComment && (
                                <button
                                  type="button"
                                  onClick={() => onStartEditComment(c)}
                                  title="Edit komentar"
                                  className="p-1 rounded-lg hover:bg-white/15 text-zinc-300 hover:text-white transition cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              )}
                              {canDeleteComment && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteComment(activeCarouselPhoto, c.id)}
                                  title="Hapus komentar"
                                  className="p-1 rounded-lg hover:bg-red-500/25 text-zinc-300 hover:text-red-300 transition cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {isEditing ? (
                        <form
                          onSubmit={(e) => onSaveEditComment(activeCarouselPhoto, c.id, e)}
                          className="flex items-center gap-1.5 pt-0.5"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={editingCommentText}
                            onChange={(e) => setEditingCommentText(e.target.value)}
                            onBlur={handleInputBlur}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                setEditingCommentId(null);
                                setEditingCommentText('');
                                handleInputBlur();
                              }
                            }}
                            className="flex-1 h-8 px-2.5 rounded-lg bg-white/[0.1] border border-white/20 text-xs text-white focus:outline-none focus:border-white/40"
                          />
                          <button
                            type="submit"
                            className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold ${palette.bg} text-white hover:opacity-90 transition cursor-pointer shrink-0`}
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCommentId(null);
                              setEditingCommentText('');
                              handleInputBlur();
                            }}
                            className="h-8 px-2 rounded-lg text-[11px] font-semibold bg-white/10 text-zinc-200 hover:bg-white/20 transition cursor-pointer shrink-0"
                          >
                            Batal
                          </button>
                        </form>
                      ) : (
                        <p className="text-zinc-100/90 leading-relaxed break-words">{c.text}</p>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={(e) => onAddComment(activeCarouselPhoto, e)}
              className="mt-auto p-3 flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                onBlur={handleInputBlur}
                placeholder="Tulis komentar..."
                className="flex-1 h-9 px-3 rounded-xl bg-white/[0.08] border border-white/15 text-xs text-white placeholder:text-zinc-300/60 focus:outline-none focus:border-white/30"
              />
              <button
                type="submit"
                className={`h-9 px-3.5 rounded-xl text-xs font-semibold border transition cursor-pointer shrink-0 active:scale-95 ${
                  commentInput.trim()
                    ? `${palette.bg} text-white border-transparent`
                    : 'bg-white/10 text-zinc-200 border-white/15 hover:bg-white/15'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Send
                    className={`w-3.5 h-3.5 transition-colors ${
                      commentInput.trim() ? 'text-white' : palette.text
                    }`}
                  />
                  <span>Kirim</span>
                </span>
              </button>
            </form>
          </aside>
        )}
      </div>
    </div>
  );
}