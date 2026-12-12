'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase, Photo, Profile } from '@/lib/supabase';
import {
  Aperture, Plus, ShieldCheck, LogOut, Sun, Moon,
  Calendar, Search, ArrowDownUp, LayoutGrid, Columns3, BookOpen,
  CalendarRange, Heart, MapPin, Pencil, Trash2, X, ChevronLeft,
  ChevronRight, Play, Pause, ZoomIn, UploadCloud, Flame, RotateCcw,
  CheckSquare, Check, Download, CalendarSearch, CameraOff, Settings,
  Palette, User, Camera
} from 'lucide-react';

interface PixoraStudioProps {
  profile: Profile;
  onOpenAdmin: () => void;
  onLogout: () => void;
}

type AccentKey = 'indigo' | 'emerald' | 'amber' | 'rose';
type ViewMode = 'grouped' | 'grid' | 'masonry' | 'story';

const ACCENTS: Record<AccentKey, {
  bg: string; hover: string; text: string; softBg: string; border: string; ring: string; dot: string; label: string;
}> = {
  indigo: {
    bg: 'bg-indigo-600', hover: 'hover:bg-indigo-500', text: 'text-indigo-500',
    softBg: 'bg-indigo-500/15', border: 'border-indigo-500/30', ring: 'ring-indigo-500', dot: 'bg-indigo-500', label: 'Indigo'
  },
  emerald: {
    bg: 'bg-emerald-600', hover: 'hover:bg-emerald-500', text: 'text-emerald-500',
    softBg: 'bg-emerald-500/15', border: 'border-emerald-500/30', ring: 'ring-emerald-500', dot: 'bg-emerald-500', label: 'Emerald'
  },
  amber: {
    bg: 'bg-amber-600', hover: 'hover:bg-amber-500', text: 'text-amber-500',
    softBg: 'bg-amber-500/15', border: 'border-amber-500/30', ring: 'ring-amber-500', dot: 'bg-amber-500', label: 'Amber'
  },
  rose: {
    bg: 'bg-rose-600', hover: 'hover:bg-rose-500', text: 'text-rose-500',
    softBg: 'bg-rose-500/15', border: 'border-rose-500/30', ring: 'ring-rose-500', dot: 'bg-rose-500', label: 'Rose'
  }
};

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
const BULAN_SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const KATEGORI_LIST = ['Semua', 'Favorit', 'Perjalanan', 'Arsitektur', 'Alam', 'Kuliner', 'Potret'];

const padZero = (n: number) => String(n).padStart(2, '0');

const formatTanggalLengkap = (dateStr: string) => {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return `${NAMA_HARI[dt.getDay()]}, ${d} ${NAMA_BULAN[m - 1]} ${y}`;
};

