'use client';

import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { supabase, Photo } from '@/lib/supabase';
import {
  Calendar, UploadCloud, ShieldCheck, Sparkles,
  MapPin, ArrowRight, Layers, Sliders, CheckCircle2,
  X, Sun, Moon, ZoomIn, User, Heart, Camera, Folder
} from 'lucide-react';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
}

type AccentKey = 'indigo' | 'emerald' | 'amber' | 'rose';

interface FittedPhoto {
  photo: Photo;
  objectPos: string;
  isWellCropped: boolean;
}

const ACCENTS: Record<AccentKey, {
  bg: string; hover: string; text: string; softBg: string; border: string; ring: string; glow: string;
}> = {
  indigo: {
    bg: 'bg-indigo-600', hover: 'hover:bg-indigo-500', text: 'text-indigo-500',
    softBg: 'bg-indigo-500/15', border: 'border-indigo-500/30', ring: 'ring-indigo-500', glow: 'bg-indigo-600/20'
  },
  emerald: {
    bg: 'bg-emerald-600', hover: 'hover:bg-emerald-500', text: 'text-emerald-500',
    softBg: 'bg-emerald-500/15', border: 'border-emerald-500/30', ring: 'ring-emerald-500', glow: 'bg-emerald-600/20'
  },
  amber: {
    bg: 'bg-amber-600', hover: 'hover:bg-amber-500', text: 'text-amber-500',
    softBg: 'bg-amber-500/15', border: 'border-amber-500/30', ring: 'ring-amber-500', glow: 'bg-amber-600/20'
  },
  rose: {
    bg: 'bg-rose-600', hover: 'hover:bg-rose-500', text: 'text-rose-500',
    softBg: 'bg-rose-500/15', border: 'border-rose-500/30', ring: 'ring-rose-500', glow: 'bg-rose-600/20'
  }
};

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const POLAROID_TILTS = ['-rotate-2', 'rotate-1', '-rotate-1', 'rotate-2'];

const padZero = (n: number) => String(n).padStart(2, '0');

const formatTanggalIndo = (dateStr: string) => {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const [y, m, d] = parts;
  return `${d} ${NAMA_BULAN[m - 1]} ${y}`;
};

function getPhotoLikeCount(photo: Photo): number {
  const record = photo as unknown as Record<string, unknown>;
  const candidates = ['likes_count', 'like_count', 'likes', 'total_likes'];
  for (const key of candidates) {
    const val = record[key];
    if (typeof val === 'number' && !Number.isNaN(val)) return val;
    if (Array.isArray(val)) return val.length;
  }
  return 0;
}

function probePhotoFit(photo: Photo): Promise<FittedPhoto> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve({ photo, objectPos: 'object-center', isWellCropped: true });
      return;
    }

    const img = new window.Image();
    let settled = false;

    const finish = (w: number, h: number) => {
      if (settled) return;
      settled = true;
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
    img.onload = () => {
      clearTimeout(timer);
      finish(img.naturalWidth, img.naturalHeight);
    };
    img.onerror = () => {
      clearTimeout(timer);
      finish(0, 0);
    };
    img.src = photo.url;
  });
}

function pickRandomWellCropped(fittedList: FittedPhoto[], excludeId?: string): FittedPhoto | null {
  if (fittedList.length === 0) return null;
  const goodFit = fittedList.filter((item) => item.isWellCropped);
  const pool = goodFit.length > 0 ? goodFit : fittedList;
  const distinctPool =
    excludeId && pool.length > 1
      ? pool.filter((item) => item.photo.id !== excludeId)
      : pool;
  const finalPool = distinctPool.length > 0 ? distinctPool : pool;
  const idx = Math.floor(Math.random() * finalPool.length);
  return finalPool[idx];
}

