'use client';

import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { supabase, Photo } from '@/lib/supabase';
import {
  MapPin, CheckCircle2, X, Sun, Moon, User,
  Camera, Folder, FileImage, UserPlus, LogIn, ChevronLeft, ChevronRight,
  Mail, Lock, Eye, EyeOff, KeyRound, Loader2
} from 'lucide-react';

interface LandingPageProps {
  onOpenAuth?: (mode: 'login' | 'register' | 'reset') => void;
}

type ThemePaletteKey =
  | 'warm_light'
  | 'soft_sage'
  | 'obsidian_dark'
  | 'nebula_glass'
  | 'sepia_vintage'
  | 'nordic_mist'
  | 'monochrome_gallery'
  | 'midnight_forest'
  | 'midnight_neon'
  | 'crimson_night'
  | 'industrial_steel';

type AuthMode = 'login' | 'register' | 'reset';

interface ThemePaletteSpec {
  label: string;
  isDarkDefault: boolean;
  bgMain: string;
  bgCard: string;
  bgSoft: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  bg: string;
  hover: string;
  text: string;
  softBg: string;
  ring: string;
  glow: string;
}

interface ProfileMeta {
  name: string;
  role: string;
}

interface FittedPhoto {
  photo: Photo;
  objectPos: string;
  isWellCropped: boolean;
}

interface ShowcaseSlot {
  albumName: string;
  fileName8: string;
  ownerName: string;
  fitted: FittedPhoto;
}

const THEME_PALETTES: Record<ThemePaletteKey, ThemePaletteSpec> = {
  warm_light: {
    label: 'Editorial Warm Light',
    isDarkDefault: false,
    bgMain: 'bg-[#FAF9F6]',
    bgCard: 'bg-white/60 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]',
    bgSoft: 'bg-[#EFECE6]/55 backdrop-blur-xl',
    border: 'border-white/75',
    textPrimary: 'text-[#1C1917]',
    textSecondary: 'text-[#6B635D]',
    bg: 'bg-[#D97706]',
    hover: 'hover:bg-[#B45309]',
    text: 'text-[#D97706]',
    softBg: 'bg-[#D97706]/15',
    ring: 'ring-[#D97706]',
    glow: 'bg-[#D97706]/20',
  },
  soft_sage: {
    label: 'Soft Sage & Sand',
    isDarkDefault: false,
    bgMain: 'bg-[#F4F7F5]',
    bgCard: 'bg-white/60 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]',
    bgSoft: 'bg-[#E4E9E1]/55 backdrop-blur-xl',
    border: 'border-white/75',
    textPrimary: 'text-[#1E2923]',
    textSecondary: 'text-[#5C6C63]',
    bg: 'bg-[#4D7C5D]',
    hover: 'hover:bg-[#3B6349]',
    text: 'text-[#4D7C5D]',
    softBg: 'bg-[#4D7C5D]/15',
    ring: 'ring-[#4D7C5D]',
    glow: 'bg-[#4D7C5D]/20',
  },
  obsidian_dark: {
    label: 'True Obsidian Dark',
    isDarkDefault: true,
    bgMain: 'bg-[#080B0D]',
    bgCard: 'bg-zinc-900/45 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]',
    bgSoft: 'bg-zinc-900/35 backdrop-blur-xl',
    border: 'border-white/15',
    textPrimary: 'text-[#F4F4F5]',
    textSecondary: 'text-[#A1A1AA]',
    bg: 'bg-[#6366F1]',
    hover: 'hover:bg-[#4F46E5]',
    text: 'text-[#6366F1]',
    softBg: 'bg-[#6366F1]/15',
    ring: 'ring-[#6366F1]',
    glow: 'bg-[#6366F1]/25',
  },
  nebula_glass: {
    label: 'Cosmic Nebula Glass',
    isDarkDefault: true,
    bgMain: 'bg-[#090A14]',
    bgCard: 'bg-[#181A30]/50 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]',
    bgSoft: 'bg-[#121426]/45 backdrop-blur-xl',
    border: 'border-white/15',
    textPrimary: 'text-[#F8FAFC]',
    textSecondary: 'text-[#94A3B8]',
    bg: 'bg-[#8B5CF6]',
    hover: 'hover:bg-[#7C3AED]',
    text: 'text-[#8B5CF6]',
    softBg: 'bg-[#8B5CF6]/15',
    ring: 'ring-[#8B5CF6]',
    glow: 'bg-[#8B5CF6]/25',
  },
  sepia_vintage: {
    label: 'Sepia & Vintage Film',
    isDarkDefault: false,
    bgMain: 'bg-[#F5EFE6]',
    bgCard: 'bg-[#EBE2D5]/60 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]',
    bgSoft: 'bg-[#E2D7C6]/50 backdrop-blur-xl',
    border: 'border-white/65',
    textPrimary: 'text-[#2C221E]',
    textSecondary: 'text-[#7C6D63]',
    bg: 'bg-[#B45309]',
    hover: 'hover:bg-[#92400E]',
    text: 'text-[#B45309]',
    softBg: 'bg-[#B45309]/15',
    ring: 'ring-[#B45309]',
    glow: 'bg-[#B45309]/20',
  },
  nordic_mist: {
    label: 'Nordic Cool Mist',
    isDarkDefault: false,
    bgMain: 'bg-[#F2F6FA]',
    bgCard: 'bg-white/65 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]',
    bgSoft: 'bg-[#E8EDF2]/55 backdrop-blur-xl',
    border: 'border-white/80',
    textPrimary: 'text-[#0F172A]',
    textSecondary: 'text-[#64748B]',
    bg: 'bg-[#0284C7]',
    hover: 'hover:bg-[#0369A1]',
    text: 'text-[#0284C7]',
    softBg: 'bg-[#0284C7]/15',
    ring: 'ring-[#0284C7]',
    glow: 'bg-[#0284C7]/20',
  },
  monochrome_gallery: {
    label: 'Monochrome Gallery',
    isDarkDefault: false,
    bgMain: 'bg-[#F8F8FA]',
    bgCard: 'bg-white/65 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]',
    bgSoft: 'bg-[#EAEAEF]/55 backdrop-blur-xl',
    border: 'border-white/80',
    textPrimary: 'text-[#09090B]',
    textSecondary: 'text-[#71717A]',
    bg: 'bg-[#18181B]',
    hover: 'hover:bg-[#27272A]',
    text: 'text-[#18181B]',
    softBg: 'bg-[#18181B]/12',
    ring: 'ring-[#18181B]',
    glow: 'bg-[#18181B]/15',
  },
  midnight_forest: {
    label: 'Midnight Forest',
    isDarkDefault: true,
    bgMain: 'bg-[#0B120E]',
    bgCard: 'bg-[#131E18]/50 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]',
    bgSoft: 'bg-[#0F1813]/45 backdrop-blur-xl',
    border: 'border-white/15',
    textPrimary: 'text-[#ECFDF5]',
    textSecondary: 'text-[#869E91]',
    bg: 'bg-[#D4AF37]',
    hover: 'hover:bg-[#B8941F]',
    text: 'text-[#D4AF37]',
    softBg: 'bg-[#D4AF37]/15',
    ring: 'ring-[#D4AF37]',
    glow: 'bg-[#D4AF37]/25',
  },
  midnight_neon: {
    label: 'Midnight Neon',
    isDarkDefault: true,
    bgMain: 'bg-[#0A0B10]',
    bgCard: 'bg-[#121422]/50 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]',
    bgSoft: 'bg-[#0E101B]/45 backdrop-blur-xl',
    border: 'border-white/15',
    textPrimary: 'text-[#F0F3FF]',
    textSecondary: 'text-[#8E96B3]',
    bg: 'bg-[#06B6D4]',
    hover: 'hover:bg-[#0891B2]',
    text: 'text-[#06B6D4]',
    softBg: 'bg-[#06B6D4]/15',
    ring: 'ring-[#06B6D4]',
    glow: 'bg-[#06B6D4]/25',
  },
  crimson_night: {
    label: 'Crimson Night',
    isDarkDefault: true,
    bgMain: 'bg-[#0F0A0C]',
    bgCard: 'bg-[#1A1215]/50 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]',
    bgSoft: 'bg-[#150E11]/45 backdrop-blur-xl',
    border: 'border-white/15',
    textPrimary: 'text-[#FBF7F8]',
    textSecondary: 'text-[#9F8D93]',
    bg: 'bg-[#E11D48]',
    hover: 'hover:bg-[#BE123C]',
    text: 'text-[#E11D48]',
    softBg: 'bg-[#E11D48]/15',
    ring: 'ring-[#E11D48]',
    glow: 'bg-[#E11D48]/25',
  },
  industrial_steel: {
    label: 'Industrial Steel',
    isDarkDefault: true,
    bgMain: 'bg-[#111318]',
    bgCard: 'bg-[#1A1D24]/50 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]',
    bgSoft: 'bg-[#15181E]/45 backdrop-blur-xl',
    border: 'border-white/15',
    textPrimary: 'text-[#F1F5F9]',
    textSecondary: 'text-[#94A3B8]',
    bg: 'bg-[#F59E0B]',
    hover: 'hover:bg-[#D97706]',
    text: 'text-[#F59E0B]',
    softBg: 'bg-[#F59E0B]/15',
    ring: 'ring-[#F59E0B]',
    glow: 'bg-[#F59E0B]/25',
  },
};

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const NAMA_BULAN_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
];