const formatTanggalSingkat = (dateStr: string) => {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${d} ${BULAN_SINGKAT[m - 1]} ${y}`;
};

export default function PixoraStudio({ profile, onOpenAdmin, onLogout }: PixoraStudioProps) {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${padZero(now.getMonth() + 1)}-${padZero(now.getDate())}`;
  const currentYM = `${now.getFullYear()}-${padZero(now.getMonth() + 1)}`;

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(true);
  const [accent, setAccent] = useState<AccentKey>('indigo');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // State Pengaturan (Settings Modal)
  const [showSettings, setShowSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'appearance' | 'profile' | 'upload'>('appearance');
  const [displayName, setDisplayName] = useState(profile.full_name || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [defaultCamera, setDefaultCamera] = useState('Fujifilm X100VI');
  const [defaultExif, setDefaultExif] = useState('35mm • f/2.0 • 1/400s • ISO 160');

  // State Kalender & Filter
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [quickFilter, setQuickFilter] = useState<'all' | 'today' | '7days' | 'month' | 'date' | 'range'>('all');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [rangeStart, setRangeStart] = useState('');
  const [rangeEnd, setRangeEnd] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [selectedLocation, setSelectedLocation] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [viewMode, setViewMode] = useState<ViewMode>('grouped');

  // State Seleksi Massal
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // State Modal Upload/Edit
  const [showModal, setShowModal] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState<Photo | null>(null);
  const [uploading, setUploading] = useState(false);
  const [fileToUpload, setFileToUpload] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [form, setForm] = useState({
    date: todayStr,
    title: '',
    location: '',
    category: 'Perjalanan',
    tone: 'original' as Photo['tone'],
    camera: 'Fujifilm X100VI',
    exif: '35mm • f/2.0 • 1/400s • ISO 160',
    description: '',
    url: ''
  });

  // State Lightbox & Inline Edit
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState(false);
  const [slideshow, setSlideshow] = useState(false);
  const [inlineSaved, setInlineSaved] = useState(false);

  // Toast Notifikasi
  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const theme = ACCENTS[accent];

  // Muat preferensi dari browser
  useEffect(() => {
    const savedAccent = localStorage.getItem('pixora_accent') as AccentKey | null;
    const savedTheme = localStorage.getItem('pixora_theme');
    const savedView = localStorage.getItem('pixora_default_view') as ViewMode | null;
    const savedCam = localStorage.getItem('pixora_default_camera');
    const savedExif = localStorage.getItem('pixora_default_exif');

    if (savedAccent && ACCENTS[savedAccent]) setAccent(savedAccent);
    if (savedTheme === 'light') setDarkMode(false);
    if (savedView && ['grouped', 'grid', 'masonry', 'story'].includes(savedView)) setViewMode(savedView);
    if (savedCam) setDefaultCamera(savedCam);
    if (savedExif) setDefaultExif(savedExif);
    if (window.innerWidth < 1024) setSidebarOpen(false);
  }, []);

  const setThemeMode = (isDark: boolean) => {
    setDarkMode(isDark);
    localStorage.setItem('pixora_theme', isDark ? 'dark' : 'light');
  };

  const changeAccent = (key: AccentKey) => {
    setAccent(key);
    localStorage.setItem('pixora_accent', key);
  };

  const changeDefaultView = (mode: ViewMode) => {
    setViewMode(mode);
    localStorage.setItem('pixora_default_view', mode);
    showToast(`Tampilan default diatur ke mode ${mode}`);
  };

  const saveUploadDefaults = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('pixora_default_camera', defaultCamera.trim() || 'Pixora Studio');
    localStorage.setItem('pixora_default_exif', defaultExif.trim() || '35mm • f/2.0');
    showToast('Pengaturan kamera & EXIF bawaan disimpan!');
  };

  const saveProfileName = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: displayName.trim() })
      .eq('id', profile.id);

    if (error) {
      showToast('Gagal memperbarui nama: ' + error.message);
    } else {
      showToast('Nama profil berhasil diperbarui!');
    }
    setSavingProfile(false);
  };

  // Ambil semua foto dari Supabase
  const fetchPhotos = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('photos')
      .select('*')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false });

    if (!error && data) {
      setPhotos(data as Photo[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPhotos();
  }, []);

  // Daftar lokasi unik
  const uniqueLocations = useMemo(() => {
    return [...new Set(photos.map((p) => p.location).filter(Boolean))].sort();
  }, [photos]);

  // Statistik ringkas
  const stats = useMemo(() => {
    const uniqueDays = new Set(photos.map((p) => p.date)).size;
    const favs = photos.filter((p) => p.favorite).length;
    return { total: photos.length, days: uniqueDays, favs };
  }, [photos]);

  // Hitung 7 hari terakhir
  const sevenDaysAgoStr = useMemo(() => {
    const d = new Date(now);
    d.setDate(d.getDate() - 6);
    return `${d.getFullYear()}-${padZero(d.getMonth() + 1)}-${padZero(d.getDate())}`;
  }, []);

  // Filter & Urutkan Foto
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
        if (selectedCategory === 'Favorit' && !p.favorite) return false;
        if (selectedCategory !== 'Semua' && selectedCategory !== 'Favorit' && p.category !== selectedCategory) return false;
        if (selectedLocation !== 'Semua' && p.location !== selectedLocation) return false;
        if (searchQuery) {
          const hay = `${p.title} ${p.location} ${p.description} ${p.camera} ${p.category}`.toLowerCase();
          if (!hay.includes(searchQuery.toLowerCase())) return false;
        }
        return true;
      })
      .sort((a, b) => (sortOrder === 'desc' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  }, [photos, quickFilter, todayStr, sevenDaysAgoStr, selectedDate, selectedMonth, rangeStart, rangeEnd, selectedCategory, selectedLocation, searchQuery, sortOrder]);

  // Slideshow Timer
  useEffect(() => {
    if (!slideshow || lightboxIndex === null || filteredPhotos.length <= 1) return;
    const timer = setInterval(() => {
      setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % filteredPhotos.length));
    }, 3500);
    return () => clearInterval(timer);
  }, [slideshow, lightboxIndex, filteredPhotos.length]);

  // Shortcut Keyboard di Lightbox
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (lightboxIndex === null) return;
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

      if (e.key === 'Escape') {
        setLightboxIndex(null);
        setSlideshow(false);
        setLightboxZoom(false);
      } else if (!isTyping && filteredPhotos.length > 1) {
        if (e.key === 'ArrowLeft') {
          setLightboxIndex((prev) => (prev === null ? null : (prev - 1 + filteredPhotos.length) % filteredPhotos.length));
        } else if (e.key === 'ArrowRight') {
          setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % filteredPhotos.length));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, filteredPhotos.length]);

  const canModify = (photo: Photo) => profile.role === 'admin' || photo.uploaded_by === profile.id;

  const resetAllFilters = () => {
    setQuickFilter('all');
    setSelectedDate(null);
    setSelectedMonth(null);
    setRangeStart('');
    setRangeEnd('');
    setSelectedCategory('Semua');
    setSelectedLocation('Semua');
    setSearchQuery('');
  };

  // Buka Modal Tambah / Edit
  const openModal = (photo: Photo | null = null, prefillDate?: string) => {
    setFileToUpload(null);
    if (photo) {
      setEditingPhoto(photo);
      setPreviewUrl(photo.url);
      setForm({
        date: photo.date,
        title: photo.title,
        location: photo.location,
        category: photo.category,
        tone: photo.tone,
        camera: photo.camera,
        exif: photo.exif,
        description: photo.description,
        url: photo.url
      });
    } else {
      setEditingPhoto(null);
      setPreviewUrl('');
      setForm({
        date: prefillDate || selectedDate || todayStr,
        title: '',
        location: '',
        category: 'Perjalanan',
        tone: 'original',
        camera: defaultCamera,
        exif: defaultExif,
        description: '',
        url: ''
      });
    }
    setShowModal(true);
  };

  // Simpan Foto
  const handleSavePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);

    let finalUrl = form.url.trim();

    if (fileToUpload) {
      const ext = fileToUpload.name.split('.').pop();
      const filePath = `${profile.id}/${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from('gallery-photos')
        .upload(filePath, fileToUpload);

      if (uploadErr) {
        showToast('Gagal mengunggah file foto: ' + uploadErr.message);
        setUploading(false);
        return;
      }
      const { data: pub } = supabase.storage.from('gallery-photos').getPublicUrl(filePath);
      finalUrl = pub.publicUrl;
    }

    if (!finalUrl) {
      showToast('Pilih file foto atau masukkan URL gambar terlebih dahulu.');
      setUploading(false);
      return;
    }

    const payload = {
      date: form.date,
      title: form.title.trim(),
      location: form.location.trim() || 'Indonesia',
      category: form.category,
      tone: form.tone,
      camera: form.camera.trim() || defaultCamera,
      exif: form.exif.trim() || defaultExif,
      description: form.description.trim(),
      url: finalUrl
    };

    if (editingPhoto) {
      const { error } = await supabase.from('photos').update(payload).eq('id', editingPhoto.id);
      if (error) showToast('Gagal menyimpan perubahan: ' + error.message);
      else {
        showToast('Perubahan momen berhasil disimpan!');
        setShowModal(false);
        fetchPhotos();
      }
    } else {
      const { error } = await supabase.from('photos').insert([{ ...payload, uploaded_by: profile.id }]);
      if (error) showToast('Gagal menambahkan foto: ' + error.message);
      else {
        showToast('Momen baru berhasil diabadikan!');
        setShowModal(false);
        fetchPhotos();
      }
    }
    setUploading(false);
  };

  // Update Field Langsung (Inline Edit di Lightbox)
  const updatePhotoField = async (photo: Photo, field: keyof Photo, value: string | boolean) => {
    setPhotos((prev) => prev.map((p) => (p.id === photo.id ? { ...p, [field]: value } : p)));
    const { error } = await supabase.from('photos').update({ [field]: value }).eq('id', photo.id);
    if (!error) {
      setInlineSaved(true);
      setTimeout(() => setInlineSaved(false), 1800);
    }
  };

  // Hapus Foto Tunggal
  const deletePhoto = async (photo: Photo) => {
    if (!confirm(`Hapus momen "${photo.title}"?`)) return;
    const { error } = await supabase.from('photos').delete().eq('id', photo.id);
    if (error) {
      showToast('Tidak memiliki izin untuk menghapus foto ini.');
    } else {
      setLightboxIndex(null);
      setSlideshow(false);
      setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
      showToast('Momen berhasil dihapus.');
    }
  };

  // Seleksi Massal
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

  const bulkUpdate = async (updates: Partial<Photo>, successMsg: string) => {
    const ids = Array.from(selectedIds);
    if (!ids.length) return;
    const { error } = await supabase.from('photos').update(updates).in('id', ids);
    if (error) {
      showToast('Beberapa foto gagal diperbarui (cek izin akses).');
    } else {
      setPhotos((prev) => prev.map((p) => (selectedIds.has(p.id) ? { ...p, ...updates } : p)));
      showToast(successMsg);
      exitSelection();
    }
  };

  const bulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (!ids.length || !confirm(`Hapus ${ids.length} foto terpilih?`)) return;
    const { error } = await supabase.from('photos').delete().in('id', ids);
    if (error) {
      showToast('Gagal menghapus beberapa foto (hanya pemilik/admin yang bisa menghapus).');
    } else {
      setPhotos((prev) => prev.filter((p) => !selectedIds.has(p.id)));
      showToast(`${ids.length} foto berhasil dihapus.`);
      exitSelection();
    }
  };

  // Drag & Drop Foto ke Tanggal Kalender
  const handleDropToDate = async (photoId: string, targetDate: string) => {
    const target = photos.find((p) => p.id === photoId);
    if (!target || target.date === targetDate || !canModify(target)) return;
    setPhotos((prev) => prev.map((p) => (p.id === photoId ? { ...p, date: targetDate } : p)));
    const { error } = await supabase.from('photos').update({ date: targetDate }).eq('id', photoId);
    if (!error) showToast(`"${target.title}" dipindahkan ke ${formatTanggalSingkat(targetDate)}`);
  };

  // Data Kalender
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

  const activeLightboxPhoto = lightboxIndex !== null ? filteredPhotos[lightboxIndex] : null;

  const groupedDates = useMemo(() => {
    const groups: Record<string, Photo[]> = {};
    filteredPhotos.forEach((p) => {
      if (!groups[p.date]) groups[p.date] = [];
      groups[p.date].push(p);
    });
    return Object.entries(groups).sort(([a], [b]) => (sortOrder === 'desc' ? b.localeCompare(a) : a.localeCompare(b)));
  }, [filteredPhotos, sortOrder]);

  const hasActiveFilter = quickFilter !== 'all' || selectedCategory !== 'Semua' || selectedLocation !== 'Semua' || searchQuery !== '';

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="min-h-screen bg-[#FAF9F6] text-zinc-800 dark:bg-[#09090B] dark:text-zinc-100 transition-colors duration-300">

        {/* Toast Notifikasi */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-[90] px-4 py-3 rounded-2xl bg-zinc-900/95 text-white border border-zinc-700/80 shadow-2xl text-xs font-medium backdrop-blur-xl animate-modal">
            {toast}
          </div>
        )}

        {/* HEADER PIXORA (BERSIH & MINIMALIS) */}
        <header className="sticky top-0 z-30 bg-[#FAF9F6]/85 dark:bg-[#09090B]/85 backdrop-blur-xl border-b border-zinc-200/80 dark:border-zinc-800/80 transition-colors">
          <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[70px] flex items-center justify-between gap-3">
            {/* Kiri: Khusus Brand Pixora */}
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-2xl ${theme.bg} flex items-center justify-center text-white shadow-lg`}>
                <Aperture className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-editorial font-bold text-xl sm:text-2xl leading-none tracking-tight text-zinc-900 dark:text-white">
                    Pixora
                  </h1>
                  <span className={`hidden md:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider ${theme.softBg} ${theme.text} border ${theme.border}`}>
                    Studio Pro
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 hidden sm:block mt-0.5">
                  Galeri Bersama • {displayName || profile.email}
                </p>
              </div>
            </div>

            {/* Kanan: Pilih, Admin, Pengaturan, Tambah Momen */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => (selectionMode ? exitSelection() : setSelectionMode(true))}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  selectionMode
                    ? `${theme.bg} text-white border-transparent shadow-sm`
                    : 'border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-[#101013] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                <CheckSquare className="w-4 h-4" />
                <span className="hidden sm:inline">Pilih</span>
              </button>

              {profile.role === 'admin' && (
                <button
                  onClick={onOpenAdmin}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold ${theme.softBg} ${theme.text} border ${theme.border} transition cursor-pointer`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span className="hidden sm:inline">Admin</span>
                </button>
              )}

              <button
                onClick={() => setShowSettings(true)}
                title="Pengaturan Pixora"
                className="p-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-[#101013] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>

              <button
                onClick={() => openModal(null)}
                className={`flex items-center gap-1.5 ${theme.bg} ${theme.hover} text-white px-3.5 sm:px-4 py-2.5 rounded-xl text-xs font-semibold shadow-md transition cursor-pointer`}
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Momen</span>
              </button>
            </div>
          </div>
        </header>

        {/* BACKDROP DRAWER MOBILE */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          />
        )}

        {/* KONTEN UTAMA */}
        <main className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">

          {/* SIDEBAR KALENDER */}
          {sidebarOpen && (
            <aside className="fixed inset-y-0 left-0 z-50 w-[340px] sm:w-[380px] bg-[#FAF9F6] dark:bg-[#09090B] lg:bg-transparent lg:dark:bg-transparent p-4 lg:p-0 overflow-y-auto lg:overflow-visible lg:static lg:w-[385px] shrink-0 lg:sticky lg:top-24 space-y-5">
              <div className="flex items-center justify-between lg:hidden pb-3 border-b border-zinc-200 dark:border-zinc-800">
                <span className="font-editorial font-bold text-lg">Kalender & Kronologi</span>
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="p-2 rounded-xl bg-zinc-200/70 dark:bg-zinc-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Kartu Kalender Utama */}
              <div className="bg-white/95 dark:bg-[#101013]/95 backdrop-blur-xl rounded-3xl border border-zinc-200/90 dark:border-zinc-800 p-5 shadow-sm">
                <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-zinc-100/90 dark:bg-[#09090B] border border-zinc-200/70 dark:border-zinc-800 mb-4">
                  {([
                    ['all', 'Semua'],
                    ['today', 'Hari Ini'],
                    ['7days', '7 Hari'],
                    ['month', 'Bulan Ini']
                  ] as const).map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => {
                        setQuickFilter(key);
                        setSelectedDate(null);
                        setRangeStart('');
                        setRangeEnd('');
                        setSelectedMonth(key === 'month' ? currentYM : null);
                      }}
                      className={`py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                        quickFilter === key
                          ? 'bg-white dark:bg-[#141417] text-zinc-900 dark:text-white shadow-sm'
                          : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Navigasi Bulan & Tahun Dropdown */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-1">
                    <select
                      value={calMonth}
                      onChange={(e) => setCalMonth(Number(e.target.value))}
                      className="font-editorial font-bold text-lg text-zinc-900 dark:text-white bg-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800 px-2 py-1 rounded-xl cursor-pointer focus:outline-none"
                    >
                      {NAMA_BULAN.map((nama, i) => (
                        <option key={nama} value={i} className="bg-white dark:bg-zinc-900 text-sm font-sans">
                          {nama}
                        </option>
                      ))}
                    </select>
                    <select
                      value={calYear}
                      onChange={(e) => setCalYear(Number(e.target.value))}
                      className="font-mono font-semibold text-sm text-zinc-600 dark:text-zinc-300 bg-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800 px-2 py-1 rounded-xl cursor-pointer focus:outline-none"
                    >
                      {Array.from({ length: 11 }, (_, i) => 2020 + i).map((y) => (
                        <option key={y} value={y} className="bg-white dark:bg-zinc-900">
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        if (calMonth === 0) { setCalMonth(11); setCalYear(calYear - 1); }
                        else setCalMonth(calMonth - 1);
                      }}
                      className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        if (calMonth === 11) { setCalMonth(0); setCalYear(calYear + 1); }
                        else setCalMonth(calMonth + 1);
                      }}
                      className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Label Hari */}
                <div className="grid grid-cols-7 gap-1.5 text-center mb-2 text-[10px] font-mono font-semibold uppercase text-zinc-400">
                  <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span>
                  <span className="text-rose-400">Sab</span><span className="text-rose-400">Min</span>
                </div>

                {/* Grid Tanggal */}
                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: startOffset }).map((_, i) => <div key={`empty-${i}`} className="aspect-square" />)}
                  {Array.from({ length: daysInMonth }).map((_, idx) => {
                    const day = idx + 1;
                    const dateStr = `${calYear}-${padZero(calMonth + 1)}-${padZero(day)}`;
                    const dayPhotos = photosByDate[dateStr] || [];
                    const isSelected = quickFilter === 'date' && selectedDate === dateStr;
                    const isToday = dateStr === todayStr;

                    return (
                      <button
                        key={dateStr}
                        onClick={() => {
                          if (isSelected) {
                            setQuickFilter('all');
                            setSelectedDate(null);
                          } else {
                            setQuickFilter('date');
                            setSelectedDate(dateStr);
                            setSelectedMonth(null);
                          }
                          if (window.innerWidth < 1024) setSidebarOpen(false);
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          const pid = e.dataTransfer.getData('text/plain');
                          if (pid) handleDropToDate(pid, dateStr);
                        }}
                        className={`group relative aspect-square rounded-2xl overflow-hidden flex flex-col items-center justify-center text-xs font-mono transition cursor-pointer ${
                          isSelected
                            ? `ring-2 ${theme.ring} scale-105 shadow-md z-10`
                            : isToday
                            ? 'ring-2 ring-amber-500 font-bold'
                            : ''
                        } ${
                          dayPhotos.length > 0
                            ? 'text-white font-bold shadow-sm'
                            : 'hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {dayPhotos.length > 0 && (
                          <>
                            <img src={dayPhotos[0].url} alt="" className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition duration-300" />
                            <div className="absolute inset-0 bg-black/45 group-hover:bg-black/30 transition" />
                          </>
                        )}
                        <span className="relative z-10">{day}</span>
                        {dayPhotos.length > 0 && (
                          <span className="relative z-10 mt-0.5 px-1.5 py-[1px] rounded-full bg-white/95 text-zinc-900 text-[9px] font-bold leading-none">
                            {dayPhotos.length}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Rentang Tanggal Kustom */}
                <div className="mt-4 pt-3.5 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                    <span className="flex items-center gap-1.5">
                      <CalendarSearch className={`w-3.5 h-3.5 ${theme.text}`} /> Rentang Kustom
                    </span>
                    {(rangeStart || rangeEnd) && (
                      <button
                        onClick={() => { setRangeStart(''); setRangeEnd(''); setQuickFilter('all'); }}
                        className="text-[10px] text-rose-500 hover:underline cursor-pointer"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={rangeStart}
                      onChange={(e) => { setRangeStart(e.target.value); setQuickFilter('range'); }}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-[11px] font-mono"
                    />
                    <input
                      type="date"
                      value={rangeEnd}
                      onChange={(e) => { setRangeEnd(e.target.value); setQuickFilter('range'); }}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-[11px] font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Kartu Heatmap Tahunan & Statistik */}
              <div className="bg-white/95 dark:bg-[#101013]/95 backdrop-blur-xl rounded-3xl border border-zinc-200/90 dark:border-zinc-800 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                    <Flame className={`w-3.5 h-3.5 ${theme.text}`} /> Aktivitas {calYear}
                  </span>
                  <span className={`text-xs font-mono ${theme.text} font-semibold`}>
                    {monthCounts.reduce((a, b) => a + b, 0)} foto
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1.5 mb-4">
                  {BULAN_SINGKAT.map((label, idx) => {
                    const count = monthCounts[idx];
                    const ym = `${calYear}-${padZero(idx + 1)}`;
                    const isSel = quickFilter === 'month' && selectedMonth === ym;
                    return (
                      <button
                        key={label}
                        onClick={() => {
                          setCalMonth(idx);
                          if (isSel) { setQuickFilter('all'); setSelectedMonth(null); }
                          else { setQuickFilter('month'); setSelectedMonth(ym); setSelectedDate(null); }
                        }}
                        className={`py-2 rounded-xl text-center border text-[10px] transition cursor-pointer ${
                          isSel ? 'ring-2 ring-amber-500 scale-105' : ''
                        } ${
                          count >= 3
                            ? `${theme.bg} text-white border-transparent shadow-sm`
                            : count >= 1
                            ? `${theme.softBg} ${theme.text} ${theme.border}`
                            : 'bg-zinc-100 dark:bg-[#09090B] text-zinc-400 border-transparent'
                        }`}
                      >
                        <div className="font-bold">{label}</div>
                        <div className="font-mono opacity-80 mt-0.5">{count || '·'}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800 text-center">
                  <div className="bg-zinc-50 dark:bg-[#09090B] rounded-2xl p-2.5">
                    <p className="font-mono font-bold text-base text-zinc-900 dark:text-white">{stats.total}</p>
                    <p className="text-[10px] text-zinc-500">Total Foto</p>
                  </div>
                  <div className="bg-zinc-50 dark:bg-[#09090B] rounded-2xl p-2.5">
                    <p className="font-mono font-bold text-base text-zinc-900 dark:text-white">{stats.days}</p>
                    <p className="text-[10px] text-zinc-500">Hari Aktif</p>
                  </div>
                  <div className="bg-zinc-50 dark:bg-[#09090B] rounded-2xl p-2.5">
                    <p className="font-mono font-bold text-base text-rose-500">{stats.favs}</p>
                    <p className="text-[10px] text-zinc-500">Favorit</p>
                  </div>
                </div>
              </div>
            </aside>
          )}

          {/* KANVAS GALERI KANAN */}
          <section className="flex-1 w-full min-w-0 space-y-6">
            {/* Bilah Kontrol Galeri (Tombol Kalender sekarang di sini) */}
            <div className="bg-white/95 dark:bg-[#101013]/95 backdrop-blur-xl rounded-3xl border border-zinc-200/90 dark:border-zinc-800 p-4 sm:p-5 space-y-4 shadow-sm">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="font-editorial font-bold text-2xl sm:text-[26px] text-zinc-900 dark:text-white leading-tight">
                      {quickFilter === 'date' && selectedDate
                        ? formatTanggalLengkap(selectedDate)
                        : quickFilter === 'today'
                        ? 'Momen Hari Ini'
                        : quickFilter === '7days'
                        ? 'Momen 7 Hari Terakhir'
                        : quickFilter === 'range'
                        ? `Rentang ${rangeStart || 'Awal'} — ${rangeEnd || 'Sekarang'}`
                        : quickFilter === 'month' && selectedMonth
                        ? `Arsip ${NAMA_BULAN[Number(selectedMonth.split('-')[1]) - 1]} ${selectedMonth.split('-')[0]}`
                        : selectedCategory === 'Favorit'
                        ? 'Koleksi Momen Favorit'
                        : 'Semua Momen Bersama'}
                    </h2>
                    <span className={`text-xs font-mono font-semibold ${theme.softBg} ${theme.text} px-2.5 py-0.5 rounded-full border ${theme.border}`}>
                      {filteredPhotos.length} Momen
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                    Dikelompokkan secara editorial berdasarkan kronologi tanggal pengambilan gambar.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Tombol Toggle Kalender */}
                  <button
                    onClick={() => setSidebarOpen(!sidebarOpen)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      sidebarOpen
                        ? `${theme.softBg} ${theme.text} ${theme.border}`
                        : 'bg-zinc-50 dark:bg-[#09090B] border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Kalender</span>
                  </button>

                  {/* Search */}
                  <div className="relative flex-1 sm:flex-initial">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari judul, lokasi..."
                      className="pl-8 pr-3 py-2 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none w-full sm:w-44"
                    />
                  </div>

                  {/* Filter Lokasi Unik */}
                  <select
                    value={selectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    className="px-3 py-2 rounded-xl text-xs font-semibold bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer max-w-[155px]"
                  >
                    <option value="Semua">Semua Lokasi ({uniqueLocations.length})</option>
                    {uniqueLocations.map((loc) => (
                      <option key={loc} value={loc}>{loc}</option>
                    ))}
                  </select>

                  {/* Urutkan */}
                  <button
                    onClick={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 cursor-pointer"
                  >
                    <ArrowDownUp className={`w-3.5 h-3.5 ${theme.text}`} />
                    <span>{sortOrder === 'desc' ? 'Terbaru' : 'Terlama'}</span>
                  </button>

                  {/* 4 Mode Tampilan */}
                  <div className="bg-zinc-100 dark:bg-[#09090B] p-1 rounded-xl flex items-center border border-zinc-200/70 dark:border-zinc-800">
                    {([
                      ['grouped', CalendarRange, 'Grup'],
                      ['grid', LayoutGrid, 'Grid'],
                      ['masonry', Columns3, 'Masonry'],
                      ['story', BookOpen, 'Cerita']
                    ] as const).map(([mode, Icon, label]) => (
                      <button
                        key={mode}
                        onClick={() => setViewMode(mode)}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          viewMode === mode
                            ? 'bg-white dark:bg-[#141417] text-zinc-900 dark:text-white shadow-sm'
                            : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Kategori & Reset */}
              <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {KATEGORI_LIST.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                        selectedCategory === cat
                          ? `${theme.bg} text-white shadow-sm`
                          : 'bg-zinc-100/90 dark:bg-[#09090B] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {hasActiveFilter && (
                  <button
                    onClick={resetAllFilters}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 border border-rose-500/25 shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset
                  </button>
                )}
              </div>
            </div>

            {/* KONTEN GALERI */}
            {loading ? (
              <div className="text-center py-24 text-sm text-zinc-400">Memuat galeri dari cloud...</div>
            ) : filteredPhotos.length === 0 ? (
              <div className="bg-white/95 dark:bg-[#101013]/95 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 p-12 text-center shadow-sm animate-card">
                <div className="w-16 h-16 rounded-2xl bg-zinc-100 dark:bg-zinc-900 text-zinc-400 flex items-center justify-center mx-auto mb-4">
                  <CameraOff className="w-8 h-8" />
                </div>
                <h3 className="font-editorial font-bold text-xl text-zinc-900 dark:text-white">Tidak Ada Momen Ditemukan</h3>
                <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto mt-2">
                  Belum ada foto yang cocok dengan filter atau tanggal ini. Kamu bisa reset filter atau langsung mengunggah momen baru.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  {hasActiveFilter && (
                    <button
                      onClick={resetAllFilters}
                      className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 cursor-pointer"
                    >
                      Reset Filter
                    </button>
                  )}
                  <button
                    onClick={() => openModal(null)}
                    className={`px-4 py-2.5 rounded-xl ${theme.bg} ${theme.hover} text-white text-xs font-semibold shadow-sm cursor-pointer`}
                  >
                    + Tambah Momen
                  </button>
                </div>
              </div>
            ) : viewMode === 'grouped' ? (
              <div className="space-y-9">
                {groupedDates.map(([dateStr, items]) => {
                  const locs = [...new Set(items.map((i) => i.location).filter(Boolean))].join(' • ');
                  return (
                    <div key={dateStr} className="space-y-4 animate-card">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-zinc-200/80 dark:border-zinc-800">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-2xl ${theme.softBg} ${theme.text} flex items-center justify-center shrink-0`}>
                            <Calendar className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-editorial font-bold text-lg sm:text-xl text-zinc-900 dark:text-white">
                                {formatTanggalLengkap(dateStr)}
                              </h3>
                              <span className="text-xs font-mono text-zinc-400">({items.length} foto)</span>
                            </div>
                            <p className="text-[11px] text-zinc-500 flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3 text-rose-400" /> {locs}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => openModal(null, dateStr)}
                          className={`self-start sm:self-center px-3 py-1.5 rounded-xl text-xs font-semibold ${theme.softBg} ${theme.text} cursor-pointer`}
                        >
                          + Tambah di Tanggal Ini
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                        {items.map((photo) => (
                          <PhotoCard
                            key={photo.id}
                            photo={photo}
                            theme={theme}
                            selectionMode={selectionMode}
                            isSelected={selectedIds.has(photo.id)}
                            canEdit={canModify(photo)}
                            onSelect={() => toggleSelect(photo.id)}
                            onOpen={() =>
                              selectionMode
                                ? toggleSelect(photo.id)
                                : setLightboxIndex(filteredPhotos.findIndex((p) => p.id === photo.id))
                            }
                            onEdit={() => openModal(photo)}
                            onToggleFav={() => updatePhotoField(photo, 'favorite', !photo.favorite)}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 animate-card">
                {filteredPhotos.map((photo, idx) => (
                  <PhotoCard
                    key={photo.id}
                    photo={photo}
                    theme={theme}
                    showDate
                    selectionMode={selectionMode}
                    isSelected={selectedIds.has(photo.id)}
                    canEdit={canModify(photo)}
                    onSelect={() => toggleSelect(photo.id)}
                    onOpen={() => (selectionMode ? toggleSelect(photo.id) : setLightboxIndex(idx))}
                    onEdit={() => openModal(photo)}
                    onToggleFav={() => updatePhotoField(photo, 'favorite', !photo.favorite)}
                  />
                ))}
              </div>
            ) : viewMode === 'masonry' ? (
              <div className="masonry-grid animate-card">
                {filteredPhotos.map((photo, idx) => (
                  <div key={photo.id} className="masonry-item">
                    <PhotoCard
                      photo={photo}
                      theme={theme}
                      showDate
                      isMasonry
                      selectionMode={selectionMode}
                      isSelected={selectedIds.has(photo.id)}
                      canEdit={canModify(photo)}
                      onSelect={() => toggleSelect(photo.id)}
                      onOpen={() => (selectionMode ? toggleSelect(photo.id) : setLightboxIndex(idx))}
                      onEdit={() => openModal(photo)}
                      onToggleFav={() => updatePhotoField(photo, 'favorite', !photo.favorite)}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-6 animate-card">
                {filteredPhotos.map((photo, idx) => (
                  <article
                    key={photo.id}
                    onClick={() => (selectionMode ? toggleSelect(photo.id) : setLightboxIndex(idx))}
                    className={`group bg-white dark:bg-[#101013] rounded-3xl border overflow-hidden flex flex-col md:flex-row cursor-pointer shadow-sm hover:shadow-xl transition ${
                      selectedIds.has(photo.id) ? `ring-2 ${theme.ring} border-transparent` : 'border-zinc-200/90 dark:border-zinc-800'
                    }`}
                  >
                    <div className="md:w-[54%] aspect-[16/10] md:aspect-auto md:min-h-[300px] overflow-hidden bg-zinc-100 dark:bg-zinc-950 shrink-0">
                      <img src={photo.url} alt={photo.title} className={`w-full h-full object-cover tone-${photo.tone} group-hover:scale-105 transition duration-700`} />
                    </div>
                    <div className="flex-1 p-6 sm:p-8 flex flex-col justify-between">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs font-mono ${theme.text} font-semibold`}>{formatTanggalLengkap(photo.date)}</span>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                            {photo.category}
                          </span>
                        </div>
                        <h3 className="font-editorial font-bold text-2xl sm:text-3xl leading-snug">{photo.title}</h3>
                        <p className="text-xs text-zinc-500 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-rose-500" /> {photo.location}
                        </p>
                        <p className="text-sm text-zinc-600 dark:text-zinc-300 pt-2 leading-relaxed">{photo.description}</p>
                      </div>
                      <div className="pt-4 mt-6 border-t border-zinc-100 dark:border-zinc-800 text-xs font-mono text-zinc-400">
                        {photo.camera} • {photo.exif}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </main>

        {/* MODAL PENGATURAN PIXORA */}
        {showSettings && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-[#101013] rounded-3xl max-w-lg w-full border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-2xl animate-modal">
              <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Settings className={`w-5 h-5 ${theme.text}`} />
                  <h3 className="font-editorial font-bold text-xl">Pengaturan Pixora</h3>
                </div>
                <button
                  onClick={() => setShowSettings(false)}
                  className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Tab Navigasi Pengaturan */}
              <div className="px-6 pt-4">
                <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-zinc-100 dark:bg-[#09090B] border border-zinc-200/70 dark:border-zinc-800">
                  <button
                    onClick={() => setSettingsTab('appearance')}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      settingsTab === 'appearance' ? 'bg-white dark:bg-[#141417] text-zinc-900 dark:text-white shadow-sm' : 'text-zinc-500'
                    }`}
                  >
                    <Palette className="w-3.5 h-3.5" /> Tampilan
                  </button>
                  <button
                    onClick={() => setSettingsTab('profile')}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      settingsTab === 'profile' ? 'bg-white dark:bg-[#141417] text-zinc-900 dark:text-white shadow-sm' : 'text-zinc-500'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" /> Profil
                  </button>
                  <button
                    onClick={() => setSettingsTab('upload')}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      settingsTab === 'upload' ? 'bg-white dark:bg-[#141417] text-zinc-900 dark:text-white shadow-sm' : 'text-zinc-500'
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5" /> Default
                  </button>
                </div>
              </div>

              <div className="p-6 space-y-5">
                {/* TAB 1: TAMPILAN */}
                {settingsTab === 'appearance' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">
                        Mode Tema
                      </label>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          onClick={() => setThemeMode(false)}
                          className={`flex items-center justify-center gap-2 py-2.5 rounded-2xl border text-xs font-semibold transition cursor-pointer ${
                            !darkMode ? `${theme.softBg} ${theme.text} ${theme.border}` : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                          }`}
                        >
                          <Sun className="w-4 h-4" /> Mode Terang
                        </button>
                        <button
                          onClick={() => setThemeMode(true)}
                          className={`flex items-center justify-center gap-2 py-2.5 rounded-2xl border text-xs font-semibold transition cursor-pointer ${
                            darkMode ? `${theme.softBg} ${theme.text} ${theme.border}` : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                          }`}
                        >
                          <Moon className="w-4 h-4" /> Mode Gelap
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">
                        Aksen Warna Studio
                      </label>
                      <div className="grid grid-cols-4 gap-2">
                        {(['indigo', 'emerald', 'amber', 'rose'] as AccentKey[]).map((key) => (
                          <button
                            key={key}
                            onClick={() => changeAccent(key)}
                            className={`flex items-center justify-center gap-2 py-2.5 rounded-2xl border text-xs font-semibold transition cursor-pointer ${
                              accent === key ? `${ACCENTS[key].softBg} ${ACCENTS[key].text} ${ACCENTS[key].border}` : 'border-zinc-200 dark:border-zinc-800'
                            }`}
                          >
                            <span className={`w-3 h-3 rounded-full ${ACCENTS[key].dot}`} />
                            <span>{ACCENTS[key].label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">
                        Tampilan Default Galeri
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {([
                          ['grouped', 'Grup'],
                          ['grid', 'Grid'],
                          ['masonry', 'Masonry'],
                          ['story', 'Cerita']
                        ] as const).map(([mode, label]) => (
                          <button
                            key={mode}
                            onClick={() => changeDefaultView(mode)}
                            className={`py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                              viewMode === mode ? `${theme.bg} text-white border-transparent` : 'border-zinc-200 dark:border-zinc-800'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* TAB 2: PROFIL & AKUN */}
                {settingsTab === 'profile' && (
                  <form onSubmit={saveProfileName} className="space-y-4">
                    <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs space-y-1">
                      <div className="flex justify-between">
                        <span className="text-zinc-400">Email</span>
                        <span className="font-mono">{profile.email}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-400">Peran Akun</span>
                        <span className="font-mono uppercase font-semibold">{profile.role}</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Nama Tampilan</label>
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Nama lengkap kamu"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800">
                      <button
                        type="button"
                        onClick={onLogout}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-500 hover:bg-rose-500 hover:text-white transition cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" /> Keluar Akun
                      </button>
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className={`px-5 py-2 rounded-xl text-xs font-semibold ${theme.bg} ${theme.hover} text-white cursor-pointer disabled:opacity-50`}
                      >
                        {savingProfile ? 'Menyimpan...' : 'Simpan Nama'}
                      </button>
                    </div>
                  </form>
                )}

                {/* TAB 3: DEFAULT UPLOAD */}
                {settingsTab === 'upload' && (
                  <form onSubmit={saveUploadDefaults} className="space-y-4">
                    <p className="text-xs text-zinc-500">
                      Nilai ini akan otomatis terisi setiap kali kamu mengunggah momen baru.
                    </p>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Kamera Bawaan</label>
                      <input
                        type="text"
                        value={defaultCamera}
                        onChange={(e) => setDefaultCamera(e.target.value)}
                        placeholder="Misal: Fujifilm X100VI / iPhone 16 Pro"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">EXIF Bawaan</label>
                      <input
                        type="text"
                        value={defaultExif}
                        onChange={(e) => setDefaultExif(e.target.value)}
                        placeholder="Misal: 35mm • f/2.0 • 1/400s • ISO 160"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs font-mono"
                      />
                    </div>
                    <div className="flex justify-end pt-2">
                      <button
                        type="submit"
                        className={`px-5 py-2 rounded-xl text-xs font-semibold ${theme.bg} ${theme.hover} text-white cursor-pointer`}
                      >
                        Simpan Default
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}

        {/* FLOATING BULK ACTION BAR */}
        {selectedIds.size > 0 && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex flex-wrap items-center justify-center gap-2 sm:gap-3 px-4 py-3 rounded-2xl bg-zinc-900/95 text-white backdrop-blur-xl shadow-2xl border border-zinc-700 max-w-[95vw] animate-modal">
            <div className="flex items-center gap-2 pr-2 border-r border-zinc-700">
              <span className={`w-6 h-6 rounded-full ${theme.bg} text-xs font-mono font-bold flex items-center justify-center`}>
                {selectedIds.size}
              </span>
              <span className="text-xs font-semibold">Terpilih</span>
            </div>

            <button
              onClick={() => bulkUpdate({ favorite: true }, `${selectedIds.size} foto difavoritkan`)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-rose-300 cursor-pointer"
            >
              <Heart className="w-3.5 h-3.5 fill-current" /> Favorit
            </button>

            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) bulkUpdate({ category: e.target.value }, `Dipindah ke kategori ${e.target.value}`);
                e.target.value = '';
              }}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white/10 text-zinc-100 cursor-pointer"
            >
              <option value="" className="bg-zinc-900">Pindah Kategori...</option>
              {KATEGORI_LIST.filter((c) => c !== 'Semua' && c !== 'Favorit').map((c) => (
                <option key={c} value={c} className="bg-zinc-900">{c}</option>
              ))}
            </select>

            <input
              type="date"
              onChange={(e) => {
                if (e.target.value) bulkUpdate({ date: e.target.value }, `Tanggal dipindah ke ${formatTanggalSingkat(e.target.value)}`);
                e.target.value = '';
              }}
              className="px-2 py-1.5 rounded-xl text-xs font-mono bg-white/10 text-zinc-100 cursor-pointer"
              title="Pindah Tanggal Massal"
            />

            <button
              onClick={bulkDelete}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Hapus
            </button>

            <button onClick={exitSelection} className="p-1.5 rounded-lg text-zinc-400 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* MODAL UPLOAD / EDIT FOTO */}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-[#101013] rounded-3xl max-w-xl w-full border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-2xl animate-modal">
              <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <h3 className="font-editorial font-bold text-xl">{editingPhoto ? 'Edit Detail Momen' : 'Abadikan Momen Baru'}</h3>
                <button onClick={() => setShowModal(false)} className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSavePhoto} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
                <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl cursor-pointer hover:border-zinc-500 transition">
                  <UploadCloud className={`w-6 h-6 ${theme.text} mb-1`} />
                  <span className="text-xs font-semibold">
                    {fileToUpload ? fileToUpload.name : 'Klik untuk pilih file foto dari perangkat'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setFileToUpload(f);
                        setPreviewUrl(URL.createObjectURL(f));
                      }
                    }}
                  />
                </label>

                <input
                  type="url"
                  placeholder="Atau tempel URL gambar (opsional jika sudah pilih file)"
                  value={form.url}
                  onChange={(e) => {
                    setForm({ ...form, url: e.target.value });
                    if (!fileToUpload) setPreviewUrl(e.target.value);
                  }}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs"
                />

                {previewUrl && (
                  <img src={previewUrl} alt="Preview" className="w-full h-36 object-cover rounded-2xl border border-zinc-200 dark:border-zinc-800" />
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tanggal *</label>
                    <input
                      type="date"
                      required
                      value={form.date}
                      onChange={(e) => setForm({ ...form, date: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Kategori</label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs"
                    >
                      {KATEGORI_LIST.filter((c) => c !== 'Semua' && c !== 'Favorit').map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tone</label>
                    <select
                      value={form.tone}
                      onChange={(e) => setForm({ ...form, tone: e.target.value as Photo['tone'] })}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs"
                    >
                      <option value="original">Asli</option>
                      <option value="bw">Hitam Putih</option>
                      <option value="vintage">Vintage</option>
                      <option value="cinematic">Sinematik</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Judul Momen *"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Lokasi (misal: Bandung, Jawa Barat)"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs"
                  />
                </div>

                <textarea
                  rows={3}
                  placeholder="Cerita di balik foto ini..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs"
                />

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={uploading}
                    className={`px-5 py-2.5 rounded-xl text-xs font-semibold ${theme.bg} ${theme.hover} text-white disabled:opacity-50 cursor-pointer`}
                  >
                    {uploading ? 'Mengunggah...' : 'Simpan ke Pixora'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* LIGHTBOX STUDIO PRO */}
        {activeLightboxPhoto && lightboxIndex !== null && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/95 backdrop-blur-xl p-2 sm:p-5">
            <div className="relative w-full max-w-6xl bg-white dark:bg-[#101013] rounded-3xl overflow-hidden border border-zinc-800 flex flex-col lg:flex-row max-h-[95vh] animate-modal shadow-2xl">
              <div className="absolute top-3.5 left-3.5 right-3.5 z-20 flex items-center justify-between pointer-events-none">
                <div className="flex items-center gap-2 pointer-events-auto">
                  <button
                    onClick={() => setSlideshow(!slideshow)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white text-xs font-semibold backdrop-blur-md border border-white/15 cursor-pointer"
                  >
                    {slideshow ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{slideshow ? 'Jeda' : 'Slideshow'}</span>
                  </button>
                  <button
                    onClick={() => setLightboxZoom(!lightboxZoom)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white text-xs font-mono backdrop-blur-md border border-white/15 cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" /> {lightboxZoom ? '2x' : '1x'}
                  </button>
                </div>
                <button
                  onClick={() => { setLightboxIndex(null); setSlideshow(false); setLightboxZoom(false); }}
                  title="Tutup (Esc)"
                  className="pointer-events-auto w-9 h-9 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center backdrop-blur-md border border-white/15 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 bg-[#060608] flex flex-col justify-between min-h-[300px] lg:min-h-[600px] overflow-hidden select-none">
                <div className="relative flex-1 flex items-center justify-center p-4 pt-14 overflow-hidden">
                  <img
                    src={activeLightboxPhoto.url}
                    alt={activeLightboxPhoto.title}
                    onClick={() => setLightboxZoom(!lightboxZoom)}
                    className={`max-h-[54vh] lg:max-h-[64vh] w-auto object-contain rounded-lg shadow-2xl transition-transform duration-300 tone-${activeLightboxPhoto.tone} ${
                      lightboxZoom ? 'scale-150 cursor-zoom-out' : 'scale-100 cursor-zoom-in'
                    }`}
                  />
                  {filteredPhotos.length > 1 && (
                    <>
                      <button
                        onClick={() => setLightboxIndex((lightboxIndex - 1 + filteredPhotos.length) % filteredPhotos.length)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center backdrop-blur-md cursor-pointer"
                      >
                        <ChevronLeft className="w-6 h-6" />
                      </button>
                      <button
                        onClick={() => setLightboxIndex((lightboxIndex + 1) % filteredPhotos.length)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center backdrop-blur-md cursor-pointer"
                      >
                        <ChevronRight className="w-6 h-6" />
                      </button>
                    </>
                  )}
                </div>

                <div className="px-4 py-2 bg-black/60 border-t border-white/10 flex items-center justify-center gap-1.5 flex-wrap">
                  {(['original', 'bw', 'vintage', 'cinematic'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => updatePhotoField(activeLightboxPhoto, 'tone', t)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        activeLightboxPhoto.tone === t ? `${theme.bg} text-white` : 'text-zinc-400 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {t === 'original' ? 'Asli' : t === 'bw' ? 'Hitam Putih' : t === 'vintage' ? 'Vintage' : 'Sinematik'}
                    </button>
                  ))}
                </div>

                {filteredPhotos.length > 1 && (
                  <div className="bg-black/85 border-t border-white/10 px-4 py-2.5">
                    <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                      {filteredPhotos.map((item, idx) => (
                        <button
                          key={item.id}
                          onClick={() => { setLightboxIndex(idx); setLightboxZoom(false); }}
                          className={`relative w-12 h-9 rounded-lg overflow-hidden shrink-0 transition cursor-pointer ${
                            idx === lightboxIndex ? `ring-2 ${theme.ring} scale-110 opacity-100` : 'opacity-45 hover:opacity-85'
                          }`}
                        >
                          <img src={item.url} alt="" className={`w-full h-full object-cover tone-${item.tone}`} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="w-full lg:w-[385px] p-6 flex flex-col justify-between border-t lg:border-t-0 lg:border-l border-zinc-200 dark:border-zinc-800 overflow-y-auto">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="date"
                      disabled={!canModify(activeLightboxPhoto)}
                      value={activeLightboxPhoto.date}
                      onChange={(e) => updatePhotoField(activeLightboxPhoto, 'date', e.target.value)}
                      className={`px-3 py-1 rounded-full ${theme.softBg} ${theme.text} text-xs font-mono font-semibold focus:outline-none cursor-pointer`}
                    />
                    <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[10px] font-mono font-semibold uppercase">
                      {activeLightboxPhoto.category}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-editorial font-bold text-2xl leading-snug">{activeLightboxPhoto.title}</h3>
                    <p className="text-xs text-zinc-500 flex items-center gap-1.5 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-rose-500" /> {activeLightboxPhoto.location}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase text-zinc-400">
                        Cerita Momen {canModify(activeLightboxPhoto) ? '(Edit Langsung)' : ''}
                      </span>
                      {inlineSaved && <span className="text-[10px] font-mono text-emerald-500">Tersimpan ✓</span>}
                    </div>
                    <textarea
                      rows={3}
                      disabled={!canModify(activeLightboxPhoto)}
                      defaultValue={activeLightboxPhoto.description}
                      key={activeLightboxPhoto.id}
                      onBlur={(e) => {
                        if (e.target.value !== activeLightboxPhoto.description) {
                          updatePhotoField(activeLightboxPhoto, 'description', e.target.value);
                        }
                      }}
                      className="w-full p-2.5 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs leading-relaxed resize-none focus:outline-none"
                    />
                  </div>

                  <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200/80 dark:border-zinc-800 text-xs font-mono space-y-1.5">
                    <div className="flex justify-between"><span className="text-zinc-400">Kamera</span><span>{activeLightboxPhoto.camera}</span></div>
                    <div className="flex justify-between"><span className="text-zinc-400">EXIF</span><span>{activeLightboxPhoto.exif}</span></div>
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                  <span className="text-xs font-mono text-zinc-400">
                    {lightboxIndex + 1} / {filteredPhotos.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => updatePhotoField(activeLightboxPhoto, 'favorite', !activeLightboxPhoto.favorite)}
                      className={`p-2 rounded-xl border cursor-pointer ${
                        activeLightboxPhoto.favorite ? 'bg-rose-500 border-rose-500 text-white' : 'border-zinc-200 dark:border-zinc-700'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${activeLightboxPhoto.favorite ? 'fill-current' : ''}`} />
                    </button>
                    <a
                      href={activeLightboxPhoto.url}
                      download={`${activeLightboxPhoto.title}.jpg`}
                      target="_blank"
                      rel="noreferrer"
                      title="Unduh Foto"
                      className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                    {canModify(activeLightboxPhoto) && (
                      <>
                        <button
                          onClick={() => { setLightboxIndex(null); openModal(activeLightboxPhoto); }}
                          className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => deletePhoto(activeLightboxPhoto)}
                          className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/15 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Komponen Kartu Foto
function PhotoCard({
  photo,
  theme,
  showDate = false,
  isMasonry = false,
  selectionMode,
  isSelected,
  canEdit,
  onSelect,
  onOpen,
  onEdit,
  onToggleFav
}: {
  photo: Photo;
  theme: typeof ACCENTS['indigo'];
  showDate?: boolean;
  isMasonry?: boolean;
  selectionMode: boolean;
  isSelected: boolean;
  canEdit: boolean;
  onSelect: () => void;
  onOpen: () => void;
  onEdit: () => void;
  onToggleFav: () => void;
}) {
  return (
    <article
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/plain', photo.id)}
      onClick={onOpen}
      className={`group bg-white dark:bg-[#101013] rounded-3xl border overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col ${
        isSelected ? `ring-2 ${theme.ring} border-transparent` : 'border-zinc-200/90 dark:border-zinc-800'
      }`}
    >
      <div className={`relative ${isMasonry ? 'h-auto' : 'aspect-[4/3]'} w-full overflow-hidden bg-zinc-100 dark:bg-zinc-950`}>
        <img
          src={photo.url}
          alt={photo.title}
          loading="lazy"
          className={`w-full h-full object-cover tone-${photo.tone} group-hover:scale-105 transition duration-500`}
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        <button
          onClick={(e) => { e.stopPropagation(); onSelect(); }}
          className={`absolute top-3 left-3 z-10 w-7 h-7 rounded-xl flex items-center justify-center transition cursor-pointer ${
            selectionMode || isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          } ${isSelected ? `${theme.bg} text-white shadow-md` : 'bg-black/50 hover:bg-black/75 text-white backdrop-blur-md'}`}
        >
          {isSelected ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
        </button>

        <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
          {canEdit && (
            <button
              onClick={(e) => { e.stopPropagation(); onEdit(); }}
              className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/75 text-white backdrop-blur-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onToggleFav(); }}
            className={`w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition cursor-pointer ${
              photo.favorite ? 'bg-rose-500 text-white shadow-md' : 'bg-black/45 hover:bg-black/75 text-white opacity-0 group-hover:opacity-100'
            }`}
          >
            <Heart className={`w-4 h-4 ${photo.favorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between pointer-events-none">
          <span className="px-2.5 py-1 rounded-xl bg-black/60 backdrop-blur-md text-white text-[10px] font-semibold">
            {photo.category}
          </span>
          {showDate && (
            <span className="px-2.5 py-1 rounded-xl bg-white/95 dark:bg-[#101013]/95 backdrop-blur-md text-zinc-800 dark:text-zinc-100 text-[10px] font-mono font-semibold shadow-sm">
              {formatTanggalSingkat(photo.date)}
            </span>
          )}
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <h4 className="font-bold text-sm sm:text-base text-zinc-900 dark:text-white line-clamp-1">{photo.title}</h4>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2 leading-relaxed">{photo.description}</p>
        </div>
        <div className="mt-3 pt-2.5 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-400">
          <span className="flex items-center gap-1 truncate max-w-[65%]">
            <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
            <span className="truncate">{photo.location}</span>
          </span>
          <span className="font-mono text-[10px]">{photo.camera}</span>
        </div>
      </div>
    </article>
  );
}