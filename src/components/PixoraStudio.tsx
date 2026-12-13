'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { supabase, Photo, Profile } from '@/lib/supabase';
import {
  Aperture, Plus, ShieldCheck, LogOut, Sun, Moon,
  Calendar, Search, ArrowDownUp, LayoutGrid, Columns3, BookOpen,
  CalendarRange, Heart, MapPin, Pencil, Trash2, X, ChevronLeft,
  ChevronRight, Play, Pause, ZoomIn, UploadCloud, Flame, RotateCcw,
  CheckSquare, Check, Download, CalendarSearch, CameraOff, Settings,
  Palette, User, Camera, ChevronDown, FolderPlus, LocateFixed, Loader2,
  HardDrive, Folder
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
const INITIAL_ALBUMS = ['Perjalanan', 'Arsitektur', 'Alam', 'Kuliner', 'Potret'];

const padZero = (n: number) => String(n).padStart(2, '0');

const formatTanggalIndo = (dateStr: string) => {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const [y, m, d] = parts;
  return `${d} ${NAMA_BULAN[m - 1]} ${y}`;
};

const formatTanggalLengkap = (dateStr: string) => {
  if (!dateStr) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return dateStr;
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d);
  return `${NAMA_HARI[dt.getDay()]}, ${d} ${NAMA_BULAN[m - 1]} ${y}`;
};

// Kompresi WebP Full HD (1920px, kualitas 82%) — ukuran kecil tapi tetap tajam & jernih
function compressImageForSupabase(
  file: File,
  maxDimension = 1920,
  quality = 0.82
): Promise<{ blob: Blob; ext: string; mime: string }> {
  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;

      if (width > maxDimension || height > maxDimension) {
        if (width > height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ blob: file, ext: 'jpg', mime: file.type || 'image/jpeg' });
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (blob && blob.type === 'image/webp') {
            resolve({ blob, ext: 'webp', mime: 'image/webp' });
          } else {
            canvas.toBlob(
              (jpegBlob) =>
                resolve({
                  blob: jpegBlob || file,
                  ext: 'jpg',
                  mime: 'image/jpeg',
                }),
              'image/jpeg',
              quality
            );
          }
        },
        'image/webp',
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ blob: file, ext: 'jpg', mime: file.type || 'image/jpeg' });
    };

    img.src = objectUrl;
  });
}

