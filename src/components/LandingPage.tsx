'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase, Photo } from '@/lib/supabase';
import {
  Calendar, UploadCloud, ShieldCheck, Sparkles,
  MapPin, ArrowRight, Layers, Sliders, CheckCircle2,
  X, Sun, Moon, ZoomIn, ChevronLeft, ChevronRight, User
} from 'lucide-react';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
}

type AccentKey = 'indigo' | 'emerald' | 'amber' | 'rose';

type ShowcaseCard =
  | { kind: 'album'; albumName: string; count: number; photo: Photo; photoIndex: number }
  | { kind: 'photo'; photo: Photo; photoIndex: number };

const ACCENTS: Record<AccentKey, {
  bg: string; hover: string; text: string; softBg: string; border: string; ring: string; glow: string; interactiveBtn: string;
}> = {
  indigo: {
    bg: 'bg-indigo-600', hover: 'hover:bg-indigo-500', text: 'text-indigo-500',
    softBg: 'bg-indigo-500/15', border: 'border-indigo-500/30', ring: 'ring-indigo-500', glow: 'bg-indigo-600/20',
    interactiveBtn: 'hover:bg-indigo-600 hover:text-white hover:border-transparent active:bg-indigo-700 active:text-white'
  },
  emerald: {
    bg: 'bg-emerald-600', hover: 'hover:bg-emerald-500', text: 'text-emerald-500',
    softBg: 'bg-emerald-500/15', border: 'border-emerald-500/30', ring: 'ring-emerald-500', glow: 'bg-emerald-600/20',
    interactiveBtn: 'hover:bg-emerald-600 hover:text-white hover:border-transparent active:bg-emerald-700 active:text-white'
  },
  amber: {
    bg: 'bg-amber-600', hover: 'hover:bg-amber-500', text: 'text-amber-500',
    softBg: 'bg-amber-500/15', border: 'border-amber-500/30', ring: 'ring-amber-500', glow: 'bg-amber-600/20',
    interactiveBtn: 'hover:bg-amber-600 hover:text-white hover:border-transparent active:bg-amber-700 active:text-white'
  },
  rose: {
    bg: 'bg-rose-600', hover: 'hover:bg-rose-500', text: 'text-rose-500',
    softBg: 'bg-rose-500/15', border: 'border-rose-500/30', ring: 'ring-rose-500', glow: 'bg-rose-600/20',
    interactiveBtn: 'hover:bg-rose-600 hover:text-white hover:border-transparent active:bg-rose-700 active:text-white'
  }
};

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const padZero = (n: number) => String(n).padStart(2, '0');

const formatTanggalIndo = (dateStr: string) => {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const [y, m, d] = parts;
  return `${d} ${NAMA_BULAN[m - 1]} ${y}`;
};