const POLAROID_TILTS = ['-rotate-2', 'rotate-2', '-rotate-1', 'rotate-2'];

const padZero = (n: number) => String(n).padStart(2, '0');

const formatTanggalIndo = (dateStr: string) => {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const [y, m, d] = parts;
  if (!NAMA_BULAN[m - 1]) return dateStr;
  return `${d} ${NAMA_BULAN[m - 1]} ${y}`;
};

const formatTanggalRingkas = (dateStr: string) => {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const [y, m, d] = parts;
  if (!NAMA_BULAN_SHORT[m - 1]) return dateStr;
  return `${d} ${NAMA_BULAN_SHORT[m - 1]} ${y}`;
};

const getCleanFileName = (fileName: string) =>
  fileName.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ').trim() || fileName;

const truncate8Letters = (raw: string): string => {
  const lettersOnly = raw.replace(/[^a-zA-Z]/g, '');
  if (lettersOnly.length >= 8) {
    return lettersOnly.slice(0, 8);
  }
  const compact = raw.replace(/[^a-zA-Z0-9]/g, '');
  return compact.slice(0, 8) || 'foto';
};

const isAutoGeneratedTitle = (title: string | undefined, rawFileName: string): boolean => {
  const t = (title || '').trim();
  if (!t) return true;
  const cleanBase = getCleanFileName(rawFileName).toLowerCase();
  const truncated8 = truncate8Letters(cleanBase).toLowerCase();
  const compactHex = t.replace(/[^a-fA-F0-9]/g, '');
  const isUuidLike = /^[0-9a-f]{8}[-_\s]?[0-9a-f]{4}[-_\s]?[0-9a-f]{4}[-_\s]?[0-9a-f]{4}[-_\s]?[0-9a-f]{12}$/i.test(t);
  const isLongHash = compactHex.length >= 8 && /^[0-9a-f\s_-]+$/i.test(t);
  return (
    isUuidLike ||
    isLongHash ||
    t.toLowerCase() === truncated8 ||
    t.toLowerCase() === cleanBase ||
    t.toLowerCase() === rawFileName.toLowerCase()
  );
};

const getShortFileName8 = (photo: Photo): string => {
  const rawName =
    photo.camera && photo.camera !== 'Fujifilm X100VI' && photo.camera !== 'Pixora Studio'
      ? photo.camera
      : photo.title || 'foto';
  return truncate8Letters(getCleanFileName(rawName));
};

const formatLandingLabel = (photo: Photo): string => {
  const rawName =
    photo.camera && photo.camera !== 'Fujifilm X100VI' && photo.camera !== 'Pixora Studio'
      ? photo.camera
      : photo.title || 'foto';

  if (!isAutoGeneratedTitle(photo.title, rawName) && photo.title?.trim()) {
    return photo.title.trim();
  }
  if (photo.category && photo.category.trim()) {
    return photo.category.trim();
  }
  return `Momen • ${formatTanggalRingkas(photo.date)}`;
};

function getPhotoLikeCount(photo: Photo): number {
  const record = photo as unknown as Record<string, unknown>;
  const candidates = ['likes_count', 'like_count', 'likes', 'total_likes'];
  for (const key of candidates) {
    const val = record[key];
    if (typeof val === 'number' && !Number.isNaN(val)) return val;
    if (Array.isArray(val)) return val.length;
  }
  return photo.favorite ? 1 : 0;
}

function isThemePaletteKey(val: string | null): val is ThemePaletteKey {
  return Boolean(val && Object.prototype.hasOwnProperty.call(THEME_PALETTES, val));
}

function probePhotoFit(photo: Photo): Promise<FittedPhoto> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !photo?.url) {
      resolve({ photo, objectPos: 'object-center', isWellCropped: true });
      return;
    }

    const img = new window.Image();
    let settled = false;

    const finish = (w: number, h: number) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!w || !h) {
        resolve({ photo, objectPos: 'object-center', isWellCropped: true });
        return;
      }
      const ratio = w / h;
      const isWellCropped = ratio >= 0.85 && ratio <= 2.4;
      const objectPos = ratio < 0.95 ? 'object-[50%_22%]' : 'object-center';
      resolve({ photo, objectPos, isWellCropped });
    };

    const timer = setTimeout(() => finish(0, 0), 2500);
    img.onload = () => finish(img.naturalWidth, img.naturalHeight);
    img.onerror = () => finish(0, 0);
    img.src = photo.url;
  });
}

