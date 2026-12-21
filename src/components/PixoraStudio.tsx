'use client';

import { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { supabase, Photo, Profile } from '@/lib/supabase';
import {
  Plus, ShieldCheck, LogOut, Sun, Moon,
  Calendar, Search, ArrowDownUp, LayoutGrid, Columns3,
  CalendarRange, Heart, Bookmark, MapPin, Pencil, Trash2, X, ChevronLeft,
  ChevronRight, RotateCcw,
  CheckSquare, Square, Download, CameraOff, Settings,
  ChevronDown, FolderPlus, Loader2, Folder, ThumbsUp,
  MessageCircle, Forward, Send, Copy, ExternalLink, MoreHorizontal
} from 'lucide-react';
import {
  ThemePaletteKey,
  ViewMode,
  PhotoCommentItem,
  EmoteOption,
  UserPhotoReaction,
  EMOTE_OPTIONS,
  THEME_PALETTES,
  BULAN_SINGKAT,
  INITIAL_ALBUMS,
} from '@/lib/studio-types';
import {
  padZero,
  extractFileDateStr,
  formatCountBadge,
  formatTanggalIndo,
  formatTanggalLengkap,
  getManualPhotoTitle,
  getPhotoFileName,
  extractSupabaseStoragePath,
} from '@/lib/studio-helpers';
import {
  fetchDriveTokenSafe,
  renameFileInGoogleDrive,
  deleteFilesFromGoogleDrive,
  deleteAlbumFolderFromGoogleDrive,
  compressImageForSupabase,
  getOrCreateDriveAlbumFolder,
  uploadOriginalToGoogleDrive,
} from '@/lib/drive-helpers';
import PhotoCard from './PhotoCard';
import { IndoDateInput, AlbumDropdown } from './StudioControls';
import SettingsModal from './SettingsModal';
import UploadEditModal from './UploadEditModal';
import CalendarSidebar from './CalendarSidebar';

interface PixoraStudioProps {
  profile: Profile;
  onOpenAdmin: () => void;
  onLogout: () => void;
}

interface PhotoReactionRow {
  photo_id: string;
  user_id: string;
  emote_key: EmoteOption['key'];
}

interface PhotoCommentRow {
  id: string;
  photo_id: string;
  user_id: string;
  author_name: string;
  text: string;
  created_at: string;
}

type StudioCommentItem = PhotoCommentItem & {
  userId?: string;
};

export default function PixoraStudio({ profile, onOpenAdmin, onLogout }: PixoraStudioProps) {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${padZero(now.getMonth() + 1)}-${padZero(now.getDate())}`;
  const currentYM = `${now.getFullYear()}-${padZero(now.getMonth() + 1)}`;

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [driveFileNames, setDriveFileNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [syncingDrive, setSyncingDrive] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [paletteKey, setPaletteKey] = useState<ThemePaletteKey>('obsidian_dark');
  const [darkMode, setDarkMode] = useState(true);

  const [showMobileCalendar, setShowMobileCalendar] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const touchStartX = useRef<number | null>(null);
  const lastSyncRef = useRef<number>(0);
  const photosRef = useRef<Photo[]>([]);
  const activeCarouselPhotoRef = useRef<Photo | null>(null);
  const manuallyClosedCommentPhotoIdRef = useRef<string | null>(null);

  const [albumList, setAlbumList] = useState<string[]>(INITIAL_ALBUMS);
  const [collapsedAlbums, setCollapsedAlbums] = useState<Set<string>>(new Set());
  const [showAddAlbumModal, setShowAddAlbumModal] = useState(false);
  const [quickAlbumName, setQuickAlbumName] = useState('');
  const [newAlbumInput, setNewAlbumInput] = useState('');
  const [editingAlbumName, setEditingAlbumName] = useState<string | null>(null);
  const [editingAlbumValue, setEditingAlbumValue] = useState('');
  const [savingAlbumAction, setSavingAlbumAction] = useState(false);

  const [showSettings, setShowSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'appearance' | 'profile' | 'albums' | 'sync'>('appearance');
  const [displayName, setDisplayName] = useState(profile.full_name || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [quickFilter, setQuickFilter] = useState<'all' | 'today' | '7days' | 'month' | 'date' | 'range'>('all');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [rangeStart, setRangeStart] = useState('');
  const [rangeEnd, setRangeEnd] = useState('');
  const [selectedAlbum, setSelectedAlbum] = useState('Semua');
  const [selectedLocation, setSelectedLocation] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [viewMode, setViewMode] = useState<ViewMode>('masonry');

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [showModal, setShowModal] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState<Photo | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [filesToUpload, setFilesToUpload] = useState<File[]>([]);
  const [fileTitles, setFileTitles] = useState<string[]>([]);
  const [fileDates, setFileDates] = useState<string[]>([]);
  const [allUploadSelected, setAllUploadSelected] = useState(false);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [form, setForm] = useState({
    date: todayStr,
    title: '',
    location: '',
    coords: '',
    category: '',
    tone: 'original' as Photo['tone'],
    camera: '',
    exif: '',
    description: '',
    url: ''
  });

  const [carouselIndex, setCarouselIndex] = useState<number | null>(null);
  const [carouselZoom, setCarouselZoom] = useState<number>(1);
  const [carouselPan, setCarouselPan] = useState({ x: 0, y: 0 });
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });

  const [, setShowCarouselInfo] = useState(false);
  const [activeCommentPhotoId, setActiveCommentPhotoId] = useState<string | null>(null);
  const [activeEmotePickerId, setActiveEmotePickerId] = useState<string | null>(null);
  const [activeShareMenuId, setActiveShareMenuId] = useState<string | null>(null);
  const [showMoreActionsMenu, setShowMoreActionsMenu] = useState(false);

  const [photoEmoteCounts, setPhotoEmoteCounts] = useState<Record<string, Record<string, number>>>({});
  const [userReactions, setUserReactions] = useState<Record<string, UserPhotoReaction>>({});
  const [photoComments, setPhotoComments] = useState<Record<string, StudioCommentItem[]>>({});
  const [commentInput, setCommentInput] = useState('');
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [, setInlineSaved] = useState(false);

  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);
  const emoteHoverCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastLikeClickRef = useRef<{ photoId: string; time: number }>({ photoId: '', time: 0 });

  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3600);
  };

  const palette = THEME_PALETTES[paletteKey];

  const neutralBtnClass = `flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${palette.bgSoft} ${palette.textPrimary} hover:opacity-90 border ${palette.border} transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent]`;

  const neutralHeaderBtnClass = `rounded-xl border ${palette.border} ${palette.bgCard} ${palette.textPrimary} hover:opacity-90 transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent]`;

  const isAnyPopupOpen = showModal || showSettings || showAddAlbumModal || carouselIndex !== null;

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  const getReactionKeyForUser = useCallback(
    (photoId: string) => `${profile.id}:${photoId}`,
    [profile.id]
  );

  const rebuildReactionsFromRows = useCallback(
    (rows: PhotoReactionRow[]) => {
      const nextCounts: Record<string, Record<string, number>> = {};
      const nextUserReactions: Record<string, UserPhotoReaction> = {};

      for (const row of rows) {
        if (!row?.photo_id || !row?.emote_key) continue;
        if (!nextCounts[row.photo_id]) nextCounts[row.photo_id] = {};
        nextCounts[row.photo_id][row.emote_key] =
          (nextCounts[row.photo_id][row.emote_key] || 0) + 1;

        if (row.user_id === profile.id) {
          nextUserReactions[getReactionKeyForUser(row.photo_id)] = {
            emoteKey: row.emote_key,
          };
        }
      }

      setPhotoEmoteCounts(nextCounts);
      setUserReactions(nextUserReactions);
    },
    [profile.id, getReactionKeyForUser]
  );

  const fetchSharedReactions = useCallback(async () => {
    const { data, error } = await supabase
      .from('photo_reactions')
      .select('photo_id, user_id, emote_key');

    if (!error && Array.isArray(data)) {
      rebuildReactionsFromRows(data as PhotoReactionRow[]);
    }
  }, [rebuildReactionsFromRows]);

  const fetchSharedComments = useCallback(async () => {
    const { data, error } = await supabase
      .from('photo_comments')
      .select('id, photo_id, user_id, author_name, text, created_at')
      .order('created_at', { ascending: true });

    if (!error && Array.isArray(data)) {
      const grouped: Record<string, StudioCommentItem[]> = {};
      for (const row of data as PhotoCommentRow[]) {
        if (!grouped[row.photo_id]) grouped[row.photo_id] = [];
        grouped[row.photo_id].push({
          id: row.id,
          userId: row.user_id,
          author: row.author_name,
          text: row.text,
          createdAt: new Date(row.created_at).toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        });
      }
      setPhotoComments(grouped);
    }
  }, []);

  const fetchInteractions = useCallback(async () => {
    await Promise.all([fetchSharedReactions(), fetchSharedComments()]);
  }, [fetchSharedReactions, fetchSharedComments]);

  const getPhotoLikeCount = (photoOrId: Photo | string): number => {
    const photoId = typeof photoOrId === 'string' ? photoOrId : photoOrId.id;
    const map = photoEmoteCounts[photoId] || {};
    return Object.values(map).reduce((sum, n) => sum + (n || 0), 0);
  };

  const applyOptimisticReaction = (photoId: string, nextEmoteKey: EmoteOption['key'] | null) => {
    const rKey = getReactionKeyForUser(photoId);
    const currentUserReaction = userReactions[rKey];
    const currentMap = { ...(photoEmoteCounts[photoId] || {}) };

    if (currentUserReaction) {
      currentMap[currentUserReaction.emoteKey] = Math.max(
        0,
        (currentMap[currentUserReaction.emoteKey] || 1) - 1
      );
    }

    const nextUser = { ...userReactions };
    if (nextEmoteKey) {
      currentMap[nextEmoteKey] = (currentMap[nextEmoteKey] || 0) + 1;
      nextUser[rKey] = { emoteKey: nextEmoteKey };
    } else {
      delete nextUser[rKey];
    }

    setPhotoEmoteCounts((prev) => ({ ...prev, [photoId]: currentMap }));
    setUserReactions(nextUser);
  };

  const syncReactionToDb = async (photoId: string, nextEmoteKey: EmoteOption['key'] | null) => {
    if (nextEmoteKey) {
      const { error } = await supabase.from('photo_reactions').upsert(
        {
          photo_id: photoId,
          user_id: profile.id,
          emote_key: nextEmoteKey,
        },
        { onConflict: 'photo_id,user_id' }
      );
      if (error) {
        showToast('Gagal menyimpan reaksi: ' + error.message);
        await fetchSharedReactions();
      }
      return;
    }

    const { error } = await supabase
      .from('photo_reactions')
      .delete()
      .eq('photo_id', photoId)
      .eq('user_id', profile.id);

    if (error) {
      showToast('Gagal membatalkan reaksi: ' + error.message);
      await fetchSharedReactions();
    }
  };

  const handleSelectEmote = async (photo: Photo, emote: EmoteOption) => {
    const rKey = getReactionKeyForUser(photo.id);
    const currentUserReaction = userReactions[rKey];
    const isRemoving = currentUserReaction?.emoteKey === emote.key;

    applyOptimisticReaction(photo.id, isRemoving ? null : emote.key);
    setActiveEmotePickerId(null);

    if (isRemoving) {
      showToast('Like dibatalkan');
      await syncReactionToDb(photo.id, null);
    } else {
      showToast(`${emote.emoji} ${emote.label}`);
      await syncReactionToDb(photo.id, emote.key);
    }
  };

  const handleQuickLikeClick = async (photo: Photo) => {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }

    const nowTs = Date.now();
    const isDoubleClick =
      lastLikeClickRef.current.photoId === photo.id && nowTs - lastLikeClickRef.current.time < 480;
    lastLikeClickRef.current = { photoId: photo.id, time: nowTs };

    const rKey = getReactionKeyForUser(photo.id);
    const currentUserReaction = userReactions[rKey];

    if (isDoubleClick) {
      if (currentUserReaction) {
        applyOptimisticReaction(photo.id, null);
        setActiveEmotePickerId(null);
        showToast('Like dibatalkan');
        await syncReactionToDb(photo.id, null);
      }
      return;
    }

    if (currentUserReaction) {
      applyOptimisticReaction(photo.id, null);
      showToast('Like dibatalkan');
      await syncReactionToDb(photo.id, null);
    } else {
      applyOptimisticReaction(photo.id, 'like');
      await syncReactionToDb(photo.id, 'like');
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

  const handleAddComment = async (photo: Photo, e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const clean = commentInput.trim();
    if (!clean || !photo?.id) return;

    const authorName = (
      displayName ||
      profile.full_name ||
      profile.email?.split('@')[0] ||
      'Anggota Pixora'
    ).trim();

    manuallyClosedCommentPhotoIdRef.current = null;
    setActiveCommentPhotoId(photo.id);
    setCommentInput('');

    const { data, error } = await supabase
      .from('photo_comments')
      .insert({
        photo_id: photo.id,
        user_id: profile.id,
        author_name: authorName,
        text: clean,
      })
      .select('id, photo_id, user_id, author_name, text, created_at')
      .single();

    if (error || !data) {
      setCommentInput(clean);
      showToast('Gagal mengirim komentar: ' + (error?.message || 'Coba lagi'));
      return;
    }

    const row = data as PhotoCommentRow;
    const newItem: StudioCommentItem = {
      id: row.id,
      userId: row.user_id,
      author: row.author_name,
      text: row.text,
      createdAt: new Date(row.created_at).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    setPhotoComments((prev) => {
      const existing = prev[photo.id] || [];
      if (existing.some((c) => c.id === newItem.id)) return prev;
      return {
        ...prev,
        [photo.id]: [...existing, newItem],
      };
    });
  };

  const handleStartEditComment = (comment: StudioCommentItem) => {
    setEditingCommentId(comment.id);
    setEditingCommentText(comment.text);
  };

  const handleSaveEditComment = async (photo: Photo, commentId: string, e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const clean = editingCommentText.trim();
    if (!clean || !photo?.id) return;

    const { error } = await supabase
      .from('photo_comments')
      .update({ text: clean })
      .eq('id', commentId)
      .eq('user_id', profile.id);

    if (error) {
      showToast('Gagal memperbarui komentar: ' + error.message);
      return;
    }

    setPhotoComments((prev) => {
      const existing = prev[photo.id] || [];
      return {
        ...prev,
        [photo.id]: existing.map((c) =>
          c.id === commentId ? { ...c, text: clean } : c
        ),
      };
    });

    setEditingCommentId(null);
    setEditingCommentText('');
    showToast('Komentar berhasil diperbarui');
  };

  const handleDeleteComment = async (photo: Photo, commentId: string) => {
    if (!confirm('Hapus komentar ini?')) return;

    const { error } = await supabase
      .from('photo_comments')
      .delete()
      .eq('id', commentId);

    if (error) {
      showToast('Gagal menghapus komentar: ' + error.message);
      return;
    }

    setPhotoComments((prev) => {
      const existing = prev[photo.id] || [];
      return {
        ...prev,
        [photo.id]: existing.filter((c) => c.id !== commentId),
      };
    });

    if (editingCommentId === commentId) {
      setEditingCommentId(null);
      setEditingCommentText('');
    }
    showToast('Komentar dihapus');
  };

  const handleShareToSocial = async (
    platform: 'whatsapp' | 'threads' | 'facebook' | 'instagram' | 'native' | 'copy',
    photo: Photo
  ) => {
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/?photo=${encodeURIComponent(photo.id)}`
        : photo.url;
    const manualTitle = getManualPhotoTitle(photo, driveFileNames);
    const shareText = manualTitle
      ? `${manualTitle} — ${photo.location || 'Pixora'}`
      : `Momen di ${photo.location || 'Pixora'}`;

    if (platform === 'whatsapp') {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`, '_blank', 'noopener,noreferrer');
      setActiveShareMenuId(null);
      return;
    }

    if (platform === 'threads') {
      window.open(`https://www.threads.net/intent/post?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`, '_blank', 'noopener,noreferrer');
      setActiveShareMenuId(null);
      return;
    }

    if (platform === 'facebook') {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
      setActiveShareMenuId(null);
      return;
    }

    if (platform === 'instagram') {
      try {
        await navigator.clipboard?.writeText(`${shareText}\n${shareUrl}`);
      } catch {
        // Abaikan jika clipboard diblokir
      }
      window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
      showToast('Teks & tautan disalin. Tempel di Instagram.');
      setActiveShareMenuId(null);
      return;
    }

    if (platform === 'native' && typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: manualTitle || 'Pixora',
          text: shareText,
          url: shareUrl,
        });
        setActiveShareMenuId(null);
        return;
      } catch {
        // Fallback ke salin tautan
      }
    }

    try {
      await navigator.clipboard?.writeText(`${shareText}\n${shareUrl}`);
      showToast('Tautan foto berhasil disalin!');
    } catch {
      showToast('Tidak dapat menyalin tautan.');
    }
    setActiveShareMenuId(null);
  };

  const canModify = (photo: Photo) =>
    profile.role === 'admin' || photo.uploaded_by === profile.id || photo.uploaded_by === null;

  const renderPhotoActionDock = (photo: Photo, compact = false) => {
    const emoteMap = photoEmoteCounts[photo.id] || {};
    const likeDisplay = getPhotoLikeCount(photo);
    const userReact = userReactions[getReactionKeyForUser(photo.id)];
    const isLikedByUser = Boolean(userReact);
    const commentsList = photoComments[photo.id] || [];
    const hasComments = commentsList.length > 0;
    const isCommentOpen = activeCommentPhotoId === photo.id;
    const isEmoteOpen = activeEmotePickerId === photo.id;
    const isShareOpen = activeShareMenuId === photo.id;
    const selectedEmoteObj = EMOTE_OPTIONS.find((em) => em.key === userReact?.emoteKey);
    const editable = canModify(photo);

    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-30 flex flex-col items-center gap-2.5 shrink-0"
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
            <div className="absolute right-full mr-2.5 bottom-0 z-50 flex items-center gap-1 px-2.5 py-2 rounded-2xl bg-zinc-900/35 backdrop-blur-2xl border border-white/20 shadow-[0_12px_32px_rgba(0,0,0,0.35)] animate-modal">
              {EMOTE_OPTIONS.map((emo) => {
                const count = emoteMap[emo.key] || 0;
                const isCurrentChoice = userReact?.emoteKey === emo.key;
                return (
                  <button
                    key={emo.key}
                    type="button"
                    onClick={() => handleSelectEmote(photo, emo)}
                    title={emo.label}
                    className={`group/emo relative flex flex-col items-center px-2 py-1 rounded-xl hover:bg-white/15 active:scale-125 transition cursor-pointer ${
                      isCurrentChoice ? 'bg-white/15' : ''
                    }`}
                  >
                    <span className="text-lg sm:text-xl leading-none">{emo.emoji}</span>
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
            onClick={() => handleQuickLikeClick(photo)}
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
            className="w-8 h-8 flex items-center justify-center hover:scale-110 active:scale-95 transition cursor-pointer"
          >
            {selectedEmoteObj && isLikedByUser && selectedEmoteObj.key !== 'like' ? (
              <span className="text-base leading-none drop-shadow">{selectedEmoteObj.emoji}</span>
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
              setShowCarouselInfo(false);
              setEditingCommentId(null);
              setEditingCommentText('');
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
            className="w-8 h-8 flex items-center justify-center hover:scale-110 active:scale-95 transition cursor-pointer"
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
            <div className="absolute right-full mr-2.5 bottom-0 z-50 w-52 rounded-2xl bg-zinc-900/35 backdrop-blur-2xl border border-white/20 p-2 shadow-[0_12px_32px_rgba(0,0,0,0.35)] space-y-1 animate-modal">
              <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                Bagikan ke
              </div>

              <button
                type="button"
                onClick={() => handleShareToSocial('facebook', photo)}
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
                onClick={() => handleShareToSocial('instagram', photo)}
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
                onClick={() => handleShareToSocial('threads', photo)}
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
                onClick={() => handleShareToSocial('whatsapp', photo)}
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
                  onClick={() => handleShareToSocial('copy', photo)}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-semibold bg-white/5 hover:bg-white/15 text-zinc-200 transition cursor-pointer"
                >
                  <Copy className={`w-3 h-3 ${palette.text}`} />
                  <span>Salin</span>
                </button>
                {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                  <button
                    type="button"
                    onClick={() => handleShareToSocial('native', photo)}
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
            className="w-8 h-8 flex items-center justify-center hover:scale-110 active:scale-95 transition cursor-pointer"
          >
            <Forward
              strokeWidth={2.2}
              className={`w-5 h-5 drop-shadow transition-colors ${
                isShareOpen ? palette.text : 'text-white'
              }`}
            />
          </button>
        </div>

        {/* TITIK 3 / OPSI LAINNYA */}
        {!compact && (
          <div className="relative flex flex-col items-center">
            {showMoreActionsMenu && (
              <div className="absolute right-full mr-2.5 bottom-0 z-50 w-44 rounded-2xl bg-zinc-900/35 backdrop-blur-2xl border border-white/20 p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.35)] space-y-1 animate-modal">
                <button
                  type="button"
                  disabled={downloadingId === photo.id}
                  onClick={() => {
                    setShowMoreActionsMenu(false);
                    handleDownloadPhoto(photo);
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
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreActionsMenu(false);
                        setCarouselIndex(null);
                        setCarouselZoom(1);
                        setCarouselPan({ x: 0, y: 0 });
                        setShowCarouselInfo(false);
                        setActiveCommentPhotoId(null);
                        setEditingCommentId(null);
                        setEditingCommentText('');
                        openModal(photo);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-100 hover:bg-white/10 transition cursor-pointer"
                    >
                      <Pencil className={`w-4 h-4 ${palette.text}`} />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreActionsMenu(false);
                        deletePhoto(photo);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-100 hover:bg-white/10 transition cursor-pointer"
                    >
                      <Trash2 className={`w-4 h-4 ${palette.text}`} />
                      <span>Hapus</span>
                    </button>
                  </>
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
              className="w-8 h-8 flex items-center justify-center hover:scale-110 active:scale-95 transition cursor-pointer"
            >
              <MoreHorizontal
                strokeWidth={2.2}
                className={`w-5 h-5 drop-shadow transition-colors ${
                  showMoreActionsMenu ? palette.text : 'text-white'
                }`}
              />
            </button>
          </div>
        )}
      </div>
    );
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

  const toggleAlbumCollapse = (albumName: string) => {
    setCollapsedAlbums((prev) => {
      const next = new Set(prev);
      if (next.has(albumName)) next.delete(albumName);
      else next.add(albumName);
      return next;
    });
  };

  const handleDownloadPhoto = async (photo: Photo) => {
    const fileName = getPhotoFileName(photo, driveFileNames);
    if (!confirm(`Unduh foto "${fileName}"?`)) return;

    setDownloadingId(photo.id);
    showToast(`Mengunduh "${fileName}"...`);

    try {
      const params = new URLSearchParams({
        driveUrl: photo.drive_url || '',
        fallbackUrl: photo.url || '',
        name: fileName,
        download: '1',
      });

      const res = await fetch(`/api/drive-download?${params.toString()}`);
      if (!res.ok) throw new Error('Download failed');

      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
      showToast(`"${fileName}" berhasil diunduh!`);
    } catch {
      showToast('Gagal mengunduh foto. Coba lagi.');
    } finally {
      setDownloadingId(null);
    }
  };

  useEffect(() => {
    document.body.style.overflow = isAnyPopupOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isAnyPopupOpen]);

  useEffect(() => {
    const savedPalette = localStorage.getItem('pixora_palette') as ThemePaletteKey | null;
    const savedTheme = localStorage.getItem('pixora_theme');
    const savedAlbums = localStorage.getItem('pixora_albums_v3');

    if (savedPalette && THEME_PALETTES[savedPalette]) {
      setPaletteKey(savedPalette);
      if (savedTheme === 'light') setDarkMode(false);
      else if (savedTheme === 'dark') setDarkMode(true);
      else setDarkMode(THEME_PALETTES[savedPalette].isDarkDefault);
    } else if (savedTheme === 'light') {
      setPaletteKey('warm_light');
      setDarkMode(false);
    } else {
      setPaletteKey('obsidian_dark');
      setDarkMode(true);
    }

    if (savedAlbums) {
      try {
        const parsed = JSON.parse(savedAlbums);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter((a: string) => a.toLowerCase() !== 'umum' && a.toLowerCase() !== 'publik');
          setAlbumList(cleaned);
        }
      } catch {
        // Abaikan jika format rusak
      }
    }
  }, []);

  const persistAlbums = useCallback((next: string[]) => {
    const cleaned = next.filter((a) => a.toLowerCase() !== 'umum' && a.toLowerCase() !== 'publik');
    setAlbumList(cleaned);
    try {
      localStorage.setItem('pixora_albums_v3', JSON.stringify(cleaned));
    } catch {
      // Abaikan jika storage penuh
    }
  }, []);

  const fetchSharedAlbums = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('albums')
        .select('name')
        .order('created_at', { ascending: true });

      if (!error && Array.isArray(data)) {
        const dbNames = data
          .map((row: { name?: string | null }) => (row.name || '').trim())
          .filter((n) => Boolean(n) && n.toLowerCase() !== 'umum' && n.toLowerCase() !== 'publik');
        persistAlbums(dbNames);
      }
    } catch {
      // Tetap pakai daftar lokal jika tabel albums belum tersedia
    }
  }, [persistAlbums]);

  const allAlbums = useMemo(() => {
    const fromPhotos = photos
      .map((p) => p.category)
      .filter((c) => Boolean(c) && c.toLowerCase() !== 'umum' && c.toLowerCase() !== 'publik');
    const merged = [...albumList, ...fromPhotos];
    const unique: string[] = [];
    merged.forEach((item) => {
      if (!unique.some((u) => u.toLowerCase() === item.toLowerCase())) {
        unique.push(item);
      }
    });
    return unique;
  }, [photos, albumList]);

  const filterAlbumPills = useMemo(() => ['Semua', 'Favorit', ...allAlbums], [allAlbums]);

  const albumPhotoCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    photos.forEach((p) => {
      if (p.category) counts[p.category] = (counts[p.category] || 0) + 1;
    });
    return counts;
  }, [photos]);

  const handleAddAlbum = async (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    if (allAlbums.some((a) => a.toLowerCase() === clean.toLowerCase())) {
      showToast(`Album "${clean}" sudah ada.`);
      return;
    }

    const { error } = await supabase
      .from('albums')
      .upsert({ name: clean, created_by: profile.id }, { onConflict: 'name' });

    if (error) {
      showToast(`Gagal simpan album ke cloud: ${error.message}`);
      return;
    }

    setAlbumList((prev) => {
      if (prev.some((a) => a.toLowerCase() === clean.toLowerCase())) return prev;
      const next = [...prev, clean];
      try {
        localStorage.setItem('pixora_albums_v3', JSON.stringify(next));
      } catch {
        // Abaikan jika storage penuh
      }
      return next;
    });
    showToast(`Album "${clean}" tersimpan & dibagikan!`);
  };

  const handleRenameAlbum = async (oldName: string, rawNewName: string) => {
    const newName = rawNewName.trim();
    if (!newName || newName === oldName) {
      setEditingAlbumName(null);
      return;
    }
    if (allAlbums.some((a) => a.toLowerCase() === newName.toLowerCase() && a !== oldName)) {
      showToast(`Nama album "${newName}" sudah dipakai.`);
      return;
    }

    setSavingAlbumAction(true);
    const affectedCount = albumPhotoCounts[oldName] || 0;
    if (affectedCount > 0) {
      const { error } = await supabase
        .from('photos')
        .update({ category: newName })
        .eq('category', oldName);

      if (error) {
        showToast('Gagal mengubah nama album di database: ' + error.message);
        setSavingAlbumAction(false);
        return;
      }
      setPhotos((prev) => prev.map((p) => (p.category === oldName ? { ...p, category: newName } : p)));
    }

    try {
      await supabase.from('albums').update({ name: newName }).eq('name', oldName);
    } catch {
      // Abaikan jika tabel albums belum ada
    }

    const next = allAlbums.map((a) => (a === oldName ? newName : a));
    persistAlbums(next);
    if (selectedAlbum === oldName) setSelectedAlbum(newName);
    if (form.category === oldName) setForm((prev) => ({ ...prev, category: newName }));
    setEditingAlbumName(null);
    setSavingAlbumAction(false);
    showToast(`Album "${oldName}" diubah menjadi "${newName}".`);
  };

  const handleDeleteAlbum = async (albumName: string) => {
    const photosInAlbum = photos.filter((p) => p.category === albumName);
    const count = photosInAlbum.length;
    const confirmMsg =
      count > 0
        ? `Hapus album "${albumName}"? Semua ${count} foto di aplikasi dan folder aslinya di Google Drive akan ikut terhapus permanen.`
        : `Hapus album "${albumName}" beserta foldernya di Google Drive?`;

    if (!confirm(confirmMsg)) return;

    setSavingAlbumAction(true);
    if (count > 0) {
      const idsToDelete = photosInAlbum.map((p) => p.id);
      const { error } = await supabase.from('photos').delete().in('id', idsToDelete);

      if (error) {
        showToast('Gagal menghapus foto dalam album: ' + error.message);
        setSavingAlbumAction(false);
        return;
      }

      const storagePaths = photosInAlbum
        .map((p) => extractSupabaseStoragePath(p.url))
        .filter((path): path is string => Boolean(path));

      if (storagePaths.length > 0) {
        await supabase.storage.from('gallery-photos').remove(storagePaths);
      }

      const driveUrls = photosInAlbum
        .map((p) => p.drive_url)
        .filter((u): u is string => Boolean(u));

      await Promise.all([
        deleteFilesFromGoogleDrive(driveUrls),
        deleteAlbumFolderFromGoogleDrive(albumName),
      ]);

      setPhotos((prev) => prev.filter((p) => p.category !== albumName));
    } else {
      await deleteAlbumFolderFromGoogleDrive(albumName);
    }

    try {
      await supabase.from('albums').delete().eq('name', albumName);
    } catch {
      // Abaikan jika tabel albums belum ada
    }

    const next = allAlbums.filter((a) => a !== albumName);
    persistAlbums(next);
    if (selectedAlbum === albumName) setSelectedAlbum('Semua');
    if (form.category === albumName) setForm((prev) => ({ ...prev, category: next[0] || '' }));
    setSavingAlbumAction(false);
    showToast(
      count > 0
        ? `Album "${albumName}" dan ${count} foto di dalamnya berhasil dihapus (termasuk Google Drive).`
        : `Album "${albumName}" berhasil dihapus.`
    );
  };

  const toggleTheme = () => {
    const nextDark = !darkMode;
    setDarkMode(nextDark);
    localStorage.setItem('pixora_theme', nextDark ? 'dark' : 'light');
    if (nextDark && !THEME_PALETTES[paletteKey].isDarkDefault) {
      setPaletteKey('obsidian_dark');
      localStorage.setItem('pixora_palette', 'obsidian_dark');
    } else if (!nextDark && THEME_PALETTES[paletteKey].isDarkDefault) {
      setPaletteKey('warm_light');
      localStorage.setItem('pixora_palette', 'warm_light');
    }
  };

  const changePalette = (key: ThemePaletteKey) => {
    setPaletteKey(key);
    const spec = THEME_PALETTES[key];
    setDarkMode(spec.isDarkDefault);
    localStorage.setItem('pixora_palette', key);
    localStorage.setItem('pixora_theme', spec.isDarkDefault ? 'dark' : 'light');
  };

  const saveProfileName = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: displayName.trim() })
      .eq('id', profile.id);

    if (error) showToast('Gagal memperbarui nama: ' + error.message);
    else showToast('Nama profil berhasil diperbarui!');
    setSavingProfile(false);
  };

  const detectUploadLocation = useCallback(async () => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      showToast('Browser ini tidak mendukung deteksi lokasi (GPS).');
      return;
    }

    setDetectingLocation(true);

    const reverseGeocode = async (lat: number, lon: number, coordsStr: string) => {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&accept-language=id`,
          {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          }
        );
        clearTimeout(timer);

        if (!res.ok) throw new Error('Geocoding gagal');
        const data = await res.json();
        const addr = data?.address || {};
        const area =
          addr.suburb ||
          addr.village ||
          addr.city_district ||
          addr.city ||
          addr.town ||
          addr.municipality ||
          addr.county ||
          '';
        const city = addr.city || addr.town || addr.county || addr.state || '';
        const locName =
          [area, city && city !== area ? city : ''].filter(Boolean).join(', ') ||
          addr.state ||
          addr.country ||
          coordsStr;

        setForm((prev) => ({ ...prev, location: locName, coords: coordsStr }));
        showToast(`Lokasi terdeteksi: ${locName}`);
      } catch {
        try {
          const res2 = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=id`
          );
          if (res2.ok) {
            const d = await res2.json();
            const locName =
              [d.locality || d.city, d.principalSubdivision || d.countryName]
                .filter(Boolean)
                .join(', ') || coordsStr;
            setForm((prev) => ({ ...prev, location: locName, coords: coordsStr }));
            showToast(`Lokasi terdeteksi: ${locName}`);
            return;
          }
        } catch {
          // Lanjut ke koordinat mentah
        }
        setForm((prev) => ({ ...prev, location: prev.location || coordsStr, coords: coordsStr }));
        showToast('Alamat tidak ditemukan, koordinat GPS digunakan.');
      }
    };

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const coordsStr = `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`;
        await reverseGeocode(lat, lon, coordsStr);
        setDetectingLocation(false);
      },
      (err) => {
        setDetectingLocation(false);
        if (err.code === err.PERMISSION_DENIED) {
          showToast('Izin lokasi ditolak. Aktifkan izin lokasi di pengaturan browser.');
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          showToast('Sinyal lokasi tidak tersedia di perangkat ini.');
        } else if (err.code === err.TIMEOUT) {
          showToast('Waktu deteksi lokasi habis. Coba klik "Deteksi GPS" lagi.');
        } else {
          showToast('Gagal mendeteksi lokasi.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 60000,
      }
    );
  }, []);

  const syncDeletedDrivePhotos = useCallback(async (currentPhotos: Photo[], showFeedback = false) => {
    const driveItems = currentPhotos
      .filter((p) => Boolean(p.drive_url))
      .map((p) => ({ id: p.id, drive_url: p.drive_url as string }));

    if (driveItems.length === 0) {
      if (showFeedback) showToast('Semua foto sudah sinkron.');
      return;
    }

    lastSyncRef.current = Date.now();
    setSyncingDrive(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const headers: HeadersInit = { 'Content-Type': 'application/json' };
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }

      const res = await fetch('/api/drive-sync', {
        method: 'POST',
        headers,
        body: JSON.stringify({ items: driveItems }),
      });
      const data = await res.json();

      if (data.fileNames && typeof data.fileNames === 'object') {
        setDriveFileNames((prev) => ({ ...prev, ...data.fileNames }));
      }

      if (data.configured && Array.isArray(data.deletedIds) && data.deletedIds.length > 0) {
        const deletedSet = new Set<string>(data.deletedIds);
        const photosToDelete = currentPhotos.filter((p) => deletedSet.has(p.id));

        const { error: dbErr } = await supabase
          .from('photos')
          .delete()
          .in('id', data.deletedIds);

        if (!dbErr) {
          const storagePaths = photosToDelete
            .map((p) => extractSupabaseStoragePath(p.url))
            .filter((path): path is string => Boolean(path));

          if (storagePaths.length > 0) {
            await supabase.storage.from('gallery-photos').remove(storagePaths);
          }

          setPhotos((prev) => prev.filter((p) => !deletedSet.has(p.id)));
          setCarouselIndex(null);
          showToast(`${data.deletedIds.length} foto yang dihapus di Google Drive ikut dibersihkan.`);
        }
      } else if (showFeedback) {
        showToast('Semua foto di Google Drive & Supabase sudah sinkron.');
      }
    } catch {
      if (showFeedback) showToast('Gagal mengecek sinkronisasi Google Drive.');
    }
    setSyncingDrive(false);
  }, []);

  const fetchPhotos = useCallback(async (runDriveSync = false) => {
    setLoading(true);
    await Promise.all([fetchSharedAlbums(), fetchInteractions()]);

    const { data, error } = await supabase
      .from('photos')
      .select('*')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false });

    if (!error && data) {
      const loaded = data as Photo[];
      setPhotos(loaded);
      setLoading(false);
      if (runDriveSync) {
        syncDeletedDrivePhotos(loaded, false);
      }
      return;
    }
    setLoading(false);
  }, [fetchSharedAlbums, fetchInteractions, syncDeletedDrivePhotos]);

  useEffect(() => {
    fetchPhotos(true);

    const channel = supabase
      .channel('pixora-studio-realtime-live')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'photos' },
        (payload) => {
          const newPhoto = payload.new as Photo;
          if (!newPhoto?.id) return;
          setPhotos((prev) => {
            if (prev.some((p) => p.id === newPhoto.id)) return prev;
            return [newPhoto, ...prev].sort((a, b) => b.date.localeCompare(a.date));
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'photos' },
        (payload) => {
          const updatedPhoto = payload.new as Photo;
          if (!updatedPhoto?.id) return;
          setPhotos((prev) =>
            prev.map((p) => (p.id === updatedPhoto.id ? { ...p, ...updatedPhoto } : p))
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'photos' },
        (payload) => {
          const deletedId = (payload.old as { id?: string })?.id;
          if (!deletedId) {
            fetchPhotos(false);
            return;
          }
          setPhotos((prev) => prev.filter((p) => p.id !== deletedId));
          setSelectedIds((prev) => {
            if (!prev.has(deletedId)) return prev;
            const next = new Set(prev);
            next.delete(deletedId);
            return next;
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'albums' },
        (payload) => {
          const newName = ((payload.new as { name?: string })?.name || '').trim();
          if (!newName) return;
          setAlbumList((prev) => {
            if (prev.some((a) => a.toLowerCase() === newName.toLowerCase())) return prev;
            const next = [...prev, newName];
            try {
              localStorage.setItem('pixora_albums_v3', JSON.stringify(next));
            } catch {
              // Abaikan
            }
            return next;
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'albums' },
        (payload) => {
          const oldName = ((payload.old as { name?: string })?.name || '').trim();
          const newName = ((payload.new as { name?: string })?.name || '').trim();
          if (!newName) {
            fetchSharedAlbums();
            return;
          }
          setAlbumList((prev) => {
            const next = oldName
              ? prev.map((a) => (a === oldName ? newName : a))
              : prev.includes(newName)
              ? prev
              : [...prev, newName];
            try {
              localStorage.setItem('pixora_albums_v3', JSON.stringify(next));
            } catch {
              // Abaikan
            }
            return next;
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'albums' },
        (payload) => {
          const deletedName = ((payload.old as { name?: string })?.name || '').trim();
          if (!deletedName) {
            fetchSharedAlbums();
            return;
          }
          setAlbumList((prev) => {
            const next = prev.filter((a) => a.toLowerCase() !== deletedName.toLowerCase());
            try {
              localStorage.setItem('pixora_albums_v3', JSON.stringify(next));
            } catch {
              // Abaikan
            }
            return next;
          });
          setSelectedAlbum((curr) => (curr === deletedName ? 'Semua' : curr));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'photo_reactions' },
        () => {
          fetchSharedReactions();
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'photo_comments' },
        (payload) => {
          const inserted = payload.new as PhotoCommentRow | undefined;
          fetchSharedComments();

          const activePhoto = activeCarouselPhotoRef.current;
          if (!inserted?.photo_id || !activePhoto) return;

          if (
            inserted.photo_id === activePhoto.id &&
            inserted.user_id !== profile.id &&
            manuallyClosedCommentPhotoIdRef.current !== activePhoto.id
          ) {
            setActiveCommentPhotoId(activePhoto.id);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'photo_comments' },
        () => {
          fetchSharedComments();
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'photo_comments' },
        () => {
          fetchSharedComments();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchPhotos, fetchSharedAlbums, fetchSharedReactions, fetchSharedComments, profile.id]);

  useEffect(() => {
    const runIfVisible = () => {
      if (document.visibilityState === 'visible' && !isAnyPopupOpen && photosRef.current.length > 0) {
        const elapsed = Date.now() - lastSyncRef.current;
        if (elapsed > 30000) {
          syncDeletedDrivePhotos(photosRef.current, false);
        }
      }
    };
    document.addEventListener('visibilitychange', runIfVisible);
    const timer = setInterval(runIfVisible, 45000);
    return () => {
      document.removeEventListener('visibilitychange', runIfVisible);
      clearInterval(timer);
    };
  }, [syncDeletedDrivePhotos, isAnyPopupOpen]);

  const uniqueLocations = useMemo(() => {
    return [...new Set(photos.map((p) => p.location).filter(Boolean))].sort();
  }, [photos]);

  const stats = useMemo(() => {
    const uniqueDays = new Set(photos.map((p) => p.date)).size;
    const favs = photos.filter((p) => p.favorite).length;
    const driveSynced = photos.filter((p) => Boolean(p.drive_url)).length;
    return { total: photos.length, days: uniqueDays, favs, driveSynced };
  }, [photos]);

  const sevenDaysAgoStr = useMemo(() => {
    const d = new Date(now);
    d.setDate(d.getDate() - 6);
    return `${d.getFullYear()}-${padZero(d.getMonth() + 1)}-${padZero(d.getDate())}`;
  }, []);

  const filteredPhotos = useMemo(() => {
    return photos
      .filter((p) => {
        if (quickFilter === 'today' && p.date !== todayStr) return false;
        if (quickFilter === '7days' && (p.date < sevenDaysAgoStr || p.date > todayStr)) return false;
        if (quickFilter === 'month' && selectedMonth && !p.date.startsWith(selectedMonth)) return false;
        if (quickFilter === 'date' && selectedDate && p.date !== selectedDate) return false;
        if (quickFilter === 'range') {
          if (rangeStart && p.date < rangeStart) return false;
          if (rangeEnd && p.date > rangeEnd) return false;
        }
        if (selectedAlbum === 'Favorit' && !p.favorite) return false;
        if (selectedAlbum !== 'Semua' && selectedAlbum !== 'Favorit' && p.category !== selectedAlbum) {
          return false;
        }
        if (selectedLocation !== 'Semua' && p.location !== selectedLocation) return false;
        if (searchQuery) {
          const hay = `${getManualPhotoTitle(p, driveFileNames)} ${p.location} ${p.description} ${getPhotoFileName(p, driveFileNames)} ${p.category}`.toLowerCase();
          if (!hay.includes(searchQuery.toLowerCase())) return false;
        }
        return true;
      })
      .sort((a, b) => (sortOrder === 'desc' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  }, [photos, driveFileNames, quickFilter, todayStr, sevenDaysAgoStr, selectedDate, selectedMonth, rangeStart, rangeEnd, selectedAlbum, selectedLocation, searchQuery, sortOrder]);

  const activeCarouselPhoto = carouselIndex !== null ? filteredPhotos[carouselIndex] : null;
  const activeCommentList = activeCarouselPhoto ? photoComments[activeCarouselPhoto.id] || [] : [];
  const isCommentFormOpen =
    activeCarouselPhoto !== null && activeCommentPhotoId === activeCarouselPhoto.id;

  useEffect(() => {
    activeCarouselPhotoRef.current = activeCarouselPhoto;
  }, [activeCarouselPhoto]);

  const navigateCarouselTo = useCallback(
    (nextIdx: number) => {
      const targetPhoto = filteredPhotos[nextIdx];
      const hasExistingComments = targetPhoto
        ? (photoComments[targetPhoto.id] || []).length > 0
        : false;

      manuallyClosedCommentPhotoIdRef.current = null;
      setCarouselIndex(nextIdx);
      setActiveCommentPhotoId(hasExistingComments && targetPhoto ? targetPhoto.id : null);
      setEditingCommentId(null);
      setEditingCommentText('');
      setCarouselZoom(1);
      setCarouselPan({ x: 0, y: 0 });
      setActiveEmotePickerId(null);
      setActiveShareMenuId(null);
      setShowMoreActionsMenu(false);
    },
    [filteredPhotos, photoComments]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (carouselIndex === null) return;
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

      if (e.key === 'Escape') {
        setCarouselIndex(null);
        setCarouselZoom(1);
        setCarouselPan({ x: 0, y: 0 });
        setShowCarouselInfo(false);
        setActiveCommentPhotoId(null);
        setEditingCommentId(null);
        setEditingCommentText('');
        setActiveEmotePickerId(null);
        setActiveShareMenuId(null);
        setShowMoreActionsMenu(false);
      } else if (!isTyping && filteredPhotos.length > 1) {
        if (e.key === 'ArrowLeft') {
          const nextIdx = (carouselIndex - 1 + filteredPhotos.length) % filteredPhotos.length;
          navigateCarouselTo(nextIdx);
        } else if (e.key === 'ArrowRight') {
          const nextIdx = (carouselIndex + 1) % filteredPhotos.length;
          navigateCarouselTo(nextIdx);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [carouselIndex, filteredPhotos.length, navigateCarouselTo]);

  const handleCarouselTouchStart = (e: React.TouchEvent) => {
    if (carouselZoom > 1) return;
    touchStartX.current = e.touches[0].clientX;
  };

  const handleCarouselTouchEnd = (e: React.TouchEvent) => {
    if (carouselZoom > 1 || touchStartX.current === null || carouselIndex === null || filteredPhotos.length <= 1) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 45) {
      const nextIdx =
        diff > 0
          ? (carouselIndex + 1) % filteredPhotos.length
          : (carouselIndex - 1 + filteredPhotos.length) % filteredPhotos.length;
      navigateCarouselTo(nextIdx);
    }
    touchStartX.current = null;
  };

  const resetAllFilters = () => {
    setQuickFilter('all');
    setSelectedDate(null);
    setSelectedMonth(null);
    setRangeStart('');
    setRangeEnd('');
    setSelectedAlbum('Semua');
    setSelectedLocation('Semua');
    setSearchQuery('');
  };

  const handleSelectCalendarDate = (dateStr: string) => {
    if (quickFilter === 'date' && selectedDate === dateStr) {
      setQuickFilter('all');
      setSelectedDate(null);
      return;
    }
    setQuickFilter('date');
    setSelectedDate(dateStr);
    setSelectedMonth(null);
    setRangeStart('');
    setRangeEnd('');
    setSelectedAlbum('Semua');
    setSelectedLocation('Semua');
    setSearchQuery('');
    setShowMobileCalendar(false);
  };

  const openModal = (photo: Photo | null = null, prefillDate?: string, prefillAlbum?: string) => {
    setFilesToUpload([]);
    setFileTitles([]);
    setFileDates([]);
    setAllUploadSelected(false);
    setUploadProgress('');
    if (photo) {
      setEditingPhoto(photo);
      setPreviewUrls([photo.url]);
      setForm({
        date: photo.date,
        title: getManualPhotoTitle(photo, driveFileNames),
        location: photo.location,
        coords: photo.coords || '',
        category: photo.category,
        tone: photo.tone,
        camera: getPhotoFileName(photo, driveFileNames),
        exif: photo.exif || '',
        description: photo.description,
        url: photo.url
      });
    } else {
      setEditingPhoto(null);
      setPreviewUrls([]);
      const defaultAlbum =
        prefillAlbum ||
        (selectedAlbum !== 'Semua' && selectedAlbum !== 'Favorit'
          ? selectedAlbum
          : (allAlbums[0] || ''));
      setForm({
        date: prefillDate || selectedDate || todayStr,
        title: '',
        location: '',
        coords: '',
        category: defaultAlbum,
        tone: 'original',
        camera: '',
        exif: '',
        description: '',
        url: ''
      });
    }
    setShowModal(true);
  };

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const arr = Array.from(fileList);
    if (editingPhoto) {
      setFilesToUpload([arr[0]]);
      setFileTitles(['']);
      setFileDates([form.date || extractFileDateStr(arr[0], todayStr)]);
      setPreviewUrls([URL.createObjectURL(arr[0])]);
      setAllUploadSelected(true);
    } else {
      const detectedDates = arr.map((f) => extractFileDateStr(f, form.date || todayStr));
      setFilesToUpload((prev) => [...prev, ...arr]);
      setFileTitles((prev) => [...prev, ...arr.map(() => '')]);
      setFileDates((prev) => [...prev, ...detectedDates]);
      setPreviewUrls((prev) => [...prev, ...arr.map((f) => URL.createObjectURL(f))]);
      setAllUploadSelected(true);
      if (detectedDates[0]) {
        setForm((prev) => ({ ...prev, date: detectedDates[0] }));
      }
    }
  };

  const handleSelectAllUploadFiles = () => {
    if (filesToUpload.length === 0) {
      uploadInputRef.current?.click();
      return;
    }
    const nextState = !allUploadSelected;
    setAllUploadSelected(nextState);
    if (nextState) {
      setFileDates(filesToUpload.map((f) => extractFileDateStr(f, form.date || todayStr)));
      showToast(`Semua ${filesToUpload.length} foto terpilih & siap diunggah sesuai tanggalnya.`);
    } else {
      showToast('Tanda pilih semua dinonaktifkan.');
    }
  };

  const removeSelectedFile = (index: number) => {
    setFilesToUpload((prev) => prev.filter((_, i) => i !== index));
    setFileTitles((prev) => prev.filter((_, i) => i !== index));
    setFileDates((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const updateIndividualTitle = (index: number, val: string) => {
    setFileTitles((prev) => {
      const next = [...prev];
      next[index] = val;
      return next;
    });
  };

  const updateIndividualDate = (index: number, val: string) => {
    setFileDates((prev) => {
      const next = [...prev];
      next[index] = val;
      return next;
    });
  };

  const handleSavePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    setUploadProgress('');

    const locationVal = form.location.trim() || 'Indonesia';
    const coordsVal = form.coords.trim() || '-6.3854° S, 106.8682° E';
    const albumVal = form.category.trim() || allAlbums[0] || 'Album';

    if (albumVal && !allAlbums.some((a) => a.toLowerCase() === albumVal.toLowerCase())) {
      const next = [...allAlbums, albumVal];
      persistAlbums(next);
      try {
        await supabase
          .from('albums')
          .upsert({ name: albumVal, created_by: profile.id }, { onConflict: 'name' });
      } catch {
        // Abaikan jika tabel albums belum ada
      }
    }

    if (editingPhoto) {
      const cleanFileBase = form.camera.trim() || getPhotoFileName(editingPhoto, driveFileNames);
      let finalDriveName = cleanFileBase;

      if (editingPhoto.drive_url) {
        setUploadProgress('Mengubah nama file di Google Drive...');
        const renamedDrive = await renameFileInGoogleDrive(editingPhoto.drive_url, cleanFileBase);
        if (renamedDrive) finalDriveName = renamedDrive;
      }

      const manualTitleVal = form.title.trim();
      const payload = {
        date: form.date,
        title: manualTitleVal || cleanFileBase,
        location: locationVal,
        coords: coordsVal,
        category: albumVal,
        tone: form.tone,
        camera: finalDriveName,
        exif: '',
        description: form.description.trim(),
      };

      const { error } = await supabase.from('photos').update(payload).eq('id', editingPhoto.id);
      if (error) showToast('Gagal menyimpan perubahan: ' + error.message);
      else {
        setDriveFileNames((prev) => ({ ...prev, [editingPhoto.id]: finalDriveName }));
        showToast('Perubahan & nama file berhasil disimpan (Supabase & Google Drive)!');
        setShowModal(false);
        fetchPhotos(false);
      }
      setUploading(false);
      setUploadProgress('');
      return;
    }

    if (filesToUpload.length === 0) {
      showToast('Pilih minimal 1 file foto terlebih dahulu.');
      setUploading(false);
      return;
    }

    let driveConfig: { accessToken: string; folderId: string | null } | null = null;
    let driveWarning = '';
    setUploadProgress(`Menghubungkan folder album "${albumVal}" di Google Drive...`);
    const tokenData = await fetchDriveTokenSafe();
    if (tokenData.configured && tokenData.accessToken) {
      const albumFolderId = await getOrCreateDriveAlbumFolder(
        albumVal,
        tokenData.accessToken,
        tokenData.folderId
      );
      driveConfig = { accessToken: tokenData.accessToken, folderId: albumFolderId };
    } else {
      driveWarning = tokenData.reason || 'Token Google Drive belum aktif';
    }

    const recordsToInsert = [];
    let driveSuccessCount = 0;

    for (let i = 0; i < filesToUpload.length; i++) {
      const file = filesToUpload[i];
      const detectedPhotoDate = fileDates[i] || extractFileDateStr(file, form.date || todayStr);
      const perPhotoTitle = (fileTitles[i] || '').trim();
      const generalTitle = form.title.trim();
      const finalTitle =
        perPhotoTitle ||
        (generalTitle
          ? filesToUpload.length > 1
            ? `${generalTitle} (${i + 1})`
            : generalTitle
          : '');

      setUploadProgress(`[${i + 1}/${filesToUpload.length}] Mengunggah ke Drive & mengompres foto...`);

      const drivePromise = driveConfig
        ? uploadOriginalToGoogleDrive(file, driveConfig.accessToken, driveConfig.folderId)
        : Promise.resolve(null);
      const compressedPromise = compressImageForSupabase(file);

      const [driveSettled, compressedSettled] = await Promise.allSettled([drivePromise, compressedPromise]);

      const driveRes = driveSettled.status === 'fulfilled' ? driveSettled.value : null;
      const driveLink = driveRes?.url || null;
      const driveFileName = driveRes?.name || file.name;
      if (driveRes) driveSuccessCount++;
      else if (driveConfig && !driveWarning) driveWarning = 'Gagal mengunggah file asli ke Google Drive';

      let photoUrl = '';
      if (compressedSettled.status === 'fulfilled') {
        const { blob, ext, mime } = compressedSettled.value;
        const filePath = `${profile.id}/${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from('gallery-photos')
          .upload(filePath, blob, { contentType: mime });

        if (!uploadErr) {
          const { data: pub } = supabase.storage.from('gallery-photos').getPublicUrl(filePath);
          photoUrl = pub.publicUrl;
        }
      }

      if (!photoUrl && driveLink) {
        photoUrl = `/api/drive-download?driveUrl=${encodeURIComponent(driveLink)}&name=${encodeURIComponent(driveFileName)}`;
      }

      if (!photoUrl) {
        showToast(`Gagal mengunggah ${file.name}.`);
        continue;
      }

      recordsToInsert.push({
        uploaded_by: profile.id,
        date: detectedPhotoDate,
        title: finalTitle,
        location: locationVal,
        coords: coordsVal,
        category: albumVal,
        tone: form.tone,
        camera: driveFileName,
        exif: '',
        description: form.description.trim(),
        url: photoUrl,
        drive_url: driveLink
      });
    }

    if (recordsToInsert.length > 0) {
      const { error } = await supabase.from('photos').insert(recordsToInsert);
      if (error) showToast('Gagal menyimpan ke database: ' + error.message);
      else {
        const driveNote =
          driveSuccessCount > 0
            ? ` (${driveSuccessCount} asli masuk ke folder "${albumVal}" Google Drive)`
            : driveWarning
            ? ` (Google Drive: ${driveWarning})`
            : '';
        showToast(`${recordsToInsert.length} foto masuk ke tanggalnya di folder "${albumVal}"${driveNote}!`);
        setShowModal(false);
        fetchPhotos(false);
      }
    }

    setUploadProgress('');
    setUploading(false);
  };

  const updatePhotoField = async (photo: Photo, field: keyof Photo, value: string | boolean) => {
    setPhotos((prev) => prev.map((p) => (p.id === photo.id ? { ...p, [field]: value } : p)));
    const { error } = await supabase.from('photos').update({ [field]: value }).eq('id', photo.id);
    if (!error) {
      setInlineSaved(true);
      setTimeout(() => setInlineSaved(false), 1800);
    }
  };

  const deletePhoto = async (photo: Photo) => {
    const label = getManualPhotoTitle(photo, driveFileNames) || 'momen ini';
    if (!confirm(`Hapus "${label}"? File aslinya di Google Drive juga akan ikut dihapus.`)) return;
    const { error } = await supabase.from('photos').delete().eq('id', photo.id);
    if (error) showToast('Tidak memiliki izin untuk menghapus foto ini.');
    else {
      const storagePath = extractSupabaseStoragePath(photo.url);
      if (storagePath) {
        await supabase.storage.from('gallery-photos').remove([storagePath]);
      }
      if (photo.drive_url) {
        await deleteFilesFromGoogleDrive([photo.drive_url]);
      }
      setCarouselIndex(null);
      setCarouselZoom(1);
      setCarouselPan({ x: 0, y: 0 });
      setShowCarouselInfo(false);
      setActiveCommentPhotoId(null);
      setEditingCommentId(null);
      setEditingCommentText('');
      setActiveEmotePickerId(null);
      setActiveShareMenuId(null);
      setShowMoreActionsMenu(false);
      setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
      showToast('Momen berhasil dihapus (termasuk Google Drive).');
    }
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
    if (next.size > 0 && !selectionMode) setSelectionMode(true);
    if (next.size === 0) setSelectionMode(false);
  };

  const exitSelection = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  const bulkUpdate = async (patch: Partial<Photo>, successMsg: string) => {
    const ids = Array.from(selectedIds);
    if (!ids.length) return;
    const { error } = await supabase.from('photos').update(patch).in('id', ids);
    if (error) {
      showToast('Gagal memperbarui foto terpilih: ' + error.message);
      return;
    }
    setPhotos((prev) => prev.map((p) => (selectedIds.has(p.id) ? { ...p, ...patch } : p)));
    showToast(successMsg);
    exitSelection();
  };

  const bulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (!ids.length || !confirm(`Hapus ${ids.length} foto terpilih? File aslinya di Google Drive juga akan ikut dihapus.`)) return;
    const toRemove = photos.filter((p) => selectedIds.has(p.id));
    const { error } = await supabase.from('photos').delete().in('id', ids);
    if (error) showToast('Gagal menghapus beberapa foto (hanya pemilik/admin yang bisa menghapus).');
    else {
      const paths = toRemove
        .map((p) => extractSupabaseStoragePath(p.url))
        .filter((path): path is string => Boolean(path));
      if (paths.length > 0) {
        await supabase.storage.from('gallery-photos').remove(paths);
      }
      const driveUrls = toRemove
        .map((p) => p.drive_url)
        .filter((u): u is string => Boolean(u));
      if (driveUrls.length > 0) {
        await deleteFilesFromGoogleDrive(driveUrls);
      }
      setPhotos((prev) => prev.filter((p) => !selectedIds.has(p.id)));
      showToast(`${ids.length} foto berhasil dihapus (termasuk Google Drive).`);
      exitSelection();
    }
  };

  const handleDropToDate = async (photoId: string, targetDate: string) => {
    const target = photos.find((p) => p.id === photoId);
    if (!target || target.date === targetDate || !canModify(target)) return;
    setPhotos((prev) => prev.map((p) => (p.id === photoId ? { ...p, date: targetDate } : p)));
    const { error } = await supabase.from('photos').update({ date: targetDate }).eq('id', photoId);
    if (!error) showToast(`Foto dipindahkan ke ${formatTanggalIndo(targetDate)}`);
  };

  const photosByDate = useMemo(() => {
    const map: Record<string, Photo[]> = {};
    photos.forEach((p) => {
      if (!map[p.date]) map[p.date] = [];
      map[p.date].push(p);
    });
    return map;
  }, [photos]);

  const monthCounts = useMemo(() => {
    const counts = Array(12).fill(0);
    photos.forEach((p) => {
      const [py, pm] = p.date.split('-').map(Number);
      if (py === calYear) counts[pm - 1]++;
    });
    return counts;
  }, [photos, calYear]);

  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const startOffset = (firstDay + 6) % 7;
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  const groupedDates = useMemo(() => {
    const groups: Record<string, Photo[]> = {};
    filteredPhotos.forEach((p) => {
      if (!groups[p.date]) groups[p.date] = [];
      groups[p.date].push(p);
    });
    return Object.entries(groups).sort(([a], [b]) => (sortOrder === 'desc' ? b.localeCompare(a) : a.localeCompare(b)));
  }, [filteredPhotos, sortOrder]);

  const groupedByAlbum = useMemo(() => {
    const groups: Record<string, Photo[]> = {};
    filteredPhotos.forEach((p) => {
      const alb = p.category || 'Album';
      if (!groups[alb]) groups[alb] = [];
      groups[alb].push(p);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredPhotos]);

  const hasActiveFilter = quickFilter !== 'all' || selectedAlbum !== 'Semua' || selectedLocation !== 'Semua' || searchQuery !== '';

  const openPhotoPreview = (photo: Photo, idx: number) => {
    const hasExistingComments = (photoComments[photo.id] || []).length > 0;
    manuallyClosedCommentPhotoIdRef.current = null;
    setCarouselZoom(1);
    setCarouselPan({ x: 0, y: 0 });
    setShowCarouselInfo(false);
    setActiveCommentPhotoId(hasExistingComments ? photo.id : null);
    setEditingCommentId(null);
    setEditingCommentText('');
    setActiveEmotePickerId(null);
    setActiveShareMenuId(null);
    setShowMoreActionsMenu(false);
    setCarouselIndex(idx);
  };

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div
        className={`relative min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden flex flex-col ${palette.bgMain} ${palette.textPrimary} [-webkit-text-size-adjust:100%] ${
          isAnyPopupOpen ? 'overflow-hidden h-[100dvh]' : ''
        }`}
      >
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <div className={`absolute -top-32 -left-24 w-[360px] h-[360px] sm:w-[520px] sm:h-[520px] rounded-full ${palette.softBg} blur-[110px] opacity-80`} />
          <div className={`absolute bottom-0 right-0 w-[300px] h-[300px] sm:w-[460px] sm:h-[460px] rounded-full ${palette.softBg} blur-[120px] opacity-60`} />
        </div>

        {toast && (
          <div className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-[95] px-4 py-3 rounded-2xl bg-zinc-900/90 backdrop-blur-2xl text-white border border-white/15 shadow-2xl text-xs font-medium text-center sm:text-left animate-modal">
            {toast}
          </div>
        )}

        {/* TOPBAR */}
        <header className={`relative shrink-0 sticky top-0 z-30 ${palette.bgCard} border-b ${palette.border} pt-[max(0.25rem,env(safe-area-inset-top))]`}>
          <div className="w-full px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl overflow-hidden shadow-md ring-1 ring-white/20 shrink-0">
                <img src="/icon.jpg" alt="Pixora" className="w-full h-full object-cover" />
              </div>
              <div className="min-w-0">
                <h1 className={`font-editorial font-bold text-base sm:text-2xl leading-none tracking-tight ${palette.textPrimary} truncate`}>
                  Pixora
                </h1>
                <p className={`text-[11px] ${palette.textSecondary} hidden sm:block mt-0.5 truncate`}>
                  Galeri Bersama • {displayName || profile.email}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {profile.role === 'admin' && (
                <button
                  onClick={onOpenAdmin}
                  title="Panel Admin"
                  className={`h-9 sm:h-10 px-2.5 sm:px-3.5 flex items-center justify-center gap-1.5 text-xs font-semibold ${neutralHeaderBtnClass}`}
                >
                  <ShieldCheck className={`w-4 h-4 ${palette.text} shrink-0`} />
                  <span className="hidden sm:inline">Admin</span>
                </button>
              )}

              <button
                onClick={toggleTheme}
                title={darkMode ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
                className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center ${neutralHeaderBtnClass}`}
              >
                {darkMode ? (
                  <Sun className={`w-4 h-4 ${palette.text}`} />
                ) : (
                  <Moon className={`w-4 h-4 ${palette.text}`} />
                )}
              </button>

              <button
                onClick={() => setShowSettings(true)}
                title="Pengaturan Pixora"
                className={`hidden lg:flex w-10 h-10 items-center justify-center rounded-xl border transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                  showSettings
                    ? `${palette.bg} text-white border-transparent`
                    : `${palette.border} ${palette.bgCard} ${palette.text} hover:opacity-90`
                }`}
              >
                <Settings className="w-4 h-4" />
              </button>

              <button
                onClick={onLogout}
                title="Keluar Akun"
                className={`h-9 sm:h-10 w-9 sm:w-auto px-0 sm:px-3.5 flex items-center justify-center gap-1.5 text-xs font-semibold ${neutralHeaderBtnClass}`}
              >
                <LogOut className={`w-4 h-4 ${palette.text} shrink-0`} />
                <span className="hidden md:inline"></span>
              </button>
            </div>
          </div>
        </header>

        <main className="relative z-10 flex-1 w-full px-2.5 sm:px-6 py-2.5 sm:py-4 lg:py-5 flex flex-col lg:flex-row gap-3 sm:gap-5 lg:gap-6 lg:overflow-hidden min-h-0">
          <CalendarSidebar
            palette={palette}
            isAnyPopupOpen={isAnyPopupOpen}
            showMobileCalendar={showMobileCalendar}
            setShowMobileCalendar={setShowMobileCalendar}
            quickFilter={quickFilter}
            setQuickFilter={setQuickFilter}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            selectedMonth={selectedMonth}
            setSelectedMonth={setSelectedMonth}
            currentYM={currentYM}
            todayStr={todayStr}
            calYear={calYear}
            setCalYear={setCalYear}
            calMonth={calMonth}
            setCalMonth={setCalMonth}
            startOffset={startOffset}
            daysInMonth={daysInMonth}
            photosByDate={photosByDate}
            onSelectDate={handleSelectCalendarDate}
            onDropToDate={handleDropToDate}
            rangeStart={rangeStart}
            setRangeStart={setRangeStart}
            rangeEnd={rangeEnd}
            setRangeEnd={setRangeEnd}
            monthCounts={monthCounts}
            stats={stats}
          />

          <section className="flex-1 w-full min-w-0 flex flex-col lg:h-full lg:overflow-hidden gap-2.5 sm:gap-4 lg:gap-5">
            {/* HEADER FILTER */}
            <div className={`shrink-0 ${palette.bgCard} rounded-2xl sm:rounded-3xl border ${palette.border} p-3 sm:p-4 space-y-2.5 sm:space-y-3 shadow-sm`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 min-w-0 flex-1">
                  {filterAlbumPills.map((alb) => (
                    <button
                      key={alb}
                      onClick={() => setSelectedAlbum(alb)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold whitespace-nowrap transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                        selectedAlbum === alb
                          ? `${palette.bg} text-white shadow-sm`
                          : `${palette.bgSoft} ${palette.textSecondary} hover:opacity-85`
                      }`}
                    >
                      {alb}
                    </button>
                  ))}
                </div>

                <div className={`${palette.bgSoft} p-1 rounded-xl grid grid-cols-4 sm:flex items-center justify-between sm:justify-start border ${palette.border} w-full sm:w-auto shrink-0`}>
                  {([
                    ['masonry', Columns3, 'Masonry'],
                    ['grid', LayoutGrid, 'Grid'],
                    ['timeline', CalendarRange, 'Timeline'],
                    ['hierarchy', Folder, 'Album']
                  ] as const).map(([mode, Icon, label]) => {
                    const active = viewMode === mode;
                    return (
                      <button
                        key={mode}
                        onClick={() => setViewMode(mode)}
                        className={`flex-1 sm:flex-initial flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-[10px] sm:text-xs font-semibold transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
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

              <div className={`flex flex-col sm:flex-row items-stretch sm:items-center sm:justify-end gap-2 pt-2.5 border-t ${palette.border}`}>
                <div className="flex items-center w-full sm:w-auto sm:max-w-[240px] lg:max-w-[260px]">
                  <div className="relative flex-1 min-w-0">
                    <Search className={`w-3.5 h-3.5 ${palette.text} pointer-events-none z-10 absolute left-3 top-1/2 -translate-y-1/2`} />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari judul, album, lokasi..."
                      className={`w-full pl-8 pr-3 py-2 rounded-xl ${palette.bgSoft} border ${palette.border} ${palette.textPrimary} text-xs focus:outline-none transition`}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2 shrink-0">
                  <div className="relative shrink-0">
                    <select
                      value={selectedLocation}
                      onChange={(e) => setSelectedLocation(e.target.value)}
                      className={`appearance-none w-full pl-2.5 sm:pl-3 pr-7 sm:pr-8 py-2 rounded-xl text-[11px] sm:text-xs font-semibold ${palette.bgSoft} border ${palette.border} ${palette.textPrimary} cursor-pointer truncate sm:max-w-[160px] focus:outline-none`}
                    >
                      <option value="Semua" className="bg-zinc-900 text-zinc-100">
                        Lokasi ({uniqueLocations.length})
                      </option>
                      {uniqueLocations.map((loc) => (
                        <option key={loc} value={loc} className="bg-zinc-900 text-zinc-100">
                          {loc}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className={`w-3.5 h-3.5 ${palette.text} pointer-events-none z-10 absolute right-2 sm:right-2.5 top-1/2 -translate-y-1/2`}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')}
                    className={`flex items-center justify-center gap-1 px-2.5 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-semibold ${palette.bgSoft} border ${palette.border} ${palette.textPrimary} hover:opacity-90 transition cursor-pointer shrink-0 touch-manipulation [-webkit-tap-highlight-color:transparent]`}
                  >
                    <ArrowDownUp className={`w-3.5 h-3.5 ${palette.text}`} />
                    <span>{sortOrder === 'desc' ? 'Terbaru' : 'Terlama'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setQuickAlbumName(''); setShowAddAlbumModal(true); }}
                    title="Tambah Album Baru"
                    className={`flex items-center justify-center gap-1 px-2.5 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-semibold border transition cursor-pointer shrink-0 touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                      showAddAlbumModal
                        ? `${palette.bg} text-white border-transparent shadow-sm`
                        : `${palette.bgSoft} ${palette.textPrimary} ${palette.border} hover:opacity-90`
                    }`}
                  >
                    <FolderPlus className={`w-3.5 h-3.5 ${showAddAlbumModal ? 'text-white' : palette.text}`} />
                    <span>Album</span>
                  </button>

                  {(viewMode === 'masonry' || viewMode === 'grid') && (
                    <button
                      type="button"
                      onClick={() => openModal(null)}
                      title="Tambah Momen Baru"
                      className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[11px] sm:text-xs font-semibold border transition cursor-pointer shrink-0 touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                        showModal
                          ? `${palette.bg} text-white border-transparent shadow-sm`
                          : `${palette.bgSoft} ${palette.textPrimary} ${palette.border} hover:opacity-90`
                      }`}
                    >
                      <Plus className={`w-3.5 h-3.5 ${showModal ? 'text-white' : palette.text}`} />
                      <span>Tambah Momen</span>
                    </button>
                  )}

                  {hasActiveFilter && (
                    <button
                      onClick={resetAllFilters}
                      className={`${neutralBtnClass} py-2 shrink-0`}
                    >
                      <RotateCcw className={`w-3.5 h-3.5 ${palette.text}`} />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div
              className={`flex-1 pr-0 sm:pr-1 pb-[calc(5.75rem+env(safe-area-inset-bottom))] lg:pb-12 min-h-0 overscroll-contain transform-gpu [-webkit-overflow-scrolling:touch] ${
                isAnyPopupOpen ? 'overflow-hidden' : 'lg:overflow-y-auto'
              }`}
            >
              {loading ? (
                <div className={`text-center py-20 text-xs sm:text-sm ${palette.textSecondary}`}>Memuat galeri dari cloud...</div>
              ) : filteredPhotos.length === 0 ? (
                <div className={`${palette.bgCard} rounded-2xl sm:rounded-3xl border ${palette.border} p-7 sm:p-12 text-center shadow-sm`}>
                  <div className={`w-12 h-12 sm:w-16 sm:h-16 rounded-2xl ${palette.bgSoft} border ${palette.border} ${palette.text} flex items-center justify-center mx-auto mb-3.5`}>
                    <CameraOff className="w-6 h-6 sm:w-8 sm:h-8" />
                  </div>
                  <h3 className={`font-editorial font-bold text-base sm:text-xl ${palette.textPrimary}`}>
                    Tidak Ada Momen Ditemukan
                  </h3>
                  <p className={`text-xs sm:text-sm ${palette.textSecondary} max-w-md mx-auto mt-1.5`}>
                    Belum ada foto pada tanggal ini. Kamu bisa langsung mengunggah momen baru di sini.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                    {hasActiveFilter && (
                      <button
                        onClick={resetAllFilters}
                        className={`${neutralBtnClass} px-4 py-2`}
                      >
                        <RotateCcw className={`w-3.5 h-3.5 ${palette.text}`} />
                        <span>Reset Filter</span>
                      </button>
                    )}
                    <button
                      onClick={() => openModal(null)}
                      className={`flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                        showModal
                          ? `${palette.bg} text-white border-transparent shadow-sm`
                          : `${palette.bgSoft} ${palette.textPrimary} ${palette.border} hover:opacity-90`
                      }`}
                    >
                      <Plus className={`w-3.5 h-3.5 ${showModal ? 'text-white' : palette.text}`} />
                      <span>Tambah Momen</span>
                    </button>
                  </div>
                </div>
              ) : viewMode === 'masonry' ? (
                <div className="columns-2 sm:columns-2 xl:columns-3 2xl:columns-4 gap-2.5 sm:gap-5">
                  {filteredPhotos.map((photo, idx) => (
                    <div key={photo.id} className="break-inside-avoid mb-2.5 sm:mb-5">
                      <PhotoCard
                        photo={photo}
                        manualTitle={getManualPhotoTitle(photo, driveFileNames)}
                        likeCount={getPhotoLikeCount(photo)}
                        commentCount={(photoComments[photo.id] || []).length}
                        isLikedByUser={Boolean(userReactions[getReactionKeyForUser(photo.id)])}
                        palette={palette}
                        showDate
                        isMasonry
                        photoFirstMobile
                        selectionMode={selectionMode}
                        isSelected={selectedIds.has(photo.id)}
                        canEdit={canModify(photo)}
                        onSelect={() => toggleSelect(photo.id)}
                        onOpen={() => {
                          if (selectionMode) toggleSelect(photo.id);
                          else openPhotoPreview(photo, idx);
                        }}
                        onEdit={() => openModal(photo)}
                        onDelete={() => deletePhoto(photo)}
                        onToggleFav={() => updatePhotoField(photo, 'favorite', !photo.favorite)}
                      />
                    </div>
                  ))}
                </div>
              ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2.5 sm:gap-4">
                  {filteredPhotos.map((photo, idx) => (
                    <PhotoCard
                      key={photo.id}
                      photo={photo}
                      manualTitle={getManualPhotoTitle(photo, driveFileNames)}
                      likeCount={getPhotoLikeCount(photo)}
                      commentCount={(photoComments[photo.id] || []).length}
                      isLikedByUser={Boolean(userReactions[getReactionKeyForUser(photo.id)])}
                      palette={palette}
                      showDate
                      isUniform
                      photoFirstMobile
                      selectionMode={selectionMode}
                      isSelected={selectedIds.has(photo.id)}
                      canEdit={canModify(photo)}
                      onSelect={() => toggleSelect(photo.id)}
                      onOpen={() => {
                        if (selectionMode) toggleSelect(photo.id);
                        else openPhotoPreview(photo, idx);
                      }}
                      onEdit={() => openModal(photo)}
                      onDelete={() => deletePhoto(photo)}
                      onToggleFav={() => updatePhotoField(photo, 'favorite', !photo.favorite)}
                    />
                  ))}
                </div>
              ) : viewMode === 'timeline' ? (
                <div className={`relative pl-6 sm:pl-10 space-y-5 sm:space-y-8 before:content-[''] before:absolute before:left-[11px] sm:before:left-[19px] before:top-4 before:bottom-4 before:w-[2px] ${palette.border}`}>
                  {groupedDates.map(([dateStr, items]) => {
                    const locs = [...new Set(items.map((i) => i.location).filter(Boolean))].join(' • ');
                    const parts = dateStr.split('-').map(Number);
                    const dayNum = parts[2] || '';
                    const monthShort = parts[1] ? BULAN_SINGKAT[parts[1] - 1] : '';
                    const isSingle = items.length === 1;

                    return (
                      <div key={dateStr} className="relative space-y-3 sm:space-y-4">
                        <div className={`absolute -left-6 sm:-left-10 top-1 w-6 h-6 sm:w-10 sm:h-10 rounded-full ${palette.bgCard} border-2 ${palette.border} flex flex-col items-center justify-center shadow-xs`}>
                          <span className={`font-mono font-bold text-[10px] sm:text-xs leading-none ${palette.text}`}>{dayNum}</span>
                          <span className={`hidden sm:block text-[8px] font-mono uppercase ${palette.textSecondary} leading-none mt-0.5`}>{monthShort}</span>
                        </div>

                        <div className={`${palette.bgCard} rounded-2xl border ${palette.border} px-3.5 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs`}>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className={`font-editorial font-bold text-sm sm:text-lg ${palette.textPrimary}`}>
                                {formatTanggalLengkap(dateStr)}
                              </h3>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold ${palette.softBg} ${palette.text}`}>
                                {items.length} foto
                              </span>
                            </div>
                            <p className={`text-[11px] ${palette.textSecondary} flex items-center gap-1 mt-0.5 truncate`}>
                              <MapPin className={`w-3 h-3 ${palette.text} shrink-0`} />
                              <span className="truncate">{locs}</span>
                            </p>
                          </div>

                          <button
                            onClick={() => openModal(null, dateStr)}
                            className={`self-start sm:self-center flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                              showModal
                                ? `${palette.bg} text-white border-transparent shadow-sm`
                                : `${palette.bgSoft} ${palette.textPrimary} ${palette.border} hover:opacity-90`
                            }`}
                          >
                            <Plus className={`w-3.5 h-3.5 ${showModal ? 'text-white' : palette.text}`} />
                            <span>Tambah Momen</span>
                          </button>
                        </div>

                        {isSingle ? (
                          (() => {
                            const photo = items[0];
                            const isSelected = selectedIds.has(photo.id);
                            const editable = canModify(photo);
                            const manualTitle = getManualPhotoTitle(photo, driveFileNames);
                            const pLikes = getPhotoLikeCount(photo);
                            const pComments = (photoComments[photo.id] || []).length;
                            const pLikedByMe = Boolean(userReactions[getReactionKeyForUser(photo.id)]);

                            return (
                              <article
                                draggable
                                onDragStart={(e) => e.dataTransfer.setData('text/plain', photo.id)}
                                onClick={() => {
                                  if (selectionMode) toggleSelect(photo.id);
                                  else openPhotoPreview(photo, filteredPhotos.findIndex((p) => p.id === photo.id));
                                }}
                                className={`group ${palette.bgCard} rounded-2xl sm:rounded-3xl border overflow-hidden flex flex-col md:flex-row cursor-pointer shadow-xs hover:shadow-xl transition-all duration-200 touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                                  isSelected ? `ring-2 ${palette.ring} border-transparent` : palette.border
                                }`}
                              >
                                <div className="relative aspect-[4/3] md:aspect-auto md:w-[46%] md:min-h-[260px] shrink-0 overflow-hidden">
                                  <img
                                    src={photo.url}
                                    alt={manualTitle || photo.location || 'Momen'}
                                    loading="lazy"
                                    decoding="async"
                                    className={`w-full h-full object-cover object-[50%_22%] tone-${photo.tone} group-hover:scale-105 transition-transform duration-500`}
                                  />

                                  <button
                                    onClick={(e) => { e.stopPropagation(); toggleSelect(photo.id); }}
                                    title="Pilih Foto"
                                    className={`absolute top-2.5 left-2.5 z-10 p-1 flex items-center justify-center transition-opacity cursor-pointer ${
                                      selectionMode || isSelected ? 'opacity-100' : 'opacity-80 sm:opacity-0 sm:group-hover:opacity-100'
                                    }`}
                                  >
                                    {isSelected ? (
                                      <CheckSquare className={`w-5 h-5 ${palette.text} drop-shadow`} />
                                    ) : (
                                      <Square className={`w-5 h-5 ${palette.text} drop-shadow`} />
                                    )}
                                  </button>
                                </div>

                                <div className="flex-1 p-3.5 sm:p-6 flex flex-col justify-between min-w-0">
                                  <div className="space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className={`px-2.5 py-0.5 rounded-xl text-[10px] font-mono uppercase ${palette.bgSoft} ${palette.textSecondary}`}>
                                        {photo.category || 'Album'}
                                      </span>
                                      {editable && (
                                        <div className="flex items-center gap-2">
                                          <button
                                            onClick={(e) => { e.stopPropagation(); openModal(photo); }}
                                            title="Edit Momen"
                                            className="p-1 flex items-center justify-center transition cursor-pointer"
                                          >
                                            <Pencil className={`w-4 h-4 ${palette.text}`} />
                                          </button>
                                          <button
                                            onClick={(e) => { e.stopPropagation(); deletePhoto(photo); }}
                                            title="Hapus Momen"
                                            className="p-1 flex items-center justify-center transition cursor-pointer"
                                          >
                                            <Trash2 className={`w-4 h-4 ${palette.text}`} />
                                          </button>
                                        </div>
                                      )}
                                    </div>

                                    {manualTitle && (
                                      <h4 className={`font-editorial font-bold text-base sm:text-2xl ${palette.textPrimary} leading-snug`}>
                                        {manualTitle}
                                      </h4>
                                    )}

                                    {photo.description && (
                                      <p className={`text-xs sm:text-sm ${palette.textSecondary} leading-relaxed whitespace-pre-line`}>
                                        {photo.description}
                                      </p>
                                    )}
                                  </div>

                                  <div className={`pt-2.5 mt-3 border-t ${palette.border} flex items-center justify-between gap-2 text-[11px] ${palette.textSecondary}`}>
                                    <span className="flex items-center gap-1 truncate min-w-0">
                                      {photo.location && (
                                        <>
                                          <MapPin className={`w-3 h-3 ${palette.text} shrink-0`} />
                                          <span className="truncate">{photo.location}</span>
                                        </>
                                      )}
                                    </span>
                                    <div className="flex items-center gap-2.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); updatePhotoField(photo, 'favorite', !photo.favorite); }}
                                        title="Tag Foto Favorit"
                                        className="inline-flex items-center p-0.5 cursor-pointer"
                                      >
                                        <Bookmark className={`w-3.5 h-3.5 ${photo.favorite ? `fill-current ${palette.text}` : palette.text}`} />
                                      </button>
                                      <span className="inline-flex items-center gap-1 font-mono text-[10px]">
                                        <Heart className={`w-3 h-3 ${pLikedByMe ? `fill-current ${palette.text}` : palette.text}`} />
                                        <span>{formatCountBadge(pLikes)}</span>
                                      </span>
                                      <span className={`inline-flex items-center gap-1 font-mono text-[10px] ${pComments > 0 ? palette.text : ''}`}>
                                        <MessageCircle className={`w-3 h-3 ${pComments > 0 ? `${palette.text} fill-current/20` : palette.textSecondary}`} />
                                        <span>{formatCountBadge(pComments)}</span>
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </article>
                            );
                          })()
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-2.5 sm:gap-4">
                            {items.map((photo) => (
                              <PhotoCard
                                key={photo.id}
                                photo={photo}
                                manualTitle={getManualPhotoTitle(photo, driveFileNames)}
                                likeCount={getPhotoLikeCount(photo)}
                                commentCount={(photoComments[photo.id] || []).length}
                                isLikedByUser={Boolean(userReactions[getReactionKeyForUser(photo.id)])}
                                palette={palette}
                                isUniform
                                photoFirstMobile
                                selectionMode={selectionMode}
                                isSelected={selectedIds.has(photo.id)}
                                canEdit={canModify(photo)}
                                onSelect={() => toggleSelect(photo.id)}
                                onOpen={() => {
                                  if (selectionMode) toggleSelect(photo.id);
                                  else openPhotoPreview(photo, filteredPhotos.findIndex((p) => p.id === photo.id));
                                }}
                                onEdit={() => openModal(photo)}
                                onDelete={() => deletePhoto(photo)}
                                onToggleFav={() => updatePhotoField(photo, 'favorite', !photo.favorite)}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-3.5 sm:space-y-5">
                  {groupedByAlbum.map(([albumName, items]) => {
                    const isCollapsed = collapsedAlbums.has(albumName);
                    return (
                      <div
                        key={albumName}
                        className={`${palette.bgCard} rounded-2xl sm:rounded-3xl border ${palette.border} overflow-hidden shadow-xs`}
                      >
                        <div className={`px-3.5 sm:px-5 py-3 flex items-center justify-between gap-2.5 ${palette.bgSoft} border-b ${palette.border}`}>
                          <button
                            type="button"
                            onClick={() => toggleAlbumCollapse(albumName)}
                            className="flex items-center gap-2.5 min-w-0 text-left flex-1 cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent]"
                          >
                            <ChevronDown
                              className={`w-4 h-4 ${palette.text} shrink-0 transition-transform duration-200 ${
                                isCollapsed ? '-rotate-90' : ''
                              }`}
                            />
                            <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl ${palette.bgCard} border ${palette.border} flex items-center justify-center shrink-0`}>
                              <Folder className={`w-4 h-4 ${palette.text}`} />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <h3 className={`font-editorial font-bold text-sm sm:text-lg ${palette.textPrimary} truncate`}>
                                  {albumName}
                                </h3>
                                <span className={`px-2 py-0.5 rounded-xl text-[10px] font-mono ${palette.bgSoft} ${palette.textSecondary} shrink-0`}>
                                  {items.length} foto
                                </span>
                              </div>
                              <p className={`text-[10px] sm:text-[11px] ${palette.textSecondary} truncate`}>
                                Pixora / {albumName}
                              </p>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => openModal(null, undefined, albumName)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer shrink-0 touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                              showModal
                                ? `${palette.bg} text-white border-transparent shadow-sm`
                                : `${palette.bgSoft} ${palette.textPrimary} ${palette.border} hover:opacity-90`
                            }`}
                          >
                            <Plus className={`w-3.5 h-3.5 ${showModal ? 'text-white' : palette.text}`} />
                            <span className="hidden sm:inline">Upload ke Album</span>
                          </button>
                        </div>

                        {!isCollapsed && (
                          <div className="p-2.5 sm:p-5 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2.5 sm:gap-4">
                            {items.map((photo) => (
                              <PhotoCard
                                key={photo.id}
                                photo={photo}
                                manualTitle={getManualPhotoTitle(photo, driveFileNames)}
                                likeCount={getPhotoLikeCount(photo)}
                                commentCount={(photoComments[photo.id] || []).length}
                                isLikedByUser={Boolean(userReactions[getReactionKeyForUser(photo.id)])}
                                palette={palette}
                                showDate
                                isUniform
                                photoFirstMobile
                                selectionMode={selectionMode}
                                isSelected={selectedIds.has(photo.id)}
                                canEdit={canModify(photo)}
                                onSelect={() => toggleSelect(photo.id)}
                                onOpen={() => {
                                  if (selectionMode) toggleSelect(photo.id);
                                  else openPhotoPreview(photo, filteredPhotos.findIndex((p) => p.id === photo.id));
                                }}
                                onEdit={() => openModal(photo)}
                                onDelete={() => deletePhoto(photo)}
                                onToggleFav={() => updatePhotoField(photo, 'favorite', !photo.favorite)}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </main>

        {selectedIds.size === 0 && !isAnyPopupOpen && (
          <nav className="lg:hidden fixed bottom-2 left-3 right-3 z-30 pb-[max(0.2rem,env(safe-area-inset-bottom))] pointer-events-none">
            <div className="pointer-events-auto max-w-md mx-auto px-2 py-1.5 rounded-full bg-zinc-900/65 dark:bg-zinc-900/70 backdrop-blur-2xl border border-white/20 shadow-[0_12px_32px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.18)] grid grid-cols-5 items-center text-white [-webkit-tap-highlight-color:transparent]">
              <button
                onClick={() => { setShowMobileCalendar(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-2 rounded-full text-[10px] font-semibold cursor-pointer touch-manipulation transition ${
                  !showMobileCalendar ? 'bg-white/15 text-white' : 'text-zinc-300 hover:text-white'
                }`}
              >
                <LayoutGrid className={`w-4 h-4 ${palette.text}`} />
                <span>Galeri</span>
              </button>

              <button
                onClick={() => {
                  setShowMobileCalendar(!showMobileCalendar);
                  if (!showMobileCalendar) window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-2 rounded-full text-[10px] font-semibold cursor-pointer touch-manipulation transition ${
                  showMobileCalendar ? 'bg-white/15 text-white' : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Calendar className={`w-4 h-4 ${palette.text}`} />
                <span>Kalender</span>
              </button>

              <button
                onClick={() => openModal(null)}
                aria-label="Upload Momen Baru"
                className="flex flex-col items-center justify-center cursor-pointer touch-manipulation"
              >
                <span className={`w-10 h-10 rounded-full ${palette.bg} text-white shadow-lg flex items-center justify-center ring-2 ring-white/30 transition active:scale-95`}>
                  <Plus className="w-5 h-5 text-white" />
                </span>
              </button>

              <button
                onClick={() => {
                  setShowMobileCalendar(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  setTimeout(() => searchInputRef.current?.focus(), 200);
                }}
                className="flex flex-col items-center justify-center gap-0.5 py-1.5 px-2 rounded-full text-[10px] font-semibold text-zinc-300 hover:text-white cursor-pointer touch-manipulation transition"
              >
                <Search className={`w-4 h-4 ${palette.text}`} />
                <span>Cari</span>
              </button>

              <button
                onClick={() => setShowSettings(true)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-2 rounded-full text-[10px] font-semibold cursor-pointer touch-manipulation transition ${
                  showSettings ? 'bg-white/15 text-white' : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Settings className={`w-4 h-4 ${palette.text}`} />
                <span>Atur</span>
              </button>
            </div>
          </nav>
        )}

        {/* MODAL TAMBAH ALBUM BARU */}
        {showAddAlbumModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xl p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className={`${palette.bgCard} rounded-2xl max-w-[280px] w-full border ${palette.border} overflow-hidden shadow-2xl animate-modal flex flex-col`}>
              <div className={`px-3.5 py-2.5 border-b ${palette.border} flex items-center justify-between gap-2 shrink-0`}>
                <div className="flex items-center gap-1.5 min-w-0">
                  <FolderPlus className={`w-4 h-4 ${palette.text} shrink-0`} />
                  <h3 className="font-editorial font-bold text-sm truncate">Tambah Album Baru</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddAlbumModal(false)}
                  className="p-1 rounded-lg hover:opacity-80 shrink-0 cursor-pointer"
                >
                  <X className={`w-3.5 h-3.5 ${palette.text}`} />
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const clean = quickAlbumName.trim();
                  if (!clean) return;
                  await handleAddAlbum(clean);
                  setSelectedAlbum(clean);
                  setQuickAlbumName('');
                  setShowAddAlbumModal(false);
                }}
                className="p-3.5 space-y-3"
              >
                <div>
                  <label className="block text-[11px] font-semibold mb-1.5">Nama Album</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={quickAlbumName}
                    onChange={(e) => setQuickAlbumName(e.target.value)}
                    placeholder="Masukkan nama album"
                    className={`w-full h-9 px-3 rounded-xl ${palette.bgSoft} border ${palette.border} ${palette.textPrimary} text-xs focus:outline-none transition`}
                  />
                </div>
                <div className={`pt-2.5 border-t ${palette.border} grid grid-cols-2 gap-2`}>
                  <button
                    type="button"
                    onClick={() => setShowAddAlbumModal(false)}
                    className="w-full h-9 flex items-center justify-center rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white shadow-sm transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className={`w-full h-9 flex items-center justify-center rounded-xl text-xs font-semibold ${palette.bg} text-white hover:opacity-90 shadow-sm transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent]`}
                  >
                    Simpan
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <SettingsModal
          open={showSettings}
          onClose={() => setShowSettings(false)}
          palette={palette}
          paletteKey={paletteKey}
          neutralBtnClass={neutralBtnClass}
          settingsTab={settingsTab}
          setSettingsTab={setSettingsTab}
          onChangePalette={changePalette}
          profile={profile}
          displayName={displayName}
          setDisplayName={setDisplayName}
          savingProfile={savingProfile}
          onSaveProfile={saveProfileName}
          onLogout={onLogout}
          allAlbums={allAlbums}
          albumPhotoCounts={albumPhotoCounts}
          newAlbumInput={newAlbumInput}
          setNewAlbumInput={setNewAlbumInput}
          onAddAlbum={handleAddAlbum}
          editingAlbumName={editingAlbumName}
          setEditingAlbumName={setEditingAlbumName}
          editingAlbumValue={editingAlbumValue}
          setEditingAlbumValue={setEditingAlbumValue}
          savingAlbumAction={savingAlbumAction}
          onRenameAlbum={handleRenameAlbum}
          onDeleteAlbum={handleDeleteAlbum}
          stats={stats}
          syncingDrive={syncingDrive}
          onSyncDrive={() => syncDeletedDrivePhotos(photos, true)}
        />

        {selectedIds.size > 0 && (
          <div className="fixed bottom-4 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-40 flex flex-wrap items-center justify-center gap-2 px-3 sm:px-4 py-2.5 sm:py-3 rounded-2xl bg-zinc-900/80 backdrop-blur-2xl text-white shadow-2xl border border-white/15 sm:max-w-[95vw] pb-[max(0.65rem,env(safe-area-inset-bottom))] animate-modal">
            <div className="flex items-center gap-2 pr-2 border-r border-white/15">
              <span className={`w-6 h-6 rounded-full ${palette.bg} text-xs font-mono font-bold flex items-center justify-center`}>
                {selectedIds.size}
              </span>
              <span className="text-xs font-semibold hidden sm:inline">Terpilih</span>
            </div>

            <button
              onClick={() => bulkUpdate({ favorite: true }, `${selectedIds.size} foto ditambahkan ke Album Favorit`)}
              className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-zinc-100 transition cursor-pointer"
            >
              <Bookmark className={`w-3.5 h-3.5 ${palette.text}`} />
              <span>Favorit</span>
            </button>

            <div className="w-32 sm:w-44">
              <AlbumDropdown
                value=""
                albums={allAlbums}
                placeholder="Pindah Album..."
                direction="up"
                palette={palette}
                compact
                onAddAlbum={handleAddAlbum}
                onChange={(val) => {
                  if (val) bulkUpdate({ category: val }, `Dipindah ke album ${val}`);
                }}
              />
            </div>

            <IndoDateInput
              value=""
              placeholder="Tanggal"
              iconClass={palette.text}
              onChange={(val) => {
                if (val) bulkUpdate({ date: val }, `Tanggal dipindah ke ${formatTanggalIndo(val)}`);
              }}
              className="px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-zinc-100"
            />

            <button
              onClick={bulkDelete}
              className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-zinc-100 transition cursor-pointer"
            >
              <Trash2 className={`w-3.5 h-3.5 ${palette.text}`} />
              <span>Hapus</span>
            </button>

            <button onClick={exitSelection} className="p-1.5 rounded-xl hover:bg-white/10 cursor-pointer">
              <X className={`w-4 h-4 ${palette.text}`} />
            </button>
          </div>
        )}

        <UploadEditModal
          open={showModal}
          onClose={() => setShowModal(false)}
          palette={palette}
          neutralBtnClass={neutralBtnClass}
          editingPhoto={editingPhoto}
          form={form}
          setForm={setForm}
          filesToUpload={filesToUpload}
          setFilesToUpload={setFilesToUpload}
          fileTitles={fileTitles}
          setFileTitles={setFileTitles}
          fileDates={fileDates}
          setFileDates={setFileDates}
          previewUrls={previewUrls}
          setPreviewUrls={setPreviewUrls}
          allUploadSelected={allUploadSelected}
          setAllUploadSelected={setAllUploadSelected}
          uploadInputRef={uploadInputRef}
          allAlbums={allAlbums}
          onAddAlbum={handleAddAlbum}
          detectingLocation={detectingLocation}
          onDetectLocation={detectUploadLocation}
          onFilesSelected={handleFilesSelected}
          onSelectAllUploadFiles={handleSelectAllUploadFiles}
          onRemoveSelectedFile={removeSelectedFile}
          onUpdateIndividualTitle={updateIndividualTitle}
          onUpdateIndividualDate={updateIndividualDate}
          uploading={uploading}
          uploadProgress={uploadProgress}
          onSubmit={handleSavePhoto}
        />

        {/* MODAL PREVIEW FOTO (Full Page di HP + Ambience, Carousel, Zoom/Pan, Like, Emote, Komen, Share, Download/Edit/Hapus) */}
        {carouselIndex !== null && activeCarouselPhoto && (
          <div
            className="fixed inset-0 z-[80] h-[100dvh] w-screen bg-black/55 backdrop-blur-2xl flex items-center justify-center p-0 sm:p-3 md:p-4 overflow-hidden"
            onClick={() => {
              setCarouselIndex(null);
              setCarouselZoom(1);
              setCarouselPan({ x: 0, y: 0 });
              setShowCarouselInfo(false);
              setActiveCommentPhotoId(null);
              setEditingCommentId(null);
              setEditingCommentText('');
              setActiveEmotePickerId(null);
              setActiveShareMenuId(null);
              setShowMoreActionsMenu(false);
            }}
          >
            {/* Ambient Blur Glass Layer + Glow Palet + Vignette (aktif di HP & Desktop) */}
            <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
              <img
                src={activeCarouselPhoto.url}
                alt=""
                aria-hidden="true"
                className="w-full h-full object-cover scale-110 blur-[14px] sm:blur-[10px] opacity-100 saturate-125 transition-all duration-500"
              />
              <div
                className={`absolute -top-24 left-1/2 -translate-x-1/2 w-[420px] h-[240px] rounded-full ${palette.glow} blur-[110px] opacity-70`}
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/25 to-black/75 sm:from-black/25 sm:via-black/15 sm:to-black/35" />
            </div>

            {/* Top Bar: Counter + Reset Zoom + Close */}
            <div className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-3 right-3 sm:top-4 sm:left-4 sm:right-4 z-30 flex items-center justify-between gap-2 pointer-events-none">
              <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 text-white text-[11px] font-mono">
                <span>
                  {carouselIndex + 1} / {filteredPhotos.length}
                </span>
                {carouselZoom > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCarouselZoom(1);
                      setCarouselPan({ x: 0, y: 0 });
                    }}
                    className="px-2 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-[10px] cursor-pointer"
                  >
                    {Math.round(carouselZoom * 100)}% • Reset
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setCarouselIndex(null);
                  setCarouselZoom(1);
                  setCarouselPan({ x: 0, y: 0 });
                  setShowCarouselInfo(false);
                  setActiveCommentPhotoId(null);
                  setEditingCommentId(null);
                  setEditingCommentText('');
                  setActiveEmotePickerId(null);
                  setActiveShareMenuId(null);
                  setShowMoreActionsMenu(false);
                }}
                className="pointer-events-auto p-2.5 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 text-white hover:bg-black/80 cursor-pointer"
                title="Tutup"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Navigasi Prev / Next */}
            {filteredPhotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const nextIdx = (carouselIndex - 1 + filteredPhotos.length) % filteredPhotos.length;
                    navigateCarouselTo(nextIdx);
                  }}
                  className="fixed left-2 sm:left-5 top-1/2 -translate-y-1/2 z-30 p-2.5 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 text-white hover:bg-black/80 cursor-pointer"
                  title="Foto Sebelumnya"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const nextIdx = (carouselIndex + 1) % filteredPhotos.length;
                    navigateCarouselTo(nextIdx);
                  }}
                  className="fixed right-2 sm:right-5 top-1/2 -translate-y-1/2 z-30 p-2.5 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 text-white hover:bg-black/80 cursor-pointer"
                  title="Foto Berikutnya"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            {/* Wadah Bersama: Frame Foto Full-Page di HP + Kolom Komentar */}
            <div
              className="relative z-10 flex flex-col md:flex-row items-stretch justify-center w-full h-full md:w-auto md:h-auto max-w-none md:max-w-[96vw] max-h-[100dvh] md:max-h-[96dvh] rounded-none md:rounded-2xl overflow-hidden shadow-none md:shadow-[0_24px_80px_rgba(0,0,0,0.65)] ring-0 md:ring-1 md:ring-white/15"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Frame Foto */}
              <div
                className="relative flex-1 md:flex-initial flex items-center justify-center bg-black/25 md:bg-black/30 select-none overflow-hidden min-w-0 min-h-0"
                onWheel={handleCarouselWheel}
                onMouseDown={handlePhotoMouseDown}
                onMouseMove={handlePhotoMouseMove}
                onMouseUp={handlePhotoMouseUp}
                onMouseLeave={handlePhotoMouseUp}
                onTouchStart={handleCarouselTouchStart}
                onTouchEnd={handleCarouselTouchEnd}
              >
                <img
                  src={activeCarouselPhoto.url}
                  alt={getManualPhotoTitle(activeCarouselPhoto, driveFileNames) || 'Foto'}
                  draggable={false}
                  style={{
                    transform: `translate(${carouselPan.x}px, ${carouselPan.y}px) scale(${carouselZoom})`,
                  }}
                  className={`w-full h-full md:w-auto md:h-auto max-w-full ${
                    isCommentFormOpen
                      ? 'max-h-[60dvh] md:max-h-[94dvh] md:max-w-[68vw]'
                      : 'max-h-[100dvh] md:max-h-[94dvh] md:max-w-[94vw]'
                  } object-contain transition-transform duration-150 tone-${activeCarouselPhoto.tone} ${
                    carouselZoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
                  }`}
                />

                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

                {/* Caption Ambience Bawah (khusus HP saat komentar tertutup & tidak zoom) */}
                {!isCommentFormOpen && carouselZoom <= 1.15 && (
                  <div className="pointer-events-none md:hidden absolute left-4 right-16 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 text-white">
                    <p className="font-editorial font-bold text-sm truncate drop-shadow">
                      {getManualPhotoTitle(activeCarouselPhoto, driveFileNames) || activeCarouselPhoto.location || 'Momen Pixora'}
                    </p>
                    <p className="text-[11px] font-mono text-zinc-200/90 flex items-center gap-1.5 mt-0.5 truncate drop-shadow">
                      {activeCarouselPhoto.location && (
                        <>
                          <MapPin className={`w-3 h-3 shrink-0 ${palette.text}`} />
                          <span className="truncate">{activeCarouselPhoto.location}</span>
                          <span>•</span>
                        </>
                      )}
                      <span className="shrink-0">{formatTanggalIndo(activeCarouselPhoto.date)}</span>
                    </p>
                  </div>
                )}

                <div
                  className={`absolute right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] md:bottom-3 z-20 scale-90 sm:scale-100 origin-bottom-right transition-opacity duration-150 ${
                    carouselZoom > 1.15 ? 'opacity-0 pointer-events-none' : 'opacity-100'
                  }`}
                >
                  {renderPhotoActionDock(activeCarouselPhoto, false)}
                </div>
              </div>

              {/* Kolom Komentar: hanya muncul saat ikon komentar diklik atau ada komentar */}
              {isCommentFormOpen && (
                <aside
                  className="w-full md:w-[340px] lg:w-[360px] shrink-0 bg-zinc-900/45 backdrop-blur-2xl border-t md:border-t-0 md:border-l border-white/10 text-white flex flex-col self-stretch min-h-0 max-h-[38dvh] md:max-h-[94dvh]"
                  onClick={(e) => e.stopPropagation()}
                >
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
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase bg-white/10 text-zinc-200">
                        {activeCarouselPhoto.category || 'Album'}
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
                                        onClick={() => handleStartEditComment(c)}
                                        title="Edit komentar"
                                        className="p-1 rounded-lg hover:bg-white/15 text-zinc-300 hover:text-white transition cursor-pointer"
                                      >
                                        <Pencil className="w-3 h-3" />
                                      </button>
                                    )}
                                    {canDeleteComment && (
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteComment(activeCarouselPhoto, c.id)}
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
                                onSubmit={(e) => handleSaveEditComment(activeCarouselPhoto, c.id, e)}
                                className="flex items-center gap-1.5 pt-0.5"
                              >
                                <input
                                  type="text"
                                  autoFocus
                                  value={editingCommentText}
                                  onChange={(e) => setEditingCommentText(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Escape') {
                                      setEditingCommentId(null);
                                      setEditingCommentText('');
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
                    onSubmit={(e) => handleAddComment(activeCarouselPhoto, e)}
                    className="mt-auto p-3 flex items-center gap-2 shrink-0"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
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
                        <Send className="w-3.5 h-3.5" />
                        <span>Kirim</span>
                      </span>
                    </button>
                  </form>
                </aside>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}