export default function LandingPage({ onOpenAuth }: LandingPageProps) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const todayDay = now.getDate();
  const todayStr = `${currentYear}-${padZero(currentMonth + 1)}-${padZero(todayDay)}`;
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const [darkMode, setDarkMode] = useState(true);
  const [accent, setAccent] = useState<AccentKey>('indigo');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [uploaderNames, setUploaderNames] = useState<Record<string, string>>({});
  const [bgSlideIndex, setBgSlideIndex] = useState(0);
  const [loadRestSlides, setLoadRestSlides] = useState(false);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [previewZoom, setPreviewZoom] = useState(1);

  const theme = ACCENTS[accent];

  const neutralActionBtn =
    `group bg-white/85 dark:bg-black/50 backdrop-blur-md border border-zinc-200/90 dark:border-white/15 text-zinc-800 dark:text-zinc-100 transition-all duration-200 cursor-pointer ${theme.interactiveBtn}`;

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

  useEffect(() => {
    const loadData = async () => {
      const { data, error } = await supabase
        .from('photos')
        .select('*')
        .order('favorite', { ascending: false })
        .order('created_at', { ascending: false })
        .order('date', { ascending: false })
        .limit(30);

      if (!error && data) {
        const loaded = data as Photo[];
        setPhotos(loaded);

        const uploaderIds = [...new Set(loaded.map((p) => p.uploaded_by).filter(Boolean))] as string[];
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
      }
    };
    loadData();
  }, []);

  const getUploaderName = (photo: Photo) => {
    if (photo.uploaded_by && uploaderNames[photo.uploaded_by]) {
      return uploaderNames[photo.uploaded_by];
    }
    return 'Anggota Pixora';
  };

  const slideshowPhotos = useMemo(() => photos.slice(0, 5), [photos]);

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
    if (previewIndex !== null) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [previewIndex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (previewIndex === null) return;
      if (e.key === 'Escape') {
        setPreviewIndex(null);
        setPreviewZoom(1);
      } else if (photos.length > 1) {
        if (e.key === 'ArrowLeft') {
          setPreviewIndex((prev) => (prev === null ? null : (prev - 1 + photos.length) % photos.length));
          setPreviewZoom(1);
        } else if (e.key === 'ArrowRight') {
          setPreviewIndex((prev) => (prev === null ? null : (prev + 1) % photos.length));
          setPreviewZoom(1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewIndex, photos.length]);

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

  const showcaseCards: ShowcaseCard[] = useMemo(() => {
    if (photos.length === 0) return [];

    const latestSorted = [...photos].sort((a, b) =>
      (b.created_at || b.date).localeCompare(a.created_at || a.date)
    );

    const albumCountMap: Record<string, number> = {};
    photos.forEach((p) => {
      if (p.category) albumCountMap[p.category] = (albumCountMap[p.category] || 0) + 1;
    });

    const todayAlbumNames: string[] = [];
    const todayAlbumFirstPhoto: Record<string, { photo: Photo; index: number }> = {};

    latestSorted.forEach((p) => {
      const isToday = p.date === todayStr || Boolean(p.created_at && p.created_at.startsWith(todayStr));
      if (isToday && p.category && !todayAlbumFirstPhoto[p.category]) {
        const origIdx = photos.findIndex((item) => item.id === p.id);
        todayAlbumNames.push(p.category);
        todayAlbumFirstPhoto[p.category] = { photo: p, index: origIdx >= 0 ? origIdx : 0 };
      }
    });

    if (todayAlbumNames.length >= 2) {
      return todayAlbumNames.slice(0, 2).map((alb) => ({
        kind: 'album',
        albumName: alb,
        count: albumCountMap[alb] || 1,
        photo: todayAlbumFirstPhoto[alb].photo,
        photoIndex: todayAlbumFirstPhoto[alb].index,
      }));
    }

    if (todayAlbumNames.length === 1) {
      const alb = todayAlbumNames[0];
      const albumEntry = todayAlbumFirstPhoto[alb];
      const cards: ShowcaseCard[] = [
        {
          kind: 'album',
          albumName: alb,
          count: albumCountMap[alb] || 1,
          photo: albumEntry.photo,
          photoIndex: albumEntry.index,
        },
      ];

      const otherPhoto = latestSorted.find((p) => p.id !== albumEntry.photo.id);
      if (otherPhoto) {
        const origIdx = photos.findIndex((item) => item.id === otherPhoto.id);
        cards.push({ kind: 'photo', photo: otherPhoto, photoIndex: origIdx >= 0 ? origIdx : 0 });
      }
      return cards;
    }

    return latestSorted.slice(0, 2).map((photo) => {
      const origIdx = photos.findIndex((item) => item.id === photo.id);
      return {
        kind: 'photo',
        photo,
        photoIndex: origIdx >= 0 ? origIdx : 0,
      };
    });
  }, [photos, todayStr]);

  const activePreview = previewIndex !== null ? photos[previewIndex] : null;

  return (
    <div className={darkMode ? 'dark' : ''}>
      <style>{`
        @keyframes pixoraKenBurns {
          0% { transform: scale(1); }
          100% { transform: scale(1.09); }
        }
        @keyframes pixoraFadeUp {
          0% { opacity: 0; transform: translateY(18px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .animate-ken-burns {
          animation: pixoraKenBurns 6.5s ease-out forwards;
        }
        .animate-fade-up {
          animation: pixoraFadeUp 0.7s cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        .animate-delay-1 { animation-delay: 100ms; }
        .animate-delay-2 { animation-delay: 200ms; }
        .animate-delay-3 { animation-delay: 320ms; }
      `}</style>

      <div className="relative min-h-[100dvh] w-full bg-[#FAF9F6] text-zinc-800 dark:bg-[#09090B] dark:text-zinc-100 transition-colors duration-300 overflow-x-clip">

        {/* BACKGROUND SLIDESHOW HD (LAZY-LOAD) */}
        {slideshowPhotos.length > 0 ? (
          <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-black">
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
            <div className="absolute inset-0 bg-gradient-to-b from-[#FAF9F6]/85 via-[#FAF9F6]/55 to-[#FAF9F6]/95 dark:from-[#09090B]/80 dark:via-[#09090B]/45 dark:to-[#09090B]/95" />
          </div>
        ) : (
          <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
            <div className={`absolute -top-44 left-1/2 -translate-x-1/2 w-[780px] h-[480px] rounded-full ${theme.glow} blur-[130px]`} />
          </div>
        )}

        {/* NAVBAR BEKU (FIXED TOP + SAFE AREA ATAS UNTUK FULL SCREEN HP) */}
        <header className="fixed top-0 left-0 right-0 z-50 w-full bg-[#FAF9F6]/80 dark:bg-[#09090B]/80 backdrop-blur-xl border-b border-zinc-200/70 dark:border-white/10 pt-[env(safe-area-inset-top)]">
          <div className="w-full px-[max(0.75rem,env(safe-area-inset-left))] sm:px-8 lg:px-12 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl sm:rounded-2xl overflow-hidden shadow-lg shrink-0">
                <img src="/icon.jpg" alt="Pixora" className="w-full h-full object-cover" />
              </div>
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-editorial font-bold text-lg sm:text-2xl tracking-tight text-zinc-900 dark:text-white truncate">
                  Pixora
                </span>
                <span className={`hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider ${theme.softBg} ${theme.text} border ${theme.border}`}>
                  Studio Pro
                </span>
              </div>
            </div>

            <nav className="hidden md:flex items-center gap-8 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
              <a href="#fitur" className="hover:opacity-75 transition">Fitur Utama</a>
              <a href="#cara-kerja" className="hover:opacity-75 transition">Cara Kerja</a>
              <a href="#privasi" className="hover:opacity-75 transition">Privasi</a>
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                onClick={toggleTheme}
                title={darkMode ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
                className={`p-2 sm:p-2.5 rounded-xl ${neutralActionBtn}`}
              >
                {darkMode ? (
                  <Sun className={`w-4 h-4 ${theme.text} group-hover:text-white group-active:text-white transition-colors`} />
                ) : (
                  <Moon className={`w-4 h-4 ${theme.text} group-hover:text-white group-active:text-white transition-colors`} />
                )}
              </button>
              <button
                onClick={() => onOpenAuth('login')}
                className={`px-3 sm:px-3.5 py-2 rounded-xl text-xs font-semibold ${neutralActionBtn}`}
              >
                Masuk
              </button>
              <button
                onClick={() => onOpenAuth('register')}
                className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold ${neutralActionBtn}`}
              >
                <span className="hidden sm:inline">Ajukan Akses</span>
                <span className="sm:hidden">Daftar</span>
                <ArrowRight className={`w-3.5 h-3.5 ${theme.text} group-hover:text-white group-active:text-white transition-colors`} />
              </button>
            </div>
          </div>
        </header>

        {/* HERO SECTION FULL PAGE + SAFE AREA */}
        <section className="relative z-10 min-h-[100dvh] flex flex-col justify-center pt-[calc(5.25rem+env(safe-area-inset-top))] pb-12 sm:pt-28 sm:pb-16 px-4 sm:px-8 lg:px-12">
          <div className="w-full max-w-[1440px] mx-auto">
            <div className="max-w-3xl mx-auto text-center">
              <div className={`animate-fade-up inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/85 dark:bg-black/50 backdrop-blur-md border border-zinc-200/80 dark:border-white/15 text-[10px] sm:text-[11px] font-mono ${theme.text} mb-4 sm:mb-5 shadow-sm`}>
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Studio Arsip Visual &amp; Kalender Editorial Bersama</span>
              </div>

              <h1 className="animate-fade-up animate-delay-1 font-editorial font-bold text-3xl sm:text-5xl lg:text-6xl tracking-tight text-zinc-900 dark:text-white leading-[1.12] drop-shadow-sm">
                Abadikan Momen.{' '}
                <span className={theme.text}>Susun dalam Kronologi.</span>
              </h1>

              <p className="animate-fade-up animate-delay-2 mt-3.5 sm:mt-4 text-xs sm:text-base text-zinc-800 dark:text-zinc-200 max-w-2xl mx-auto leading-relaxed font-medium">
                Pixora menggabungkan kalender visual interaktif, pengelompokan album otomatis ke Google Drive,
                dan keamanan akses berbasis persetujuan admin—agar setiap kenangan tetap rapi dan terjaga privasinya.
              </p>

              {/* Tombol Sejajar 2 Kolom di Mobile */}
              <div className="animate-fade-up animate-delay-2 mt-6 sm:mt-7 grid grid-cols-2 sm:flex sm:flex-row items-center justify-center gap-2.5 sm:gap-3 max-w-md sm:max-w-none mx-auto">
                <button
                  onClick={() => onOpenAuth('register')}
                  className={`w-full sm:w-auto flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-3 sm:py-3.5 rounded-2xl text-xs sm:text-sm font-semibold hover:-translate-y-0.5 ${neutralActionBtn}`}
                >
                  <span className="sm:hidden">Ajukan Akses</span>
                  <span className="hidden sm:inline">Ajukan Akses Sekarang</span>
                  <ArrowRight className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${theme.text} group-hover:text-white group-active:text-white transition-colors`} />
                </button>
                <button
                  onClick={() => onOpenAuth('login')}
                  className={`w-full sm:w-auto flex items-center justify-center gap-2 px-3 sm:px-6 py-3 sm:py-3.5 rounded-2xl text-xs sm:text-sm font-semibold hover:-translate-y-0.5 ${neutralActionBtn}`}
                >
                  <span className="sm:hidden">Sudah Punya? Masuk</span>
                  <span className="hidden sm:inline">Sudah Punya Akun? Masuk</span>
                </button>
              </div>
            </div>

            {/* BAGIAN 2 KARTU DINAMIS (ATAS DI MOBILE) + KALENDER MINI (BAWAH DI MOBILE) */}
            <div className="animate-fade-up animate-delay-3 mt-8 sm:mt-12 w-full grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
              <div className="order-2 lg:order-1 lg:col-span-4 xl:col-span-3 rounded-3xl bg-white/80 dark:bg-[#101013]/75 backdrop-blur-xl border border-white/60 dark:border-white/10 p-4 sm:p-5 flex flex-col justify-between shadow-2xl">
                <div>
                  <div className="flex items-center justify-between mb-3.5">
                    <span className="font-editorial font-bold text-base sm:text-lg text-zinc-900 dark:text-white">
                      {NAMA_BULAN[currentMonth]} {currentYear}
                    </span>
                    <span className={`text-[10px] font-mono font-semibold ${theme.text}`}>
                      {photos.length} foto
                    </span>
                  </div>
                  <div className="grid grid-cols-7 gap-1 text-center text-[9px] font-mono text-zinc-500 dark:text-zinc-400 mb-2">
                    <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span>
                    <span className={theme.text}>Sab</span><span className={theme.text}>Min</span>
                  </div>
                  <div className="grid grid-cols-7 gap-1.5 text-[10px] font-mono">
                    {Array.from({ length: daysInMonth }, (_, i) => {
                      const d = i + 1;
                      const hasPhoto = activeDaysInMonth.has(d);
                      const isToday = d === todayDay;
                      return (
                        <div
                          key={d}
                          className={`aspect-square rounded-lg flex items-center justify-center transition ${
                            isToday
                              ? `${theme.bg} text-white font-bold ring-2 ${theme.ring} shadow-md`
                              : hasPhoto
                              ? `${theme.softBg} ${theme.text} border ${theme.border} font-semibold`
                              : 'bg-zinc-100/80 dark:bg-white/5 text-zinc-600 dark:text-zinc-400'
                          }`}
                        >
                          {d}
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-zinc-200/70 dark:border-white/10 flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                  <span>Hari Ini</span>
                  <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">
                    {todayDay} {NAMA_BULAN[currentMonth]} {currentYear}
                  </span>
                </div>
              </div>

              <div className="order-1 lg:order-2 lg:col-span-8 xl:col-span-9 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                {showcaseCards.length > 0 ? (
                  showcaseCards.map((card, i) => (
                    <div
                      key={card.kind === 'album' ? `alb-${card.albumName}-${i}` : `ph-${card.photo.id}`}
                      onClick={() => { setPreviewZoom(1); setPreviewIndex(card.photoIndex); }}
                      className="group rounded-3xl bg-white/80 dark:bg-[#101013]/75 backdrop-blur-xl border border-white/60 dark:border-white/10 overflow-hidden flex flex-col cursor-pointer shadow-2xl hover:-translate-y-1.5 transition-all duration-300"
                    >
                      <div className="relative aspect-[16/10] overflow-hidden bg-zinc-950">
                        <img
                          src={card.photo.url}
                          alt={card.kind === 'album' ? card.albumName : card.photo.title}
                          decoding="async"
                          className={`w-full h-full object-cover object-[center_20%] tone-${card.photo.tone} group-hover:scale-105 transition-transform duration-700`}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-60 group-hover:opacity-80 transition-opacity" />
                        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-xl bg-black/65 backdrop-blur-md text-white text-[10px] font-semibold flex items-center gap-1.5 shadow-md">
                          <User className={`w-3 h-3 ${theme.text}`} />
                          <span>{getUploaderName(card.photo)}</span>
                        </span>
                      </div>
                      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-center">
                        <h3 className="font-bold text-base sm:text-lg text-zinc-900 dark:text-white line-clamp-1">
                          {card.kind === 'album' ? `Album ${card.albumName}` : card.photo.title}
                        </h3>
                        <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1 flex items-center gap-1.5 truncate">
                          <MapPin className={`w-3.5 h-3.5 ${theme.text} shrink-0`} />
                          <span className="truncate">
                            {card.photo.location} • {formatTanggalIndo(card.photo.date)}
                          </span>
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <>
                    <div className="group rounded-3xl bg-white/80 dark:bg-[#101013]/75 backdrop-blur-xl border border-white/60 dark:border-white/10 overflow-hidden flex flex-col shadow-2xl hover:-translate-y-1.5 transition-all duration-300">
                      <div className="relative aspect-[16/10] overflow-hidden">
                        <img
                          src="https://images.unsplash.com/photo-1588668214407-6ea9a6d8c272?auto=format&fit=crop&w=1200&q=85"
                          alt="Kaldera Bromo"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                        />
                        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-xl bg-black/65 backdrop-blur-md text-white text-[10px] font-semibold flex items-center gap-1.5">
                          <User className={`w-3 h-3 ${theme.text}`} /> Pixora Studio
                        </span>
                      </div>
                      <div className="p-4 sm:p-5">
                        <h3 className="font-bold text-base text-zinc-900 dark:text-white">Lautan Kabut Kaldera Bromo</h3>
                        <p className="text-xs text-zinc-500 mt-1 flex items-center gap-1">
                          <MapPin className={`w-3.5 h-3.5 ${theme.text}`} /> Bromo, Jawa Timur
                        </p>
                      </div>
                    </div>

                    <div className="group rounded-3xl bg-white/80 dark:bg-[#101013]/75 backdrop-blur-xl border border-white/60 dark:border-white/10 overflow-hidden flex flex-col shadow-2xl hover:-translate-y-1.5 transition-all duration-300">
                      <div className="relative aspect-[16/10] overflow-hidden">
                        <img
                          src="https://images.unsplash.com/photo-1516690561799-46d8f74f9abf?auto=format&fit=crop&w=1200&q=85"
                          alt="Raja Ampat"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                        />
                        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-xl bg-black/65 backdrop-blur-md text-white text-[10px] font-semibold flex items-center gap-1.5">
                          <User className={`w-3 h-3 ${theme.text}`} /> Pixora Studio
                        </span>
                      </div>
                      <div className="p-4 sm:p-5">
                        <h3 className="font-bold text-base text-zinc-900 dark:text-white">Gugusan Pulau Karst &amp; Laguna</h3>
                        <p className="text-xs text-zinc-500 mt-1 flex items-center gap-1">
                          <MapPin className={`w-3.5 h-3.5 ${theme.text}`} /> Raja Ampat, Papua Barat
                        </p>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* MODAL PRATINJAU FOTO (SAFE AREA MOBILE) */}
        {activePreview && previewIndex !== null && (
          <div
            onClick={() => { setPreviewIndex(null); setPreviewZoom(1); }}
            className="fixed inset-0 z-[60] bg-black/95 flex items-center justify-center p-2 sm:p-5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-5xl w-full bg-white dark:bg-[#101013] rounded-2xl sm:rounded-3xl border border-zinc-800 overflow-hidden shadow-2xl max-h-[90dvh] flex flex-col animate-fade-up"
            >
              <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPreviewZoom((z) => (z >= 4 ? 1 : z + 1))}
                    className={`group flex items-center gap-1 px-3 py-1 rounded-full text-xs font-mono border transition cursor-pointer ${
                      previewZoom > 1
                        ? `${theme.bg} text-white border-transparent`
                        : `bg-zinc-100 dark:bg-[#09090B] border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 ${theme.interactiveBtn}`
                    }`}
                  >
                    <ZoomIn className={`w-3.5 h-3.5 ${previewZoom > 1 ? 'text-white' : `${theme.text} group-hover:text-white group-active:text-white`}`} /> {previewZoom}x
                  </button>
                  <span className="text-xs font-mono text-zinc-400">
                    {previewIndex + 1} / {photos.length}
                  </span>
                </div>
                <button
                  onClick={() => { setPreviewIndex(null); setPreviewZoom(1); }}
                  className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className={`relative flex-1 bg-[#060608] flex items-center justify-center p-3 sm:p-4 min-h-[260px] ${previewZoom > 1 ? 'overflow-auto' : 'overflow-hidden'}`}>
                <img
                  src={activePreview.url}
                  alt={activePreview.title}
                  onClick={() => setPreviewZoom((z) => (z >= 4 ? 1 : z + 1))}
                  style={{ transform: `scale(${previewZoom})`, transformOrigin: 'center center' }}
                  className={`max-h-[55dvh] sm:max-h-[62dvh] w-auto object-contain rounded-xl transition-transform duration-300 tone-${activePreview.tone} ${
                    previewZoom >= 4 ? 'cursor-zoom-out' : 'cursor-zoom-in'
                  }`}
                />
                {photos.length > 1 && (
                  <>
                    <button
                      onClick={() => { setPreviewIndex((previewIndex - 1 + photos.length) % photos.length); setPreviewZoom(1); }}
                      className={`absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/15 text-white flex items-center justify-center transition cursor-pointer ${theme.interactiveBtn}`}
                    >
                      <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
                    </button>
                    <button
                      onClick={() => { setPreviewIndex((previewIndex + 1) % photos.length); setPreviewZoom(1); }}
                      className={`absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/15 text-white flex items-center justify-center transition cursor-pointer ${theme.interactiveBtn}`}
                    >
                      <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
                    </button>
                  </>
                )}
              </div>

              <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-zinc-200 dark:border-zinc-800 shrink-0">
                <div>
                  <h3 className="font-editorial font-bold text-lg sm:text-xl text-zinc-900 dark:text-white">{activePreview.title}</h3>
                  <p className="text-xs text-zinc-500 mt-1 flex items-center gap-1.5">
                    <MapPin className={`w-3.5 h-3.5 ${theme.text}`} />
                    <span>{activePreview.location} • {formatTanggalIndo(activePreview.date)}</span>
                  </p>
                  {activePreview.description && (
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-2 leading-relaxed">{activePreview.description}</p>
                  )}
                </div>
                <span className="self-start px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[10px] font-mono uppercase text-zinc-600 dark:text-zinc-300 shrink-0">
                  Oleh: {getUploaderName(activePreview)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* FITUR UTAMA (SWIPE HORIZONTAL DI MOBILE, GRID DI DESKTOP) */}
        <section id="fitur" className="relative z-10 scroll-mt-16 py-14 sm:py-20 px-4 sm:px-8 lg:px-12 border-t border-zinc-200/80 dark:border-white/10 bg-[#FAF9F6]/90 dark:bg-[#09090B]/90 backdrop-blur-xl">
          <div className="w-full max-w-[1440px] mx-auto">
            <div className="flex items-end justify-between gap-4 mb-6 sm:mb-10">
              <div className="max-w-2xl">
                <span className={`text-xs font-mono uppercase tracking-widest ${theme.text}`}>Fitur Studio Pro</span>
                <h2 className="font-editorial font-bold text-2xl sm:text-4xl text-zinc-900 dark:text-white mt-2">
                  Dirancang khusus untuk merawat setiap cerita visual.
                </h2>
              </div>
              <span className="md:hidden text-[10px] font-mono text-zinc-400 shrink-0">Geser →</span>
            </div>

            <div className="flex md:grid md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar pb-2 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0">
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
                  desc: 'Kelola album dengan mudah dan nikmati galeri dalam mode Grup Tanggal, Grid, Masonry, atau Jurnal Cerita yang proporsional.'
                },
                {
                  icon: Sliders,
                  title: 'Lightbox Studio & Zoom 4x',
                  desc: 'Putar slideshow otomatis, zoom hingga 4x, ubah tone warna (Asli, Hitam Putih, Vintage, Sinematik), dan unduh langsung tanpa ribet.'
                },
                {
                  icon: ShieldCheck,
                  title: 'Persetujuan Admin Ketat',
                  desc: 'Tidak semua orang bisa masuk. Pendaftar baru otomatis masuk ruang tunggu sampai disetujui langsung melalui Panel Admin.'
                },
                {
                  icon: Sparkles,
                  title: 'Tema Gelap/Terang & Aksen Warna',
                  desc: 'Sesuaikan suasana galeri dengan mode terang atau gelap serta 4 pilihan aksen warna studio yang sinkron di seluruh halaman.'
                }
              ].map((item) => (
                <div
                  key={item.title}
                  className="snap-center shrink-0 w-[82vw] sm:w-[320px] md:w-auto rounded-3xl bg-white dark:bg-[#101013] border border-zinc-200/90 dark:border-zinc-800 p-5 sm:p-6 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
                >
                  <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-zinc-100 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 ${theme.text} flex items-center justify-center mb-4`}>
                    <item.icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-base text-zinc-900 dark:text-white">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CARA KERJA (SWIPE HORIZONTAL DI MOBILE, GRID DI DESKTOP) */}
        <section id="cara-kerja" className="relative z-10 scroll-mt-16 py-14 sm:py-20 px-4 sm:px-8 lg:px-12 border-t border-zinc-200/80 dark:border-white/10 bg-white/90 dark:bg-[#0D0D10]/95 backdrop-blur-xl">
          <div className="w-full max-w-[1440px] mx-auto">
            <div className="text-center max-w-xl mx-auto mb-6 sm:mb-10">
              <span className={`text-xs font-mono uppercase tracking-widest ${theme.text}`}>Alur Akses Privat</span>
              <h2 className="font-editorial font-bold text-2xl sm:text-4xl text-zinc-900 dark:text-white mt-2">
                3 Langkah Bergabung ke Pixora
              </h2>
            </div>

            <div className="flex md:grid md:grid-cols-3 gap-4 sm:gap-6 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar pb-2 md:pb-0 -mx-4 px-4 md:mx-0 md:px-0">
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
                <div key={s.step} className="snap-center shrink-0 w-[80vw] sm:w-[300px] md:w-auto rounded-3xl bg-white dark:bg-[#101013] border border-zinc-200/90 dark:border-zinc-800 p-5 sm:p-6 shadow-sm hover:-translate-y-1 transition-all duration-300">
                  <span className={`font-mono text-xs font-bold px-2.5 py-1 rounded-lg ${theme.softBg} ${theme.text} border ${theme.border}`}>
                    LANGKAH {s.step}
                  </span>
                  <h3 className="font-bold text-lg text-zinc-900 dark:text-white mt-4">{s.title}</h3>
                  <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* PRIVASI & CTA BAWAH FULL PAGE (TOMBOL SEJAJAR DI MOBILE) */}
        <section id="privasi" className="relative z-10 scroll-mt-16 py-14 sm:py-20 px-4 sm:px-8 lg:px-12 border-t border-zinc-200/80 dark:border-white/10 bg-[#FAF9F6]/95 dark:bg-[#09090B]/95 backdrop-blur-xl">
          <div className="w-full max-w-[1440px] mx-auto rounded-3xl bg-white dark:bg-[#101013] border border-zinc-200/90 dark:border-zinc-800 p-6 sm:p-12 text-center shadow-sm">
            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full ${theme.softBg} ${theme.text} border ${theme.border} text-xs font-semibold mb-4`}>
              <CheckCircle2 className="w-3.5 h-3.5" /> Keamanan Tingkat Database (RLS)
            </div>
            <h2 className="font-editorial font-bold text-2xl sm:text-4xl text-zinc-900 dark:text-white">
              Siap Menyimpan Kenangan Bersama?
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-xl mx-auto mt-3 leading-relaxed">
              Seluruh foto tersimpan aman di cloud dan hanya dapat diakses oleh anggota yang telah disetujui secara resmi oleh Admin Pixora.
            </p>
            <div className="mt-6 sm:mt-7 grid grid-cols-2 sm:flex sm:flex-row items-center justify-center gap-2.5 sm:gap-3 max-w-md sm:max-w-none mx-auto">
              <button
                onClick={() => onOpenAuth('register')}
                className={`group w-full sm:w-auto flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-3 rounded-2xl bg-zinc-100 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 text-xs sm:text-sm font-semibold hover:-translate-y-0.5 transition-all duration-200 cursor-pointer ${theme.interactiveBtn}`}
              >
                <span className="sm:hidden">Daftar Akses</span>
                <span className="hidden sm:inline">Daftar &amp; Ajukan Akses</span>
                <ArrowRight className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${theme.text} group-hover:text-white group-active:text-white transition-colors`} />
              </button>
              <button
                onClick={() => onOpenAuth('login')}
                className={`group w-full sm:w-auto px-3 sm:px-6 py-3 rounded-2xl bg-zinc-100 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 text-xs sm:text-sm font-semibold hover:-translate-y-0.5 transition-all duration-200 cursor-pointer ${theme.interactiveBtn}`}
              >
                Masuk ke Akun
              </button>
            </div>
          </div>
        </section>

        {/* FOOTER FULL PAGE + SAFE AREA BAWAH */}
        <footer className="relative z-10 border-t border-zinc-200/80 dark:border-zinc-800/80 bg-[#FAF9F6] dark:bg-[#09090B] pt-7 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:py-8 px-4 sm:px-8 lg:px-12">
          <div className="w-full max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500">
            <div className="flex items-center gap-2.5">
              <img src="/icon.jpg" alt="Pixora" className="w-5 h-5 rounded-md object-cover" />
              <span className="font-editorial font-bold text-zinc-800 dark:text-zinc-300">Pixora</span>
              <span>• Studio Arsip Visual &amp; Kalender Editorial</span>
            </div>
            <p className="font-mono text-[11px]">© {currentYear} Pixora. Hak Akses Terbatas.</p>
          </div>
        </footer>
      </div>
    </div>
  );
}