// Unggah file ASLI (ukuran penuh) langsung ke Google Drive
async function uploadOriginalToGoogleDrive(
  file: File,
  accessToken: string,
  folderId: string
): Promise<string | null> {
  try {
    const metadata = {
      name: `${Date.now()}_${file.name}`,
      parents: [folderId],
    };

    const formData = new FormData();
    formData.append(
      'metadata',
      new Blob([JSON.stringify(metadata)], { type: 'application/json' })
    );
    formData.append('file', file);

    const uploadRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink,webContentLink',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: formData,
      }
    );

    if (!uploadRes.ok) return null;
    const uploaded = await uploadRes.json();

    if (uploaded.id) {
      await fetch(`https://www.googleapis.com/drive/v3/files/${uploaded.id}/permissions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role: 'reader', type: 'anyone' }),
      });
    }

    return uploaded.webViewLink || uploaded.webContentLink || null;
  } catch {
    return null;
  }
}

// Input Tanggal format "12 Desember 2026"
function IndoDateInput({
  value,
  onChange,
  placeholder = 'Pilih tanggal',
  disabled = false,
  required = false,
  className = '',
  showIcon = true
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  showIcon?: boolean;
}) {
  return (
    <div
      className={`relative flex items-center justify-between gap-2 select-none ${
        disabled ? 'opacity-75 cursor-default' : 'cursor-pointer'
      } ${className}`}
    >
      <span className={`truncate ${value ? '' : 'opacity-55'}`}>
        {value ? formatTanggalIndo(value) : placeholder}
      </span>
      {showIcon && <Calendar className="w-3.5 h-3.5 opacity-60 shrink-0" />}
      <input
        type="date"
        required={required}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onClick={(e) => {
          if (!disabled) {
            try {
              e.currentTarget.showPicker();
            } catch {
              // Fallback browser
            }
          }
        }}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default"
      />
    </div>
  );
}

// Dropdown Album dengan Pencarian + Tambah Album Baru
function AlbumDropdown({
  value,
  albums,
  onChange,
  onAddAlbum,
  placeholder = 'Pilih Album',
  direction = 'down',
  theme,
  compact = false
}: {
  value: string;
  albums: string[];
  onChange: (val: string) => void;
  onAddAlbum: (name: string) => void;
  placeholder?: string;
  direction?: 'down' | 'up';
  theme: typeof ACCENTS['indigo'];
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [addingInline, setAddingInline] = useState(false);
  const [newName, setNewName] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const addInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setAddingInline(false);
        setQuery('');
        setNewName('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => searchInputRef.current?.focus(), 40);
  }, [open]);

  useEffect(() => {
    if (addingInline) setTimeout(() => addInputRef.current?.focus(), 40);
  }, [addingInline]);

  const trimmedQuery = query.trim();
  const filtered = albums.filter((a) => a.toLowerCase().includes(trimmedQuery.toLowerCase()));
  const exactExists = albums.some((a) => a.toLowerCase() === trimmedQuery.toLowerCase());

  const handleCreate = (rawName: string) => {
    const clean = rawName.trim();
    if (!clean) return;
    onAddAlbum(clean);
    onChange(clean);
    setOpen(false);
    setAddingInline(false);
    setQuery('');
    setNewName('');
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center justify-between gap-2 text-left transition cursor-pointer ${
          compact
            ? 'px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-zinc-100'
            : 'px-3 py-2 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs font-medium'
        }`}
      >
        <span className="truncate">{value || placeholder}</span>
        <ChevronDown className={`w-3.5 h-3.5 opacity-60 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          className={`absolute left-0 z-[80] w-56 sm:w-64 rounded-2xl bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-700 shadow-2xl overflow-hidden text-zinc-800 dark:text-zinc-100 ${
            direction === 'up' ? 'bottom-full mb-2' : 'top-full mt-1.5'
          }`}
        >
          <div className="p-2 border-b border-zinc-100 dark:border-zinc-800">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && trimmedQuery && !exactExists) {
                    e.preventDefault();
                    handleCreate(trimmedQuery);
                  }
                }}
                placeholder="Cari atau tambah album..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-44 overflow-y-auto p-1.5 space-y-0.5">
            {filtered.map((alb) => (
              <button
                key={alb}
                type="button"
                onClick={() => {
                  onChange(alb);
                  setOpen(false);
                  setQuery('');
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium text-left transition cursor-pointer ${
                  value === alb
                    ? `${theme.softBg} ${theme.text} font-semibold`
                    : 'hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                <span className="truncate">{alb}</span>
                {value === alb && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            ))}

            {trimmedQuery && !exactExists && (
              <button
                type="button"
                onClick={() => handleCreate(trimmedQuery)}
                className={`w-full flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold ${theme.softBg} ${theme.text} hover:opacity-90 transition cursor-pointer`}
              >
                <FolderPlus className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">+ Tambah &ldquo;{trimmedQuery}&rdquo;</span>
              </button>
            )}
          </div>

          <div className="p-2 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#09090B]/60">
            {addingInline ? (
              <div className="flex items-center gap-1.5">
                <input
                  ref={addInputRef}
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCreate(newName);
                    } else if (e.key === 'Escape') {
                      setAddingInline(false);
                    }
                  }}
                  placeholder="Nama album baru..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-700 text-xs focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleCreate(newName)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold ${theme.bg} text-white shrink-0 cursor-pointer`}
                >
                  Simpan
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (trimmedQuery && !exactExists) handleCreate(trimmedQuery);
                  else setAddingInline(true);
                }}
                className={`w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs font-semibold ${theme.text} hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition cursor-pointer`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Album</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function PixoraStudio({ profile, onOpenAdmin, onLogout }: PixoraStudioProps) {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${padZero(now.getMonth() + 1)}-${padZero(now.getDate())}`;
  const currentYM = `${now.getFullYear()}-${padZero(now.getMonth() + 1)}`;

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(true);
  const [accent, setAccent] = useState<AccentKey>('indigo');

  // State CRUD Album
  const [albumList, setAlbumList] = useState<string[]>(INITIAL_ALBUMS);
  const [showAlbumManager, setShowAlbumManager] = useState(false);
  const [newAlbumInput, setNewAlbumInput] = useState('');
  const [editingAlbumName, setEditingAlbumName] = useState<string | null>(null);
  const [editingAlbumValue, setEditingAlbumValue] = useState('');
  const [savingAlbumAction, setSavingAlbumAction] = useState(false);

  // State Pengaturan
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
  const [selectedAlbum, setSelectedAlbum] = useState('Semua');
  const [selectedLocation, setSelectedLocation] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [viewMode, setViewMode] = useState<ViewMode>('grouped');

  // State Seleksi Massal
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // State Modal Upload Massal / Edit
  const [showModal, setShowModal] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState<Photo | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [filesToUpload, setFilesToUpload] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [form, setForm] = useState({
    date: todayStr,
    title: '',
    location: '',
    coords: '',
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

  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3600);
  };

  const theme = ACCENTS[accent];

  // Cek apakah ada popup terbuka -> bekukan background page
  const isAnyPopupOpen = showModal || showSettings || showAlbumManager || lightboxIndex !== null;

  useEffect(() => {
    if (isAnyPopupOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isAnyPopupOpen]);

  useEffect(() => {
    const savedAccent = localStorage.getItem('pixora_accent') as AccentKey | null;
    const savedTheme = localStorage.getItem('pixora_theme');
    const savedCam = localStorage.getItem('pixora_default_camera');
    const savedExif = localStorage.getItem('pixora_default_exif');
    const savedAlbums = localStorage.getItem('pixora_albums_v2') || localStorage.getItem('pixora_custom_albums');

    if (savedAccent && ACCENTS[savedAccent]) setAccent(savedAccent);
    if (savedTheme === 'light') setDarkMode(false);
    if (savedCam) setDefaultCamera(savedCam);
    if (savedExif) setDefaultExif(savedExif);
    if (savedAlbums) {
      try {
        const parsed = JSON.parse(savedAlbums);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setAlbumList(parsed);
        }
      } catch {
        // Abaikan jika format rusak
      }
    }
  }, []);

  const persistAlbums = (next: string[]) => {
    setAlbumList(next);
    localStorage.setItem('pixora_albums_v2', JSON.stringify(next));
  };

  const allAlbums = useMemo(() => {
    const fromPhotos = photos.map((p) => p.category).filter(Boolean);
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

  const handleAddAlbum = (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    if (allAlbums.some((a) => a.toLowerCase() === clean.toLowerCase())) {
      showToast(`Album "${clean}" sudah ada.`);
      return;
    }
    const next = [...allAlbums, clean];
    persistAlbums(next);
    showToast(`Album "${clean}" berhasil dibuat!`);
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

    const next = allAlbums.map((a) => (a === oldName ? newName : a));
    persistAlbums(next);
    if (selectedAlbum === oldName) setSelectedAlbum(newName);
    if (form.category === oldName) setForm((prev) => ({ ...prev, category: newName }));
    setEditingAlbumName(null);
    setSavingAlbumAction(false);
    showToast(`Album "${oldName}" diubah menjadi "${newName}".`);
  };

  const handleDeleteAlbum = async (albumName: string) => {
    const count = albumPhotoCounts[albumName] || 0;
    const fallbackAlbum = allAlbums.find((a) => a !== albumName) || 'Umum';
    const confirmMsg =
      count > 0
        ? `Hapus album "${albumName}"? ${count} foto di dalamnya akan dipindahkan ke album "${fallbackAlbum}".`
        : `Hapus album "${albumName}"?`;

    if (!confirm(confirmMsg)) return;

    setSavingAlbumAction(true);
    if (count > 0) {
      const { error } = await supabase
        .from('photos')
        .update({ category: fallbackAlbum })
        .eq('category', albumName);

      if (error) {
        showToast('Gagal memindahkan foto saat menghapus album: ' + error.message);
        setSavingAlbumAction(false);
        return;
      }
      setPhotos((prev) => prev.map((p) => (p.category === albumName ? { ...p, category: fallbackAlbum } : p)));
    }

    const next = allAlbums.filter((a) => a !== albumName);
    persistAlbums(next.length > 0 ? next : ['Umum']);
    if (selectedAlbum === albumName) setSelectedAlbum('Semua');
    if (form.category === albumName) setForm((prev) => ({ ...prev, category: fallbackAlbum }));
    setSavingAlbumAction(false);
    showToast(`Album "${albumName}" berhasil dihapus.`);
  };

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    localStorage.setItem('pixora_theme', next ? 'dark' : 'light');
  };

  const changeAccent = (key: AccentKey) => {
    setAccent(key);
    localStorage.setItem('pixora_accent', key);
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

          setForm((prev) => ({
            ...prev,
            location: locName,
            coords: coordsStr
          }));
        } catch {
          setForm((prev) => ({
            ...prev,
            location: prev.location || coordsStr,
            coords: coordsStr
          }));
        }
        setDetectingLocation(false);
      },
      () => {
        setDetectingLocation(false);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const fetchPhotos = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('photos')
      .select('*')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false });

    if (!error && data) setPhotos(data as Photo[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchPhotos();
  }, []);

  const uniqueLocations = useMemo(() => {
    return [...new Set(photos.map((p) => p.location).filter(Boolean))].sort();
  }, [photos]);

  const stats = useMemo(() => {
    const uniqueDays = new Set(photos.map((p) => p.date)).size;
    const favs = photos.filter((p) => p.favorite).length;
    return { total: photos.length, days: uniqueDays, favs };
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
          const hay = `${p.title} ${p.location} ${p.description} ${p.camera} ${p.category}`.toLowerCase();
          if (!hay.includes(searchQuery.toLowerCase())) return false;
        }
        return true;
      })
      .sort((a, b) => (sortOrder === 'desc' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  }, [photos, quickFilter, todayStr, sevenDaysAgoStr, selectedDate, selectedMonth, rangeStart, rangeEnd, selectedAlbum, selectedLocation, searchQuery, sortOrder]);

  useEffect(() => {
    if (!slideshow || lightboxIndex === null || filteredPhotos.length <= 1) return;
    const timer = setInterval(() => {
      setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % filteredPhotos.length));
    }, 3500);
    return () => clearInterval(timer);
  }, [slideshow, lightboxIndex, filteredPhotos.length]);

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
    setSelectedAlbum('Semua');
    setSelectedLocation('Semua');
    setSearchQuery('');
  };

  const openModal = (photo: Photo | null = null, prefillDate?: string) => {
    setFilesToUpload([]);
    setUploadProgress('');
    if (photo) {
      setEditingPhoto(photo);
      setPreviewUrls([photo.url]);
      setForm({
        date: photo.date,
        title: photo.title,
        location: photo.location,
        coords: photo.coords || '',
        category: photo.category,
        tone: photo.tone,
        camera: photo.camera,
        exif: photo.exif,
        description: photo.description,
        url: photo.url
      });
    } else {
      setEditingPhoto(null);
      setPreviewUrls([]);
      setForm({
        date: prefillDate || selectedDate || todayStr,
        title: '',
        location: '',
        coords: '',
        category: selectedAlbum !== 'Semua' && selectedAlbum !== 'Favorit' ? selectedAlbum : (allAlbums[0] || 'Perjalanan'),
        tone: 'original',
        camera: defaultCamera,
        exif: defaultExif,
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
      setPreviewUrls([URL.createObjectURL(arr[0])]);
    } else {
      setFilesToUpload((prev) => [...prev, ...arr]);
      setPreviewUrls((prev) => [...prev, ...arr.map((f) => URL.createObjectURL(f))]);
    }
  };

  const removeSelectedFile = (index: number) => {
    setFilesToUpload((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSavePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    setUploadProgress('');

    const locationVal = form.location.trim() || 'Indonesia';
    const coordsVal = form.coords.trim() || '-6.3854° S, 106.8682° E';

    let driveConfig: { accessToken: string; folderId: string } | null = null;
    if (filesToUpload.length > 0) {
      try {
        const tokenRes = await fetch('/api/drive-token');
        const tokenData = await tokenRes.json();
        if (tokenData.configured && tokenData.accessToken && tokenData.folderId) {
          driveConfig = { accessToken: tokenData.accessToken, folderId: tokenData.folderId };
        }
      } catch {
        // Lanjutkan upload ke Supabase meskipun Drive belum aktif
      }
    }

    if (editingPhoto) {
      let finalUrl = form.url.trim();
      let finalDriveUrl = editingPhoto.drive_url || null;

      if (filesToUpload.length > 0) {
        const file = filesToUpload[0];
        if (driveConfig) {
          setUploadProgress('Menyimpan foto asli ke Google Drive...');
          const driveLink = await uploadOriginalToGoogleDrive(file, driveConfig.accessToken, driveConfig.folderId);
          if (driveLink) finalDriveUrl = driveLink;
        }

        setUploadProgress('Mengompres ke WebP Full HD & unggah ke Supabase...');
        const { blob, ext, mime } = await compressImageForSupabase(file);
        const filePath = `${profile.id}/${Date.now()}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from('gallery-photos')
          .upload(filePath, blob, { contentType: mime });

        if (uploadErr) {
          showToast('Gagal mengunggah file foto: ' + uploadErr.message);
          setUploading(false);
          setUploadProgress('');
          return;
        }
        const { data: pub } = supabase.storage.from('gallery-photos').getPublicUrl(filePath);
        finalUrl = pub.publicUrl;
      }

      const payload = {
        date: form.date,
        title: form.title.trim() || editingPhoto.title,
        location: locationVal,
        coords: coordsVal,
        category: form.category,
        tone: form.tone,
        camera: form.camera.trim() || defaultCamera,
        exif: form.exif.trim() || defaultExif,
        description: form.description.trim(),
        url: finalUrl,
        drive_url: finalDriveUrl
      };

      const { error } = await supabase.from('photos').update(payload).eq('id', editingPhoto.id);
      if (error) showToast('Gagal menyimpan perubahan: ' + error.message);
      else {
        showToast('Perubahan momen berhasil disimpan!');
        setShowModal(false);
        fetchPhotos();
      }
      setUploading(false);
      setUploadProgress('');
      return;
    }

    if (filesToUpload.length > 0) {
      const recordsToInsert = [];
      let driveSuccessCount = 0;

      for (let i = 0; i < filesToUpload.length; i++) {
        const file = filesToUpload[i];
        let driveLink: string | null = null;

        if (driveConfig) {
          setUploadProgress(`[${i + 1}/${filesToUpload.length}] Backup foto asli ke Google Drive...`);
          driveLink = await uploadOriginalToGoogleDrive(file, driveConfig.accessToken, driveConfig.folderId);
          if (driveLink) driveSuccessCount++;
        }

        setUploadProgress(`[${i + 1}/${filesToUpload.length}] Kompres WebP HD & unggah ke Supabase...`);
        const { blob, ext, mime } = await compressImageForSupabase(file);
        const filePath = `${profile.id}/${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}.${ext}`;

        const { error: uploadErr } = await supabase.storage
          .from('gallery-photos')
          .upload(filePath, blob, { contentType: mime });

        if (uploadErr) {
          showToast(`Gagal mengunggah ${file.name}: ${uploadErr.message}`);
          continue;
        }
        const { data: pub } = supabase.storage.from('gallery-photos').getPublicUrl(filePath);
        const cleanFileName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ');
        const finalTitle = form.title.trim()
          ? filesToUpload.length > 1
            ? `${form.title.trim()} (${i + 1})`
            : form.title.trim()
          : cleanFileName;

        recordsToInsert.push({
          uploaded_by: profile.id,
          date: form.date,
          title: finalTitle,
          location: locationVal,
          coords: coordsVal,
          category: form.category,
          tone: form.tone,
          camera: form.camera.trim() || defaultCamera,
          exif: form.exif.trim() || defaultExif,
          description: form.description.trim(),
          url: pub.publicUrl,
          drive_url: driveLink
        });
      }

      if (recordsToInsert.length > 0) {
        const { error } = await supabase.from('photos').insert(recordsToInsert);
        if (error) showToast('Gagal menyimpan ke database: ' + error.message);
        else {
          const driveNote = driveSuccessCount > 0 ? ` (${driveSuccessCount} asli tersimpan di Google Drive)` : '';
          showToast(`${recordsToInsert.length} foto HD berhasil diunggah${driveNote}!`);
          setShowModal(false);
          fetchPhotos();
        }
      }
      setUploadProgress('');
      setUploading(false);
      return;
    }

    const urlVal = form.url.trim();
    if (!urlVal) {
      showToast('Pilih minimal 1 file foto atau masukkan URL gambar.');
      setUploading(false);
      return;
    }

    const { error } = await supabase.from('photos').insert([
      {
        uploaded_by: profile.id,
        date: form.date,
        title: form.title.trim() || 'Momen Pixora',
        location: locationVal,
        coords: coordsVal,
        category: form.category,
        tone: form.tone,
        camera: form.camera.trim() || defaultCamera,
        exif: form.exif.trim() || defaultExif,
        description: form.description.trim(),
        url: urlVal
      }
    ]);

    if (error) showToast('Gagal menambahkan foto: ' + error.message);
    else {
      showToast('Momen baru berhasil diabadikan!');
      setShowModal(false);
      fetchPhotos();
    }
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
    if (!confirm(`Hapus momen "${photo.title}"?`)) return;
    const { error } = await supabase.from('photos').delete().eq('id', photo.id);
    if (error) showToast('Tidak memiliki izin untuk menghapus foto ini.');
    else {
      setLightboxIndex(null);
      setSlideshow(false);
      setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
      showToast('Momen berhasil dihapus.');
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

  const bulkUpdate = async (updates: Partial<Photo>, successMsg: string) => {
    const ids = Array.from(selectedIds);
    if (!ids.length) return;
    const { error } = await supabase.from('photos').update(updates).in('id', ids);
    if (error) showToast('Beberapa foto gagal diperbarui (cek izin akses).');
    else {
      setPhotos((prev) => prev.map((p) => (selectedIds.has(p.id) ? { ...p, ...updates } : p)));
      showToast(successMsg);
      exitSelection();
    }
  };

  const bulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (!ids.length || !confirm(`Hapus ${ids.length} foto terpilih?`)) return;
    const { error } = await supabase.from('photos').delete().in('id', ids);
    if (error) showToast('Gagal menghapus beberapa foto (hanya pemilik/admin yang bisa menghapus).');
    else {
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
    if (!error) showToast(`"${target.title}" dipindahkan ke ${formatTanggalIndo(targetDate)}`);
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

  const activeLightboxPhoto = lightboxIndex !== null ? filteredPhotos[lightboxIndex] : null;

  const groupedDates = useMemo(() => {
    const groups: Record<string, Photo[]> = {};
    filteredPhotos.forEach((p) => {
      if (!groups[p.date]) groups[p.date] = [];
      groups[p.date].push(p);
    });
    return Object.entries(groups).sort(([a], [b]) => (sortOrder === 'desc' ? b.localeCompare(a) : a.localeCompare(b)));
  }, [filteredPhotos, sortOrder]);

  const hasActiveFilter = quickFilter !== 'all' || selectedAlbum !== 'Semua' || selectedLocation !== 'Semua' || searchQuery !== '';

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div
        className={`min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-[#FAF9F6] text-zinc-800 dark:bg-[#09090B] dark:text-zinc-100 transition-colors duration-300 ${
          isAnyPopupOpen ? 'overflow-hidden h-screen' : ''
        }`}
      >

        {toast && (
          <div className="fixed bottom-5 right-5 z-[95] px-4 py-3 rounded-2xl bg-zinc-900/95 text-white border border-zinc-700/80 shadow-2xl text-xs font-medium backdrop-blur-xl animate-modal">
            {toast}
          </div>
        )}

        {/* HEADER PIXORA FULL-WIDTH (FREEZE) */}
        <header className="shrink-0 sticky top-0 z-30 bg-[#FAF9F6]/95 dark:bg-[#09090B]/95 backdrop-blur-xl border-b border-zinc-200/80 dark:border-zinc-800/80 transition-colors">
          <div className="w-full px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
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
                onClick={toggleTheme}
                title={darkMode ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
                className="p-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-[#101013] text-zinc-700 dark:text-amber-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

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
                <span className="hidden sm:inline">Tambah Momen</span>
              </button>

              <button
                onClick={onLogout}
                title="Keluar Akun"
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-[#101013] text-zinc-600 dark:text-zinc-300 hover:text-rose-500 hover:border-rose-500/40 hover:bg-rose-500/10 text-xs font-semibold transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden md:inline">Keluar</span>
              </button>
            </div>
          </div>
        </header>

        {/* KONTEN UTAMA FULL-PAGE */}
        <main className="flex-1 w-full px-4 sm:px-6 py-4 lg:py-5 flex flex-col lg:flex-row gap-5 lg:gap-6 lg:overflow-hidden min-h-0">

          {/* SIDEBAR KALENDER (BEKU / FREEZE) */}
          <aside
            className={`w-full lg:w-[355px] xl:w-[375px] shrink-0 lg:h-full space-y-4 pb-2 ${
              isAnyPopupOpen ? 'overflow-hidden' : 'lg:overflow-y-auto no-scrollbar'
            }`}
          >
            <div className="bg-white/95 dark:bg-[#101013]/95 backdrop-blur-xl rounded-3xl border border-zinc-200/90 dark:border-zinc-800 p-4 sm:p-5 shadow-sm">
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

              <div className="flex items-center justify-between mb-3.5">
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

              <div className="grid grid-cols-7 gap-1.5 text-center mb-2 text-[10px] font-mono font-semibold uppercase text-zinc-400">
                <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span>
                <span className="text-rose-400">Sab</span><span className="text-rose-400">Min</span>
              </div>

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
                  <div>
                    <span className="block text-[9px] font-mono uppercase text-zinc-400 mb-1">Dari</span>
                    <IndoDateInput
                      value={rangeStart}
                      onChange={(val) => { setRangeStart(val); setQuickFilter(val || rangeEnd ? 'range' : 'all'); }}
                      placeholder="Pilih tanggal"
                      showIcon={false}
                      className="w-full px-2.5 py-2 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-[11px] font-medium"
                    />
                  </div>
                  <div>
                    <span className="block text-[9px] font-mono uppercase text-zinc-400 mb-1">Sampai</span>
                    <IndoDateInput
                      value={rangeEnd}
                      onChange={(val) => { setRangeEnd(val); setQuickFilter(rangeStart || val ? 'range' : 'all'); }}
                      placeholder="Pilih tanggal"
                      showIcon={false}
                      className="w-full px-2.5 py-2 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-[11px] font-medium"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white/95 dark:bg-[#101013]/95 backdrop-blur-xl rounded-3xl border border-zinc-200/90 dark:border-zinc-800 p-4 sm:p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <Flame className={`w-3.5 h-3.5 ${theme.text}`} /> Aktivitas {calYear}
                </span>
                <span className={`text-xs font-mono ${theme.text} font-semibold`}>
                  {monthCounts.reduce((a, b) => a + b, 0)} foto
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5 mb-3.5">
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

          {/* KANVAS GALERI KANAN */}
          <section className="flex-1 w-full min-w-0 flex flex-col lg:h-full lg:overflow-hidden gap-5">
            {/* BILAH KONTROL GALERI (BEKU / FREEZE) */}
            <div className="shrink-0 sticky top-16 lg:static z-20 bg-white dark:bg-[#101013] rounded-3xl border border-zinc-200/90 dark:border-zinc-800 p-4 sm:p-5 space-y-3.5 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="font-editorial font-bold text-2xl sm:text-[26px] text-zinc-900 dark:text-white leading-tight">
                      {quickFilter === 'date' && selectedDate
                        ? formatTanggalLengkap(selectedDate)
                        : quickFilter === 'today'
                        ? `Hari Ini (${formatTanggalIndo(todayStr)})`
                        : quickFilter === '7days'
                        ? 'Momen 7 Hari Terakhir'
                        : quickFilter === 'range'
                        ? `${rangeStart ? formatTanggalIndo(rangeStart) : 'Awal'} — ${rangeEnd ? formatTanggalIndo(rangeEnd) : 'Sekarang'}`
                        : quickFilter === 'month' && selectedMonth
                        ? `Arsip ${NAMA_BULAN[Number(selectedMonth.split('-')[1]) - 1]} ${selectedMonth.split('-')[0]}`
                        : selectedAlbum === 'Favorit'
                        ? 'Koleksi Momen Favorit'
                        : selectedAlbum !== 'Semua'
                        ? `Album ${selectedAlbum}`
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

                <div className="bg-zinc-100 dark:bg-[#09090B] p-1 rounded-xl flex items-center border border-zinc-200/70 dark:border-zinc-800 self-start sm:self-center">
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
                      <span className="hidden md:inline">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800/80">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari judul, album, lokasi, kamera..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 transition"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={selectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    className="flex-1 sm:flex-initial px-3 py-2 rounded-xl text-xs font-semibold bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer sm:max-w-[180px]"
                  >
                    <option value="Semua">Semua Lokasi ({uniqueLocations.length})</option>
                    {uniqueLocations.map((loc) => (
                      <option key={loc} value={loc}>{loc}</option>
                    ))}
                  </select>

                  <button
                    onClick={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer shrink-0"
                  >
                    <ArrowDownUp className={`w-3.5 h-3.5 ${theme.text}`} />
                    <span>{sortOrder === 'desc' ? 'Terbaru' : 'Terlama'}</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {filterAlbumPills.map((alb) => (
                    <button
                      key={alb}
                      onClick={() => setSelectedAlbum(alb)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                        selectedAlbum === alb
                          ? `${theme.bg} text-white shadow-sm`
                          : 'bg-zinc-100/90 dark:bg-[#09090B] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {alb}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => setShowAlbumManager(true)}
                    title="Kelola Album (Tambah, Ubah, Hapus)"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-100 dark:bg-[#09090B] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 transition cursor-pointer"
                  >
                    <Folder className={`w-3.5 h-3.5 ${theme.text}`} />
                    <span className="hidden sm:inline">Kelola Album</span>
                  </button>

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
            </div>

            {/* AREA SCROLL KHUSUS FOTO GALERI */}
            <div
              className={`flex-1 pr-0.5 pb-12 min-h-0 ${
                isAnyPopupOpen ? 'overflow-hidden' : 'lg:overflow-y-auto'
              }`}
            >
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
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5">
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
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5 animate-card">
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
                /* MODE CERITA YANG SUDAH DIRAPIKAN (PROPORSIONAL, FOTO UTUH + BLUR BACKDROP) */
                <div className="space-y-5 animate-card">
                  {filteredPhotos.map((photo, idx) => {
                    const isSelected = selectedIds.has(photo.id);
                    const editable = canModify(photo);
                    return (
                      <article
                        key={photo.id}
                        onClick={() => (selectionMode ? toggleSelect(photo.id) : setLightboxIndex(idx))}
                        className={`group bg-white dark:bg-[#101013] rounded-3xl border overflow-hidden flex flex-col md:flex-row md:h-[340px] xl:h-[360px] cursor-pointer shadow-sm hover:shadow-xl transition-all duration-300 ${
                          isSelected ? `ring-2 ${theme.ring} border-transparent` : 'border-zinc-200/90 dark:border-zinc-800'
                        }`}
                      >
                        {/* Area Foto Kiri: Utuh (object-contain) di atas latar blur lembut */}
                        <div className="relative md:w-[46%] xl:w-[44%] h-72 md:h-full overflow-hidden bg-zinc-950 shrink-0 flex items-center justify-center">
                          <img
                            src={photo.url}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-35"
                          />
                          <img
                            src={photo.url}
                            alt={photo.title}
                            loading="lazy"
                            className={`relative z-10 w-full h-full object-contain p-2 tone-${photo.tone} group-hover:scale-[1.03] transition duration-500`}
                          />

                          {/* Checkbox Seleksi Massal */}
                          <button
                            onClick={(e) => { e.stopPropagation(); toggleSelect(photo.id); }}
                            className={`absolute top-3 left-3 z-20 w-7 h-7 rounded-xl flex items-center justify-center transition cursor-pointer ${
                              selectionMode || isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                            } ${isSelected ? `${theme.bg} text-white shadow-md` : 'bg-black/55 hover:bg-black/80 text-white backdrop-blur-md'}`}
                          >
                            {isSelected ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                          </button>
                        </div>

                        {/* Panel Detail Kanan */}
                        <div className="flex-1 p-5 sm:p-7 flex flex-col justify-between min-w-0">
                          <div className="space-y-3 overflow-hidden">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className={`text-xs font-mono ${theme.text} font-semibold`}>
                                {formatTanggalLengkap(photo.date)}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                                {photo.category}
                              </span>
                            </div>

                            <div>
                              <h3 className="font-editorial font-bold text-2xl sm:text-[26px] leading-snug text-zinc-900 dark:text-white line-clamp-2">
                                {photo.title}
                              </h3>
                              <p className="text-xs text-zinc-500 flex items-center gap-1.5 mt-1">
                                <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                <span className="truncate">{photo.location}</span>
                              </p>
                            </div>

                            {photo.description ? (
                              <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed line-clamp-4">
                                {photo.description}
                              </p>
                            ) : (
                              <p className="text-xs italic text-zinc-400 dark:text-zinc-500 pt-1">
                                Belum ada cerita untuk momen ini. Klik foto untuk menambahkan catatan.
                              </p>
                            )}
                          </div>

                          <div className="pt-4 mt-4 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-3">
                            <div className="text-[11px] font-mono text-zinc-400 truncate">
                              {photo.camera} • {photo.exif}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                onClick={(e) => { e.stopPropagation(); updatePhotoField(photo, 'favorite', !photo.favorite); }}
                                title="Favorit"
                                className={`p-2 rounded-xl border transition cursor-pointer ${
                                  photo.favorite
                                    ? 'bg-rose-500 border-rose-500 text-white'
                                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-rose-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                                }`}
                              >
                                <Heart className={`w-3.5 h-3.5 ${photo.favorite ? 'fill-current' : ''}`} />
                              </button>
                              {editable && (
                                <button
                                  onClick={(e) => { e.stopPropagation(); openModal(photo); }}
                                  title="Edit Momen"
                                  className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </main>

        {/* MODAL KELOLA ALBUM (CRUD) */}
        {showAlbumManager && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-[#101013] rounded-3xl max-w-lg w-full border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-2xl animate-modal">
              <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Folder className={`w-5 h-5 ${theme.text}`} />
                  <div>
                    <h3 className="font-editorial font-bold text-xl leading-none">Kelola Album</h3>
                    <p className="text-[11px] text-zinc-500 mt-1">Tambah, ubah nama, atau hapus album galeri</p>
                  </div>
                </div>
                <button
                  onClick={() => { setShowAlbumManager(false); setEditingAlbumName(null); }}
                  className="p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-5">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (newAlbumInput.trim()) {
                      handleAddAlbum(newAlbumInput);
                      setNewAlbumInput('');
                    }
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={newAlbumInput}
                    onChange={(e) => setNewAlbumInput(e.target.value)}
                    placeholder="Ketik nama album baru..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none"
                  />
                  <button
                    type="submit"
                    className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold ${theme.bg} ${theme.hover} text-white shrink-0 cursor-pointer`}
                  >
                    <Plus className="w-4 h-4" /> Tambah
                  </button>
                </form>

                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {allAlbums.map((alb) => {
                    const count = albumPhotoCounts[alb] || 0;
                    const isEditing = editingAlbumName === alb;

                    return (
                      <div
                        key={alb}
                        className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200/80 dark:border-zinc-800"
                      >
                        {isEditing ? (
                          <div className="flex-1 flex items-center gap-2">
                            <input
                              type="text"
                              autoFocus
                              value={editingAlbumValue}
                              onChange={(e) => setEditingAlbumValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleRenameAlbum(alb, editingAlbumValue);
                                if (e.key === 'Escape') setEditingAlbumName(null);
                              }}
                              className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#141417] border border-zinc-300 dark:border-zinc-700 text-xs focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={savingAlbumAction}
                              onClick={() => handleRenameAlbum(alb, editingAlbumValue)}
                              className={`p-1.5 rounded-lg ${theme.bg} text-white cursor-pointer disabled:opacity-50`}
                              title="Simpan"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingAlbumName(null)}
                              className="p-1.5 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
                              title="Batal"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-zinc-900 dark:text-white truncate">{alb}</p>
                              <p className="text-[10px] font-mono text-zinc-400">{count} foto</p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={savingAlbumAction}
                                onClick={() => {
                                  setEditingAlbumName(alb);
                                  setEditingAlbumValue(alb);
                                }}
                                title="Ubah Nama Album"
                                className="p-2 rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={savingAlbumAction}
                                onClick={() => handleDeleteAlbum(alb)}
                                title="Hapus Album"
                                className="p-2 rounded-xl text-zinc-500 hover:text-rose-500 hover:bg-rose-500/15 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODAL PENGATURAN PIXORA */}
        {showSettings && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-[#101013] rounded-3xl max-w-lg w-full border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-2xl animate-modal">
              <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Settings className={`w-5 h-5 ${theme.text}`} />
                  <h3 className="font-editorial font-bold text-xl">Pengaturan Pixora</h3>
                </div>
                <button
                  onClick={() => setShowSettings(false)}
                  className="p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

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
                {settingsTab === 'appearance' && (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2.5">
                      Aksen Warna Studio
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {(['indigo', 'emerald', 'amber', 'rose'] as AccentKey[]).map((key) => (
                        <button
                          key={key}
                          onClick={() => changeAccent(key)}
                          className={`flex items-center justify-center gap-2 py-3 rounded-2xl border text-xs font-semibold transition cursor-pointer ${
                            accent === key ? `${ACCENTS[key].softBg} ${ACCENTS[key].text} ${ACCENTS[key].border}` : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                          }`}
                        >
                          <span className={`w-3.5 h-3.5 rounded-full ${ACCENTS[key].dot}`} />
                          <span>{ACCENTS[key].label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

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

            <div className="w-36">
              <AlbumDropdown
                value=""
                albums={allAlbums}
                placeholder="Pindah Album..."
                direction="up"
                theme={theme}
                compact
                onAddAlbum={handleAddAlbum}
                onChange={(val) => {
                  if (val) bulkUpdate({ category: val }, `Dipindah ke album ${val}`);
                }}
              />
            </div>

            <IndoDateInput
              value=""
              placeholder="Pindah Tanggal"
              onChange={(val) => {
                if (val) bulkUpdate({ date: val }, `Tanggal dipindah ke ${formatTanggalIndo(val)}`);
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-zinc-100"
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

        {/* MODAL UPLOAD MASSAL / EDIT FOTO */}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-[#101013] rounded-3xl max-w-xl w-full border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-2xl animate-modal">
              <div className="px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-editorial font-bold text-xl">
                    {editingPhoto ? 'Edit Detail Momen' : 'Abadikan Momen Baru'}
                  </h3>
                  {!editingPhoto && (
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Asli HD ke Google Drive • Versi WebP Full HD (ringan) ke Supabase
                    </p>
                  )}
                </div>
                <button onClick={() => setShowModal(false)} className="p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0 cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSavePhoto} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
                <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl cursor-pointer hover:border-zinc-500 transition">
                  <UploadCloud className={`w-6 h-6 ${theme.text} mb-1`} />
                  <span className="text-xs font-semibold text-center px-4">
                    {filesToUpload.length > 0
                      ? `${filesToUpload.length} foto dipilih — klik untuk menambah lagi`
                      : editingPhoto
                      ? 'Klik untuk ganti file foto'
                      : 'Klik untuk pilih satu atau banyak foto sekaligus'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple={!editingPhoto}
                    className="hidden"
                    onChange={(e) => handleFilesSelected(e.target.files)}
                  />
                </label>

                {previewUrls.length > 0 && (
                  <div className="space-y-1.5">
                    {filesToUpload.length > 1 && (
                      <div className="flex items-center justify-between text-[11px] text-zinc-500">
                        <span>Pratinjau Upload Massal ({filesToUpload.length} foto)</span>
                        <button
                          type="button"
                          onClick={() => { setFilesToUpload([]); setPreviewUrls([]); }}
                          className="text-rose-500 hover:underline cursor-pointer"
                        >
                          Hapus semua
                        </button>
                      </div>
                    )}
                    <div className={`grid gap-2 ${previewUrls.length === 1 ? 'grid-cols-1' : 'grid-cols-3 sm:grid-cols-4'}`}>
                      {previewUrls.map((src, idx) => (
                        <div key={idx} className={`relative rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 ${previewUrls.length === 1 ? 'h-36' : 'aspect-square'}`}>
                          <img src={src} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
                          {filesToUpload.length > 0 && (
                            <button
                              type="button"
                              onClick={() => removeSelectedFile(idx)}
                              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {filesToUpload.length === 0 && (
                  <input
                    type="url"
                    placeholder="Atau tempel URL gambar (opsional jika sudah pilih file)"
                    value={form.url}
                    onChange={(e) => {
                      setForm({ ...form, url: e.target.value });
                      setPreviewUrls(e.target.value ? [e.target.value] : []);
                    }}
                    className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs"
                  />
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tanggal *</label>
                    <IndoDateInput
                      required
                      value={form.date}
                      onChange={(val) => setForm({ ...form, date: val })}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Album</label>
                    <AlbumDropdown
                      value={form.category}
                      albums={allAlbums}
                      theme={theme}
                      onAddAlbum={handleAddAlbum}
                      onChange={(val) => setForm({ ...form, category: val })}
                    />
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
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {filesToUpload.length > 1 ? 'Judul Umum (Opsional)' : 'Judul Momen *'}
                    </label>
                    <input
                      type="text"
                      required={filesToUpload.length <= 1}
                      placeholder={
                        filesToUpload.length > 1
                          ? 'Kosongkan untuk pakai nama file'
                          : 'Judul Momen *'
                      }
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold">Lokasi Upload</label>
                      <button
                        type="button"
                        onClick={detectUploadLocation}
                        disabled={detectingLocation}
                        className={`inline-flex items-center gap-1 text-[10px] font-semibold ${theme.text} hover:underline cursor-pointer disabled:opacity-50`}
                      >
                        {detectingLocation ? (
                          <><Loader2 className="w-3 h-3 animate-spin" /> Mendeteksi...</>
                        ) : (
                          <><LocateFixed className="w-3 h-3" /> Deteksi Lokasi</>
                        )}
                      </button>
                    </div>
                    <input
                      type="text"
                      placeholder={detectingLocation ? 'Mendeteksi lokasi otomatis...' : 'Lokasi otomatis / ketik manual'}
                      value={form.location}
                      onChange={(e) => setForm({ ...form, location: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs"
                    />
                    {form.coords && (
                      <p className="text-[10px] font-mono text-zinc-400 mt-1">
                        Koordinat: {form.coords}
                      </p>
                    )}
                  </div>
                </div>

                <textarea
                  rows={3}
                  placeholder="Cerita di balik foto ini..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs"
                />

                <div className="flex items-center justify-between gap-2 pt-2">
                  <span className="text-xs font-mono text-zinc-400 truncate">{uploadProgress}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 rounded-xl text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={uploading}
                      className={`px-5 py-2.5 rounded-xl text-xs font-semibold ${theme.bg} ${theme.hover} text-white disabled:opacity-50 cursor-pointer`}
                    >
                      {uploading
                        ? 'Mengunggah...'
                        : filesToUpload.length > 1
                        ? `Upload ${filesToUpload.length} Foto`
                        : 'Simpan ke Pixora'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* LIGHTBOX STUDIO PRO */}
        {activeLightboxPhoto && lightboxIndex !== null && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/95 backdrop-blur-xl p-2 sm:p-5">
            <div className="relative w-full max-w-6xl bg-white dark:bg-[#101013] rounded-3xl overflow-hidden border border-zinc-800 flex flex-col lg:flex-row max-h-[95vh] animate-modal shadow-2xl">
              <div className="relative flex-1 bg-[#060608] flex flex-col justify-between min-h-[300px] lg:min-h-[600px] overflow-hidden select-none">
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
                    className="lg:hidden pointer-events-auto w-9 h-9 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center backdrop-blur-md border border-white/15 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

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

              <div className="w-full lg:w-[395px] flex flex-col justify-between border-t lg:border-t-0 lg:border-l border-zinc-200 dark:border-zinc-800 overflow-y-auto">
                <div>
                  <div className="hidden lg:flex items-center justify-between px-6 py-3.5 border-b border-zinc-200/80 dark:border-zinc-800">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                      Detail Momen
                    </span>
                    <button
                      onClick={() => { setLightboxIndex(null); setSlideshow(false); setLightboxZoom(false); }}
                      title="Tutup (Esc)"
                      className="p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-white transition cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <IndoDateInput
                        disabled={!canModify(activeLightboxPhoto)}
                        value={activeLightboxPhoto.date}
                        onChange={(val) => {
                          if (val) updatePhotoField(activeLightboxPhoto, 'date', val);
                        }}
                        className={`px-3 py-1 rounded-full ${theme.softBg} ${theme.text} text-xs font-semibold`}
                      />
                      <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[10px] font-mono font-semibold uppercase">
                        Album: {activeLightboxPhoto.category}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-editorial font-bold text-2xl leading-snug">{activeLightboxPhoto.title}</h3>
                      <p className="text-xs text-zinc-500 flex items-center gap-1.5 mt-1">
                        <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                        <span>{activeLightboxPhoto.location}</span>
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
                      {activeLightboxPhoto.coords && (
                        <div className="flex justify-between"><span className="text-zinc-400">Koordinat</span><span>{activeLightboxPhoto.coords}</span></div>
                      )}
                      {activeLightboxPhoto.drive_url && (
                        <div className="flex justify-between items-center pt-1 border-t border-zinc-200/60 dark:border-zinc-800">
                          <span className="text-zinc-400 flex items-center gap-1"><HardDrive className="w-3 h-3 text-emerald-500" /> Backup Asli</span>
                          <a href={activeLightboxPhoto.drive_url} target="_blank" rel="noreferrer" className="text-emerald-500 hover:underline font-semibold">
                            Google Drive ↗
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-6 py-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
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
                      href={activeLightboxPhoto.drive_url || activeLightboxPhoto.url}
                      download={`${activeLightboxPhoto.title}.jpg`}
                      target="_blank"
                      rel="noreferrer"
                      title={activeLightboxPhoto.drive_url ? 'Unduh Foto Asli HD (Google Drive)' : 'Unduh Foto'}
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
      className={`group bg-white dark:bg-[#101013] rounded-3xl border overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col ring-1 ring-inset ring-black/[0.03] dark:ring-white/[0.04] ${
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

        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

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
            <span className="px-2.5 py-1 rounded-xl bg-white/95 dark:bg-[#101013]/95 backdrop-blur-md text-zinc-800 dark:text-zinc-100 text-[10px] font-semibold shadow-sm">
              {formatTanggalIndo(photo.date)}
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