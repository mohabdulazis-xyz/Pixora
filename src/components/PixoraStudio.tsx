'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase, Photo, Profile } from '@/lib/supabase';
import {
  Aperture, Plus, ShieldCheck, LogOut, PanelLeft, Sun, Moon,
  Calendar, Search, ArrowDownUp, LayoutGrid, Columns3, BookOpen,
  CalendarRange, Heart, MapPin, Pencil, Trash2, X, ChevronLeft,
  ChevronRight, Play, Pause, ZoomIn, UploadCloud, Flame, RotateCcw,
  CheckSquare, Check, Download, CalendarSearch
} from 'lucide-react';

interface PixoraStudioProps {
  profile: Profile;
  onOpenAdmin: () => void;
  onLogout: () => void;
}

type AccentKey = 'indigo' | 'emerald' | 'amber' | 'rose';

const ACCENTS: Record<AccentKey, {
  bg: string; hover: string; text: string; softBg: string; border: string; ring: string; dot: string;
}> = {
  indigo: {
    bg: 'bg-indigo-600', hover: 'hover:bg-indigo-500', text: 'text-indigo-500',
    softBg: 'bg-indigo-500/15', border: 'border-indigo-500/30', ring: 'ring-indigo-500', dot: 'bg-indigo-500'
  },
  emerald: {
    bg: 'bg-emerald-600', hover: 'hover:bg-emerald-500', text: 'text-emerald-500',
    softBg: 'bg-emerald-500/15', border: 'border-emerald-500/30', ring: 'ring-emerald-500', dot: 'bg-emerald-500'
  },
  amber: {
    bg: 'bg-amber-600', hover: 'hover:bg-amber-500', text: 'text-amber-500',
    softBg: 'bg-amber-500/15', border: 'border-amber-500/30', ring: 'ring-amber-500', dot: 'bg-amber-500'
  },
  rose: {
    bg: 'bg-rose-600', hover: 'hover:bg-rose-500', text: 'text-rose-500',
    softBg: 'bg-rose-500/15', border: 'border-rose-500/30', ring: 'ring-rose-500', dot: 'bg-rose-500'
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

  // State Kalender & Filter
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [quickFilter, setQuickFilter] = useState<'all' | 'today' | '7days' | 'month' | 'date' | 'range'>('all');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [rangeStart, setRangeStart] = useState('');
  const [rangeEnd, setRangeEnd] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [viewMode, setViewMode] = useState<'grouped' | 'grid' | 'masonry' | 'story'>('grouped');

  // State Seleksi Massal (Bulk Action)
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

  // Muat preferensi warna dari browser
  useEffect(() => {
    const savedAccent = localStorage.getItem('pixora_accent') as AccentKey | null;
    if (savedAccent && ACCENTS[savedAccent]) setAccent(savedAccent);
  }, []);

  const changeAccent = (key: AccentKey) => {
    setAccent(key);
    localStorage.setItem('pixora_accent', key);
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
        if (searchQuery) {
          const hay = `${p.title} ${p.location} ${p.description} ${p.camera} ${p.category}`.toLowerCase();
          if (!hay.includes(searchQuery.toLowerCase())) return false;
        }
        return true;
      })
      .sort((a, b) => (sortOrder === 'desc' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  }, [photos, quickFilter, todayStr, sevenDaysAgoStr, selectedDate, selectedMonth, rangeStart, rangeEnd, selectedCategory, searchQuery, sortOrder]);

  // Slideshow Timer
  useEffect(() => {
    if (!slideshow || lightboxIndex === null || filteredPhotos.length <= 1) return;
    const timer = setInterval(() => {
      setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % filteredPhotos.length));
    }, 3500);
    return () => clearInterval(timer);
  }, [slideshow, lightboxIndex, filteredPhotos.length]);

  const canModify = (photo: Photo) => profile.role === 'admin' || photo.uploaded_by === profile.id;

  // Reset semua filter
  const resetAllFilters = () => {
    setQuickFilter('all');
    setSelectedDate(null);
    setSelectedMonth(null);
    setRangeStart('');
    setRangeEnd('');
    setSelectedCategory('Semua');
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
        camera: 'Fujifilm X100VI',
        exif: '35mm • f/2.0 • 1/400s • ISO 160',
        description: '',
        url: ''
      });
    }
    setShowModal(true);
  };

  // Simpan Foto (Upload ke Supabase Storage + Database)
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
      camera: form.camera.trim() || 'Pixora Studio',
      exif: form.exif.trim() || '35mm • f/2.0',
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

  // Seleksi Massal (Bulk Actions)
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

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="min-h-screen bg-[#FAF9F6] text-zinc-800 dark:bg-[#09090B] dark:text-zinc-100 transition-colors">

        {/* Toast Notifikasi */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-[90] px-4 py-3 rounded-2xl bg-zinc-900 text-white border border-zinc-700 shadow-2xl text-xs font-medium">
            {toast}
          </div>
        )}

        {/* HEADER PIXORA STUDIO PRO */}
        <header className="sticky top-0 z-30 bg-[#FAF9F6]/85 dark:bg-[#09090B]/85 backdrop-blur-xl border-b border-zinc-200 dark:border-zinc-800">
          <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 transition cursor-pointer"
                title="Tampilkan / Sembunyikan Kalender"
              >
                <PanelLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2.5">
                <div className={`w-9 h-9 rounded-2xl ${theme.bg} flex items-center justify-center text-white shadow-md`}>
                  <Aperture className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="font-bold text-lg sm:text-xl leading-none tracking-tight">Pixora</h1>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 hidden sm:block mt-0.5">
                    Galeri Bersama • {profile.full_name || profile.email}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* 4 Pilihan Aksen Warna */}
              <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                {(['indigo', 'emerald', 'amber', 'rose'] as AccentKey[]).map((key) => (
                  <button
                    key={key}
                    onClick={() => changeAccent(key)}
                    title={`Tema ${key}`}
                    className={`w-4 h-4 rounded-full ${ACCENTS[key].dot} transition-transform hover:scale-125 cursor-pointer ${
                      accent === key ? 'ring-2 ring-offset-2 ring-zinc-900 dark:ring-white dark:ring-offset-zinc-900 scale-110' : ''
                    }`}
                  />
                ))}
              </div>

              {/* Tombol Seleksi Massal */}
              <button
                onClick={() => (selectionMode ? exitSelection() : setSelectionMode(true))}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  selectionMode
                    ? `${theme.bg} text-white border-transparent`
                    : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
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
                onClick={() => setDarkMode(!darkMode)}
                className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-amber-400 cursor-pointer"
                title="Ganti Tema"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                onClick={() => openModal(null)}
                className={`flex items-center gap-1.5 ${theme.bg} ${theme.hover} text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-md transition cursor-pointer`}
              >
                <Plus className="w-4 h-4" />
                <span>Tambah</span>
              </button>

              <button
                onClick={onLogout}
                title="Keluar"
                className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-500 hover:text-rose-500 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* KONTEN UTAMA */}
        <main className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col lg:flex-row gap-6 items-start">

          {/* SIDEBAR KALENDER */}
          {sidebarOpen && (
            <aside className="w-full lg:w-[375px] shrink-0 lg:sticky lg:top-22 space-y-5">
              {/* Kartu Kalender */}
              <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 p-5 shadow-sm">
                {/* Chip Cepat Rentang Waktu */}
                <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 mb-4">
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
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
                          : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Navigasi Bulan */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-1.5">
                    <Calendar className={`w-4 h-4 ${theme.text}`} />
                    <span className="font-bold text-base">
                      {NAMA_BULAN[calMonth]} {calYear}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        if (calMonth === 0) { setCalMonth(11); setCalYear(calYear - 1); }
                        else setCalMonth(calMonth - 1);
                      }}
                      className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        if (calMonth === 11) { setCalMonth(0); setCalYear(calYear + 1); }
                        else setCalMonth(calMonth + 1);
                      }}
                      className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Label Hari */}
                <div className="grid grid-cols-7 gap-1 text-center mb-2 text-[10px] font-mono uppercase text-zinc-400">
                  <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span>
                  <span className="text-rose-400">Sab</span><span className="text-rose-400">Min</span>
                </div>

                {/* Grid Tanggal */}
                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: startOffset }).map((_, i) => <div key={`empty-${i}`} />)}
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
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          const pid = e.dataTransfer.getData('text/plain');
                          if (pid) handleDropToDate(pid, dateStr);
                        }}
                        className={`relative aspect-square rounded-xl overflow-hidden flex flex-col items-center justify-center text-xs font-mono transition cursor-pointer ${
                          isSelected
                            ? `ring-2 ${theme.ring} scale-105 z-10`
                            : isToday
                            ? 'ring-2 ring-amber-500 font-bold'
                            : ''
                        } ${
                          dayPhotos.length > 0
                            ? 'text-white font-bold'
                            : 'hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {dayPhotos.length > 0 && (
                          <>
                            <img src={dayPhotos[0].url} alt="" className="absolute inset-0 w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/45" />
                          </>
                        )}
                        <span className="relative z-10">{day}</span>
                        {dayPhotos.length > 0 && (
                          <span className="relative z-10 text-[9px] px-1 rounded-full bg-white/90 text-zinc-900 font-bold leading-tight">
                            {dayPhotos.length}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Rentang Tanggal Kustom */}
                <div className="mt-4 pt-3.5 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-500">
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
                      className="w-full px-2 py-1.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-[11px] font-mono"
                    />
                    <input
                      type="date"
                      value={rangeEnd}
                      onChange={(e) => { setRangeEnd(e.target.value); setQuickFilter('range'); }}
                      className="w-full px-2 py-1.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-[11px] font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Heatmap Tahunan */}
              <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                    <Flame className={`w-3.5 h-3.5 ${theme.text}`} /> Aktivitas {calYear}
                  </span>
                  <span className={`text-xs font-mono ${theme.text} font-semibold`}>{photos.length} total</span>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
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
                          isSel ? 'ring-2 ring-amber-500' : ''
                        } ${
                          count >= 3
                            ? `${theme.bg} text-white border-transparent`
                            : count >= 1
                            ? `${theme.softBg} ${theme.text} ${theme.border}`
                            : 'bg-zinc-100 dark:bg-zinc-950 text-zinc-400 border-transparent'
                        }`}
                      >
                        <div className="font-bold">{label}</div>
                        <div className="font-mono opacity-80">{count || '·'}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>
          )}

          {/* KANVAS GALERI KANAN */}
          <section className="flex-1 w-full min-w-0 space-y-5">
            {/* Bilah Kontrol */}
            <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 p-4 sm:p-5 space-y-4 shadow-sm">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-xl sm:text-2xl">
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
                      : 'Semua Momen Bersama'}
                  </h2>
                  <p className="text-xs text-zinc-500 mt-0.5">{filteredPhotos.length} momen ditemukan</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari judul, lokasi..."
                      className="pl-8 pr-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none w-44"
                    />
                  </div>

                  <button
                    onClick={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 cursor-pointer"
                  >
                    <ArrowDownUp className={`w-3.5 h-3.5 ${theme.text}`} />
                    <span>{sortOrder === 'desc' ? 'Terbaru' : 'Terlama'}</span>
                  </button>

                  {/* 4 Mode Tampilan */}
                  <div className="bg-zinc-100 dark:bg-zinc-950 p-1 rounded-xl flex items-center border border-zinc-200 dark:border-zinc-800">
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
                            ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-sm'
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
              <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2 overflow-x-auto">
                <div className="flex items-center gap-1.5">
                  {KATEGORI_LIST.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                        selectedCategory === cat
                          ? `${theme.bg} text-white`
                          : 'bg-zinc-100 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {(quickFilter !== 'all' || selectedCategory !== 'Semua' || searchQuery) && (
                  <button
                    onClick={resetAllFilters}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset
                  </button>
                )}
              </div>
            </div>

            {/* KONTEN GALERI */}
            {loading ? (
              <div className="text-center py-20 text-sm text-zinc-400">Memuat galeri dari cloud...</div>
            ) : filteredPhotos.length === 0 ? (
              <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 p-12 text-center">
                <p className="font-bold text-lg">Belum Ada Momen di Sini</p>
                <p className="text-xs text-zinc-500 mt-1">Klik tombol di bawah untuk mengunggah foto.</p>
                <button
                  onClick={() => openModal(null)}
                  className={`mt-4 px-4 py-2 rounded-xl ${theme.bg} ${theme.hover} text-white text-xs font-semibold cursor-pointer`}
                >
                  + Tambah Momen
                </button>
              </div>
            ) : viewMode === 'grouped' ? (
              <div className="space-y-8">
                {groupedDates.map(([dateStr, items]) => (
                  <div key={dateStr} className="space-y-4">
                    <div className="flex items-center justify-between pb-2 border-b border-zinc-200 dark:border-zinc-800">
                      <div>
                        <h3 className="font-bold text-lg">{formatTanggalLengkap(dateStr)}</h3>
                        <p className="text-xs text-zinc-500">{items.length} foto</p>
                      </div>
                      <button
                        onClick={() => openModal(null, dateStr)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${theme.softBg} ${theme.text} cursor-pointer`}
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
                ))}
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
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
              <div className="masonry-grid">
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
              <div className="space-y-6">
                {filteredPhotos.map((photo, idx) => (
                  <article
                    key={photo.id}
                    onClick={() => (selectionMode ? toggleSelect(photo.id) : setLightboxIndex(idx))}
                    className={`bg-white dark:bg-zinc-900 rounded-3xl border overflow-hidden flex flex-col md:flex-row cursor-pointer hover:shadow-xl transition ${
                      selectedIds.has(photo.id) ? `ring-2 ${theme.ring} border-transparent` : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    <div className="md:w-1/2 aspect-[16/10] md:aspect-auto overflow-hidden">
                      <img src={photo.url} alt={photo.title} className={`w-full h-full object-cover tone-${photo.tone}`} />
                    </div>
                    <div className="flex-1 p-6 flex flex-col justify-between">
                      <div className="space-y-2">
                        <span className={`text-xs font-mono ${theme.text} font-semibold`}>{formatTanggalLengkap(photo.date)}</span>
                        <h3 className="font-bold text-2xl">{photo.title}</h3>
                        <p className="text-xs text-zinc-500 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-rose-500" /> {photo.location}
                        </p>
                        <p className="text-sm text-zinc-600 dark:text-zinc-300 pt-2 leading-relaxed">{photo.description}</p>
                      </div>
                      <div className="pt-4 mt-4 border-t border-zinc-100 dark:border-zinc-800 text-xs font-mono text-zinc-400">
                        {photo.camera} • {photo.exif}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </main>

        {/* FLOATING BULK ACTION BAR */}
        {selectedIds.size > 0 && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex flex-wrap items-center justify-center gap-2 sm:gap-3 px-4 py-3 rounded-2xl bg-zinc-900/95 text-white backdrop-blur-xl shadow-2xl border border-zinc-700 max-w-[95vw]">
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
            <div className="bg-white dark:bg-zinc-900 rounded-3xl max-w-xl w-full border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-2xl">
              <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <h3 className="font-bold text-lg">{editingPhoto ? 'Edit Detail Momen' : 'Abadikan Momen Baru'}</h3>
                <button onClick={() => setShowModal(false)} className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSavePhoto} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
                <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl cursor-pointer transition">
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
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs"
                />

                {previewUrl && (
                  <img src={previewUrl} alt="Preview" className="w-full h-36 object-cover rounded-2xl border border-zinc-200 dark:border-zinc-800" />
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs mb-1">Tanggal *</label>
                    <input
                      type="date"
                      required
                      value={form.date}
                      onChange={(e) => setForm({ ...form, date: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">Kategori</label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs"
                    >
                      {KATEGORI_LIST.filter((c) => c !== 'Semua' && c !== 'Favorit').map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs mb-1">Tone</label>
                    <select
                      value={form.tone}
                      onChange={(e) => setForm({ ...form, tone: e.target.value as Photo['tone'] })}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs"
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
                    className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Lokasi (misal: Bandung, Jawa Barat)"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs"
                  />
                </div>

                <textarea
                  rows={3}
                  placeholder="Cerita di balik foto ini..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs"
                />

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={uploading}
                    className={`px-5 py-2 rounded-xl text-xs font-semibold ${theme.bg} ${theme.hover} text-white disabled:opacity-50 cursor-pointer`}
                  >
                    {uploading ? 'Mengunggah...' : 'Simpan ke Pixora'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* LIGHTBOX STUDIO PRO (INLINE EDIT + UNDUH) */}
        {activeLightboxPhoto && lightboxIndex !== null && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/95 backdrop-blur-xl p-3 sm:p-6">
            <div className="relative w-full max-w-6xl bg-white dark:bg-zinc-900 rounded-3xl overflow-hidden border border-zinc-800 flex flex-col lg:flex-row max-h-[94vh]">
              <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between pointer-events-none">
                <div className="flex items-center gap-2 pointer-events-auto">
                  <button
                    onClick={() => setSlideshow(!slideshow)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60 text-white text-xs font-semibold cursor-pointer"
                  >
                    {slideshow ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{slideshow ? 'Jeda' : 'Slideshow'}</span>
                  </button>
                  <button
                    onClick={() => setLightboxZoom(!lightboxZoom)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-black/60 text-white text-xs font-mono cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" /> {lightboxZoom ? '2x' : '1x'}
                  </button>
                </div>
                <button
                  onClick={() => { setLightboxIndex(null); setSlideshow(false); setLightboxZoom(false); }}
                  className="pointer-events-auto w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Area Foto */}
              <div className="flex-1 bg-black flex flex-col justify-between min-h-[300px] lg:min-h-[580px] overflow-hidden">
                <div className="relative flex-1 flex items-center justify-center p-4 pt-14 overflow-hidden">
                  <img
                    src={activeLightboxPhoto.url}
                    alt={activeLightboxPhoto.title}
                    onClick={() => setLightboxZoom(!lightboxZoom)}
                    className={`max-h-[60vh] w-auto object-contain rounded-lg transition-transform duration-300 tone-${activeLightboxPhoto.tone} ${
                      lightboxZoom ? 'scale-150 cursor-zoom-out' : 'scale-100 cursor-zoom-in'
                    }`}
                  />
                  {filteredPhotos.length > 1 && (
                    <>
                      <button
                        onClick={() => setLightboxIndex((lightboxIndex - 1 + filteredPhotos.length) % filteredPhotos.length)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer"
                      >
                        <ChevronLeft className="w-6 h-6" />
                      </button>
                      <button
                        onClick={() => setLightboxIndex((lightboxIndex + 1) % filteredPhotos.length)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer"
                      >
                        <ChevronRight className="w-6 h-6" />
                      </button>
                    </>
                  )}
                </div>

                {/* Preset Tone */}
                <div className="p-3 bg-black/70 border-t border-white/10 flex items-center justify-center gap-2">
                  {(['original', 'bw', 'vintage', 'cinematic'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => updatePhotoField(activeLightboxPhoto, 'tone', t)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        activeLightboxPhoto.tone === t ? `${theme.bg} text-white` : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {t === 'original' ? 'Asli' : t === 'bw' ? 'Hitam Putih' : t === 'vintage' ? 'Vintage' : 'Sinematik'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Detail Kanan + Edit Langsung */}
              <div className="w-full lg:w-[375px] p-6 flex flex-col justify-between border-t lg:border-t-0 lg:border-l border-zinc-200 dark:border-zinc-800 overflow-y-auto">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="date"
                      disabled={!canModify(activeLightboxPhoto)}
                      value={activeLightboxPhoto.date}
                      onChange={(e) => updatePhotoField(activeLightboxPhoto, 'date', e.target.value)}
                      className={`px-2.5 py-1 rounded-full ${theme.softBg} ${theme.text} text-xs font-mono font-semibold focus:outline-none cursor-pointer`}
                    />
                    <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[10px] font-semibold uppercase">
                      {activeLightboxPhoto.category}
                    </span>
                  </div>

                  <h3 className="font-bold text-2xl">{activeLightboxPhoto.title}</h3>
                  <p className="text-xs text-zinc-500 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-rose-500" /> {activeLightboxPhoto.location}
                  </p>

                  {/* Edit Cerita Langsung */}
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
                      className="w-full p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs leading-relaxed resize-none focus:outline-none"
                    />
                  </div>

                  <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-mono space-y-1">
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
      className={`group bg-white dark:bg-zinc-900 rounded-3xl border overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition cursor-pointer flex flex-col ${
        isSelected ? `ring-2 ${theme.ring} border-transparent` : 'border-zinc-200 dark:border-zinc-800'
      }`}
    >
      <div className={`relative ${isMasonry ? 'h-auto' : 'aspect-[4/3]'} w-full overflow-hidden bg-zinc-100 dark:bg-zinc-950`}>
        <img
          src={photo.url}
          alt={photo.title}
          loading="lazy"
          className={`w-full h-full object-cover tone-${photo.tone} group-hover:scale-105 transition duration-500`}
        />

        {/* Checkbox Seleksi Massal */}
        <button
          onClick={(e) => { e.stopPropagation(); onSelect(); }}
          className={`absolute top-3 left-3 w-7 h-7 rounded-xl flex items-center justify-center transition cursor-pointer ${
            selectionMode || isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          } ${isSelected ? `${theme.bg} text-white` : 'bg-black/50 text-white'}`}
        >
          {isSelected ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
        </button>

        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {canEdit && (
            <button
              onClick={(e) => { e.stopPropagation(); onEdit(); }}
              className="w-8 h-8 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onToggleFav(); }}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer ${
              photo.favorite ? 'bg-rose-500 text-white' : 'bg-black/50 text-white opacity-0 group-hover:opacity-100'
            }`}
          >
            <Heart className={`w-4 h-4 ${photo.favorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between pointer-events-none">
          <span className="px-2.5 py-1 rounded-xl bg-black/60 text-white text-[10px] font-semibold">
            {photo.category}
          </span>
          {showDate && (
            <span className="px-2.5 py-1 rounded-xl bg-white/90 dark:bg-zinc-900/90 text-[10px] font-mono font-semibold">
              {formatTanggalSingkat(photo.date)}
            </span>
          )}
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <h4 className="font-bold text-sm sm:text-base line-clamp-1">{photo.title}</h4>
          <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{photo.description}</p>
        </div>
        <div className="mt-3 pt-2.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-[11px] text-zinc-400">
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