export default function LandingPage({ onOpenAuth }: LandingPageProps) {
  const now = new Date();
  const realCurrentYear = now.getFullYear();
  const realCurrentMonth = now.getMonth();
  const realTodayDay = now.getDate();

  const isMountedRef = useRef(true);

  const [viewYear, setViewYear] = useState(realCurrentYear);
  const [viewMonth, setViewMonth] = useState(realCurrentMonth);
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const [darkMode, setDarkMode] = useState(true);
  const [paletteKey, setPaletteKey] = useState<ThemePaletteKey>('obsidian_dark');
  const [activeAuth, setActiveAuth] = useState<AuthMode | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [favoritePhotos, setFavoritePhotos] = useState<Photo[]>([]);
  const [profileMetaMap, setProfileMetaMap] = useState<Record<string, ProfileMeta>>({});
  const [loadingPhotos, setLoadingPhotos] = useState(true);
  const [bgSlideIndex, setBgSlideIndex] = useState(0);
  const [loadRestSlides, setLoadRestSlides] = useState(false);

  const [leftThumb, setLeftThumb] = useState<ShowcaseSlot | null>(null);
  const [rightThumb, setRightThumb] = useState<ShowcaseSlot | null>(null);
  const knownAlbumsRef = useRef<Set<string>>(new Set());
  const newestCreatedAlbumRef = useRef<string | null>(null);
  const profileMetaRef = useRef<Record<string, ProfileMeta>>({});

  const [previewList, setPreviewList] = useState<Photo[]>([]);
  const [previewIndex, setPreviewIndex] = useState<number>(-1);
  const previewPhoto = previewIndex >= 0 && previewIndex < previewList.length ? previewList[previewIndex] : null;

  const [previewZoom, setPreviewZoom] = useState(1);
  const [previewPan, setPreviewPan] = useState({ x: 0, y: 0 });
  const [swipeOffsetX, setSwipeOffsetX] = useState(0);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const touchStateRef = useRef<{
    initialDistance: number;
    initialZoom: number;
    lastX: number;
    lastY: number;
    swipeStartX: number;
    swipeStartY: number;
    isPinching: boolean;
  }>({
    initialDistance: 0,
    initialZoom: 1,
    lastX: 0,
    lastY: 0,
    swipeStartX: 0,
    swipeStartY: 0,
    isPinching: false,
  });

  const palette = THEME_PALETTES[paletteKey] ?? THEME_PALETTES.obsidian_dark;

  const neutralBtnClass = `${palette.bgSoft} ${palette.textPrimary} border ${palette.border} hover:opacity-90 active:scale-[0.98] transition-all duration-200 cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent]`;

  const primaryBtnClass = `${palette.softBg} ${palette.text} backdrop-blur-xl border ${palette.border} hover:brightness-110 active:scale-[0.98] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition-all duration-200 cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent]`;

  const glassCardClass = `${palette.bgCard} border ${palette.border}`;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    profileMetaRef.current = profileMetaMap;
  }, [profileMetaMap]);

  useEffect(() => {
    const syncPreferences = () => {
      if (!isMountedRef.current) return;
      try {
        const savedPalette = localStorage.getItem('pixora_palette');
        const savedTheme = localStorage.getItem('pixora_theme');

        if (isThemePaletteKey(savedPalette)) {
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
      } catch {
        // Abaikan jika localStorage tidak tersedia
      }
    };

    syncPreferences();
    window.addEventListener('storage', syncPreferences);
    window.addEventListener('pixora-theme-change', syncPreferences);
    return () => {
      window.removeEventListener('storage', syncPreferences);
      window.removeEventListener('pixora-theme-change', syncPreferences);
    };
  }, []);

  const handleOpenAuthMode = useCallback(
    (mode: AuthMode) => {
      setActiveAuth(mode);
      setAuthError(null);
      setAuthNotice(null);
      setShowPassword(false);
      setAuthModalOpen(true);
      onOpenAuth?.(mode);
    },
    [onOpenAuth]
  );

  const handleCloseAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setAuthError(null);
    setAuthNotice(null);
    setAuthSubmitting(false);
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    const mode = activeAuth ?? 'login';

    setAuthError(null);
    setAuthNotice(null);

    if (!cleanEmail) {
      setAuthError('Masukkan alamat email terlebih dahulu.');
      return;
    }

    setAuthSubmitting(true);
    try {
      if (mode === 'reset') {
        const redirectTo =
          typeof window !== 'undefined' ? `${window.location.origin}/` : undefined;
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo,
        });
        if (error) {
          setAuthError(error.message || 'Gagal mengirim tautan reset password.');
          return;
        }
        setAuthNotice('Tautan reset password sudah dikirim. Periksa kotak masuk atau folder spam email kamu.');
        return;
      }

      if (password.length < 6) {
        setAuthError('Password minimal 6 karakter.');
        return;
      }

      if (mode === 'register') {
        const cleanName = fullName.trim();
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: cleanName ? { full_name: cleanName } : undefined,
          },
        });
        if (error) {
          setAuthError(error.message || 'Gagal mengajukan pendaftaran akun.');
          return;
        }
        if (data.user) {
          await supabase.from('profiles').upsert(
            {
              id: data.user.id,
              email: cleanEmail,
              full_name: cleanName || null,
              role: 'member',
              status: 'pending',
            },
            { onConflict: 'id' }
          );
        }
        setAuthNotice(
          'Pendaftaran terkirim. Akunmu menunggu verifikasi Admin sebelum dapat mengakses galeri.'
        );
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        setAuthError(error.message || 'Email atau password tidak sesuai.');
        return;
      }

      if (data.user) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('status, role')
          .eq('id', data.user.id)
          .maybeSingle();

        const isApproved =
          prof?.status === 'approved' || prof?.role === 'admin';

        if (!isApproved) {
          setAuthNotice(
            'Login berhasil, tetapi akunmu masih berstatus menunggu persetujuan Admin.'
          );
          return;
        }
      }

      setAuthModalOpen(false);
    } catch {
      setAuthError('Terjadi gangguan jaringan saat menghubungi layanan autentikasi.');
    } finally {
      if (isMountedRef.current) {
        setAuthSubmitting(false);
      }
    }
  };

  const toggleTheme = () => {
    const nextDark = !darkMode;
    setDarkMode(nextDark);
    try {
      localStorage.setItem('pixora_theme', nextDark ? 'dark' : 'light');
      if (nextDark && !THEME_PALETTES[paletteKey].isDarkDefault) {
        setPaletteKey('obsidian_dark');
        localStorage.setItem('pixora_palette', 'obsidian_dark');
      } else if (!nextDark && THEME_PALETTES[paletteKey].isDarkDefault) {
        setPaletteKey('warm_light');
        localStorage.setItem('pixora_palette', 'warm_light');
      }
    } catch {
      // Abaikan jika storage diblokir
    }
    window.dispatchEvent(new Event('pixora-theme-change'));
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const openPreviewWithList = (list: Photo[], index: number) => {
    setPreviewZoom(1);
    setPreviewPan({ x: 0, y: 0 });
    setSwipeOffsetX(0);
    setIsDraggingPhoto(false);
    setPreviewList(list);
    setPreviewIndex(index);
  };

  const handleClosePreview = useCallback(() => {
    setPreviewIndex(-1);
    setPreviewList([]);
    setPreviewZoom(1);
    setPreviewPan({ x: 0, y: 0 });
    setSwipeOffsetX(0);
    setIsDraggingPhoto(false);
  }, []);

  const handlePrevPhoto = useCallback(() => {
    if (previewList.length <= 1) return;
    setPreviewZoom(1);
    setPreviewPan({ x: 0, y: 0 });
    setSwipeOffsetX(0);
    setIsDraggingPhoto(false);
    setPreviewIndex((prev) => (prev - 1 + previewList.length) % previewList.length);
  }, [previewList.length]);

  const handleNextPhoto = useCallback(() => {
    if (previewList.length <= 1) return;
    setPreviewZoom(1);
    setPreviewPan({ x: 0, y: 0 });
    setSwipeOffsetX(0);
    setIsDraggingPhoto(false);
    setPreviewIndex((prev) => (prev + 1) % previewList.length);
  }, [previewList.length]);

  const handlePreviewWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();

    const step = 0.25;
    setPreviewZoom((prev) => {
      const next = e.deltaY < 0 ? prev + step : prev - step;
      const clamped = Math.min(4, Math.max(1, Number(next.toFixed(2))));
      if (clamped === 1) setPreviewPan({ x: 0, y: 0 });
      return clamped;
    });
  };

  const handlePhotoMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (previewZoom <= 1 || e.button !== 0) return;
    e.preventDefault();
    setIsDraggingPhoto(true);
    dragStartRef.current = {
      x: e.clientX - previewPan.x,
      y: e.clientY - previewPan.y,
    };
  };

  const handlePhotoMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingPhoto || previewZoom <= 1) return;
    setPreviewPan({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    });
  };

  const handlePhotoMouseUp = () => {
    setIsDraggingPhoto(false);
  };

  const getTouchDistance = (touches: React.TouchList) => {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      touchStateRef.current.isPinching = true;
      touchStateRef.current.initialDistance = getTouchDistance(e.touches);
      touchStateRef.current.initialZoom = previewZoom;
      setSwipeOffsetX(0);
    } else if (e.touches.length === 1) {
      touchStateRef.current.isPinching = false;
      touchStateRef.current.lastX = e.touches[0].clientX;
      touchStateRef.current.lastY = e.touches[0].clientY;
      touchStateRef.current.swipeStartX = e.touches[0].clientX;
      touchStateRef.current.swipeStartY = e.touches[0].clientY;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && touchStateRef.current.initialDistance > 0) {
      const currentDistance = getTouchDistance(e.touches);
      const scaleFactor = currentDistance / touchStateRef.current.initialDistance;
      const nextZoom = Math.min(4, Math.max(1, Number((touchStateRef.current.initialZoom * scaleFactor).toFixed(2))));
      setPreviewZoom(nextZoom);
      if (nextZoom <= 1) setPreviewPan({ x: 0, y: 0 });
    } else if (e.touches.length === 1 && !touchStateRef.current.isPinching) {
      if (previewZoom > 1) {
        const dx = e.touches[0].clientX - touchStateRef.current.lastX;
        const dy = e.touches[0].clientY - touchStateRef.current.lastY;
        touchStateRef.current.lastX = e.touches[0].clientX;
        touchStateRef.current.lastY = e.touches[0].clientY;
        setPreviewPan((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
      } else if (previewList.length > 1) {
        const dx = e.touches[0].clientX - touchStateRef.current.swipeStartX;
        const dy = e.touches[0].clientY - touchStateRef.current.swipeStartY;
        if (Math.abs(dx) > Math.abs(dy)) {
          setSwipeOffsetX(Math.max(-120, Math.min(120, dx * 0.45)));
        }
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      !touchStateRef.current.isPinching &&
      previewZoom === 1 &&
      e.changedTouches.length === 1 &&
      previewList.length > 1
    ) {
      const diffX = e.changedTouches[0].clientX - touchStateRef.current.swipeStartX;
      const diffY = e.changedTouches[0].clientY - touchStateRef.current.swipeStartY;
      if (Math.abs(diffX) > 50 && Math.abs(diffX) > Math.abs(diffY) * 1.15) {
        if (diffX > 0) handlePrevPhoto(); // Geser kanan -> sebelumnya
        else handleNextPhoto(); // Geser kiri -> berikutnya
      }
    }
    setSwipeOffsetX(0);
    if (e.touches.length < 2) {
      touchStateRef.current.isPinching = false;
      touchStateRef.current.initialDistance = 0;
    }
  };

  const loadData = useCallback(async () => {
    try {
      const [latestRes, favRes] = await Promise.all([
        supabase
          .from('photos')
          .select('*')
          .order('created_at', { ascending: false })
          .order('date', { ascending: false })
          .limit(100),
        supabase
          .from('photos')
          .select('*')
          .eq('favorite', true)
          .order('date', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(20),
      ]);

      if (!isMountedRef.current) return;

      const latestList = (!latestRes.error && latestRes.data ? latestRes.data : []) as Photo[];
      const favList = (!favRes.error && favRes.data ? favRes.data : []) as Photo[];

      setPhotos(latestList);
      setFavoritePhotos(favList);

      const combined = [...latestList, ...favList];
      const uploaderIds = [...new Set(combined.map((p) => p.uploaded_by).filter(Boolean))] as string[];
      if (uploaderIds.length > 0) {
        const { data: profData } = await supabase
          .from('profiles')
          .select('id, full_name, email, role')
          .in('id', uploaderIds);

        if (!isMountedRef.current) return;

        if (profData) {
          const map: Record<string, ProfileMeta> = {};
          profData.forEach((p: { id: string; full_name: string | null; email: string; role?: string | null }) => {
            map[p.id] = {
              name: p.full_name?.trim() || p.email?.split('@')[0] || 'Anggota Pixora',
              role: (p.role || 'member').toLowerCase(),
            };
          });
          setProfileMetaMap(map);
        }
      }
    } finally {
      if (isMountedRef.current) {
        setLoadingPhotos(false);
      }
    }
  }, []);

  useEffect(() => {
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    void loadData();

    const channel = supabase
      .channel('pixora-landing-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'photos' },
        () => {
          if (debounceTimer) clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => {
            void loadData();
          }, 400);
        }
      )
      .subscribe();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void loadData();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      void supabase.removeChannel(channel);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [loadData]);

  useEffect(() => {
    const currentAlbums = new Set(
      photos.map((p) => (p.category || '').trim()).filter((c) => Boolean(c))
    );

    if (knownAlbumsRef.current.size === 0 && currentAlbums.size > 0) {
      knownAlbumsRef.current = currentAlbums;
      return;
    }

    for (const alb of currentAlbums) {
      if (!knownAlbumsRef.current.has(alb)) {
        newestCreatedAlbumRef.current = alb;
      }
    }
    knownAlbumsRef.current = currentAlbums;
  }, [photos]);

  const showcaseSignature = useMemo(() => {
    if (photos.length === 0) return 'empty';
    const newest = [...photos].sort((a, b) =>
      (b.created_at || b.date).localeCompare(a.created_at || a.date)
    )[0];
    const albumSummary = [...new Set(photos.map((p) => p.category).filter(Boolean))].sort().join('|');
    return `${newest?.id || ''}_${newest?.category || ''}_${photos.length}_${albumSummary}`;
  }, [photos]);

  useEffect(() => {
    let cancelled = false;

    const buildShowcaseSlots = async () => {
      if (photos.length === 0) {
        if (!cancelled) {
          setLeftThumb(null);
          setRightThumb(null);
        }
        return;
      }

      const newestSorted = [...photos].sort((a, b) =>
        (b.created_at || b.date).localeCompare(a.created_at || a.date)
      );

      const albumCounts: Record<string, number> = {};
      newestSorted.forEach((p) => {
        const alb = (p.category || '').trim();
        if (alb) {
          albumCounts[alb] = (albumCounts[alb] || 0) + 1;
        }
      });

      const rankedAlbums = Object.entries(albumCounts)
        .sort((a, b) => b[1] - a[1])
        .map(([name]) => name);

      const topAlbumName = rankedAlbums[0] || newestSorted[0].category || 'Galeri';
      const topAlbumPhotos = newestSorted.filter((p) => (p.category || 'Galeri') === topAlbumName);
      const topLikedInAlbum = [...topAlbumPhotos].sort(
        (a, b) => getPhotoLikeCount(b) - getPhotoLikeCount(a)
      )[0];
      const globalTopLiked = [...newestSorted].sort(
        (a, b) => getPhotoLikeCount(b) - getPhotoLikeCount(a)
      )[0];
      const leftSelectedPhoto =
        topLikedInAlbum && getPhotoLikeCount(topLikedInAlbum) > 0
          ? topLikedInAlbum
          : globalTopLiked || topAlbumPhotos[0] || newestSorted[0];

      const newAlbumCandidate = newestCreatedAlbumRef.current;
      const hasNewAlbum =
        Boolean(newAlbumCandidate) &&
        newestSorted.some((p) => (p.category || '').trim() === newAlbumCandidate);

      let rightSelectedPhoto = newestSorted[0];
      let rightAlbumLabel = newestSorted[0].category || 'Galeri';

      if (hasNewAlbum && newAlbumCandidate) {
        const newAlbumPhotos = newestSorted.filter(
          (p) => (p.category || '').trim() === newAlbumCandidate
        );
        rightAlbumLabel = newAlbumCandidate;
        rightSelectedPhoto = newAlbumPhotos[0] || newestSorted[0];
      } else {
        const otherAlbumPhoto = newestSorted.find(
          (p) => (p.category || 'Galeri') !== topAlbumName
        );
        if (otherAlbumPhoto) {
          rightSelectedPhoto = otherAlbumPhoto;
          rightAlbumLabel = otherAlbumPhoto.category || 'Galeri';
        } else if (newestSorted.length > 1) {
          rightSelectedPhoto = newestSorted[0];
          rightAlbumLabel = newestSorted[0].category || 'Galeri';
        }
      }

      const [fittedLeft, fittedRight] = await Promise.all([
        probePhotoFit(leftSelectedPhoto),
        probePhotoFit(rightSelectedPhoto),
      ]);

      if (cancelled || !isMountedRef.current) return;

      const metaMap = profileMetaRef.current;

      setLeftThumb({
        albumName: topAlbumName,
        fileName8: getShortFileName8(leftSelectedPhoto),
        ownerName: (leftSelectedPhoto.uploaded_by && metaMap[leftSelectedPhoto.uploaded_by]?.name) || 'Anggota Pixora',
        fitted: fittedLeft,
      });

      setRightThumb({
        albumName: rightAlbumLabel,
        fileName8: getShortFileName8(rightSelectedPhoto),
        ownerName: (rightSelectedPhoto.uploaded_by && metaMap[rightSelectedPhoto.uploaded_by]?.name) || 'Anggota Pixora',
        fitted: fittedRight,
      });
    };

    void buildShowcaseSlots();

    return () => {
      cancelled = true;
    };
  }, [showcaseSignature, photos]);

  const slideshowPhotos = useMemo(() => {
    const source = favoritePhotos.length > 0 ? favoritePhotos : photos;
    return source.slice(0, 5);
  }, [favoritePhotos, photos]);

  useEffect(() => {
    if (slideshowPhotos.length <= 1) return;
    const lazyTimer = setTimeout(() => setLoadRestSlides(true), 1500);
    return () => clearTimeout(lazyTimer);
  }, [slideshowPhotos.length]);

  useEffect(() => {
    if (slideshowPhotos.length <= 1) return;
    const timer = setInterval(() => {
      setBgSlideIndex((prev) => (prev + 1) % slideshowPhotos.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [slideshowPhotos.length]);

  useEffect(() => {
    if (previewPhoto !== null || authModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [previewPhoto, authModalOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (authModalOpen) {
          handleCloseAuthModal();
          return;
        }
        if (previewPhoto !== null) {
          handleClosePreview();
        }
      }
      if (previewPhoto === null) return;
      if (e.key === 'ArrowLeft') handlePrevPhoto();
      if (e.key === 'ArrowRight') handleNextPhoto();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewPhoto, authModalOpen, handleCloseAuthModal, handleClosePreview, handlePrevPhoto, handleNextPhoto]);

  const activeDaysInMonth = useMemo(() => {
    const set = new Set<number>();
    const ymPrefix = `${viewYear}-${padZero(viewMonth + 1)}-`;
    photos.forEach((p) => {
      if (p.date?.startsWith(ymPrefix)) {
        const d = Number(p.date.split('-')[2]);
        if (!Number.isNaN(d)) set.add(d);
      }
    });
    return set;
  }, [photos, viewYear, viewMonth]);

  const polaroidFourFrames = useMemo(() => {
    const mergedMap = new Map<string, Photo>();
    [...favoritePhotos, ...photos].forEach((p) => {
      mergedMap.set(p.id, p);
    });
    const allUnique = Array.from(mergedMap.values());

    const favList = allUnique.filter((p) => Boolean(p.favorite));
    const nonFavList = allUnique.filter((p) => !p.favorite);

    return [...favList, ...nonFavList].slice(0, 4);
  }, [photos, favoritePhotos]);

  const renderShowcaseCard = (slot: ShowcaseSlot) => (
    <div
      onClick={() => {
        const idx = photos.findIndex((p) => p.id === slot.fitted.photo.id);
        openPreviewWithList(photos.length > 0 ? photos : [slot.fitted.photo], idx >= 0 ? idx : 0);
      }}
      className={`relative aspect-[3/4] sm:aspect-auto sm:min-h-[340px] lg:min-h-[380px] rounded-2xl sm:rounded-3xl overflow-hidden shadow-xl ${glassCardClass} select-none cursor-pointer active:scale-[0.99] transition-transform`}
    >
      <img
        key={slot.fitted.photo.id}
        src={slot.fitted.photo.url}
        alt={slot.albumName}
        decoding="async"
        className={`absolute inset-0 w-full h-full object-cover ${slot.fitted.objectPos} tone-${slot.fitted.photo.tone}`}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />

      <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:bottom-5 sm:left-5 sm:right-5 z-10 flex items-end justify-between gap-2">
        <div className="min-w-0 flex flex-col items-start text-left space-y-0.5 sm:space-y-1">
          <div className="flex items-center gap-1 sm:gap-1.5 text-white text-[10px] sm:text-[11px] font-bold truncate w-full">
            <Folder className={`w-3 h-3 ${palette.text} shrink-0`} />
            <span className="truncate">{slot.albumName}</span>
          </div>
          <div className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] font-mono text-zinc-200 truncate w-full">
            <FileImage className={`w-3 h-3 ${palette.text} shrink-0`} />
            <span className="truncate">{slot.fileName8}</span>
          </div>
          {slot.fitted.photo.location && (
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-zinc-300 truncate w-full">
              <MapPin className={`w-3 h-3 ${palette.text} shrink-0`} />
              <span className="truncate">{slot.fitted.photo.location}</span>
            </div>
          )}
        </div>

        <span className="hidden sm:inline-flex items-center gap-1.5 text-white text-[11px] font-semibold truncate max-w-[36%] shrink-0">
          <User className={`w-3 h-3 ${palette.text} shrink-0`} />
          <span className="truncate">{slot.ownerName}</span>
        </span>
      </div>
    </div>
  );

  return (
    <div className={darkMode ? 'dark' : ''}>
      <style>{`
        @keyframes pixoraKenBurns {
          0% { transform: scale(1); }
          100% { transform: scale(1.08); }
        }
        @keyframes pixoraFadeUp {
          0% { opacity: 0; transform: translateY(16px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .animate-ken-burns {
          animation: pixoraKenBurns 6.5s ease-out forwards;
        }
        .animate-fade-up {
          animation: pixoraFadeUp 0.65s cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        .animate-delay-1 { animation-delay: 80ms; }
        .animate-delay-2 { animation-delay: 160ms; }
        .animate-delay-3 { animation-delay: 260ms; }
      `}</style>

      <div
        className={`relative min-h-[100dvh] w-full scroll-smooth transition-colors duration-300 overflow-x-clip [-webkit-text-size-adjust:100%] ${palette.bgMain} ${palette.textPrimary}`}
      >
        {/* AMBIENT BACKGROUND SLIDESHOW */}
        {slideshowPhotos.length > 0 ? (
          <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
            {slideshowPhotos.map((photo, idx) => {
              if (idx > 0 && !loadRestSlides) return null;
              const isActive = idx === bgSlideIndex;
              return (
                <img
                  key={photo.id}
                  src={photo.url}
                  alt=""
                  aria-hidden="true"
                  decoding="async"
                  fetchPriority={idx === 0 ? 'high' : 'low'}
                  className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-1000 ease-in-out ${
                    isActive ? 'opacity-100 animate-ken-burns' : 'opacity-0'
                  }`}
                />
              );
            })}
            <div
              className={`absolute inset-0 backdrop-blur-[3px] ${
                darkMode
                  ? 'bg-gradient-to-b from-black/80 via-black/75 to-black/95'
                  : 'bg-gradient-to-b from-[#FAF9F6]/80 via-[#FAF9F6]/75 to-[#FAF9F6]/95'
              }`}
            />
          </div>
        ) : (
          <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
            <div className={`absolute -top-40 left-1/2 -translate-x-1/2 w-[780px] h-[440px] rounded-full ${palette.glow} blur-[140px]`} />
          </div>
        )}

        {/* 1. HEADER */}
        <header
          className={`fixed top-0 left-0 right-0 z-50 w-full ${palette.bgCard} border-b ${palette.border} pt-[env(safe-area-inset-top)]`}
        >
          <div className="max-w-7xl mx-auto px-2.5 sm:px-5 lg:px-8 h-13 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-4">
            <a href="#home" className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 [-webkit-tap-highlight-color:transparent]">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl overflow-hidden shadow-md shrink-0 ring-1 ring-white/20">
                <img src="/icon.jpg" alt="Pixora" className="w-full h-full object-cover" />
              </div>
              <span className={`hidden sm:inline font-editorial font-bold text-lg lg:text-xl tracking-tight ${palette.textPrimary}`}>
                Pixora
              </span>
            </a>

            <nav
              aria-label="Navigasi utama"
              className={`flex items-center gap-2.5 sm:gap-4 lg:gap-7 text-[10px] sm:text-[11px] lg:text-xs font-semibold whitespace-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${palette.textSecondary}`}
            >
              <a href="#home" className="hover:opacity-80 transition shrink-0">Beranda</a>
              <a href="#sorotan" className="hover:opacity-80 transition shrink-0">Sorotan</a>
              <a href="#cara-kerja" className="hover:opacity-80 transition shrink-0">Cara Kerja</a>
            </nav>

            <div className="flex items-center gap-1 sm:gap-1.5 lg:gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                title={darkMode ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
                aria-label={darkMode ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
                className={`p-1.5 sm:p-2 rounded-xl ${neutralBtnClass}`}
              >
                {darkMode ? (
                  <Sun className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${palette.text}`} />
                ) : (
                  <Moon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${palette.text}`} />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleOpenAuthMode('register')}
                aria-label="Daftar"
                title="Daftar"
                className={`inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-2 lg:px-3 rounded-xl text-[11px] lg:text-xs font-semibold whitespace-nowrap ${
                  activeAuth === 'register' ? primaryBtnClass : neutralBtnClass
                }`}
              >
                <UserPlus className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${palette.text}`} />
                <span className="hidden sm:inline">Daftar</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenAuthMode('login')}
                aria-label="Masuk"
                title="Masuk"
                className={`inline-flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-2 lg:px-3 rounded-xl text-[11px] lg:text-xs font-semibold whitespace-nowrap ${
                  activeAuth === 'login' ? primaryBtnClass : neutralBtnClass
                }`}
              >
                <LogIn className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${palette.text}`} />
                <span className="hidden sm:inline">Masuk</span>
              </button>
            </div>
          </div>
        </header>

        {/* 2. HERO + BENTO SHOWCASE */}
        <section
          id="home"
          className="relative z-10 scroll-mt-14 sm:scroll-mt-20 pt-[calc(4.25rem+env(safe-area-inset-top))] pb-8 sm:pt-28 sm:pb-14 lg:pt-32 lg:pb-16 px-3.5 sm:px-6 lg:px-8"
        >
          <div className="max-w-7xl mx-auto">
            <div className="max-w-3xl mx-auto text-center">
              <h1 className={`animate-fade-up animate-delay-1 font-editorial font-bold text-[26px] sm:text-4xl lg:text-[56px] tracking-tight leading-[1.14] ${palette.textPrimary}`}>
                Abadikan Momen.{' '}
                <span className={`block ${palette.text}`}>Susun Jadi Cerita.</span>
              </h1>

              <p className={`animate-fade-up animate-delay-2 mt-2.5 sm:mt-4 text-xs sm:text-sm lg:text-base max-w-xl mx-auto leading-relaxed ${palette.textSecondary}`}>
                Kalender visual interaktif, sinkronisasi album otomatis, dan kontrol akses privat dalam satu ruang yang bersih.
              </p>
            </div>

            {/* BENTO SHOWCASE: KALENDER + 2 THUMBNAIL */}
            <div className="animate-fade-up animate-delay-3 mt-6 sm:mt-10 lg:mt-12 grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5 lg:gap-6 items-stretch">
              <div className={`order-2 lg:order-1 lg:col-span-5 rounded-2xl sm:rounded-3xl ${glassCardClass} p-4 sm:p-5 lg:p-6 flex flex-col justify-between shadow-2xl`}>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4">
                    <div>
                      <span className={`block text-[10px] font-mono uppercase tracking-wider ${palette.textSecondary}`}>
                        Kalender Arsip
                      </span>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className={`font-editorial font-bold text-base sm:text-lg lg:text-xl ${palette.textPrimary}`}>
                          {NAMA_BULAN[viewMonth]} {viewYear}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handlePrevMonth}
                        aria-label="Bulan sebelumnya"
                        className={`p-1.5 rounded-xl ${neutralBtnClass}`}
                      >
                        <ChevronLeft className={`w-3.5 h-3.5 ${palette.text}`} />
                      </button>
                      <button
                        type="button"
                        onClick={handleNextMonth}
                        aria-label="Bulan berikutnya"
                        className={`p-1.5 rounded-xl ${neutralBtnClass}`}
                      >
                        <ChevronRight className={`w-3.5 h-3.5 ${palette.text}`} />
                      </button>
                      <span className={`ml-0.5 px-2 py-1 rounded-full text-[10px] sm:text-[11px] font-mono font-semibold ${palette.softBg} ${palette.text} border ${palette.border}`}>
                        {photos.length} foto
                      </span>
                    </div>
                  </div>

                  <div className={`grid grid-cols-7 gap-1 text-center text-[10px] font-mono font-semibold mb-1.5 ${palette.textSecondary}`}>
                    <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span>
                    <span className={palette.text}>Sab</span><span className={palette.text}>Min</span>
                  </div>

                  <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-[11px] font-mono">
                    {Array.from({ length: daysInMonth }, (_, i) => {
                      const d = i + 1;
                      const hasPhoto = activeDaysInMonth.has(d);
                      const isToday =
                        viewYear === realCurrentYear &&
                        viewMonth === realCurrentMonth &&
                        d === realTodayDay;

                      return (
                        <div
                          key={d}
                          className={`aspect-square rounded-lg sm:rounded-xl flex items-center justify-center select-none ${
                            isToday
                              ? `${palette.bg} text-white font-bold ring-2 ${palette.ring} shadow-sm`
                              : hasPhoto
                              ? `${palette.softBg} ${palette.text} border ${palette.border} font-semibold`
                              : `${palette.bgSoft} ${palette.textSecondary}`
                          }`}
                        >
                          {d}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className={`mt-3.5 pt-3 border-t flex items-center justify-between text-[11px] sm:text-xs ${palette.border} ${palette.textSecondary}`}>
                  <span>Hari Ini</span>
                  <button
                    type="button"
                    onClick={() => {
                      setViewYear(realCurrentYear);
                      setViewMonth(realCurrentMonth);
                    }}
                    className={`px-2.5 py-1 rounded-lg font-mono font-semibold ${neutralBtnClass}`}
                  >
                    {realTodayDay} {NAMA_BULAN[realCurrentMonth]} {realCurrentYear}
                  </button>
                </div>
              </div>

              <div className="order-1 lg:order-2 lg:col-span-7 grid grid-cols-2 gap-3 sm:gap-5 lg:gap-6">
                {leftThumb && rightThumb ? (
                  <>
                    {renderShowcaseCard(leftThumb)}
                    {renderShowcaseCard(rightThumb)}
                  </>
                ) : (
                  <div className={`col-span-2 rounded-2xl sm:rounded-3xl ${glassCardClass} p-6 sm:p-12 flex flex-col items-center justify-center text-center shadow-xl min-h-[200px] sm:min-h-[340px] lg:min-h-[380px]`}>
                    <div className={`w-11 h-11 sm:w-14 sm:h-14 rounded-2xl border flex items-center justify-center mb-3 ${palette.bgSoft} ${palette.border}`}>
                      <Camera className={`w-5 h-5 sm:w-7 sm:h-7 ${palette.text}`} />
                    </div>
                    <h3 className={`font-editorial font-bold text-base sm:text-xl ${palette.textPrimary}`}>
                      {loadingPhotos ? 'Memuat Koleksi Galeri...' : 'Belum Ada Foto di Galeri'}
                    </h3>
                    <p className={`text-xs sm:text-sm max-w-md mt-1.5 ${palette.textSecondary}`}>
                      Masuk ke Pixora untuk mulai mengunggah foto dan album bersama.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 3. SOROTAN KENANGAN PILIHAN */}
        {polaroidFourFrames.length > 0 && (
          <section id="sorotan" className="relative z-10 py-8 sm:py-14 lg:py-20 px-3.5 sm:px-6 lg:px-8 scroll-mt-16">
            <div className="max-w-7xl mx-auto">
              <div className="text-center max-w-xl mx-auto mb-5 sm:mb-10">
                <span className={`text-[10px] sm:text-xs font-mono uppercase tracking-widest ${palette.text}`}>
                </span>
                <h2 className={`font-editorial font-bold text-xl sm:text-3xl lg:text-4xl mt-1 ${palette.textPrimary}`}>
                  Sorotan Kenangan Pilihan
                </h2>
              </div>

              <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6 overflow-x-auto sm:overflow-visible snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden py-3 px-3.5 -mx-3.5 sm:px-0 sm:mx-0">
                {polaroidFourFrames.map((photo, idx) => {
                  const tiltClass = POLAROID_TILTS[idx % POLAROID_TILTS.length];
                  const labelText = formatLandingLabel(photo);
                  return (
                    <div
                      key={photo.id}
                      onClick={() => openPreviewWithList(polaroidFourFrames, idx)}
                      className={`group snap-center shrink-0 w-[68vw] max-w-[245px] sm:w-auto sm:max-w-none relative ${glassCardClass} p-2.5 sm:p-3 pb-3.5 sm:pb-5 rounded-2xl shadow-xl cursor-pointer flex flex-col justify-between ${tiltClass} hover:rotate-0 hover:scale-[1.04] hover:-translate-y-1 hover:z-20 active:scale-[0.98] transition-all duration-300 touch-manipulation [-webkit-tap-highlight-color:transparent]`}
                    >
                      <div className={`relative aspect-[4/3] w-full overflow-hidden rounded-xl border ${palette.border}`}>
                        <img
                          src={photo.url}
                          alt={labelText}
                          loading="lazy"
                          decoding="async"
                          className={`w-full h-full object-cover object-[50%_22%] tone-${photo.tone} group-hover:scale-105 transition-transform duration-500`}
                        />
                      </div>

                      <div className="pt-2.5 sm:pt-3 text-center space-y-0.5 sm:space-y-1">
                        <p className={`font-editorial font-bold text-xs sm:text-base line-clamp-1 ${palette.textPrimary}`}>
                          {labelText}
                        </p>
                        <p className={`text-[10px] sm:text-[11px] font-mono flex items-center justify-center gap-1 truncate ${palette.textSecondary}`}>
                          {photo.location && (
                            <>
                              <MapPin className={`w-3 h-3 shrink-0 ${palette.text}`} />
                              <span className="truncate">{photo.location}</span>
                              <span>•</span>
                            </>
                          )}
                          <span className="shrink-0">{formatTanggalRingkas(photo.date)}</span>
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* MODAL AUTENTIKASI */}
        {authModalOpen && (
          <div
            onClick={handleCloseAuthModal}
            className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-xl p-0 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl ${glassCardClass} px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-7 shadow-2xl space-y-4 sm:space-y-5 max-h-[92dvh] overflow-y-auto`}
            >
              <div className="sm:hidden flex justify-center pt-0.5 pb-1">
                <div className="w-10 h-1 rounded-full bg-white/25" />
              </div>

              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className={`text-[10px] font-mono uppercase tracking-widest ${palette.text}`}>
                    Akses Privat Pixora
                  </span>
                  <h2 className={`font-editorial font-bold text-xl sm:text-2xl mt-0.5 ${palette.textPrimary}`}>
                    {activeAuth === 'register'
                      ? 'Daftar Pixora'
                      : activeAuth === 'reset'
                      ? 'Reset Password'
                      : 'Masuk Pixora'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleCloseAuthModal}
                  aria-label="Tutup modal autentikasi"
                  className={`p-2 rounded-xl ${neutralBtnClass}`}
                >
                  <X className={`w-4 h-4 ${palette.text}`} />
                </button>
              </div>

              <div className={`grid grid-cols-2 gap-1 p-1 rounded-2xl ${palette.bgSoft} border ${palette.border}`}>
                <button
                  type="button"
                  onClick={() => {
                    setActiveAuth('login');
                    setAuthError(null);
                    setAuthNotice(null);
                  }}
                  className={`py-2.5 sm:py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    activeAuth !== 'register'
                      ? `${palette.bg} text-white shadow-sm`
                      : `${palette.textSecondary}`
                  }`}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveAuth('register');
                    setAuthError(null);
                    setAuthNotice(null);
                  }}
                  className={`py-2.5 sm:py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    activeAuth === 'register'
                      ? `${palette.bg} text-white shadow-sm`
                      : `${palette.textSecondary}`
                  }`}
                >
                  Daftar
                </button>
              </div>

              {authError && (
                <div className="rounded-2xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
                  {authError}
                </div>
              )}

              {authNotice && (
                <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-200">
                  {authNotice}
                </div>
              )}

              <form onSubmit={handleAuthSubmit} className="space-y-3.5">
                {activeAuth === 'register' && (
                  <div>
                    <label className={`block text-xs font-semibold mb-1.5 ${palette.textSecondary}`}>
                      Nama Lengkap
                    </label>
                    <div className="relative">
                      <User className={`w-4 h-4 ${palette.textSecondary} absolute left-3.5 top-1/2 -translate-y-1/2`} />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Nama lengkap kamu"
                        className={`w-full pl-10 pr-3.5 py-3 sm:py-2.5 rounded-xl ${palette.bgSoft} border ${palette.border} text-base sm:text-xs focus:outline-none`}
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className={`block text-xs font-semibold mb-1.5 ${palette.textSecondary}`}>
                    Email
                  </label>
                  <div className="relative">
                    <Mail className={`w-4 h-4 ${palette.textSecondary} absolute left-3.5 top-1/2 -translate-y-1/2`} />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className={`w-full pl-10 pr-3.5 py-3 sm:py-2.5 rounded-xl ${palette.bgSoft} border ${palette.border} text-base sm:text-xs focus:outline-none`}
                    />
                  </div>
                </div>

                {activeAuth !== 'reset' && (
                  <div>
                    <label className={`block text-xs font-semibold mb-1.5 ${palette.textSecondary}`}>
                      Password
                    </label>
                    <div className="relative">
                      <Lock className={`w-4 h-4 ${palette.textSecondary} absolute left-3.5 top-1/2 -translate-y-1/2`} />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete={activeAuth === 'register' ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className={`w-full pl-10 pr-11 py-3 sm:py-2.5 rounded-xl ${palette.bgSoft} border ${palette.border} text-base sm:text-xs focus:outline-none`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                        className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg ${palette.textSecondary} hover:opacity-80 cursor-pointer`}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs sm:text-[11px]">
                  {activeAuth !== 'reset' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveAuth('reset');
                        setAuthError(null);
                        setAuthNotice(null);
                      }}
                      className={`inline-flex items-center gap-1 py-1 ${palette.text} hover:underline cursor-pointer`}
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Lupa password?</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveAuth('login');
                        setAuthError(null);
                        setAuthNotice(null);
                      }}
                      className={`py-1 ${palette.text} hover:underline cursor-pointer`}
                    >
                      Kembali ke masuk
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className={`w-full py-3 sm:py-2.5 rounded-xl text-sm font-semibold ${palette.bg} ${palette.hover} text-white shadow-lg flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60`}
                >
                  {authSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {authSubmitting
                      ? 'Memproses...'
                      : activeAuth === 'register'
                      ? 'Kirim Pengajuan Akses'
                      : activeAuth === 'reset'
                      ? 'Kirim Tautan Reset'
                      : 'Masuk ke Pixora'}
                  </span>
                </button>
              </form>
            </div>
          </div>
        )}

        {/* MODAL PREVIEW FOTO (HP: swipe gesture tanpa tombol Prev/Next; Tablet & Desktop: tombol Prev/Next tetap ada) */}
        {previewPhoto && (
          <div
            onClick={handleClosePreview}
            className="fixed inset-0 z-[80] h-[100dvh] w-screen bg-black/55 backdrop-blur-2xl flex items-center justify-center p-0 sm:p-3 md:p-4 overflow-hidden"
          >
            <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
              <img
                src={previewPhoto.url}
                alt=""
                aria-hidden="true"
                className="w-full h-full object-cover scale-110 blur-[14px] sm:blur-[10px] opacity-100 saturate-125 transition-all duration-500"
              />
              <div
                className={`absolute -top-24 left-1/2 -translate-x-1/2 w-[420px] h-[240px] rounded-full ${palette.glow} blur-[110px] opacity-70`}
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/25 to-black/75 sm:from-black/25 sm:via-black/15 sm:to-black/35" />
            </div>

            <div className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-3 right-3 sm:top-4 sm:left-4 sm:right-4 z-30 flex items-center justify-between gap-2 pointer-events-none">
              <div
                onClick={(e) => e.stopPropagation()}
                className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 text-white text-[11px] font-mono"
              >
                <span>
                  {previewIndex + 1} / {previewList.length}
                </span>
                {previewZoom > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewZoom(1);
                      setPreviewPan({ x: 0, y: 0 });
                    }}
                    className="px-2 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-[10px] cursor-pointer"
                  >
                    {Math.round(previewZoom * 100)}% • Reset
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleClosePreview}
                className="pointer-events-auto p-2.5 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 text-white hover:bg-black/80 cursor-pointer"
                title="Tutup"
                aria-label="Tutup pratinjau"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {previewList.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePrevPhoto();
                  }}
                  className="hidden sm:flex items-center justify-center fixed sm:left-5 top-1/2 -translate-y-1/2 z-30 p-2.5 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 text-white hover:bg-black/80 cursor-pointer"
                  title="Foto Sebelumnya"
                  aria-label="Foto sebelumnya"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNextPhoto();
                  }}
                  className="hidden sm:flex items-center justify-center fixed sm:right-5 top-1/2 -translate-y-1/2 z-30 p-2.5 rounded-full bg-black/55 backdrop-blur-xl border border-white/15 text-white hover:bg-black/80 cursor-pointer"
                  title="Foto Berikutnya"
                  aria-label="Foto berikutnya"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            <div
              className="relative z-10 flex items-center justify-center w-full h-full md:w-auto md:h-auto max-w-none md:max-w-[96vw] max-h-[100dvh] md:max-h-[96dvh] rounded-none md:rounded-2xl overflow-hidden shadow-none md:shadow-[0_24px_80px_rgba(0,0,0,0.65)] ring-0 md:ring-1 md:ring-white/15"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="relative flex-1 md:flex-initial flex items-center justify-center bg-black/25 md:bg-black/30 select-none overflow-hidden min-w-0 min-h-0 w-full h-full md:w-auto md:h-auto touch-none"
                onWheel={handlePreviewWheel}
                onMouseDown={handlePhotoMouseDown}
                onMouseMove={handlePhotoMouseMove}
                onMouseUp={handlePhotoMouseUp}
                onMouseLeave={handlePhotoMouseUp}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
              >
                <img
                  src={previewPhoto.url}
                  alt={formatLandingLabel(previewPhoto)}
                  draggable={false}
                  style={{
                    transform: `translate(${previewPan.x + swipeOffsetX}px, ${previewPan.y}px) scale(${previewZoom})`,
                  }}
                  className={`w-full h-full md:w-auto md:h-auto max-w-full max-h-[100dvh] md:max-h-[94dvh] md:max-w-[94vw] object-contain transition-transform duration-150 tone-${previewPhoto.tone} ${
                    previewZoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
                  }`}
                />

                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

                {previewZoom <= 1.15 && (
                  <div className="pointer-events-none md:hidden absolute left-4 right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 text-white">
                    <p className="font-editorial font-bold text-sm truncate drop-shadow">
                      {formatLandingLabel(previewPhoto)}
                    </p>
                    <p className="text-[11px] font-mono text-zinc-200/90 flex items-center gap-1.5 mt-0.5 truncate drop-shadow">
                      {previewPhoto.location && (
                        <>
                          <MapPin className={`w-3 h-3 shrink-0 ${palette.text}`} />
                          <span className="truncate">{previewPhoto.location}</span>
                          <span>•</span>
                        </>
                      )}
                      <span className="shrink-0">{formatTanggalIndo(previewPhoto.date)}</span>
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 5. CARA KERJA */}
        <section
          id="cara-kerja"
          className={`relative z-10 scroll-mt-14 sm:scroll-mt-16 py-10 sm:py-16 lg:py-20 px-3.5 sm:px-6 lg:px-8 backdrop-blur-2xl ${palette.bgSoft}`}
        >
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-xl mx-auto mb-6 sm:mb-10">
              <span className={`text-[10px] sm:text-xs font-mono uppercase tracking-widest ${palette.text}`}></span>
              <h2 className={`font-editorial font-bold text-xl sm:text-3xl lg:text-4xl mt-1 ${palette.textPrimary}`}>
                3 Langkah Bergabung ke Pixora
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-5 lg:gap-6">
              {[
                {
                  step: '01',
                  title: 'Daftar Pixora',
                  desc: 'Isi nama lengkap, email, dan password melalui tombol Daftar.'
                },
                {
                  step: '02',
                  title: 'Verifikasi Admin',
                  desc: 'Akunmu masuk ruang tunggu sementara Admin meninjau dan menyetujui permintaanmu.'
                },
                {
                  step: '03',
                  title: 'Mulai Berbagi Momen',
                  desc: 'Begitu disetujui, kamu langsung bebas melihat, mengunggah, dan menyusun album bersama.'
                }
              ].map((s) => (
                <div
                  key={s.step}
                  className={`rounded-2xl sm:rounded-3xl ${glassCardClass} p-4 sm:p-6 lg:p-7 shadow-sm hover:-translate-y-1 transition-all duration-300`}
                >
                  <div className="flex items-center justify-between mb-2.5 sm:mb-3.5">
                    <span className={`font-mono text-[11px] sm:text-xs font-bold px-2.5 py-1 rounded-xl ${palette.softBg} ${palette.text} border ${palette.border}`}>
                      LANGKAH {s.step}
                    </span>
                  </div>
                  <h3 className={`font-bold text-sm sm:text-lg ${palette.textPrimary}`}>{s.title}</h3>
                  <p className={`text-xs sm:text-sm mt-1 leading-relaxed ${palette.textSecondary}`}>{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. AJAKAN PENUTUP */}
        <section
          id="privasi"
          className={`relative z-10 scroll-mt-14 sm:scroll-mt-16 py-10 sm:py-16 lg:py-20 px-3.5 sm:px-6 lg:px-8 backdrop-blur-2xl ${palette.bgSoft}`}
        >
          <div className={`relative max-w-5xl mx-auto rounded-2xl sm:rounded-3xl ${glassCardClass} overflow-hidden p-5 sm:p-10 lg:p-14 text-center shadow-2xl`}>
            <div className={`pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[420px] h-[220px] rounded-full ${palette.glow} blur-[90px] opacity-70`} />

            <div className="relative z-10">
              <div className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1 rounded-full ${palette.softBg} ${palette.text} border ${palette.border} text-[11px] sm:text-xs font-semibold mb-3.5`}>
                <CheckCircle2 className="w-3.5 h-3.5" /> Tingkat Keamanan Database (RLS)
              </div>
              <h2 className={`font-editorial font-bold text-xl sm:text-3xl lg:text-4xl ${palette.textPrimary}`}>
                Siap Menyimpan Kenangan Bersama?
              </h2>
              <p className={`text-xs sm:text-sm max-w-xl mx-auto mt-2 sm:mt-3 leading-relaxed ${palette.textSecondary}`}>
                Seluruh foto tersimpan aman di cloud dan hanya dapat diakses oleh anggota resmi Pixora.
              </p>
              <div className="mt-5 sm:mt-8 grid grid-cols-2 sm:inline-flex items-center justify-center gap-2.5 sm:gap-3 w-full max-w-[330px] sm:max-w-none mx-auto">
                <button
                  type="button"
                  onClick={() => handleOpenAuthMode('register')}
                  className={`w-full sm:w-auto flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-semibold hover:-translate-y-0.5 ${
                    activeAuth === 'register' ? primaryBtnClass : neutralBtnClass
                  }`}
                >
                  <UserPlus className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${palette.text}`} />
                  <span>Daftar Pixora</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenAuthMode('login')}
                  className={`w-full sm:w-auto flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-semibold hover:-translate-y-0.5 ${
                    activeAuth === 'login' ? primaryBtnClass : neutralBtnClass
                  }`}
                >
                  <LogIn className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${palette.text}`} />
                  <span>Masuk Pixora</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 7. FOOTER */}
        <footer
          className={`relative z-10 border-t ${palette.border} ${palette.bgCard} pt-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:py-5 px-3.5 sm:px-6 lg:px-8 ${palette.textSecondary}`}
        >
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <img src="/icon.jpg" alt="Pixora" className="w-5 h-5 rounded-md object-cover" />
              <span className={`font-editorial font-bold ${palette.textPrimary}`}>Pixora</span>
              <span>• Developed by Moh Abdul Azis.</span>
            </div>
            <p className="font-mono text-[11px]">© {realCurrentYear} Pixora. Hak Akses Terbatas.</p>
          </div>
        </footer>
      </div>
    </div>
  );
}