'use client';

import { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { supabase, Photo, Profile } from '@/lib/supabase';
import {
  Plus, ShieldCheck, LogOut, Sun, Moon,
  Calendar, Search, ArrowDownUp, LayoutGrid, Columns3,
  CalendarRange, Heart, Bookmark, MapPin, Pencil, Trash2, X,
  RotateCcw, CheckSquare, Square, Download, CameraOff, Settings,
  ChevronDown, FolderPlus, Loader2, Folder, ThumbsUp,
  MessageCircle, Forward, Copy, ExternalLink, MoreHorizontal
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
  const lastSyncRef = useRef<number>(0);
  const photosRef = useRef<Photo[]>([]);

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
  const [, setCarouselZoom] = useState<number>(1);
  const [, setCarouselPan] = useState({ x: 0, y: 0 });
  const [, setShowCarouselInfo] = useState(false);
  const [activeCommentPhotoId, setActiveCommentPhotoId] = useState<string | null>(null);
  const [activeEmotePickerId, setActiveEmotePickerId] = useState<string | null>(null);
  const [activeShareMenuId, setActiveShareMenuId] = useState<string | null>(null);
  const [showMoreActionsMenu, setShowMoreActionsMenu] = useState(false);

  const [photoEmoteCounts, setPhotoEmoteCounts] = useState<Record<string, Record<string, number>>>({});
  const [userReactions, setUserReactions] = useState<Record<string, UserPhotoReaction>>({});
  const [photoComments, setPhotoComments] = useState<Record<string, PhotoCommentItem[]>>({});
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

  useEffect(() => {
    const resetKey = 'pixora_likes_reset_v3_done';
    if (!localStorage.getItem(resetKey)) {
      localStorage.removeItem('pixora_photo_emotes_v1');
      localStorage.removeItem('pixora_photo_emotes_v2');
      localStorage.removeItem('pixora_active_emote_v1');
      localStorage.removeItem('pixora_user_reactions_v3');
      localStorage.setItem(resetKey, '1');
      setPhotoEmoteCounts({});
      setUserReactions({});
      return;
    }

    try {
      const savedCounts = localStorage.getItem('pixora_photo_emotes_v3');
      if (savedCounts) setPhotoEmoteCounts(JSON.parse(savedCounts));
      const savedUserReact = localStorage.getItem('pixora_user_reactions_v3');
      if (savedUserReact) setUserReactions(JSON.parse(savedUserReact));
      const savedComments = localStorage.getItem('pixora_photo_comments_v1');
      if (savedComments) setPhotoComments(JSON.parse(savedComments));
    } catch {
      // Abaikan jika format rusak
    }
  }, []);

  const persistReactionState = (
    nextCounts: Record<string, Record<string, number>>,
    nextUserReactions: Record<string, UserPhotoReaction>
  ) => {
    setPhotoEmoteCounts(nextCounts);
    setUserReactions(nextUserReactions);
    try {
      localStorage.setItem('pixora_photo_emotes_v3', JSON.stringify(nextCounts));
      localStorage.setItem('pixora_user_reactions_v3', JSON.stringify(nextUserReactions));
    } catch {
      // Abaikan jika storage penuh
    }
  };

  const getReactionKeyForUser = (photoId: string) => `${profile.id}:${photoId}`;

  const getPhotoLikeCount = (photoOrId: Photo | string): number => {
    const photoId = typeof photoOrId === 'string' ? photoOrId : photoOrId.id;
    const map = photoEmoteCounts[photoId] || {};
    return Object.values(map).reduce((sum, n) => sum + (n || 0), 0);
  };

  const handleSelectEmote = (photo: Photo, emote: EmoteOption) => {
    const rKey = getReactionKeyForUser(photo.id);
    const currentUserReaction = userReactions[rKey];
    const currentMap = { ...(photoEmoteCounts[photo.id] || {}) };

    if (currentUserReaction) {
      currentMap[currentUserReaction.emoteKey] = Math.max(
        0,
        (currentMap[currentUserReaction.emoteKey] || 1) - 1
      );
    }

    if (currentUserReaction && currentUserReaction.emoteKey === emote.key) {
      const nextUser = { ...userReactions };
      delete nextUser[rKey];
      persistReactionState({ ...photoEmoteCounts, [photo.id]: currentMap }, nextUser);
      setActiveEmotePickerId(null);
      showToast('Like dibatalkan');
      return;
    }

    currentMap[emote.key] = (currentMap[emote.key] || 0) + 1;
    const nextUser = {
      ...userReactions,
      [rKey]: { emoteKey: emote.key },
    };

    persistReactionState({ ...photoEmoteCounts, [photo.id]: currentMap }, nextUser);
    setActiveEmotePickerId(null);
    showToast(`${emote.emoji} ${emote.label}`);
  };

  const handleQuickLikeClick = (photo: Photo) => {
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
    const currentMap = { ...(photoEmoteCounts[photo.id] || {}) };

    if (isDoubleClick) {
      if (currentUserReaction) {
        currentMap[currentUserReaction.emoteKey] = Math.max(
          0,
          (currentMap[currentUserReaction.emoteKey] || 1) - 1
        );
        const nextUser = { ...userReactions };
        delete nextUser[rKey];
        persistReactionState({ ...photoEmoteCounts, [photo.id]: currentMap }, nextUser);
        setActiveEmotePickerId(null);
        showToast('Like dibatalkan');
      }
      return;
    }

    if (currentUserReaction) {
      currentMap[currentUserReaction.emoteKey] = Math.max(
        0,
        (currentMap[currentUserReaction.emoteKey] || 1) - 1
      );
      const nextUser = { ...userReactions };
      delete nextUser[rKey];
      persistReactionState({ ...photoEmoteCounts, [photo.id]: currentMap }, nextUser);
      showToast('Like dibatalkan');
    } else {
      currentMap['like'] = (currentMap['like'] || 0) + 1;
      const nextUser = {
        ...userReactions,
        [rKey]: { emoteKey: 'like' as const },
      };
      persistReactionState({ ...photoEmoteCounts, [photo.id]: currentMap }, nextUser);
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
        // Abaikan
      }
      window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
      showToast('Teks & tautan disalin. Tempel di Instagram.');
      setActiveShareMenuId(null);
      return;
    }
    if (platform === 'native' && typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: manualTitle || 'Pixora', text: shareText, url: shareUrl });
        setActiveShareMenuId(null);
        return;
      } catch {
        // Fallback ke salin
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
        // Abaikan
      }
    }
  }, []);

  const persistAlbums = useCallback((next: string[]) => {
    const cleaned = next.filter((a) => a.toLowerCase() !== 'umum' && a.toLowerCase() !== 'publik');
    setAlbumList(cleaned);
    try {
      localStorage.setItem('pixora_albums_v3', JSON.stringify(cleaned));
    } catch {
      // Abaikan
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
      // Abaikan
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
        // Abaikan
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
      const { error } = await supabase.from('photos').update({ category: newName }).eq('category', oldName);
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
      // Abaikan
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

      const driveUrls = photosInAlbum.map((p) => p.drive_url).filter((u): u is string => Boolean(u));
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
      // Abaikan
    }

    const next = allAlbums.filter((a) => a !== albumName);
    persistAlbums(next);
    if (selectedAlbum === albumName) setSelectedAlbum('Semua');
    if (form.category === albumName) setForm((prev) => ({ ...prev, category: next[0] || '' }));
    setSavingAlbumAction(false);
    showToast(`Album "${albumName}" berhasil dihapus.`);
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

  const detectUploadLocation = () => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) return;
    setDetectingLocation(true);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const coordsStr = `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&accept-language=id`
          );
          const data = await res.json();
          const addr = data?.address || {};
          const area = addr.city || addr.town || addr.municipality || addr.county || addr.suburb || addr.village || '';
          const state = addr.state || addr.country || '';
          const locName = [area, state].filter(Boolean).join(', ') || coordsStr;
          setForm((prev) => ({ ...prev, location: locName, coords: coordsStr }));
        } catch {
          setForm((prev) => ({ ...prev, location: prev.location || coordsStr, coords: coordsStr }));
        }
        setDetectingLocation(false);
      },
      () => setDetectingLocation(false),
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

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
      const { data: { session } } = await supabase.auth.getSession();
      const headers: HeadersInit = { 'Content-Type': 'application/json' };
      if (session?.access_token) headers['Authorization'] = `Bearer ${session.access_token}`;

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
        const { error: dbErr } = await supabase.from('photos').delete().in('id', data.deletedIds);
        if (!dbErr) {
          const storagePaths = photosToDelete
            .map((p) => extractSupabaseStoragePath(p.url))
            .filter((path): path is string => Boolean(path));
          if (storagePaths.length > 0) await supabase.storage.from('gallery-photos').remove(storagePaths);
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

  const importPhotosFromDrive = useCallback(async (albumName?: string) => {
    setSyncingDrive(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const headers: HeadersInit = { 'Content-Type': 'application/json' };
      if (session?.access_token) headers['Authorization'] = `Bearer ${session.access_token}`;

      const res = await fetch('/api/drive-import', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          uploadedBy: profile.id,
          album: albumName && albumName !== 'Semua' && albumName !== 'Favorit' ? albumName : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data?.error || 'Gagal mengimpor foto dari Google Drive.');
        return;
      }

      if (Array.isArray(data.imported) && data.imported.length > 0) {
        setPhotos((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const existingDriveUrls = new Set(prev.map((p) => p.drive_url).filter(Boolean));
          const fresh = (data.imported as Photo[]).filter(
            (p) => !existingIds.has(p.id) && (!p.drive_url || !existingDriveUrls.has(p.drive_url))
          );
          return [...fresh, ...prev].sort((a, b) => b.date.localeCompare(a.date));
        });
        showToast(`${data.imported.length} foto dari Google Drive berhasil dimasukkan ke Pixora.`);
      } else {
        showToast('Tidak ada foto baru di Google Drive yang perlu diimpor.');
      }
    } catch {
      showToast('Terjadi kesalahan saat mengimpor dari Google Drive.');
    } finally {
      setSyncingDrive(false);
    }
  }, [profile.id]);

  const fetchPhotos = useCallback(async (runDriveSync = false) => {
    setLoading(true);
    await fetchSharedAlbums();

    const { data, error } = await supabase
      .from('photos')
      .select('*')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false });

    if (!error && data) {
      const loaded = data as Photo[];
      setPhotos(loaded);
      setLoading(false);
      if (runDriveSync) syncDeletedDrivePhotos(loaded, false);
      return;
    }
    setLoading(false);
  }, [fetchSharedAlbums, syncDeletedDrivePhotos]);

  useEffect(() => {
    fetchPhotos(true);

    const channel = supabase
      .channel('pixora-studio-realtime-live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'photos' }, (payload) => {
        const newPhoto = payload.new as Photo;
        if (!newPhoto?.id) return;
        setPhotos((prev) => {
          if (prev.some((p) => p.id === newPhoto.id)) return prev;
          return [newPhoto, ...prev].sort((a, b) => b.date.localeCompare(a.date));
        });
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'photos' }, (payload) => {
        const updatedPhoto = payload.new as Photo;
        if (!updatedPhoto?.id) return;
        setPhotos((prev) => prev.map((p) => (p.id === updatedPhoto.id ? { ...p, ...updatedPhoto } : p)));
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'photos' }, (payload) => {
        const deletedId = (payload.old as { id?: string })?.id;
        if (!deletedId) {
          fetchPhotos(false);
          return;
        }
        setPhotos((prev) => prev.filter((p) => p.id !== deletedId));
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchPhotos]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        const elapsed = Date.now() - lastSyncRef.current;
        if (elapsed > 30000 && photosRef.current.length > 0) {
          syncDeletedDrivePhotos(photosRef.current, false);
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [syncDeletedDrivePhotos]);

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
        if (selectedAlbum !== 'Semua' && selectedAlbum !== 'Favorit' && p.category !== selectedAlbum) return false;
        if (selectedLocation !== 'Semua' && p.location !== selectedLocation) return false;
        if (searchQuery) {
          const hay = `${getManualPhotoTitle(p, driveFileNames)} ${p.location} ${p.description} ${getPhotoFileName(p, driveFileNames)} ${p.category}`.toLowerCase();
          if (!hay.includes(searchQuery.toLowerCase())) return false;
        }
        return true;
      })
      .sort((a, b) => (sortOrder === 'desc' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  }, [photos, driveFileNames, quickFilter, todayStr, sevenDaysAgoStr, selectedDate, selectedMonth, rangeStart, rangeEnd, selectedAlbum, selectedLocation, searchQuery, sortOrder]);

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
      detectUploadLocation();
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
      if (detectedDates[0]) setForm((prev) => ({ ...prev, date: detectedDates[0] }));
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
      showToast(`Semua ${filesToUpload.length} foto terpilih.`);
    }
  };

  const removeSelectedFile = (index: number) => {
    setFilesToUpload((prev) => prev.filter((_, i) => i !== index));
    setFileTitles((prev) => prev.filter((_, i) => i !== index));
    setFileDates((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const updateIndividualTitle = (index: number, val: string) => {
    setFileTitles((prev) => prev.map((t, i) => (i === index ? val : t)));
  };

  const updateIndividualDate = (index: number, val: string) => {
    setFileDates((prev) => prev.map((d, i) => (i === index ? val : d)));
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
        await supabase.from('albums').upsert({ name: albumVal, created_by: profile.id }, { onConflict: 'name' });
      } catch {
        // Abaikan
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
        showToast('Perubahan berhasil disimpan!');
        setShowModal(false);
        fetchPhotos(false);
      }
      setUploading(false);
      setUploadProgress('');
      return;
    }

    let driveConfig: { accessToken: string; folderId: string | null } | null = null;
    let driveWarning = '';
    if (filesToUpload.length > 0) {
      setUploadProgress(`Menghubungkan folder album "${albumVal}" di Google Drive...`);
      const tokenData = await fetchDriveTokenSafe();
      if (tokenData.configured && tokenData.accessToken) {
        const albumFolderId = await getOrCreateDriveAlbumFolder(albumVal, tokenData.accessToken, tokenData.folderId);
        driveConfig = { accessToken: tokenData.accessToken, folderId: albumFolderId };
      } else {
        driveWarning = tokenData.reason || 'Token Google Drive belum aktif';
      }
    }

    if (filesToUpload.length > 0) {
      const recordsToInsert = [];
      let driveSuccessCount = 0;

      for (let i = 0; i < filesToUpload.length; i++) {
        const file = filesToUpload[i];
        const detectedPhotoDate = fileDates[i] || extractFileDateStr(file, form.date || todayStr);
        let driveLink: string | null = null;
        let driveFileName = file.name;

        if (driveConfig) {
          setUploadProgress(`[${i + 1}/${filesToUpload.length}] Mengunggah ke folder "${albumVal}" Google Drive...`);
          const driveRes = await uploadOriginalToGoogleDrive(file, driveConfig.accessToken, driveConfig.folderId);
          if (driveRes) {
            driveLink = driveRes.url;
            driveFileName = driveRes.name;
            driveSuccessCount++;
          } else if (!driveWarning) {
            driveWarning = 'Gagal mengunggah file asli ke Google Drive';
          }
        }

        setUploadProgress(`[${i + 1}/${filesToUpload.length}] Mengunggah ke Supabase...`);
        const { blob, ext, mime } = await compressImageForSupabase(file);
        const filePath = `${profile.id}/${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}.${ext}`;

        const { error: uploadErr } = await supabase.storage
          .from('gallery-photos')
          .upload(filePath, blob, { contentType: mime });

        let photoUrl = '';
        if (!uploadErr) {
          const { data: pub } = supabase.storage.from('gallery-photos').getPublicUrl(filePath);
          photoUrl = pub.publicUrl;
        } else if (driveLink) {
          photoUrl = `/api/drive-download?driveUrl=${encodeURIComponent(driveLink)}&name=${encodeURIComponent(driveFileName)}`;
        } else {
          showToast(`Gagal mengunggah ${file.name}: ${uploadErr.message}`);
          continue;
        }

        const perPhotoTitle = (fileTitles[i] || '').trim();
        const generalTitle = form.title.trim();
        const finalTitle =
          perPhotoTitle ||
          (generalTitle ? (filesToUpload.length > 1 ? `${generalTitle} (${i + 1})` : generalTitle) : '');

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
          drive_url: driveLink,
        });
      }

      if (recordsToInsert.length > 0) {
        const { error } = await supabase.from('photos').insert(recordsToInsert);
        if (error) showToast('Gagal menyimpan ke database: ' + error.message);
        else {
          const driveNote =
            driveSuccessCount > 0
              ? ` (${driveSuccessCount} asli ke folder "${albumVal}" Drive)`
              : driveWarning
              ? ` (Drive: ${driveWarning})`
              : '';
          showToast(`${recordsToInsert.length} foto tersimpan di album "${albumVal}"${driveNote}!`);
          setShowModal(false);
          fetchPhotos(false);
        }
      }
      setUploadProgress('');
      setUploading(false);
      return;
    }

    showToast('Pilih minimal 1 file foto terlebih dahulu.');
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
      if (storagePath) await supabase.storage.from('gallery-photos').remove([storagePath]);
      if (photo.drive_url) await deleteFilesFromGoogleDrive([photo.drive_url]);
      setCarouselIndex(null);
      setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
      showToast('Momen berhasil dihapus.');
    }
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
    setSelectionMode(next.size > 0);
  };

  const exitSelection = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  const isAllFilteredSelected =
    filteredPhotos.length > 0 && filteredPhotos.every((p) => selectedIds.has(p.id));

  const toggleSelectAll = () => {
    if (isAllFilteredSelected) exitSelection();
    else {
      setSelectedIds(new Set(filteredPhotos.map((p) => p.id)));
      setSelectionMode(true);
    }
  };

  const bulkUpdate = async (updates: Partial<Photo>, successMsg: string) => {
    const ids = Array.from(selectedIds);
    if (!ids.length) return;
    const { error } = await supabase.from('photos').update(updates).in('id', ids);
    if (error) {
      showToast('Gagal memperbarui foto terpilih: ' + error.message);
      return;
    }
    setPhotos((prev) => prev.map((p) => (selectedIds.has(p.id) ? { ...p, ...updates } : p)));
    showToast(successMsg);
    exitSelection();
  };

  const bulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (!ids.length || !confirm(`Hapus ${ids.length} foto terpilih?`)) return;
    const toRemove = photos.filter((p) => selectedIds.has(p.id));
    const { error } = await supabase.from('photos').delete().in('id', ids);
    if (error) showToast('Gagal menghapus beberapa foto.');
    else {
      const paths = toRemove.map((p) => extractSupabaseStoragePath(p.url)).filter((path): path is string => Boolean(path));
      if (paths.length > 0) await supabase.storage.from('gallery-photos').remove(paths);
      const driveUrls = toRemove.map((p) => p.drive_url).filter((u): u is string => Boolean(u));
      if (driveUrls.length > 0) await deleteFilesFromGoogleDrive(driveUrls);
      setPhotos((prev) => prev.filter((p) => !selectedIds.has(p.id)));
      showToast(`${ids.length} foto berhasil dihapus.`);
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
    setCarouselZoom(1);
    setCarouselPan({ x: 0, y: 0 });
    setShowCarouselInfo(false);
    setActiveCommentPhotoId(photo.id);
    setActiveEmotePickerId(null);
    setActiveShareMenuId(null);
    setShowMoreActionsMenu(false);
    setCarouselIndex(idx);
  };

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className={`relative min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden flex flex-col ${palette.bgMain} ${palette.textPrimary}`}>
        {toast && (
          <div className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-[95] px-4 py-3 rounded-2xl bg-zinc-900/90 text-white border border-white/15 shadow-2xl text-xs font-medium">
            {toast}
          </div>
        )}

        <header className={`relative shrink-0 sticky top-0 z-30 ${palette.bgCard} border-b ${palette.border}`}>
          <div className="w-full px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl overflow-hidden ring-1 ring-white/20 shrink-0">
                <img src="/icon.jpg" alt="Pixora" className="w-full h-full object-cover" />
              </div>
              <div className="min-w-0">
                <h1 className="font-editorial font-bold text-lg sm:text-2xl leading-none truncate">Pixora</h1>
                <p className={`text-[11px] ${palette.textSecondary} hidden sm:block truncate`}>
                  Galeri Bersama • {displayName || profile.email}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {profile.role === 'admin' && (
                <button onClick={onOpenAdmin} className={`h-9 sm:h-10 px-3 flex items-center gap-1.5 text-xs font-semibold ${neutralHeaderBtnClass}`}>
                  <ShieldCheck className={`w-4 h-4 ${palette.text}`} />
                  <span className="hidden sm:inline">Admin</span>
                </button>
              )}
              <button onClick={toggleTheme} className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center ${neutralHeaderBtnClass}`}>
                {darkMode ? <Sun className={`w-4 h-4 ${palette.text}`} /> : <Moon className={`w-4 h-4 ${palette.text}`} />}
              </button>
              <button onClick={() => setShowSettings(true)} className={`hidden lg:flex w-10 h-10 items-center justify-center rounded-xl border ${palette.border} ${palette.bgCard} ${palette.text} cursor-pointer`}>
                <Settings className="w-4 h-4" />
              </button>
              <button onClick={onLogout} className={`h-9 sm:h-10 px-3 flex items-center gap-1.5 text-xs font-semibold ${neutralHeaderBtnClass}`}>
                <LogOut className={`w-4 h-4 ${palette.text}`} />
                <span className="hidden md:inline">Keluar</span>
              </button>
            </div>
          </div>
        </header>

        <main className="relative z-10 flex-1 w-full px-2.5 sm:px-6 py-2.5 sm:py-4 flex flex-col lg:flex-row gap-3 sm:gap-5 lg:overflow-hidden min-h-0">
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

          <section className="flex-1 w-full min-w-0 flex flex-col lg:h-full lg:overflow-hidden gap-3">
            <div className={`shrink-0 ${palette.bgCard} rounded-2xl sm:rounded-3xl border ${palette.border} p-3 sm:p-4 space-y-2.5`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1">
                  {filterAlbumPills.map((alb) => (
                    <button
                      key={alb}
                      onClick={() => setSelectedAlbum(alb)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${
                        selectedAlbum === alb ? `${palette.bg} text-white` : `${palette.bgSoft} ${palette.textSecondary}`
                      }`}
                    >
                      {alb}
                    </button>
                  ))}
                </div>

                <div className={`${palette.bgSoft} p-1 rounded-xl grid grid-cols-4 sm:flex items-center border ${palette.border}`}>
                  {([
                    ['masonry', Columns3, 'Masonry'],
                    ['grid', LayoutGrid, 'Grid'],
                    ['timeline', CalendarRange, 'Timeline'],
                    ['hierarchy', Folder, 'Album'],
                  ] as const).map(([mode, Icon, label]) => (
                    <button
                      key={mode}
                      onClick={() => setViewMode(mode)}
                      className={`flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        viewMode === mode ? `${palette.bg} text-white` : `${palette.textSecondary}`
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className={`flex flex-wrap items-center justify-end gap-2 pt-2 border-t ${palette.border}`}>
                <div className="relative flex-1 sm:flex-initial sm:w-60">
                  <Search className={`w-3.5 h-3.5 ${palette.text} absolute left-3 top-1/2 -translate-y-1/2`} />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari judul, album, lokasi..."
                    className={`w-full pl-8 pr-3 py-2 rounded-xl ${palette.bgSoft} border ${palette.border} text-xs focus:outline-none`}
                  />
                </div>

                <div className="relative">
                  <select
                    value={selectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    className={`appearance-none pl-3 pr-8 py-2 rounded-xl text-xs font-semibold ${palette.bgSoft} border ${palette.border} cursor-pointer focus:outline-none`}
                  >
                    <option value="Semua" className="bg-zinc-900 text-zinc-100">Lokasi ({uniqueLocations.length})</option>
                    {uniqueLocations.map((loc) => (
                      <option key={loc} value={loc} className="bg-zinc-900 text-zinc-100">{loc}</option>
                    ))}
                  </select>
                  <ChevronDown className={`w-3.5 h-3.5 ${palette.text} absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none`} />
                </div>

                <button type="button" onClick={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')} className={`${neutralBtnClass} py-2`}>
                  <ArrowDownUp className={`w-3.5 h-3.5 ${palette.text}`} />
                  <span>{sortOrder === 'desc' ? 'Terbaru' : 'Terlama'}</span>
                </button>

                <button type="button" onClick={() => { setQuickAlbumName(''); setShowAddAlbumModal(true); }} className={`${neutralBtnClass} py-2`}>
                  <FolderPlus className={`w-3.5 h-3.5 ${palette.text}`} />
                  <span>Album</span>
                </button>

                <button type="button" onClick={() => openModal(null)} className={`${neutralBtnClass} py-2`}>
                  <Plus className={`w-3.5 h-3.5 ${palette.text}`} />
                  <span>Tambah Momen</span>
                </button>

                <button type="button" onClick={() => (selectionMode ? exitSelection() : setSelectionMode(true))} className={`${neutralBtnClass} py-2`}>
                  <CheckSquare className={`w-3.5 h-3.5 ${palette.text}`} />
                  <span>{selectionMode ? 'Batal' : 'Pilih'}</span>
                </button>

                {selectionMode && filteredPhotos.length > 0 && (
                  <button type="button" onClick={toggleSelectAll} className={`${neutralBtnClass} py-2`}>
                    {isAllFilteredSelected ? <CheckSquare className={`w-3.5 h-3.5 ${palette.text}`} /> : <Square className={`w-3.5 h-3.5 ${palette.text}`} />}
                    <span>{isAllFilteredSelected ? 'Batal Semua' : 'Pilih Semua'}</span>
                  </button>
                )}

                {hasActiveFilter && (
                  <button type="button" onClick={resetAllFilters} className={`${neutralBtnClass} py-2`}>
                    <RotateCcw className={`w-3.5 h-3.5 ${palette.text}`} />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto pb-12">
              {loading ? (
                <div className={`text-center py-20 text-sm ${palette.textSecondary}`}>Memuat galeri dari cloud...</div>
              ) : filteredPhotos.length === 0 ? (
                <div className={`${palette.bgCard} rounded-3xl border ${palette.border} p-10 text-center`}>
                  <CameraOff className={`w-8 h-8 ${palette.text} mx-auto mb-3`} />
                  <h3 className="font-editorial font-bold text-lg">Tidak Ada Momen Ditemukan</h3>
                  <div className="mt-4 flex justify-center gap-2">
                    {hasActiveFilter && (
                      <button onClick={resetAllFilters} className={`${neutralBtnClass} px-4 py-2`}>Reset Filter</button>
                    )}
                    <button onClick={() => openModal(null)} className={`${neutralBtnClass} px-4 py-2`}>Tambah Momen</button>
                  </div>
                </div>
              ) : viewMode === 'masonry' ? (
                <div className="columns-2 sm:columns-2 xl:columns-3 2xl:columns-4 gap-3 sm:gap-5">
                  {filteredPhotos.map((photo, idx) => (
                    <div key={photo.id} className="break-inside-avoid mb-3 sm:mb-5">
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
                        onOpen={() => (selectionMode ? toggleSelect(photo.id) : openPhotoPreview(photo, idx))}
                        onEdit={() => openModal(photo)}
                        onDelete={() => deletePhoto(photo)}
                        onToggleFav={() => updatePhotoField(photo, 'favorite', !photo.favorite)}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-4">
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
                      onOpen={() => (selectionMode ? toggleSelect(photo.id) : openPhotoPreview(photo, idx))}
                      onEdit={() => openModal(photo)}
                      onDelete={() => deletePhoto(photo)}
                      onToggleFav={() => updatePhotoField(photo, 'favorite', !photo.favorite)}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>
        </main>

        {showAddAlbumModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xl p-4">
            <div className={`${palette.bgCard} rounded-2xl max-w-[280px] w-full border ${palette.border} overflow-hidden shadow-2xl`}>
              <div className={`px-3.5 py-2.5 border-b ${palette.border} flex items-center justify-between`}>
                <div className="flex items-center gap-1.5">
                  <FolderPlus className={`w-4 h-4 ${palette.text}`} />
                  <h3 className="font-editorial font-bold text-sm">Tambah Album Baru</h3>
                </div>
                <button type="button" onClick={() => setShowAddAlbumModal(false)} className="p-1 cursor-pointer">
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
                <input
                  type="text"
                  required
                  autoFocus
                  value={quickAlbumName}
                  onChange={(e) => setQuickAlbumName(e.target.value)}
                  placeholder="Masukkan nama album"
                  className={`w-full h-9 px-3 rounded-xl ${palette.bgSoft} border ${palette.border} text-xs focus:outline-none`}
                />
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setShowAddAlbumModal(false)} className="h-9 rounded-xl text-xs font-semibold bg-red-600 text-white cursor-pointer">
                    Batal
                  </button>
                  <button type="submit" className={`h-9 rounded-xl text-xs font-semibold ${palette.bg} text-white cursor-pointer`}>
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
          onImportDrive={() => importPhotosFromDrive(selectedAlbum)}
        />

        {selectedIds.size > 0 && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex flex-wrap items-center gap-2 px-4 py-2.5 rounded-2xl bg-zinc-900/85 text-white border border-white/15">
            <span className="text-xs font-semibold">{selectedIds.size} Terpilih</span>
            <button type="button" onClick={toggleSelectAll} className="px-2.5 py-1.5 rounded-xl text-xs bg-white/10 cursor-pointer">
              {isAllFilteredSelected ? 'Batal Semua' : 'Pilih Semua'}
            </button>
            <button type="button" onClick={() => bulkUpdate({ favorite: true }, 'Ditambahkan ke Favorit')} className="px-2.5 py-1.5 rounded-xl text-xs bg-white/10 cursor-pointer">
              Favorit
            </button>
            <div className="w-36">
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
              className="px-2.5 py-1.5 rounded-xl text-xs bg-white/10"
            />
            <button type="button" onClick={bulkDelete} className="px-2.5 py-1.5 rounded-xl text-xs bg-white/10 cursor-pointer">
              Hapus
            </button>
            <button type="button" onClick={exitSelection} className="p-1.5 cursor-pointer">
              <X className="w-4 h-4" />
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
      </div>
    </div>
  );
}