export default function LandingPage({ onOpenAuth }: LandingPageProps) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const todayDay = now.getDate();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const [darkMode, setDarkMode] = useState(true);
  const [accent, setAccent] = useState<AccentKey>('indigo');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [favoritePhotos, setFavoritePhotos] = useState<Photo[]>([]);
  const [uploaderNames, setUploaderNames] = useState<Record<string, string>>({});
  const [loadingPhotos, setLoadingPhotos] = useState(true);
  const [bgSlideIndex, setBgSlideIndex] = useState(0);
  const [loadRestSlides, setLoadRestSlides] = useState(false);

  const [albumThumb, setAlbumThumb] = useState<{ albumName: string; fitted: FittedPhoto } | null>(null);
  const [photoThumb, setPhotoThumb] = useState<FittedPhoto | null>(null);
  const prevAlbumPhotoIdRef = useRef<string | undefined>(undefined);
  const prevSinglePhotoIdRef = useRef<string | undefined>(undefined);

  const [previewPhoto, setPreviewPhoto] = useState<Photo | null>(null);
  const [previewZoom, setPreviewZoom] = useState(1);

  const theme = ACCENTS[accent];

  const neutralBtnClass =
    'bg-white/90 dark:bg-zinc-900/80 backdrop-blur-md border border-zinc-200/90 dark:border-zinc-800 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all duration-200 cursor-pointer';

  useEffect(() => {
    const savedAccent = localStorage.getItem('pixora_accent') as AccentKey | null;
    const savedTheme = localStorage.getItem('pixora_theme');
    if (savedAccent && ACCENTS[savedAccent]) setAccent(savedAccent);
    if (savedTheme === 'light') setDarkMode(false);
  }, []);

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    localStorage.setItem('pixora_theme', next ? 'dark' : 'light');
  };

  const loadData = useCallback(async () => {
    const [latestRes, favRes] = await Promise.all([
      supabase
        .from('photos')
        .select('*')
        .order('created_at', { ascending: false })
        .order('date', { ascending: false })
        .limit(80),
      supabase
        .from('photos')
        .select('*')
        .eq('favorite', true)
        .order('date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    const latestList = (!latestRes.error && latestRes.data ? latestRes.data : []) as Photo[];
    const favList = (!favRes.error && favRes.data ? favRes.data : []) as Photo[];

    setPhotos(latestList);
    setFavoritePhotos(favList);
    setLoadingPhotos(false);

    const combined = [...latestList, ...favList];
    const uploaderIds = [...new Set(combined.map((p) => p.uploaded_by).filter(Boolean))] as string[];
    if (uploaderIds.length > 0) {
      const { data: profData } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', uploaderIds);

      if (profData) {
        const map: Record<string, string> = {};
        profData.forEach((p: { id: string; full_name: string | null; email: string }) => {
          map[p.id] = p.full_name?.trim() || p.email?.split('@')[0] || 'Anggota Pixora';
        });
        setUploaderNames(map);
      }
    }
  }, []);

  useEffect(() => {
    loadData();

    const channel = supabase
      .channel('pixora-landing-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'photos' },
        () => {
          loadData();
        }
      )
      .subscribe();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadData();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      supabase.removeChannel(channel);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [loadData]);

  const uploadSignature = useMemo(() => {
    if (photos.length === 0) return 'empty';
    const newest = [...photos].sort((a, b) =>
      (b.created_at || b.date).localeCompare(a.created_at || a.date)
    )[0];
    const albumSet = [...new Set(photos.map((p) => p.category).filter(Boolean))].sort().join(',');
    return `${newest?.id || ''}_${newest?.category || ''}_${photos.length}_${albumSet}`;
  }, [photos]);

  useEffect(() => {
    let cancelled = false;

    const selectRandomThumbnails = async () => {
      if (photos.length === 0) {
        setAlbumThumb(null);
        setPhotoThumb(null);
        return;
      }

      const newestSorted = [...photos].sort((a, b) =>
        (b.created_at || b.date).localeCompare(a.created_at || a.date)
      );

      const newestWithAlbum = newestSorted.find((p) => Boolean(p.category && p.category.trim()));
      const targetAlbumName = newestWithAlbum?.category?.trim() || 'Galeri';
      const albumCandidates = newestWithAlbum
        ? newestSorted.filter((p) => p.category === targetAlbumName).slice(0, 14)
        : newestSorted.slice(0, 14);

      const photoCandidates = newestSorted.slice(0, 14);

      const [fittedAlbumPool, fittedPhotoPool] = await Promise.all([
        Promise.all(albumCandidates.map(probePhotoFit)),
        Promise.all(photoCandidates.map(probePhotoFit)),
      ]);

      if (cancelled) return;

      const pickedAlbum = pickRandomWellCropped(fittedAlbumPool, prevAlbumPhotoIdRef.current);
      if (pickedAlbum) {
        prevAlbumPhotoIdRef.current = pickedAlbum.photo.id;
        setAlbumThumb({ albumName: targetAlbumName, fitted: pickedAlbum });
      }

      const pickedPhoto = pickRandomWellCropped(fittedPhotoPool, prevSinglePhotoIdRef.current);
      if (pickedPhoto) {
        prevSinglePhotoIdRef.current = pickedPhoto.photo.id;
        setPhotoThumb(pickedPhoto);
      }
    };

    selectRandomThumbnails();

    return () => {
      cancelled = true;
    };
  }, [uploadSignature, photos]);

  const getUploaderName = (photo: Photo) => {
    if (photo.uploaded_by && uploaderNames[photo.uploaded_by]) {
      return uploaderNames[photo.uploaded_by];
    }
    return 'Anggota Pixora';
  };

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
    if (previewPhoto !== null) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [previewPhoto]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (previewPhoto !== null && e.key === 'Escape') {
        setPreviewPhoto(null);
        setPreviewZoom(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewPhoto]);

  const activeDaysInMonth = useMemo(() => {
    const set = new Set<number>();
    const ymPrefix = `${currentYear}-${padZero(currentMonth + 1)}-`;
    photos.forEach((p) => {
      if (p.date.startsWith(ymPrefix)) {
        const d = Number(p.date.split('-')[2]);
        if (!isNaN(d)) set.add(d);
      }
    });
    return set;
  }, [photos, currentYear, currentMonth]);

  // Prioritaskan foto dengan > 1 like untuk ditampilkan di Polaroid
  const polaroidFourFrames = useMemo(() => {
    const mergedMap = new Map<string, Photo>();
    [...photos, ...favoritePhotos].forEach((p) => {
      mergedMap.set(p.id, p);
    });
    const allUnique = Array.from(mergedMap.values());

    const multiLiked = allUnique
      .filter((p) => getPhotoLikeCount(p) > 1)
      .sort((a, b) => getPhotoLikeCount(b) - getPhotoLikeCount(a));

    const favOnly = favoritePhotos.filter((p) => getPhotoLikeCount(p) <= 1);
    const others = allUnique.filter(
      (p) => getPhotoLikeCount(p) <= 1 && !p.favorite
    );

    const prioritized = [...multiLiked, ...favOnly, ...others];
    return prioritized.slice(0, 4);
  }, [photos, favoritePhotos]);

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

      <div className="relative min-h-[100dvh] w-full bg-[#FAF9F6] text-zinc-800 dark:bg-[#09090B] dark:text-zinc-100 transition-colors duration-300 overflow-x-clip">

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
            <div className="absolute inset-0 bg-gradient-to-b from-[#FAF9F6]/88 via-[#FAF9F6]/68 to-[#FAF9F6]/96 dark:from-[#09090B]/85 dark:via-[#09090B]/60 dark:to-[#09090B]/96" />
          </div>
        ) : (
          <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
            <div className={`absolute -top-40 left-1/2 -translate-x-1/2 w-[760px] h-[440px] rounded-full ${theme.glow} blur-[130px]`} />
          </div>
        )}

        {/* NAVBAR FIXED + SAFE AREA */}
        <header className="fixed top-0 left-0 right-0 z-50 w-full bg-[#FAF9F6]/85 dark:bg-[#09090B]/85 backdrop-blur-xl border-b border-zinc-200/75 dark:border-zinc-800/80 pt-[env(safe-area-inset-top)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
            <a href="#" className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl overflow-hidden shadow-md shrink-0 ring-1 ring-black/5 dark:ring-white/10">
                <img src="/icon.jpg" alt="Pixora" className="w-full h-full object-cover" />
              </div>
              <span className="font-editorial font-bold text-lg sm:text-2xl tracking-tight text-zinc-900 dark:text-white truncate">
                Pixora
              </span>
            </a>

            <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
              <a href="#sorotan" className="hover:text-zinc-900 dark:hover:text-white transition">Sorotan</a>
              <a href="#favorit-scrapbook" className="hover:text-zinc-900 dark:hover:text-white transition">Favorit</a>
              <a href="#fitur" className="hover:text-zinc-900 dark:hover:text-white transition">Fitur</a>
              <a href="#cara-kerja" className="hover:text-zinc-900 dark:hover:text-white transition">Cara Kerja</a>
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                onClick={toggleTheme}
                title={darkMode ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
                className={`p-2 sm:p-2.5 rounded-xl ${neutralBtnClass}`}
              >
                {darkMode ? (
                  <Sun className={`w-4 h-4 ${theme.text}`} />
                ) : (
                  <Moon className={`w-4 h-4 ${theme.text}`} />
                )}
              </button>
              <button
                onClick={() => onOpenAuth('login')}
                className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold ${neutralBtnClass}`}
              >
                Masuk
              </button>
              <button
                onClick={() => onOpenAuth('register')}
                className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold ${neutralBtnClass}`}
              >
                <span className="hidden sm:inline">Ajukan Akses</span>
                <span className="sm:hidden">Daftar</span>
                <ArrowRight className={`w-3.5 h-3.5 ${theme.text}`} />
              </button>
            </div>
          </div>
        </header>

        {/* HERO & SHOWCASE SECTION */}
        <section className="relative z-10 pt-[calc(5.25rem+env(safe-area-inset-top))] pb-14 sm:pt-28 sm:pb-20 px-4 sm:px-8">
          <div className="max-w-7xl mx-auto">

            {/* Hero Copy */}
            <div className="max-w-3xl mx-auto text-center">
              <div className={`animate-fade-up inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 dark:bg-zinc-900/85 backdrop-blur-md border border-zinc-200/80 dark:border-zinc-800 text-[11px] font-mono ${theme.text} mb-4 sm:mb-5 shadow-xs`}>
                <Sparkles className={`w-3.5 h-3.5 shrink-0 ${theme.text}`} />
                <span>Arsip Visual &amp; Kalender Editorial Bersama</span>
              </div>

              <h1 className="animate-fade-up animate-delay-1 font-editorial font-bold text-[28px] sm:text-5xl lg:text-[56px] tracking-tight text-zinc-900 dark:text-white leading-[1.14]">
                Abadikan Momen.{' '}
                <span className={`block sm:inline ${theme.text}`}>Susun dalam Kronologi.</span>
              </h1>

              <p className="animate-fade-up animate-delay-2 mt-3.5 sm:mt-4 text-xs sm:text-base text-zinc-600 dark:text-zinc-300 max-w-2xl mx-auto leading-relaxed">
                Pixora menyatukan kalender visual interaktif, sinkronisasi album otomatis ke Google Drive,
                dan kontrol akses privat—agar setiap kenangan tersimpan rapi dan aman.
              </p>

              {/* CTA Buttons */}
              <div className="animate-fade-up animate-delay-2 mt-6 sm:mt-8 grid grid-cols-2 sm:inline-flex items-center justify-center gap-2.5 sm:gap-3 w-full max-w-sm sm:max-w-none mx-auto">
                <button
                  onClick={() => onOpenAuth('register')}
                  className={`w-full sm:w-auto flex items-center justify-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-3 sm:py-3.5 rounded-2xl text-xs sm:text-sm font-semibold hover:-translate-y-0.5 shadow-sm ${neutralBtnClass}`}
                >
                  <span>Ajukan Akses</span>
                  <ArrowRight className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${theme.text}`} />
                </button>
                <button
                  onClick={() => onOpenAuth('login')}
                  className={`w-full sm:w-auto flex items-center justify-center gap-2 px-4 sm:px-6 py-3 sm:py-3.5 rounded-2xl text-xs sm:text-sm font-semibold hover:-translate-y-0.5 shadow-sm ${neutralBtnClass}`}
                >
                  <span>Masuk Akun</span>
                </button>
              </div>
            </div>

            {/* BENTO SHOWCASE: KALENDER + THUMBNAIL ALBUM & FOTO */}
            <div id="sorotan" className="animate-fade-up animate-delay-3 mt-10 sm:mt-14 scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-stretch">

              {/* Kolom Kalender */}
              <div className="order-2 lg:order-1 lg:col-span-4 rounded-3xl bg-white/90 dark:bg-[#101013]/85 backdrop-blur-xl border border-zinc-200/80 dark:border-zinc-800/90 p-5 sm:p-6 flex flex-col justify-between shadow-xl">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <span className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                        Kalender Arsip
                      </span>
                      <span className="font-editorial font-bold text-lg sm:text-xl text-zinc-900 dark:text-white">
                        {NAMA_BULAN[currentMonth]} {currentYear}
                      </span>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold ${theme.softBg} ${theme.text} border ${theme.border}`}>
                      {photos.length} foto
                    </span>
                  </div>

                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-mono font-semibold text-zinc-400 mb-2">
                    <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span>
                    <span className={theme.text}>Sab</span><span className={theme.text}>Min</span>
                  </div>

                  <div className="grid grid-cols-7 gap-1.5 text-[11px] font-mono">
                    {Array.from({ length: daysInMonth }, (_, i) => {
                      const d = i + 1;
                      const hasPhoto = activeDaysInMonth.has(d);
                      const isToday = d === todayDay;
                      return (
                        <div
                          key={d}
                          className={`aspect-square rounded-xl flex items-center justify-center transition ${
                            isToday
                              ? `${theme.bg} text-white font-bold ring-2 ${theme.ring} shadow-sm`
                              : hasPhoto
                              ? `${theme.softBg} ${theme.text} border ${theme.border} font-semibold`
                              : 'bg-zinc-100/85 dark:bg-zinc-900/70 text-zinc-600 dark:text-zinc-400'
                          }`}
                        >
                          {d}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-5 pt-3.5 border-t border-zinc-200/70 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                  <span>Hari Ini</span>
                  <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">
                    {todayDay} {NAMA_BULAN[currentMonth]} {currentYear}
                  </span>
                </div>
              </div>

              {/* Kolom 2 Kartu Thumbnail Full-Frame */}
              <div className="order-1 lg:order-2 lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                {albumThumb && photoThumb ? (
                  <>
                    {/* Kartu 1: Thumbnail Album */}
                    <div className="relative aspect-[4/3] sm:aspect-auto sm:min-h-[360px] lg:min-h-[390px] rounded-3xl overflow-hidden shadow-xl border border-zinc-200/70 dark:border-zinc-800 select-none cursor-default">
                      <img
                        key={albumThumb.fitted.photo.id}
                        src={albumThumb.fitted.photo.url}
                        alt={`Album ${albumThumb.albumName}`}
                        decoding="async"
                        className={`absolute inset-0 w-full h-full object-cover ${albumThumb.fitted.objectPos} tone-${albumThumb.fitted.photo.tone}`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/25" />

                      <div className="relative z-10 p-4 flex items-center justify-between gap-2">
                        <span className="px-3 py-1 rounded-xl bg-black/55 backdrop-blur-md border border-white/15 text-white text-[11px] font-semibold flex items-center gap-1.5 shadow-sm">
                          <Folder className={`w-3.5 h-3.5 ${theme.text}`} />
                          <span>Album {albumThumb.albumName}</span>
                        </span>
                      </div>

                      <div className="absolute bottom-0 left-0 right-0 z-10 p-4 sm:p-5">
                        <h3 className="font-bold text-base sm:text-lg text-white line-clamp-1 drop-shadow-xs">
                          {albumThumb.fitted.photo.title}
                        </h3>
                        <p className="text-xs text-zinc-200 mt-1 flex items-center gap-1.5 truncate">
                          <MapPin className={`w-3.5 h-3.5 ${theme.text} shrink-0`} />
                          <span className="truncate">
                            {albumThumb.fitted.photo.location} • {formatTanggalIndo(albumThumb.fitted.photo.date)}
                          </span>
                        </p>
                      </div>
                    </div>

                    {/* Kartu 2: Thumbnail Foto */}
                    <div className="relative aspect-[4/3] sm:aspect-auto sm:min-h-[360px] lg:min-h-[390px] rounded-3xl overflow-hidden shadow-xl border border-zinc-200/70 dark:border-zinc-800 select-none cursor-default">
                      <img
                        key={photoThumb.photo.id}
                        src={photoThumb.photo.url}
                        alt={photoThumb.photo.title}
                        decoding="async"
                        className={`absolute inset-0 w-full h-full object-cover ${photoThumb.objectPos} tone-${photoThumb.photo.tone}`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/25" />

                      <div className="relative z-10 p-4 flex items-center justify-between gap-2">
                        <span className="px-3 py-1 rounded-xl bg-black/55 backdrop-blur-md border border-white/15 text-white text-[11px] font-semibold flex items-center gap-1.5 shadow-sm">
                          <User className={`w-3.5 h-3.5 ${theme.text}`} />
                          <span>{getUploaderName(photoThumb.photo)}</span>
                        </span>
                      </div>

                      <div className="absolute bottom-0 left-0 right-0 z-10 p-4 sm:p-5">
                        <h3 className="font-bold text-base sm:text-lg text-white line-clamp-1 drop-shadow-xs">
                          {photoThumb.photo.title}
                        </h3>
                        <p className="text-xs text-zinc-200 mt-1 flex items-center gap-1.5 truncate">
                          <MapPin className={`w-3.5 h-3.5 ${theme.text} shrink-0`} />
                          <span className="truncate">
                            {photoThumb.photo.location} • {formatTanggalIndo(photoThumb.photo.date)}
                          </span>
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="sm:col-span-2 rounded-3xl bg-white/90 dark:bg-[#101013]/85 backdrop-blur-xl border border-zinc-200/80 dark:border-zinc-800 p-8 sm:p-12 flex flex-col items-center justify-center text-center shadow-xl">
                    <div className="w-14 h-14 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center mb-4">
                      <Camera className={`w-7 h-7 ${theme.text}`} />
                    </div>
                    <h3 className="font-editorial font-bold text-xl text-zinc-900 dark:text-white">
                      {loadingPhotos ? 'Memuat Koleksi Galeri...' : 'Belum Ada Foto di Galeri'}
                    </h3>
                    <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-md mt-2">
                      Masuk ke akun Pixora untuk mulai mengunggah foto dan menyusun album bersama.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* POLAROID SCRAPBOOK: PRIORITAS >1 LIKE, TANPA INDIKATOR SLIDESHOW DI HP */}
            {polaroidFourFrames.length > 0 && (
              <div id="favorit-scrapbook" className="mt-12 sm:mt-20 scroll-mt-24">
                <div className="flex flex-col items-center text-center mb-6 sm:mb-10">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/90 dark:bg-zinc-900/85 backdrop-blur-md border border-zinc-200/80 dark:border-zinc-800 text-[11px] font-mono mb-2.5 shadow-xs">
                    <Heart className={`w-3.5 h-3.5 fill-current ${theme.text}`} />
                    <span className={theme.text}>Polaroid Momen Pilihan</span>
                  </div>
                  <h2 className="font-editorial font-bold text-2xl sm:text-4xl text-zinc-900 dark:text-white">
                    Sorotan Kenangan Pilihan
                  </h2>
                  <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1.5 max-w-md">
                    Klik bingkai polaroid untuk melihat foto dalam ukuran penuh.
                  </p>
                </div>

                {/* Desktop: Grid 4 Frame | Mobile: Snap Row Bersih Tanpa Titik Indikator */}
                <div className="max-w-7xl mx-auto flex md:grid md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar py-3 px-4 -mx-4 md:px-0 md:mx-0">
                  {polaroidFourFrames.map((photo, idx) => {
                    const tiltClass = POLAROID_TILTS[idx % POLAROID_TILTS.length];
                    const likeCount = getPhotoLikeCount(photo);
                    return (
                      <div
                        key={photo.id}
                        onClick={() => {
                          setPreviewZoom(1);
                          setPreviewPhoto(photo);
                        }}
                        className={`group snap-center shrink-0 w-[78vw] max-w-[300px] md:w-auto md:max-w-none relative bg-white dark:bg-[#16161A] p-3.5 pb-6 rounded-2xl shadow-xl border border-zinc-200/90 dark:border-zinc-800 cursor-pointer flex flex-col justify-between ${tiltClass} hover:rotate-0 hover:scale-[1.03] hover:-translate-y-1.5 hover:z-20 transition-all duration-300`}
                      >
                        {/* Washi Tape */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-14 h-4 bg-zinc-200/85 dark:bg-white/15 backdrop-blur-sm border border-white/60 dark:border-white/10 rounded-[2px] shadow-xs -rotate-1"
                        />

                        {/* Frame Foto Polaroid */}
                        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-900">
                          <img
                            src={photo.url}
                            alt={photo.title}
                            loading="lazy"
                            decoding="async"
                            className={`w-full h-full object-cover object-[50%_22%] tone-${photo.tone} group-hover:scale-105 transition-transform duration-500`}
                          />
                          {(likeCount > 1 || photo.favorite) && (
                            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-white/90 dark:bg-zinc-900/90 border border-zinc-200/80 dark:border-zinc-700/80 flex items-center gap-1 shadow-sm text-[10px] font-mono font-semibold text-zinc-800 dark:text-zinc-100">
                              <Heart className={`w-3 h-3 fill-current ${theme.text}`} />
                              {likeCount > 1 && <span>{likeCount}</span>}
                            </span>
                          )}
                        </div>

                        {/* Caption Polaroid */}
                        <div className="pt-4 text-center space-y-1">
                          <p className="font-editorial font-bold text-base text-zinc-900 dark:text-zinc-100 line-clamp-1">
                            {photo.title}
                          </p>
                          <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 flex items-center justify-center gap-1.5 truncate">
                            <MapPin className={`w-3 h-3 ${theme.text} shrink-0`} />
                            <span className="truncate">{photo.location}</span>
                            <span>•</span>
                            <span className="shrink-0">{formatTanggalIndo(photo.date)}</span>
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* MODAL PRATINJAU 1 FOTO TUNGGAL */}
        {previewPhoto && (
          <div
            onClick={() => {
              setPreviewPhoto(null);
              setPreviewZoom(1);
            }}
            className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-4xl w-full bg-white dark:bg-[#101013] rounded-2xl sm:rounded-3xl border border-zinc-200/80 dark:border-zinc-800 overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col animate-fade-up"
            >
              <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
                <button
                  onClick={() => setPreviewZoom((z) => (z >= 4 ? 1 : z + 1))}
                  className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-mono border transition cursor-pointer ${
                    previewZoom > 1
                      ? `${theme.bg} text-white border-transparent`
                      : 'bg-zinc-100 dark:bg-[#09090B] border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-800'
                  }`}
                >
                  <ZoomIn className={`w-3.5 h-3.5 ${previewZoom > 1 ? 'text-white' : theme.text}`} /> {previewZoom}x
                </button>
                <button
                  onClick={() => {
                    setPreviewPhoto(null);
                    setPreviewZoom(1);
                  }}
                  className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className={`w-5 h-5 ${theme.text}`} />
                </button>
              </div>

              <div className={`relative flex-1 flex items-center justify-center p-4 sm:p-6 min-h-[260px] ${previewZoom > 1 ? 'overflow-auto' : 'overflow-hidden'}`}>
                <img
                  src={previewPhoto.url}
                  alt={previewPhoto.title}
                  onClick={() => setPreviewZoom((z) => (z >= 4 ? 1 : z + 1))}
                  style={{ transform: `scale(${previewZoom})`, transformOrigin: 'center center' }}
                  className={`max-h-[58dvh] sm:max-h-[66dvh] max-w-full w-auto h-auto object-contain object-center mx-auto rounded-2xl shadow-lg transition-transform duration-300 tone-${previewPhoto.tone} ${
                    previewZoom >= 4 ? 'cursor-zoom-out' : 'cursor-zoom-in'
                  }`}
                />
              </div>

              <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-zinc-200 dark:border-zinc-800 shrink-0">
                <div>
                  <h3 className="font-editorial font-bold text-lg sm:text-xl text-zinc-900 dark:text-white">{previewPhoto.title}</h3>
                  <p className="text-xs text-zinc-500 mt-1 flex items-center gap-1.5">
                    <MapPin className={`w-3.5 h-3.5 ${theme.text}`} />
                    <span>{previewPhoto.location} • {formatTanggalIndo(previewPhoto.date)}</span>
                  </p>
                  {previewPhoto.description && (
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-2 leading-relaxed">{previewPhoto.description}</p>
                  )}
                </div>
                <span className="self-start px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-300 shrink-0">
                  Oleh: {getUploaderName(previewPhoto)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* FITUR UTAMA */}
        <section id="fitur" className="relative z-10 scroll-mt-16 py-16 sm:py-24 px-4 sm:px-8 border-t border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAF9F6]/95 dark:bg-[#09090B]/95 backdrop-blur-xl">
          <div className="max-w-7xl mx-auto">
            <div className="max-w-2xl mb-8 sm:mb-12">
              <span className={`text-xs font-mono uppercase tracking-widest ${theme.text}`}>Fitur Utama</span>
              <h2 className="font-editorial font-bold text-2xl sm:text-4xl text-zinc-900 dark:text-white mt-2 leading-tight">
                Dirancang khusus untuk merawat setiap cerita visual.
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {[
                {
                  icon: Calendar,
                  title: 'Kalender Editorial & Heatmap',
                  desc: 'Jelajahi foto berdasarkan tanggal, rentang kustom, atau peta aktivitas tahunan. Seret kartu foto ke tanggal kalender untuk memindahkan jadwalnya.'
                },
                {
                  icon: UploadCloud,
                  title: 'Upload Massal & Backup Google Drive',
                  desc: 'Unggah banyak foto sekaligus. File asli tersimpan rapi per folder album di Google Drive, sementara versi WebP Full HD tampil ngebut di galeri.'
                },
                {
                  icon: Layers,
                  title: 'Album Pintar & 4 Mode Tampilan',
                  desc: 'Kelola album dengan mudah dan nikmati galeri dalam mode Masonry, Grid, Timeline, atau Album Hierarchy.'
                },
                {
                  icon: Sliders,
                  title: 'Carousel View & Zoom 4x',
                  desc: 'Putar slideshow otomatis, zoom hingga 4x, ubah tone warna (Asli, Hitam Putih, Vintage, Sinematik), dan unduh langsung tanpa ribet.'
                },
                {
                  icon: ShieldCheck,
                  title: 'Persetujuan Admin Ketat',
                  desc: 'Tidak semua orang bisa masuk. Pendaftar baru otomatis masuk ruang tunggu sampai disetujui langsung oleh Admin.'
                },
                {
                  icon: Sparkles,
                  title: 'Tema Gelap/Terang & Aksen Warna',
                  desc: 'Sesuaikan suasana galeri dengan mode terang atau gelap serta 4 pilihan aksen warna yang sinkron di seluruh halaman.'
                }
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-3xl bg-white dark:bg-[#101013] border border-zinc-200/90 dark:border-zinc-800 p-5 sm:p-6 shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between"
                >
                  <div>
                    <div className={`w-11 h-11 rounded-2xl bg-zinc-100 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 ${theme.text} flex items-center justify-center mb-4`}>
                      <item.icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-bold text-base sm:text-lg text-zinc-900 dark:text-white">{item.title}</h3>
                    <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CARA KERJA */}
        <section id="cara-kerja" className="relative z-10 scroll-mt-16 py-16 sm:py-24 px-4 sm:px-8 border-t border-zinc-200/80 dark:border-zinc-800/80 bg-white/95 dark:bg-[#0D0D10]/95 backdrop-blur-xl">
          <div className="max-w-7xl mx-auto">
            <div className="text-center max-w-xl mx-auto mb-8 sm:mb-12">
              <span className={`text-xs font-mono uppercase tracking-widest ${theme.text}`}>Alur Akses Privat</span>
              <h2 className="font-editorial font-bold text-2xl sm:text-4xl text-zinc-900 dark:text-white mt-2">
                3 Langkah Bergabung ke Pixora
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
              {[
                {
                  step: '01',
                  title: 'Daftar Akun',
                  desc: 'Isi nama lengkap, email, dan password melalui tombol Ajukan Akses.'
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
                  className="rounded-3xl bg-[#FAF9F6] dark:bg-[#101013] border border-zinc-200/90 dark:border-zinc-800 p-6 sm:p-7 shadow-xs hover:-translate-y-1 transition-all duration-300"
                >
                  <div className="flex items-center justify-between mb-4">
                    <span className={`font-mono text-xs font-bold px-3 py-1 rounded-xl ${theme.softBg} ${theme.text} border ${theme.border}`}>
                      LANGKAH {s.step}
                    </span>
                  </div>
                  <h3 className="font-bold text-lg text-zinc-900 dark:text-white">{s.title}</h3>
                  <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* PRIVASI & CTA AKHIR */}
        <section id="privasi" className="relative z-10 scroll-mt-16 py-16 sm:py-24 px-4 sm:px-8 border-t border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAF9F6]/95 dark:bg-[#09090B]/95 backdrop-blur-xl">
          <div className="max-w-5xl mx-auto rounded-3xl bg-white dark:bg-[#101013] border border-zinc-200/90 dark:border-zinc-800 p-7 sm:p-14 text-center shadow-xl">
            <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full ${theme.softBg} ${theme.text} border ${theme.border} text-xs font-semibold mb-4`}>
              <CheckCircle2 className={`w-3.5 h-3.5 ${theme.text}`} /> Keamanan Tingkat Database (RLS)
            </div>
            <h2 className="font-editorial font-bold text-2xl sm:text-4xl text-zinc-900 dark:text-white">
              Siap Menyimpan Kenangan Bersama?
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-xl mx-auto mt-3 leading-relaxed">
              Seluruh foto tersimpan aman di cloud dan hanya dapat diakses oleh anggota yang telah disetujui secara resmi oleh Admin Pixora.
            </p>
            <div className="mt-7 grid grid-cols-2 sm:inline-flex items-center justify-center gap-2.5 sm:gap-3 w-full max-w-sm sm:max-w-none mx-auto">
              <button
                onClick={() => onOpenAuth('register')}
                className="w-full sm:w-auto flex items-center justify-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-3.5 rounded-2xl bg-zinc-100 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-xs sm:text-sm font-semibold hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
              >
                <span>Ajukan Akses</span>
                <ArrowRight className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${theme.text}`} />
              </button>
              <button
                onClick={() => onOpenAuth('login')}
                className="w-full sm:w-auto px-4 sm:px-6 py-3.5 rounded-2xl bg-zinc-100 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-xs sm:text-sm font-semibold hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
              >
                Masuk ke Akun
              </button>
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="relative z-10 border-t border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAF9F6] dark:bg-[#09090B] pt-7 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:py-8 px-4 sm:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500">
            <div className="flex items-center gap-2.5">
              <img src="/icon.jpg" alt="Pixora" className="w-5 h-5 rounded-md object-cover" />
              <span className="font-editorial font-bold text-zinc-800 dark:text-zinc-300">Pixora</span>
              <span>• Arsip Visual &amp; Kalender Editorial</span>
            </div>
            <p className="font-mono text-[11px]">© {currentYear} Pixora. Hak Akses Terbatas.</p>
          </div>
        </footer>
      </div>
    </div>
  );
}