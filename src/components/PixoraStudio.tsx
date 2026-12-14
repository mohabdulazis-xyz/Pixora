'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { supabase, Photo, Profile } from '@/lib/supabase';
import {
  Plus, ShieldCheck, LogOut, Sun, Moon,
  Calendar, Search, ArrowDownUp, LayoutGrid, Columns3,
  CalendarRange, Heart, MapPin, Pencil, Trash2, X, ChevronLeft,
  ChevronRight, Play, Pause, ZoomIn, UploadCloud, Flame, RotateCcw,
  CheckSquare, Check, Download, CalendarSearch, CameraOff, Settings,
  Palette, User, ChevronDown, FolderPlus, LocateFixed, Loader2,
  HardDrive, Folder, RefreshCw, FileImage, Info
} from 'lucide-react';

interface PixoraStudioProps {
  profile: Profile;
  onOpenAdmin: () => void;
  onLogout: () => void;
}

type AccentKey = 'indigo' | 'emerald' | 'amber' | 'rose';
type ViewMode = 'masonry' | 'grid' | 'timeline' | 'hierarchy';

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
const INITIAL_ALBUMS: string[] = [];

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

const getCleanFileName = (fileName: string) =>
  fileName.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ').trim() || fileName;

const getPhotoFileName = (photo: Photo, driveFileNames: Record<string, string> = {}): string => {
  if (driveFileNames[photo.id]) {
    return driveFileNames[photo.id];
  }
  if (photo.camera && photo.camera !== 'Fujifilm X100VI' && photo.camera !== 'Pixora Studio') {
    return photo.camera;
  }
  return photo.title || 'foto';
};

function extractSupabaseStoragePath(publicUrl: string): string | null {
  const marker = '/storage/v1/object/public/gallery-photos/';
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(publicUrl.slice(idx + marker.length));
}

function extractDriveFileId(driveUrl: string): string | null {
  if (!driveUrl) return null;
  const matchPath = driveUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (matchPath?.[1]) return matchPath[1];
  const matchQuery = driveUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchQuery?.[1]) return matchQuery[1];
  return null;
}

async function deleteFilesFromGoogleDrive(driveUrls: string[]): Promise<void> {
  const fileIds = [...new Set(driveUrls.map(extractDriveFileId).filter((id): id is string => Boolean(id)))];
  if (fileIds.length === 0) return;

  try {
    const tokenRes = await fetch('/api/drive-token');
    const tokenData = await tokenRes.json();
    if (!tokenData.configured || !tokenData.accessToken) return;

    await Promise.all(
      fileIds.map(async (fileId) => {
        const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${tokenData.accessToken}` },
        });
        if (!res.ok) {
          await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${tokenData.accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ trashed: true }),
          });
        }
      })
    );
  } catch {
    // Abaikan jika Google Drive tidak terhubung
  }
}

async function deleteAlbumFolderFromGoogleDrive(albumName: string): Promise<void> {
  const cleanName = (albumName || '').trim();
  if (!cleanName) return;

  try {
    const tokenRes = await fetch('/api/drive-token');
    const tokenData = await tokenRes.json();
    if (!tokenData.configured || !tokenData.accessToken || !tokenData.folderId) return;

    const safeName = cleanName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const query = `name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder' and '${tokenData.folderId}' in parents and trashed = false`;
    const searchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id)`,
      {
        headers: { Authorization: `Bearer ${tokenData.accessToken}` },
      }
    );

    if (!searchRes.ok) return;
    const searchData = await searchRes.json();
    const folders: { id: string }[] = searchData.files || [];

    await Promise.all(
      folders.map(async (folder) => {
        const delRes = await fetch(`https://www.googleapis.com/drive/v3/files/${folder.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${tokenData.accessToken}` },
        });
        if (!delRes.ok) {
          await fetch(`https://www.googleapis.com/drive/v3/files/${folder.id}`, {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${tokenData.accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ trashed: true }),
          });
        }
      })
    );
  } catch {
    // Abaikan jika Google Drive tidak terhubung
  }
}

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

async function getOrCreateDriveAlbumFolder(
  albumName: string,
  accessToken: string,
  parentFolderId: string
): Promise<string> {
  const cleanName = (albumName || 'Album').trim();
  const safeName = cleanName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

  try {
    const query = `name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder' and '${parentFolderId}' in parents and trashed = false`;
    const searchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (searchRes.ok) {
      const searchData = await searchRes.json();
      if (searchData.files && searchData.files.length > 0) {
        return searchData.files[0].id;
      }
    }

    const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: cleanName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [parentFolderId],
      }),
    });

    if (createRes.ok) {
      const created = await createRes.json();
      if (created.id) return created.id;
    }
  } catch {
    // Fallback ke folder utama
  }

  return parentFolderId;
}

async function uploadOriginalToGoogleDrive(
  file: File,
  accessToken: string,
  targetFolderId: string
): Promise<{ url: string; name: string } | null> {
  try {
    const metadata = {
      name: file.name,
      parents: [targetFolderId],
    };

    const formData = new FormData();
    formData.append(
      'metadata',
      new Blob([JSON.stringify(metadata)], { type: 'application/json' })
    );
    formData.append('file', file);

    const uploadRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,webContentLink',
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

    const link = uploaded.webViewLink || uploaded.webContentLink || null;
    if (!link) return null;
    return { url: link, name: uploaded.name || file.name };
  } catch {
    return null;
  }
}

interface IndoDateInputProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  showIcon?: boolean;
  iconClass?: string;
}

function IndoDateInput({
  value,
  onChange,
  placeholder = 'Pilih tanggal',
  disabled = false,
  required = false,
  className = '',
  showIcon = true,
  iconClass = ''
}: IndoDateInputProps) {
  return (
    <div
      className={`relative flex items-center justify-between gap-2 select-none ${
        disabled ? 'opacity-75 cursor-default' : 'cursor-pointer'
      } ${className}`}
    >
      <span className={`truncate ${value ? '' : 'opacity-55'}`}>
        {value ? formatTanggalIndo(value) : placeholder}
      </span>
      {showIcon && <Calendar className={`w-3.5 h-3.5 shrink-0 ${iconClass}`} />}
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

interface AlbumDropdownProps {
  value: string;
  albums: string[];
  onChange: (val: string) => void;
  onAddAlbum: (name: string) => void;
  placeholder?: string;
  direction?: 'down' | 'up';
  theme: typeof ACCENTS['indigo'];
  compact?: boolean;
}

function AlbumDropdown({
  value,
  albums,
  onChange,
  onAddAlbum,
  placeholder = 'Pilih Album',
  direction = 'down',
  theme,
  compact = false
}: AlbumDropdownProps) {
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
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${theme.text} ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          className={`absolute left-0 z-[80] w-56 sm:w-64 rounded-2xl bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-700 shadow-2xl overflow-hidden text-zinc-800 dark:text-zinc-100 ${
            direction === 'up' ? 'bottom-full mb-2' : 'top-full mt-1.5'
          }`}
        >
          <div className="p-2 border-b border-zinc-100 dark:border-zinc-800">
            <div className="relative">
              <Search className={`w-3.5 h-3.5 ${theme.text} absolute left-2.5 top-1/2 -translate-y-1/2`} />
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
                    ? `${theme.bg} text-white font-semibold`
                    : 'hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                <span className="truncate">{alb}</span>
                {value === alb && <Check className="w-3.5 h-3.5 shrink-0 text-white" />}
              </button>
            ))}

            {trimmedQuery && !exactExists && (
              <button
                type="button"
                onClick={() => handleCreate(trimmedQuery)}
                className="w-full flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold bg-zinc-100 dark:bg-[#09090B] hover:bg-zinc-200 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                <FolderPlus className={`w-3.5 h-3.5 shrink-0 ${theme.text}`} />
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
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-100 dark:bg-[#09090B] hover:bg-zinc-200 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 shrink-0 transition cursor-pointer"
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
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition cursor-pointer"
              >
                <Plus className={`w-3.5 h-3.5 ${theme.text}`} />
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
  const [driveFileNames, setDriveFileNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [syncingDrive, setSyncingDrive] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(true);
  const [accent, setAccent] = useState<AccentKey>('indigo');

  const [showMobileCalendar, setShowMobileCalendar] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const touchStartX = useRef<number | null>(null);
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
  const [showCarouselInfo, setShowCarouselInfo] = useState(false);
  const [slideshow, setSlideshow] = useState(false);
  const [inlineSaved, setInlineSaved] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3600);
  };

  const theme = ACCENTS[accent];

  const neutralBtnClass =
    'flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-100 dark:bg-[#09090B] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 transition cursor-pointer';

  const neutralHeaderBtnClass =
    'rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-[#101013] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer';

  const isAnyPopupOpen = showModal || showSettings || showAddAlbumModal || carouselIndex !== null;

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  const cycleCarouselZoom = () => {
    setCarouselZoom((prev) => (prev >= 4 ? 1 : prev + 1));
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
    const savedAlbums = localStorage.getItem('pixora_albums_v3');

    if (savedAccent && ACCENTS[savedAccent]) setAccent(savedAccent);
    if (savedTheme === 'light') setDarkMode(false);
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

  const persistAlbums = (next: string[]) => {
    const cleaned = next.filter((a) => a.toLowerCase() !== 'umum' && a.toLowerCase() !== 'publik');
    setAlbumList(cleaned);
    localStorage.setItem('pixora_albums_v3', JSON.stringify(cleaned));
  };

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
    const next = !darkMode;
    setDarkMode(next);
    localStorage.setItem('pixora_theme', next ? 'dark' : 'light');
  };

  const changeAccent = (key: AccentKey) => {
    setAccent(key);
    localStorage.setItem('pixora_accent', key);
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

  const syncDeletedDrivePhotos = async (currentPhotos: Photo[], showFeedback = false) => {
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
      const res = await fetch('/api/drive-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
  };

  const fetchPhotos = async (runDriveSync = false) => {
    setLoading(true);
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
  };

  useEffect(() => {
    fetchPhotos(true);
  }, []);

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
  }, []);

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
          const hay = `${p.title} ${p.location} ${p.description} ${getPhotoFileName(p, driveFileNames)} ${p.category}`.toLowerCase();
          if (!hay.includes(searchQuery.toLowerCase())) return false;
        }
        return true;
      })
      .sort((a, b) => (sortOrder === 'desc' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  }, [photos, driveFileNames, quickFilter, todayStr, sevenDaysAgoStr, selectedDate, selectedMonth, rangeStart, rangeEnd, selectedAlbum, selectedLocation, searchQuery, sortOrder]);

  useEffect(() => {
    if (!slideshow || carouselIndex === null || filteredPhotos.length <= 1) return;
    const timer = setInterval(() => {
      setCarouselIndex((prev) => (prev === null ? null : (prev + 1) % filteredPhotos.length));
    }, 3500);
    return () => clearInterval(timer);
  }, [slideshow, carouselIndex, filteredPhotos.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (carouselIndex === null) return;
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';

      if (e.key === 'Escape') {
        setCarouselIndex(null);
        setSlideshow(false);
        setCarouselZoom(1);
        setShowCarouselInfo(false);
      } else if (!isTyping && filteredPhotos.length > 1) {
        if (e.key === 'ArrowLeft') {
          setCarouselIndex((prev) => (prev === null ? null : (prev - 1 + filteredPhotos.length) % filteredPhotos.length));
          setCarouselZoom(1);
        } else if (e.key === 'ArrowRight') {
          setCarouselIndex((prev) => (prev === null ? null : (prev + 1) % filteredPhotos.length));
          setCarouselZoom(1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [carouselIndex, filteredPhotos.length]);

  const handleCarouselTouchStart = (e: React.TouchEvent) => {
    if (carouselZoom > 1) return;
    touchStartX.current = e.touches[0].clientX;
  };

  const handleCarouselTouchEnd = (e: React.TouchEvent) => {
    if (carouselZoom > 1 || touchStartX.current === null || carouselIndex === null || filteredPhotos.length <= 1) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 45) {
      if (diff > 0) {
        setCarouselIndex((carouselIndex + 1) % filteredPhotos.length);
      } else {
        setCarouselIndex((carouselIndex - 1 + filteredPhotos.length) % filteredPhotos.length);
      }
      setCarouselZoom(1);
    }
    touchStartX.current = null;
  };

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
        camera: getPhotoFileName(photo, driveFileNames),
        exif: photo.exif || '',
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
        category:
          prefillAlbum ||
          (selectedAlbum !== 'Semua' && selectedAlbum !== 'Favorit'
            ? selectedAlbum
            : (allAlbums[0] || '')),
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
      setPreviewUrls([URL.createObjectURL(arr[0])]);
    } else {
      setFilesToUpload((prev) => [...prev, ...arr]);
      setFileTitles((prev) => [...prev, ...arr.map(() => '')]);
      setPreviewUrls((prev) => [...prev, ...arr.map((f) => URL.createObjectURL(f))]);
    }
  };

  const removeSelectedFile = (index: number) => {
    setFilesToUpload((prev) => prev.filter((_, i) => i !== index));
    setFileTitles((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const updateIndividualTitle = (index: number, val: string) => {
    setFileTitles((prev) => {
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

    let driveConfig: { accessToken: string; folderId: string } | null = null;
    if (filesToUpload.length > 0) {
      try {
        const tokenRes = await fetch('/api/drive-token');
        const tokenData = await tokenRes.json();
        if (tokenData.configured && tokenData.accessToken && tokenData.folderId) {
          setUploadProgress(`Menyiapkan folder album "${albumVal}" di Google Drive...`);
          const albumFolderId = await getOrCreateDriveAlbumFolder(
            albumVal,
            tokenData.accessToken,
            tokenData.folderId
          );
          driveConfig = { accessToken: tokenData.accessToken, folderId: albumFolderId };
        }
      } catch {
        // Lanjutkan upload ke Supabase meskipun Drive belum aktif
      }
    }

    if (editingPhoto) {
      let finalUrl = form.url.trim();
      let finalDriveUrl = editingPhoto.drive_url || null;
      let finalFileName = getPhotoFileName(editingPhoto, driveFileNames);

      if (filesToUpload.length > 0) {
        const file = filesToUpload[0];
        finalFileName = file.name;
        if (driveConfig) {
          setUploadProgress(`Menyimpan foto asli ke folder "${albumVal}" di Google Drive...`);
          const driveRes = await uploadOriginalToGoogleDrive(file, driveConfig.accessToken, driveConfig.folderId);
          if (driveRes) {
            finalDriveUrl = driveRes.url;
            finalFileName = driveRes.name;
          }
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
        title: form.title.trim() || getCleanFileName(finalFileName),
        location: locationVal,
        coords: coordsVal,
        category: albumVal,
        tone: form.tone,
        camera: finalFileName,
        exif: '',
        description: form.description.trim(),
        url: finalUrl,
        drive_url: finalDriveUrl
      };

      const { error } = await supabase.from('photos').update(payload).eq('id', editingPhoto.id);
      if (error) showToast('Gagal menyimpan perubahan: ' + error.message);
      else {
        showToast('Perubahan momen berhasil disimpan!');
        setShowModal(false);
        fetchPhotos(false);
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
        let driveFileName = file.name;

        if (driveConfig) {
          setUploadProgress(`[${i + 1}/${filesToUpload.length}] Backup asli ke folder "${albumVal}"...`);
          const driveRes = await uploadOriginalToGoogleDrive(file, driveConfig.accessToken, driveConfig.folderId);
          if (driveRes) {
            driveLink = driveRes.url;
            driveFileName = driveRes.name;
            driveSuccessCount++;
          }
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
        const cleanFileName = getCleanFileName(file.name);
        const perPhotoTitle = (fileTitles[i] || '').trim();
        const generalTitle = form.title.trim();

        const finalTitle =
          perPhotoTitle ||
          (generalTitle
            ? filesToUpload.length > 1
              ? `${generalTitle} (${i + 1})`
              : generalTitle
            : cleanFileName);

        recordsToInsert.push({
          uploaded_by: profile.id,
          date: form.date,
          title: finalTitle,
          location: locationVal,
          coords: coordsVal,
          category: albumVal,
          tone: form.tone,
          camera: driveFileName,
          exif: '',
          description: form.description.trim(),
          url: pub.publicUrl,
          drive_url: driveLink
        });
      }

      if (recordsToInsert.length > 0) {
        const { error } = await supabase.from('photos').insert(recordsToInsert);
        if (error) showToast('Gagal menyimpan ke database: ' + error.message);
        else {
          const driveNote =
            driveSuccessCount > 0
              ? ` (${driveSuccessCount} asli tersimpan di folder "${albumVal}" Google Drive)`
              : '';
          showToast(`${recordsToInsert.length} foto HD berhasil diunggah${driveNote}!`);
          setShowModal(false);
          fetchPhotos(false);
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

    const urlFileName = decodeURIComponent(urlVal.split('?')[0].split('/').pop() || 'momen.jpg');

    const { error } = await supabase.from('photos').insert([
      {
        uploaded_by: profile.id,
        date: form.date,
        title: form.title.trim() || getCleanFileName(urlFileName),
        location: locationVal,
        coords: coordsVal,
        category: albumVal,
        tone: form.tone,
        camera: urlFileName,
        exif: '',
        description: form.description.trim(),
        url: urlVal
      }
    ]);

    if (error) showToast('Gagal menambahkan foto: ' + error.message);
    else {
      showToast('Momen baru berhasil diabadikan!');
      setShowModal(false);
      fetchPhotos(false);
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
    if (!confirm(`Hapus momen "${photo.title}"? File aslinya di Google Drive juga akan ikut dihapus.`)) return;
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
      setSlideshow(false);
      setCarouselZoom(1);
      setShowCarouselInfo(false);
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

  const activeCarouselPhoto = carouselIndex !== null ? filteredPhotos[carouselIndex] : null;
  const prevCarouselPhoto =
    carouselIndex !== null && filteredPhotos.length > 1
      ? filteredPhotos[(carouselIndex - 1 + filteredPhotos.length) % filteredPhotos.length]
      : null;
  const nextCarouselPhoto =
    carouselIndex !== null && filteredPhotos.length > 1
      ? filteredPhotos[(carouselIndex + 1) % filteredPhotos.length]
      : null;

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

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div
        className={`min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden flex flex-col bg-[#FAF9F6] text-zinc-800 dark:bg-[#09090B] dark:text-zinc-100 ${
          isAnyPopupOpen ? 'overflow-hidden h-[100dvh]' : ''
        }`}
      >

        {toast && (
          <div className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-[95] px-4 py-3 rounded-2xl bg-zinc-900 text-white border border-zinc-700/80 shadow-2xl text-xs font-medium text-center sm:text-left animate-modal">
            {toast}
          </div>
        )}

        {/* HEADER PIXORA */}
        <header className="shrink-0 sticky top-0 z-30 bg-[#FAF9F6]/95 dark:bg-[#09090B]/95 backdrop-blur-xl border-b border-zinc-200/80 dark:border-zinc-800/80 pt-[env(safe-area-inset-top)]">
          <div className="w-full px-[max(0.75rem,env(safe-area-inset-left))] sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl overflow-hidden shadow-md shrink-0">
                <img src="/icon.jpg" alt="Pixora" className="w-full h-full object-cover" />
              </div>
              <div className="min-w-0">
                <h1 className="font-editorial font-bold text-lg sm:text-2xl leading-none tracking-tight text-zinc-900 dark:text-white truncate">
                  Pixora
                </h1>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 hidden sm:block mt-0.5 truncate">
                  Galeri Bersama • {displayName || profile.email}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {profile.role === 'admin' && (
                <button
                  onClick={onOpenAdmin}
                  title="Panel Admin"
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-semibold ${neutralHeaderBtnClass}`}
                >
                  <ShieldCheck className={`w-4 h-4 ${theme.text}`} />
                  <span className="hidden sm:inline">Admin</span>
                </button>
              )}

              <button
                onClick={toggleTheme}
                title={darkMode ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
                className={`p-2 sm:p-2.5 ${neutralHeaderBtnClass}`}
              >
                {darkMode ? (
                  <Sun className={`w-4 h-4 ${theme.text}`} />
                ) : (
                  <Moon className={`w-4 h-4 ${theme.text}`} />
                )}
              </button>

              <button
                onClick={() => setShowSettings(true)}
                title="Pengaturan Pixora"
                className={`hidden lg:flex p-2.5 rounded-xl border transition cursor-pointer ${
                  showSettings
                    ? `${theme.bg} text-white border-transparent`
                    : `border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-[#101013] ${theme.text} hover:bg-zinc-100 dark:hover:bg-zinc-800`
                }`}
              >
                <Settings className="w-4 h-4" />
              </button>

              <button
                onClick={onLogout}
                title="Keluar Akun"
                className={`flex items-center gap-1.5 p-2 sm:px-3 sm:py-2.5 text-xs font-semibold ${neutralHeaderBtnClass}`}
              >
                <LogOut className={`w-4 h-4 ${theme.text}`} />
                <span className="hidden md:inline">Keluar</span>
              </button>
            </div>
          </div>
        </header>

        {/* KONTEN UTAMA FULL-PAGE */}
        <main className="flex-1 w-full px-[max(0.75rem,env(safe-area-inset-left))] sm:px-6 py-3 sm:py-4 lg:py-5 flex flex-col lg:flex-row gap-4 sm:gap-5 lg:gap-6 lg:overflow-hidden min-h-0">

          {/* SIDEBAR KALENDER */}
          <aside
            className={`${
              showMobileCalendar ? 'block' : 'hidden'
            } lg:block w-full lg:w-[355px] xl:w-[375px] shrink-0 lg:h-full space-y-4 pb-2 overscroll-contain ${
              isAnyPopupOpen ? 'overflow-hidden' : 'lg:overflow-y-auto no-scrollbar'
            }`}
          >
            <div className="bg-white dark:bg-[#101013] rounded-3xl border border-zinc-200/90 dark:border-zinc-800 p-4 sm:p-5 shadow-sm">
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
                      setShowMobileCalendar(false);
                    }}
                    className={`py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                      quickFilter === key
                        ? `${theme.bg} text-white shadow-sm`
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
                    className={`p-1.5 rounded-xl ${theme.text} hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (calMonth === 11) { setCalMonth(0); setCalYear(calYear + 1); }
                      else setCalMonth(calMonth + 1);
                    }}
                    className={`p-1.5 rounded-xl ${theme.text} hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer`}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center mb-2 text-[10px] font-mono font-semibold uppercase text-zinc-400">
                <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span>
                <span className={theme.text}>Sab</span><span className={theme.text}>Min</span>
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
                      onClick={() => handleSelectCalendarDate(dateStr)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const pid = e.dataTransfer.getData('text/plain');
                        if (pid) handleDropToDate(pid, dateStr);
                      }}
                      className={`group relative aspect-square rounded-2xl overflow-hidden flex flex-col items-center justify-center text-xs font-mono transition-transform duration-200 cursor-pointer ${
                        isSelected
                          ? `${dayPhotos.length === 0 ? `${theme.bg} text-white` : ''} ring-2 ${theme.ring} scale-105 shadow-md z-10 font-bold`
                          : isToday
                          ? `ring-2 ${theme.ring} font-bold`
                          : ''
                      } ${
                        dayPhotos.length > 0
                          ? 'text-white font-bold shadow-sm'
                          : isSelected
                          ? ''
                          : 'hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {dayPhotos.length > 0 && (
                        <>
                          <img src={dayPhotos[0].url} alt="" decoding="async" className="absolute inset-0 w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/45 group-hover:bg-black/30 transition-colors" />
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
                      className={`text-[10px] ${theme.text} hover:underline cursor-pointer`}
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

            <div className="bg-white dark:bg-[#101013] rounded-3xl border border-zinc-200/90 dark:border-zinc-800 p-4 sm:p-5 shadow-sm">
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
                        else { setQuickFilter('month'); setSelectedMonth(ym); setSelectedDate(null); setShowMobileCalendar(false); }
                      }}
                      className={`py-2 rounded-xl text-center border text-[10px] transition cursor-pointer ${
                        isSel
                          ? `${theme.bg} text-white border-transparent shadow-sm scale-105`
                          : count >= 1
                          ? `bg-zinc-100 dark:bg-[#09090B] text-zinc-700 dark:text-zinc-200 ${theme.border} hover:bg-zinc-200/70 dark:hover:bg-zinc-800`
                          : 'bg-zinc-100 dark:bg-[#09090B] text-zinc-400 border-transparent hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <div className="font-bold">{label}</div>
                      <div className={`font-mono mt-0.5 ${isSel ? 'text-white/90' : count >= 1 ? theme.text : 'opacity-70'}`}>
                        {count || '·'}
                      </div>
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
                  <p className={`font-mono font-bold text-base ${theme.text}`}>{stats.favs}</p>
                  <p className="text-[10px] text-zinc-500">Favorit</p>
                </div>
              </div>
            </div>
          </aside>

          {/* KANVAS GALERI KANAN */}
          <section className="flex-1 w-full min-w-0 flex flex-col lg:h-full lg:overflow-hidden gap-4 sm:gap-5">
            {/* BILAH KONTROL GALERI */}
            <div className="shrink-0 bg-white dark:bg-[#101013] rounded-2xl sm:rounded-3xl border border-zinc-200/90 dark:border-zinc-800 p-3.5 sm:p-5 space-y-3 sm:space-y-3.5 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                <div>
                  <h2 className="font-editorial font-bold text-xl sm:text-[26px] text-zinc-900 dark:text-white leading-tight">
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
                      ? 'Album Favorit'
                      : selectedAlbum !== 'Semua'
                      ? `Album ${selectedAlbum}`
                      : 'Semua Momen Bersama'}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 hidden sm:block">
                    {viewMode === 'masonry'
                      ? 'Masonry View — rasio asli foto tersusun dinamis tanpa terpotong.'
                      : viewMode === 'grid'
                      ? 'Uniform Grid — kotak seragam dengan tampilan foto penuh tanpa terpotong.'
                      : viewMode === 'timeline'
                      ? 'Timeline View — jurnal kronologis berurutan dengan tampilan foto utuh.'
                      : 'Album Hierarchy — struktur folder album yang dapat dibuka dan ditutup.'}
                  </p>
                </div>

                <div className="bg-zinc-100 dark:bg-[#09090B] p-1 rounded-xl flex items-center justify-between sm:justify-start border border-zinc-200/70 dark:border-zinc-800 w-full sm:w-auto">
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
                        className={`flex-1 sm:flex-initial flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition cursor-pointer ${
                          active
                            ? `${theme.bg} text-white shadow-sm`
                            : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : theme.text}`} />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2.5 sm:pt-3 border-t border-zinc-100 dark:border-zinc-800/80">
                <div className="relative flex-1">
                  <Search className={`w-3.5 h-3.5 ${theme.text} absolute left-3.5 top-1/2 -translate-y-1/2`} />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari judul, album, lokasi, nama file..."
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
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer shrink-0"
                  >
                    <ArrowDownUp className={`w-3.5 h-3.5 ${theme.text}`} />
                    <span>{sortOrder === 'desc' ? 'Terbaru' : 'Terlama'}</span>
                  </button>
                </div>
              </div>

              {/* Pill Filter Album + Tombol Pilih + Tambah Album + Reset */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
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
                    onClick={() => (selectionMode ? exitSelection() : setSelectionMode(true))}
                    title="Pilih Foto (1 atau Massal)"
                    className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      selectionMode
                        ? `${theme.bg} text-white border-transparent shadow-sm`
                        : 'bg-zinc-100 dark:bg-[#09090B] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-800 border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    <CheckSquare className={`w-3.5 h-3.5 ${selectionMode ? 'text-white' : theme.text}`} />
                    <span>Pilih</span>
                  </button>

                  <button
                    onClick={() => { setQuickAlbumName(''); setShowAddAlbumModal(true); }}
                    title="Tambah Album Baru"
                    className={`flex-1 sm:flex-initial justify-center ${neutralBtnClass}`}
                  >
                    <FolderPlus className={`w-3.5 h-3.5 ${theme.text}`} />
                    <span>Tambah Album</span>
                  </button>

                  {hasActiveFilter && (
                    <button
                      onClick={resetAllFilters}
                      className={`${neutralBtnClass} shrink-0`}
                    >
                      <RotateCcw className={`w-3.5 h-3.5 ${theme.text}`} />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* AREA SCROLL KHUSUS FOTO GALERI */}
            <div
              className={`flex-1 pr-0 sm:pr-1 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-12 min-h-0 overscroll-contain transform-gpu ${
                isAnyPopupOpen ? 'overflow-hidden' : 'lg:overflow-y-auto'
              }`}
            >
              {loading ? (
                <div className="text-center py-24 text-sm text-zinc-400">Memuat galeri dari cloud...</div>
              ) : filteredPhotos.length === 0 ? (
                <div className="bg-white dark:bg-[#101013] rounded-3xl border border-zinc-200/80 dark:border-zinc-800 p-8 sm:p-12 text-center shadow-sm">
                  <div className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-zinc-100 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 ${theme.text} flex items-center justify-center mx-auto mb-4`}>
                    <CameraOff className="w-7 h-7 sm:w-8 sm:h-8" />
                  </div>
                  <h3 className="font-editorial font-bold text-lg sm:text-xl text-zinc-900 dark:text-white">
                    Tidak Ada Momen Ditemukan
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto mt-2">
                    Belum ada foto pada tanggal atau filter ini. Kamu bisa langsung mengunggah momen baru di sini.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                    {hasActiveFilter && (
                      <button
                        onClick={resetAllFilters}
                        className={`${neutralBtnClass} px-4 py-2`}
                      >
                        <RotateCcw className={`w-3.5 h-3.5 ${theme.text}`} />
                        <span>Reset Filter</span>
                      </button>
                    )}
                    <button
                      onClick={() => openModal(null)}
                      className={`${neutralBtnClass} px-4 py-2`}
                    >
                      <Plus className={`w-3.5 h-3.5 ${theme.text}`} />
                      <span>Tambah Momen</span>
                    </button>
                  </div>
                </div>
              ) : viewMode === 'masonry' ? (
                /* 1. MASONRY VIEW */
                <div className="columns-2 sm:columns-2 xl:columns-3 2xl:columns-4 gap-2.5 sm:gap-5">
                  {filteredPhotos.map((photo, idx) => (
                    <div key={photo.id} className="break-inside-avoid mb-2.5 sm:mb-5">
                      <PhotoCard
                        photo={photo}
                        fileName={getPhotoFileName(photo, driveFileNames)}
                        theme={theme}
                        showDate
                        isMasonry
                        photoFirstMobile
                        selectionMode={selectionMode}
                        isSelected={selectedIds.has(photo.id)}
                        canEdit={canModify(photo)}
                        onSelect={() => toggleSelect(photo.id)}
                        onOpen={() => {
                          if (selectionMode) toggleSelect(photo.id);
                          else { setCarouselZoom(1); setShowCarouselInfo(false); setCarouselIndex(idx); }
                        }}
                        onEdit={() => openModal(photo)}
                        onToggleFav={() => updatePhotoField(photo, 'favorite', !photo.favorite)}
                      />
                    </div>
                  ))}
                </div>
              ) : viewMode === 'grid' ? (
                /* 2. UNIFORM GRID VIEW */
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2.5 sm:gap-4">
                  {filteredPhotos.map((photo, idx) => (
                    <PhotoCard
                      key={photo.id}
                      photo={photo}
                      fileName={getPhotoFileName(photo, driveFileNames)}
                      theme={theme}
                      showDate
                      isUniform
                      fullPhoto
                      photoFirstMobile
                      selectionMode={selectionMode}
                      isSelected={selectedIds.has(photo.id)}
                      canEdit={canModify(photo)}
                      onSelect={() => toggleSelect(photo.id)}
                      onOpen={() => {
                        if (selectionMode) toggleSelect(photo.id);
                        else { setCarouselZoom(1); setShowCarouselInfo(false); setCarouselIndex(idx); }
                      }}
                      onEdit={() => openModal(photo)}
                      onToggleFav={() => updatePhotoField(photo, 'favorite', !photo.favorite)}
                    />
                  ))}
                </div>
              ) : viewMode === 'timeline' ? (
                /* 3. TIMELINE VIEW (JURNAL KRONOLOGIS EDITORIAL) */
                <div className="relative pl-6 sm:pl-10 space-y-8 sm:space-y-10 before:content-[''] before:absolute before:left-[11px] sm:before:left-[19px] before:top-4 before:bottom-4 before:w-[2px] before:bg-zinc-200 dark:before:bg-zinc-800">
                  {groupedDates.map(([dateStr, items]) => {
                    const locs = [...new Set(items.map((i) => i.location).filter(Boolean))].join(' • ');
                    const parts = dateStr.split('-').map(Number);
                    const dayNum = parts[2] || '';
                    const monthShort = parts[1] ? BULAN_SINGKAT[parts[1] - 1] : '';
                    const isSingle = items.length === 1;

                    return (
                      <div key={dateStr} className="relative space-y-3.5 sm:space-y-4">
                        {/* Node Tanggal di Garis Waktu */}
                        <div className={`absolute -left-6 sm:-left-10 top-1 w-6 h-6 sm:w-10 sm:h-10 rounded-full bg-white dark:bg-[#101013] border-2 ${theme.border} ring-4 ring-[#FAF9F6] dark:ring-[#09090B] flex flex-col items-center justify-center shadow-sm`}>
                          <span className={`font-mono font-bold text-[10px] sm:text-xs leading-none ${theme.text}`}>{dayNum}</span>
                          <span className="hidden sm:block text-[8px] font-mono uppercase text-zinc-400 leading-none mt-0.5">{monthShort}</span>
                        </div>

                        {/* Header Milestone Tanggal */}
                        <div className="bg-white dark:bg-[#101013] rounded-2xl border border-zinc-200/80 dark:border-zinc-800 px-3.5 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-sm">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-editorial font-bold text-base sm:text-lg text-zinc-900 dark:text-white">
                                {formatTanggalLengkap(dateStr)}
                              </h3>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold ${theme.softBg} ${theme.text}`}>
                                {items.length} foto
                              </span>
                            </div>
                            <p className="text-[11px] text-zinc-500 flex items-center gap-1 mt-0.5 truncate">
                              <MapPin className={`w-3 h-3 ${theme.text} shrink-0`} />
                              <span className="truncate">{locs}</span>
                            </p>
                          </div>

                          <button
                            onClick={() => openModal(null, dateStr)}
                            className={`self-start sm:self-center ${neutralBtnClass}`}
                          >
                            <Plus className={`w-3.5 h-3.5 ${theme.text}`} />
                            <span>Tambah Momen</span>
                          </button>
                        </div>

                        {/* Konten Foto pada Tanggal Tersebut */}
                        {isSingle ? (
                          /* Kartu Cerita Horizontal jika 1 foto di tanggal tersebut */
                          (() => {
                            const photo = items[0];
                            const isSelected = selectedIds.has(photo.id);
                            const editable = canModify(photo);
                            const fileName = getPhotoFileName(photo, driveFileNames);
                            return (
                              <article
                                draggable
                                onDragStart={(e) => e.dataTransfer.setData('text/plain', photo.id)}
                                onClick={() => {
                                  if (selectionMode) toggleSelect(photo.id);
                                  else {
                                    setCarouselZoom(1);
                                    setShowCarouselInfo(false);
                                    setCarouselIndex(filteredPhotos.findIndex((p) => p.id === photo.id));
                                  }
                                }}
                                className={`group bg-white dark:bg-[#101013] rounded-2xl sm:rounded-3xl border overflow-hidden flex flex-col md:flex-row cursor-pointer shadow-sm hover:shadow-xl transition-all duration-200 ${
                                  isSelected ? `ring-2 ${theme.ring} border-transparent` : 'border-zinc-200/90 dark:border-zinc-800'
                                }`}
                              >
                                <div className="relative md:w-[46%] shrink-0 bg-zinc-100 dark:bg-zinc-950 flex items-center justify-center overflow-hidden">
                                  <img
                                    src={photo.url}
                                    alt={photo.title}
                                    loading="lazy"
                                    decoding="async"
                                    className={`w-full h-auto max-h-[380px] sm:max-h-[440px] object-contain block tone-${photo.tone} group-hover:scale-[1.02] transition-transform duration-500`}
                                  />
                                  <button
                                    onClick={(e) => { e.stopPropagation(); toggleSelect(photo.id); }}
                                    className={`absolute top-3 left-3 z-10 w-7 h-7 rounded-xl flex items-center justify-center transition-opacity cursor-pointer ${
                                      selectionMode || isSelected ? 'opacity-100' : 'opacity-80 sm:opacity-0 sm:group-hover:opacity-100'
                                    } ${isSelected ? `${theme.bg} text-white shadow-md` : 'bg-black/65 hover:bg-black/85 text-white'}`}
                                  >
                                    {isSelected ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                                  </button>
                                </div>

                                <div className="flex-1 p-4 sm:p-6 flex flex-col justify-between min-w-0">
                                  <div className="space-y-2.5">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                                        {photo.category || 'Album'}
                                      </span>
                                      <div className="flex items-center gap-1.5">
                                        <button
                                          onClick={(e) => { e.stopPropagation(); updatePhotoField(photo, 'favorite', !photo.favorite); }}
                                          title="Favorit"
                                          className={`p-1.5 rounded-xl border transition cursor-pointer ${
                                            photo.favorite
                                              ? `${theme.bg} border-transparent text-white`
                                              : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                                          }`}
                                        >
                                          <Heart className={`w-3.5 h-3.5 ${photo.favorite ? 'fill-current text-white' : theme.text}`} />
                                        </button>
                                        {editable && (
                                          <button
                                            onClick={(e) => { e.stopPropagation(); openModal(photo); }}
                                            title="Edit Momen"
                                            className="p-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                                          >
                                            <Pencil className={`w-3.5 h-3.5 ${theme.text}`} />
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    <h4 className="font-editorial font-bold text-lg sm:text-2xl text-zinc-900 dark:text-white leading-snug">
                                      {photo.title}
                                    </h4>

                                    {photo.description ? (
                                      <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                                        {photo.description}
                                      </p>
                                    ) : (
                                      <p className="text-xs italic text-zinc-400">
                                        Klik foto untuk melihat detail atau menambahkan cerita momen.
                                      </p>
                                    )}
                                  </div>

                                  <div className="pt-3 mt-4 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                                    <span className="flex items-center gap-1 truncate">
                                      <MapPin className={`w-3 h-3 ${theme.text} shrink-0`} />
                                      <span className="truncate">{photo.location}</span>
                                    </span>
                                    <span className="font-mono text-[10px] flex items-center gap-1 truncate max-w-[45%]" title={fileName}>
                                      <FileImage className={`w-3 h-3 ${theme.text} shrink-0`} />
                                      <span className="truncate">{fileName}</span>
                                    </span>
                                  </div>
                                </div>
                              </article>
                            );
                          })()
                        ) : (
                          /* Grid Foto Penuh jika lebih dari 1 foto di tanggal tersebut */
                          <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-2.5 sm:gap-4">
                            {items.map((photo) => (
                              <PhotoCard
                                key={photo.id}
                                photo={photo}
                                fileName={getPhotoFileName(photo, driveFileNames)}
                                theme={theme}
                                isUniform
                                fullPhoto
                                photoFirstMobile
                                selectionMode={selectionMode}
                                isSelected={selectedIds.has(photo.id)}
                                canEdit={canModify(photo)}
                                onSelect={() => toggleSelect(photo.id)}
                                onOpen={() => {
                                  if (selectionMode) toggleSelect(photo.id);
                                  else {
                                    setCarouselZoom(1);
                                    setShowCarouselInfo(false);
                                    setCarouselIndex(filteredPhotos.findIndex((p) => p.id === photo.id));
                                  }
                                }}
                                onEdit={() => openModal(photo)}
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
                /* 4. ALBUM HIERARCHY VIEW */
                <div className="space-y-4 sm:space-y-5">
                  {groupedByAlbum.map(([albumName, items]) => {
                    const isCollapsed = collapsedAlbums.has(albumName);
                    return (
                      <div
                        key={albumName}
                        className="bg-white dark:bg-[#101013] rounded-2xl sm:rounded-3xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-sm"
                      >
                        <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 bg-zinc-50/70 dark:bg-[#0D0D10] border-b border-zinc-200/70 dark:border-zinc-800/80">
                          <button
                            type="button"
                            onClick={() => toggleAlbumCollapse(albumName)}
                            className="flex items-center gap-3 min-w-0 text-left flex-1 cursor-pointer"
                          >
                            <ChevronDown
                              className={`w-4 h-4 ${theme.text} shrink-0 transition-transform duration-200 ${
                                isCollapsed ? '-rotate-90' : ''
                              }`}
                            />
                            <div className="w-9 h-9 rounded-xl bg-zinc-200/70 dark:bg-zinc-800 flex items-center justify-center shrink-0">
                              <Folder className={`w-4 h-4 ${theme.text}`} />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <h3 className="font-editorial font-bold text-base sm:text-lg text-zinc-900 dark:text-white truncate">
                                  {albumName}
                                </h3>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 shrink-0">
                                  {items.length} foto
                                </span>
                              </div>
                              <p className="text-[11px] text-zinc-500 truncate">
                                Pixora / {albumName}
                              </p>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => openModal(null, undefined, albumName)}
                            className={`${neutralBtnClass} shrink-0`}
                          >
                            <Plus className={`w-3.5 h-3.5 ${theme.text}`} />
                            <span className="hidden sm:inline">Upload ke Album</span>
                          </button>
                        </div>

                        {!isCollapsed && (
                          <div className="p-3 sm:p-5 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2.5 sm:gap-4">
                            {items.map((photo) => (
                              <PhotoCard
                                key={photo.id}
                                photo={photo}
                                fileName={getPhotoFileName(photo, driveFileNames)}
                                theme={theme}
                                showDate
                                isUniform
                                fullPhoto
                                photoFirstMobile
                                selectionMode={selectionMode}
                                isSelected={selectedIds.has(photo.id)}
                                canEdit={canModify(photo)}
                                onSelect={() => toggleSelect(photo.id)}
                                onOpen={() => {
                                  if (selectionMode) toggleSelect(photo.id);
                                  else {
                                    setCarouselZoom(1);
                                    setShowCarouselInfo(false);
                                    setCarouselIndex(filteredPhotos.findIndex((p) => p.id === photo.id));
                                  }
                                }}
                                onEdit={() => openModal(photo)}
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

        {/* BOTTOM NAVIGATION BAR KHUSUS MOBILE */}
        {selectedIds.size === 0 && !isAnyPopupOpen && (
          <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#FAF9F6]/90 dark:bg-[#101013]/95 backdrop-blur-xl border-t border-zinc-200/80 dark:border-zinc-800 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <div className="grid grid-cols-5 items-center max-w-md mx-auto">
              <button
                onClick={() => { setShowMobileCalendar(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl text-[10px] font-semibold cursor-pointer ${
                  !showMobileCalendar ? theme.text : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                <LayoutGrid className={`w-5 h-5 ${theme.text}`} />
                <span>Galeri</span>
              </button>

              <button
                onClick={() => {
                  setShowMobileCalendar(!showMobileCalendar);
                  if (!showMobileCalendar) window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl text-[10px] font-semibold cursor-pointer ${
                  showMobileCalendar ? theme.text : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                <Calendar className={`w-5 h-5 ${theme.text}`} />
                <span>Kalender</span>
              </button>

              <button
                onClick={() => openModal(null)}
                aria-label="Upload Momen Baru"
                className="flex flex-col items-center justify-center -mt-5 cursor-pointer"
              >
                <span className="w-12 h-12 rounded-2xl bg-white dark:bg-[#18181B] border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 shadow-lg flex items-center justify-center ring-4 ring-[#FAF9F6] dark:ring-[#101013] transition">
                  <Plus className={`w-6 h-6 ${theme.text}`} />
                </span>
              </button>

              <button
                onClick={() => {
                  setShowMobileCalendar(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  setTimeout(() => searchInputRef.current?.focus(), 200);
                }}
                className="flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl text-[10px] font-semibold text-zinc-500 dark:text-zinc-400 cursor-pointer"
              >
                <Search className={`w-5 h-5 ${theme.text}`} />
                <span>Cari</span>
              </button>

              <button
                onClick={() => setShowSettings(true)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-xl text-[10px] font-semibold cursor-pointer ${
                  showSettings ? theme.text : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                <Settings className={`w-5 h-5 ${theme.text}`} />
                <span>Atur</span>
              </button>
            </div>
          </nav>
        )}

        {/* MODAL TAMBAH ALBUM CEPAT */}
        {showAddAlbumModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="bg-white dark:bg-[#101013] rounded-3xl max-w-md w-full border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-2xl animate-modal">
              <div className="px-5 sm:px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <FolderPlus className={`w-5 h-5 ${theme.text}`} />
                  <h3 className="font-editorial font-bold text-lg sm:text-xl">Tambah Album Baru</h3>
                </div>
                <button
                  onClick={() => setShowAddAlbumModal(false)}
                  className="p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0 cursor-pointer"
                >
                  <X className={`w-5 h-5 ${theme.text}`} />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = quickAlbumName.trim();
                  if (!clean) return;
                  handleAddAlbum(clean);
                  setSelectedAlbum(clean);
                  setQuickAlbumName('');
                  setShowAddAlbumModal(false);
                }}
                className="p-5 sm:p-6 space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Nama Album</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={quickAlbumName}
                    onChange={(e) => setQuickAlbumName(e.target.value)}
                    placeholder="Misal: Liburan Bali, Wisuda, Keluarga..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs focus:outline-none"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAddAlbumModal(false)}
                    className={neutralBtnClass}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className={`${neutralBtnClass} px-5 py-2`}
                  >
                    Simpan Album
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL PENGATURAN PIXORA */}
        {showSettings && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="bg-white dark:bg-[#101013] rounded-3xl max-w-xl w-full border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-2xl animate-modal max-h-[88dvh] flex flex-col">
              <div className="px-5 sm:px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5">
                  <Settings className={`w-5 h-5 ${theme.text}`} />
                  <h3 className="font-editorial font-bold text-lg sm:text-xl">Pengaturan Pixora</h3>
                </div>
                <button
                  onClick={() => { setShowSettings(false); setEditingAlbumName(null); }}
                  className="p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0 cursor-pointer"
                >
                  <X className={`w-5 h-5 ${theme.text}`} />
                </button>
              </div>

              <div className="px-5 sm:px-6 pt-4 shrink-0">
                <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-zinc-100 dark:bg-[#09090B] border border-zinc-200/70 dark:border-zinc-800">
                  {([
                    ['appearance', Palette, 'Tampilan'],
                    ['profile', User, 'Profil'],
                    ['albums', Folder, 'Album'],
                    ['sync', RefreshCw, 'Sinkron']
                  ] as const).map(([tabKey, Icon, label]) => {
                    const active = settingsTab === tabKey;
                    return (
                      <button
                        key={tabKey}
                        onClick={() => setSettingsTab(tabKey)}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-[11px] sm:text-xs font-semibold transition cursor-pointer ${
                          active ? `${theme.bg} text-white shadow-sm` : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : theme.text}`} />
                        <span className="hidden sm:inline">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
                {settingsTab === 'appearance' && (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2.5">
                      Aksen Warna Aplikasi &amp; Ikon
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {(['indigo', 'emerald', 'amber', 'rose'] as AccentKey[]).map((key) => {
                        const active = accent === key;
                        return (
                          <button
                            key={key}
                            onClick={() => changeAccent(key)}
                            className={`flex items-center justify-center gap-2 py-3 rounded-2xl border text-xs font-semibold transition cursor-pointer ${
                              active
                                ? `${ACCENTS[key].bg} text-white border-transparent shadow-sm`
                                : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                            }`}
                          >
                            <span className={`w-3.5 h-3.5 rounded-full ${active ? 'bg-white' : ACCENTS[key].dot}`} />
                            <span>{ACCENTS[key].label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {settingsTab === 'profile' && (
                  <form onSubmit={saveProfileName} className="space-y-4">
                    <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 text-xs space-y-1">
                      <div className="flex justify-between gap-2">
                        <span className="text-zinc-400">Email</span>
                        <span className="font-mono truncate">{profile.email}</span>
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
                        className={neutralBtnClass}
                      >
                        <LogOut className={`w-3.5 h-3.5 ${theme.text}`} /> Keluar Akun
                      </button>
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className={`${neutralBtnClass} px-5 py-2 disabled:opacity-50 ${savingProfile ? `${theme.bg} text-white border-transparent` : ''}`}
                      >
                        {savingProfile ? 'Menyimpan...' : 'Simpan Nama'}
                      </button>
                    </div>
                  </form>
                )}

                {settingsTab === 'albums' && (
                  <div className="space-y-4">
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
                        className={`${neutralBtnClass} px-4 py-2.5 shrink-0`}
                      >
                        <Plus className={`w-4 h-4 ${theme.text}`} /> Tambah
                      </button>
                    </form>

                    <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                      {allAlbums.length === 0 ? (
                        <p className="text-center text-xs text-zinc-400 py-6">Belum ada album.</p>
                      ) : (
                        allAlbums.map((alb) => {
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
                                    className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-800 cursor-pointer disabled:opacity-50"
                                    title="Simpan"
                                  >
                                    <Check className={`w-4 h-4 ${theme.text}`} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingAlbumName(null)}
                                    className="p-1.5 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
                                    title="Batal"
                                  >
                                    <X className={`w-4 h-4 ${theme.text}`} />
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
                                      className="p-2 rounded-xl hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition cursor-pointer"
                                    >
                                      <Pencil className={`w-3.5 h-3.5 ${theme.text}`} />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={savingAlbumAction}
                                      onClick={() => handleDeleteAlbum(alb)}
                                      title="Hapus Album & Semua Fotonya (termasuk Google Drive)"
                                      className="p-2 rounded-xl hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition cursor-pointer"
                                    >
                                      <Trash2 className={`w-3.5 h-3.5 ${theme.text}`} />
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {settingsTab === 'sync' && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-[#09090B] border border-zinc-200 dark:border-zinc-800 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-500 flex items-center gap-1.5">
                          <HardDrive className={`w-4 h-4 ${theme.text}`} /> Foto Terhubung Google Drive
                        </span>
                        <span className="font-mono font-bold text-zinc-900 dark:text-white">
                          {stats.driveSynced} / {stats.total} foto
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-500 leading-relaxed">
                        Sinkronisasi 2 arah aktif: menghapus foto atau album di Pixora otomatis menghapusnya di Google Drive, begitu pula sebaliknya saat kamu menghapus file di Google Drive.
                      </p>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={syncingDrive}
                        onClick={() => syncDeletedDrivePhotos(photos, true)}
                        className={`${neutralBtnClass} px-5 py-2.5 disabled:opacity-50`}
                      >
                        <RefreshCw className={`w-4 h-4 ${theme.text} ${syncingDrive ? 'animate-spin' : ''}`} />
                        <span>{syncingDrive ? 'Menyinkronkan...' : 'Sinkronkan Google Drive Sekarang'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* FLOATING BULK ACTION BAR */}
        {selectedIds.size > 0 && (
          <div className="fixed bottom-4 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-40 flex flex-wrap items-center justify-center gap-2 px-3 sm:px-4 py-2.5 sm:py-3 rounded-2xl bg-zinc-900 text-white shadow-2xl border border-zinc-700 sm:max-w-[95vw] pb-[max(0.65rem,env(safe-area-inset-bottom))] animate-modal">
            <div className="flex items-center gap-2 pr-2 border-r border-zinc-700">
              <span className={`w-6 h-6 rounded-full ${theme.bg} text-xs font-mono font-bold flex items-center justify-center`}>
                {selectedIds.size}
              </span>
              <span className="text-xs font-semibold hidden sm:inline">Terpilih</span>
            </div>

            <button
              onClick={() => bulkUpdate({ favorite: true }, `${selectedIds.size} foto ditambahkan ke Album Favorit`)}
              className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-zinc-100 transition cursor-pointer"
            >
              <Heart className={`w-3.5 h-3.5 ${theme.text}`} />
              <span>Favorit</span>
            </button>

            <div className="w-32 sm:w-36">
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
              placeholder="Tanggal"
              iconClass={theme.text}
              onChange={(val) => {
                if (val) bulkUpdate({ date: val }, `Tanggal dipindah ke ${formatTanggalIndo(val)}`);
              }}
              className="px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-zinc-100"
            />

            <button
              onClick={bulkDelete}
              className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-zinc-100 transition cursor-pointer"
            >
              <Trash2 className={`w-3.5 h-3.5 ${theme.text}`} />
              <span>Hapus</span>
            </button>

            <button onClick={exitSelection} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer">
              <X className={`w-4 h-4 ${theme.text}`} />
            </button>
          </div>
        )}

        {/* MODAL UPLOAD MASSAL / EDIT FOTO */}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="bg-white dark:bg-[#101013] rounded-3xl max-w-xl w-full border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-2xl animate-modal max-h-[90dvh] flex flex-col">
              <div className="px-5 sm:px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
                <div>
                  <h3 className="font-editorial font-bold text-lg sm:text-xl">
                    {editingPhoto ? 'Edit Detail Momen' : 'Abadikan Momen Baru'}
                  </h3>
                  {!editingPhoto && (
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Asli HD ke folder Album Google Drive • WebP Full HD ke Supabase
                    </p>
                  )}
                </div>
                <button onClick={() => setShowModal(false)} className="p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0 cursor-pointer">
                  <X className={`w-5 h-5 ${theme.text}`} />
                </button>
              </div>

              <form onSubmit={handleSavePhoto} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
                <label className="flex flex-col items-center justify-center w-full h-24 sm:h-28 border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-2xl cursor-pointer hover:border-zinc-500 transition">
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
                  <div className="space-y-2">
                    {filesToUpload.length > 1 && (
                      <div className="flex items-center justify-between text-[11px] text-zinc-500">
                        <span>Upload Massal ({filesToUpload.length} foto) — isi judul per foto (opsional)</span>
                        <button
                          type="button"
                          onClick={() => { setFilesToUpload([]); setFileTitles([]); setPreviewUrls([]); }}
                          className={`${theme.text} hover:underline cursor-pointer shrink-0`}
                        >
                          Hapus semua
                        </button>
                      </div>
                    )}
                    <div className={`grid gap-2.5 ${previewUrls.length === 1 ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-3'}`}>
                      {previewUrls.map((src, idx) => {
                        const defaultName = filesToUpload[idx] ? getCleanFileName(filesToUpload[idx].name) : 'Judul foto';
                        return (
                          <div key={idx} className="rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#09090B] flex flex-col">
                            <div className={`relative ${previewUrls.length === 1 ? 'h-36' : 'aspect-square'}`}>
                              <img src={src} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
                              {filesToUpload.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => removeSelectedFile(idx)}
                                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 hover:bg-black/90 text-white flex items-center justify-center transition cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            {filesToUpload.length > 1 && (
                              <input
                                type="text"
                                value={fileTitles[idx] || ''}
                                onChange={(e) => updateIndividualTitle(idx, e.target.value)}
                                placeholder={defaultName}
                                className="w-full px-2.5 py-1.5 bg-transparent text-[11px] border-t border-zinc-200 dark:border-zinc-800 focus:outline-none"
                              />
                            )}
                          </div>
                        );
                      })}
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
                      iconClass={theme.text}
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
                      {filesToUpload.length > 1 ? 'Judul Umum (Opsional)' : 'Judul Momen (Opsional)'}
                    </label>
                    <input
                      type="text"
                      placeholder="Kosongkan untuk pakai nama file"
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
                    <button type="button" onClick={() => setShowModal(false)} className={neutralBtnClass}>
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={uploading}
                      className={`${neutralBtnClass} px-5 py-2 disabled:opacity-50 ${uploading ? `${theme.bg} text-white border-transparent` : ''}`}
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

        {/* CAROUSEL VIEW */}
        {activeCarouselPhoto && carouselIndex !== null && (
          <div className="fixed inset-0 z-[70] bg-black/95 backdrop-blur-2xl flex flex-col h-[100dvh] w-full animate-modal select-none">
            <div className="shrink-0 flex items-center justify-between gap-2 px-3 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 border-b border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2.5 py-1 rounded-full bg-white/10 text-white text-xs font-mono shrink-0">
                  {carouselIndex + 1} / {filteredPhotos.length}
                </span>
                <div className="min-w-0 hidden sm:block">
                  <p className="text-sm font-bold text-white truncate">{activeCarouselPhoto.title}</p>
                  <p className="text-[11px] text-zinc-400 truncate">
                    {activeCarouselPhoto.location} • {formatTanggalIndo(activeCarouselPhoto.date)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => setSlideshow(!slideshow)}
                  title={slideshow ? 'Jeda Slideshow' : 'Mulai Slideshow'}
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                    slideshow
                      ? `${theme.bg} text-white border-transparent`
                      : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                  }`}
                >
                  {slideshow ? (
                    <Pause className="w-3.5 h-3.5 text-white" />
                  ) : (
                    <Play className={`w-3.5 h-3.5 ${theme.text}`} />
                  )}
                  <span className="hidden sm:inline">{slideshow ? 'Jeda' : 'Slideshow'}</span>
                </button>

                <button
                  onClick={cycleCarouselZoom}
                  title="Zoom 1x hingga 4x"
                  className={`flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-mono border transition cursor-pointer ${
                    carouselZoom > 1
                      ? `${theme.bg} text-white border-transparent`
                      : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                  }`}
                >
                  <ZoomIn className={`w-3.5 h-3.5 ${carouselZoom > 1 ? 'text-white' : theme.text}`} /> {carouselZoom}x
                </button>

                <button
                  onClick={() => setShowCarouselInfo(!showCarouselInfo)}
                  title="Info & Edit Detail"
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                    showCarouselInfo
                      ? `${theme.bg} text-white border-transparent`
                      : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                  }`}
                >
                  <Info className={`w-3.5 h-3.5 ${showCarouselInfo ? 'text-white' : theme.text}`} />
                  <span className="hidden sm:inline">Info</span>
                </button>

                <button
                  onClick={() => {
                    setCarouselIndex(null);
                    setSlideshow(false);
                    setCarouselZoom(1);
                    setShowCarouselInfo(false);
                  }}
                  title="Tutup (Esc)"
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 transition cursor-pointer"
                >
                  <X className={`w-4 h-4 ${theme.text}`} />
                </button>
              </div>
            </div>

            <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden relative">
              <div
                onTouchStart={handleCarouselTouchStart}
                onTouchEnd={handleCarouselTouchEnd}
                className="relative flex-1 flex items-center justify-center gap-4 px-3 sm:px-8 py-4 overflow-hidden min-h-0"
              >
                {prevCarouselPhoto && carouselZoom === 1 && !showCarouselInfo && (
                  <button
                    type="button"
                    onClick={() => {
                      setCarouselIndex((carouselIndex - 1 + filteredPhotos.length) % filteredPhotos.length);
                      setCarouselZoom(1);
                    }}
                    className="hidden xl:block w-36 h-[48vh] rounded-2xl overflow-hidden opacity-35 hover:opacity-65 scale-95 hover:scale-100 transition-all duration-300 shrink-0 cursor-pointer border border-white/10"
                  >
                    <img
                      src={prevCarouselPhoto.url}
                      alt=""
                      className={`w-full h-full object-cover tone-${prevCarouselPhoto.tone}`}
                    />
                  </button>
                )}

                <div className={`relative flex-1 h-full flex items-center justify-center ${carouselZoom > 1 ? 'overflow-auto' : 'overflow-hidden'}`}>
                  <img
                    key={activeCarouselPhoto.id}
                    src={activeCarouselPhoto.url}
                    alt={activeCarouselPhoto.title}
                    onClick={cycleCarouselZoom}
                    style={{ transform: `scale(${carouselZoom})`, transformOrigin: 'center center' }}
                    className={`max-h-full max-w-full w-auto h-auto object-contain rounded-2xl shadow-2xl transition-all duration-300 tone-${activeCarouselPhoto.tone} ${
                      carouselZoom >= 4 ? 'cursor-zoom-out' : 'cursor-zoom-in'
                    }`}
                  />
                </div>

                {nextCarouselPhoto && carouselZoom === 1 && !showCarouselInfo && (
                  <button
                    type="button"
                    onClick={() => {
                      setCarouselIndex((carouselIndex + 1) % filteredPhotos.length);
                      setCarouselZoom(1);
                    }}
                    className="hidden xl:block w-36 h-[48vh] rounded-2xl overflow-hidden opacity-35 hover:opacity-65 scale-95 hover:scale-100 transition-all duration-300 shrink-0 cursor-pointer border border-white/10"
                  >
                    <img
                      src={nextCarouselPhoto.url}
                      alt=""
                      className={`w-full h-full object-cover tone-${nextCarouselPhoto.tone}`}
                    />
                  </button>
                )}

                {filteredPhotos.length > 1 && (
                  <>
                    <button
                      onClick={() => {
                        setCarouselIndex((carouselIndex - 1 + filteredPhotos.length) % filteredPhotos.length);
                        setCarouselZoom(1);
                      }}
                      className="absolute left-2 sm:left-5 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/60 hover:bg-black/85 border border-white/15 flex items-center justify-center transition cursor-pointer z-20"
                    >
                      <ChevronLeft className={`w-6 h-6 ${theme.text}`} />
                    </button>
                    <button
                      onClick={() => {
                        setCarouselIndex((carouselIndex + 1) % filteredPhotos.length);
                        setCarouselZoom(1);
                      }}
                      className="absolute right-2 sm:right-5 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/60 hover:bg-black/85 border border-white/15 flex items-center justify-center transition cursor-pointer z-20"
                    >
                      <ChevronRight className={`w-6 h-6 ${theme.text}`} />
                    </button>
                  </>
                )}
              </div>

              {showCarouselInfo && (
                <aside className="w-full lg:w-[360px] shrink-0 bg-[#101013] text-zinc-100 border-t lg:border-t-0 lg:border-l border-white/10 p-4 sm:p-6 overflow-y-auto max-h-[45dvh] lg:max-h-full space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <IndoDateInput
                      disabled={!canModify(activeCarouselPhoto)}
                      value={activeCarouselPhoto.date}
                      iconClass={theme.text}
                      onChange={(val) => {
                        if (val) updatePhotoField(activeCarouselPhoto, 'date', val);
                      }}
                      className="px-3 py-1 rounded-full bg-[#09090B] border border-zinc-800 text-zinc-200 text-xs font-semibold"
                    />
                    <span className="px-2.5 py-0.5 rounded-full bg-zinc-800 text-[10px] font-mono font-semibold uppercase text-zinc-300">
                      Album: {activeCarouselPhoto.category || 'Album'}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-editorial font-bold text-xl leading-snug text-white">
                      {activeCarouselPhoto.title}
                    </h3>
                    <p className="text-xs text-zinc-400 flex items-center gap-1.5 mt-1">
                      <MapPin className={`w-3.5 h-3.5 ${theme.text} shrink-0`} />
                      <span>{activeCarouselPhoto.location}</span>
                    </p>
                  </div>

                  <div>
                    <span className="block text-[10px] font-mono uppercase text-zinc-400 mb-1.5">Tone Warna</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['original', 'bw', 'vintage', 'cinematic'] as const).map((t) => (
                        <button
                          key={t}
                          onClick={() => updatePhotoField(activeCarouselPhoto, 'tone', t)}
                          className={`py-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                            activeCarouselPhoto.tone === t
                              ? `${theme.bg} text-white`
                              : 'bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          {t === 'original' ? 'Asli' : t === 'bw' ? 'B&W' : t === 'vintage' ? 'Vintage' : 'Cinema'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase text-zinc-400">
                        Cerita Momen {canModify(activeCarouselPhoto) ? '(Edit Langsung)' : ''}
                      </span>
                      {inlineSaved && <span className={`text-[10px] font-mono ${theme.text}`}>Tersimpan ✓</span>}
                    </div>
                    <textarea
                      rows={3}
                      disabled={!canModify(activeCarouselPhoto)}
                      defaultValue={activeCarouselPhoto.description}
                      key={activeCarouselPhoto.id}
                      onBlur={(e) => {
                        if (e.target.value !== activeCarouselPhoto.description) {
                          updatePhotoField(activeCarouselPhoto, 'description', e.target.value);
                        }
                      }}
                      className="w-full p-2.5 rounded-xl bg-[#09090B] border border-zinc-800 text-xs text-zinc-200 leading-relaxed resize-none focus:outline-none"
                    />
                  </div>

                  <div className="p-3 rounded-2xl bg-[#09090B] border border-zinc-800 text-xs font-mono space-y-1.5">
                    <div className="flex justify-between items-center gap-3">
                      <span className="text-zinc-400 shrink-0 flex items-center gap-1">
                        <FileImage className={`w-3 h-3 ${theme.text}`} /> File
                      </span>
                      <span className="truncate text-right text-zinc-200" title={getPhotoFileName(activeCarouselPhoto, driveFileNames)}>
                        {getPhotoFileName(activeCarouselPhoto, driveFileNames)}
                      </span>
                    </div>
                    {activeCarouselPhoto.coords && (
                      <div className="flex justify-between gap-3">
                        <span className="text-zinc-400 shrink-0">Koordinat</span>
                        <span className="truncate text-zinc-300">{activeCarouselPhoto.coords}</span>
                      </div>
                    )}
                  </div>
                </aside>
              )}
            </div>

            <div className="shrink-0 bg-black/85 border-t border-white/10 px-3 sm:px-6 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-2.5">
              <div className="flex items-center justify-between gap-2 max-w-4xl mx-auto">
                <div className="min-w-0 sm:hidden">
                  <p className="text-xs font-bold text-white truncate">{activeCarouselPhoto.title}</p>
                  <p className="text-[10px] text-zinc-400 truncate">{formatTanggalIndo(activeCarouselPhoto.date)}</p>
                </div>

                <div className="hidden sm:flex items-center gap-1.5">
                  {(['original', 'bw', 'vintage', 'cinematic'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => updatePhotoField(activeCarouselPhoto, 'tone', t)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                        activeCarouselPhoto.tone === t ? `${theme.bg} text-white` : 'text-zinc-400 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {t === 'original' ? 'Asli' : t === 'bw' ? 'Hitam Putih' : t === 'vintage' ? 'Vintage' : 'Sinematik'}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => updatePhotoField(activeCarouselPhoto, 'favorite', !activeCarouselPhoto.favorite)}
                    title="Favorit"
                    className={`p-2 rounded-xl border transition cursor-pointer ${
                      activeCarouselPhoto.favorite
                        ? `${theme.bg} border-transparent text-white`
                        : 'border-white/15 bg-white/5 hover:bg-white/15'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${activeCarouselPhoto.favorite ? 'fill-current text-white' : theme.text}`} />
                  </button>
                  <button
                    type="button"
                    disabled={downloadingId === activeCarouselPhoto.id}
                    onClick={() => handleDownloadPhoto(activeCarouselPhoto)}
                    title="Unduh Foto"
                    className="p-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 transition cursor-pointer disabled:opacity-50"
                  >
                    {downloadingId === activeCarouselPhoto.id ? (
                      <Loader2 className={`w-4 h-4 animate-spin ${theme.text}`} />
                    ) : (
                      <Download className={`w-4 h-4 ${theme.text}`} />
                    )}
                  </button>
                  {canModify(activeCarouselPhoto) && (
                    <>
                      <button
                        onClick={() => {
                          setCarouselIndex(null);
                          setCarouselZoom(1);
                          setShowCarouselInfo(false);
                          openModal(activeCarouselPhoto);
                        }}
                        title="Edit Momen"
                        className="p-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 transition cursor-pointer"
                      >
                        <Pencil className={`w-4 h-4 ${theme.text}`} />
                      </button>
                      <button
                        onClick={() => deletePhoto(activeCarouselPhoto)}
                        title="Hapus Momen"
                        className="p-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 transition cursor-pointer"
                      >
                        <Trash2 className={`w-4 h-4 ${theme.text}`} />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {filteredPhotos.length > 1 && (
                <div className="flex items-center justify-start sm:justify-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                  {filteredPhotos.map((item, idx) => (
                    <button
                      key={item.id}
                      onClick={() => { setCarouselIndex(idx); setCarouselZoom(1); }}
                      className={`relative w-12 h-8 sm:w-14 sm:h-10 rounded-lg overflow-hidden shrink-0 transition cursor-pointer ${
                        idx === carouselIndex ? `ring-2 ${theme.ring} scale-105 opacity-100` : 'opacity-40 hover:opacity-80'
                      }`}
                    >
                      <img src={item.url} alt="" decoding="async" className={`w-full h-full object-cover tone-${item.tone}`} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface PhotoCardProps {
  photo: Photo;
  fileName: string;
  theme: typeof ACCENTS['indigo'];
  showDate?: boolean;
  isMasonry?: boolean;
  isUniform?: boolean;
  fullPhoto?: boolean;
  photoFirstMobile?: boolean;
  selectionMode: boolean;
  isSelected: boolean;
  canEdit: boolean;
  onSelect: () => void;
  onOpen: () => void;
  onEdit: () => void;
  onToggleFav: () => void;
}

function PhotoCard({
  photo,
  fileName,
  theme,
  showDate = false,
  isMasonry = false,
  isUniform = false,
  fullPhoto = false,
  photoFirstMobile = false,
  selectionMode,
  isSelected,
  canEdit,
  onSelect,
  onOpen,
  onEdit,
  onToggleFav
}: PhotoCardProps) {
  return (
    <article
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/plain', photo.id)}
      onClick={onOpen}
      className={`group bg-white dark:bg-[#101013] rounded-2xl sm:rounded-3xl border overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-[transform,box-shadow] duration-200 cursor-pointer flex flex-col ${
        isSelected ? `ring-2 ${theme.ring} border-transparent` : 'border-zinc-200/90 dark:border-zinc-800'
      }`}
    >
      <div
        className={`relative ${
          isMasonry ? 'w-full' : isUniform ? 'aspect-square sm:aspect-[4/3]' : 'aspect-[5/4]'
        } w-full overflow-hidden bg-zinc-100 dark:bg-zinc-950`}
      >
        <img
          src={photo.url}
          alt={photo.title}
          loading="lazy"
          decoding="async"
          className={`w-full ${
            isMasonry
              ? 'h-auto block'
              : fullPhoto
              ? 'h-full object-contain'
              : 'h-full object-cover object-[center_20%]'
          } tone-${photo.tone} group-hover:scale-105 transition-transform duration-500`}
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

        <button
          onClick={(e) => { e.stopPropagation(); onSelect(); }}
          className={`absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-10 w-7 h-7 rounded-xl flex items-center justify-center transition-opacity cursor-pointer ${
            selectionMode || isSelected ? 'opacity-100' : 'opacity-0 sm:group-hover:opacity-100'
          } ${isSelected ? `${theme.bg} text-white shadow-md` : 'bg-black/65 hover:bg-black/85'}`}
        >
          {isSelected ? <Check className="w-4 h-4 text-white" /> : <Plus className={`w-4 h-4 ${theme.text}`} />}
        </button>

        <div className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-10 flex items-center gap-1.5">
          {canEdit && (
            <button
              onClick={(e) => { e.stopPropagation(); onEdit(); }}
              title="Edit Momen"
              className="hidden sm:flex w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
            >
              <Pencil className={`w-3.5 h-3.5 ${theme.text}`} />
            </button>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onToggleFav(); }}
            title="Favorit"
            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-opacity cursor-pointer ${
              photo.favorite
                ? `${theme.bg} text-white shadow-md`
                : 'bg-black/55 sm:bg-black/65 hover:bg-black/85 opacity-90 sm:opacity-0 sm:group-hover:opacity-100'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${photo.favorite ? 'fill-current text-white' : theme.text}`} />
          </button>
        </div>

        <div className="absolute bottom-2 left-2 right-2 sm:bottom-3 sm:left-3 sm:right-3 flex items-center justify-between gap-1 pointer-events-none">
          <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg sm:rounded-xl bg-black/70 text-white text-[9px] sm:text-[10px] font-semibold truncate">
            {photo.category || 'Album'}
          </span>
          {showDate && !photoFirstMobile && (
            <span className="px-2.5 py-1 rounded-xl bg-white/95 dark:bg-[#101013]/95 text-zinc-800 dark:text-zinc-100 text-[10px] font-semibold shadow-sm shrink-0">
              {formatTanggalIndo(photo.date)}
            </span>
          )}
        </div>
      </div>

      <div className={`${photoFirstMobile ? 'hidden sm:flex' : 'flex'} p-3.5 sm:p-4 flex-1 flex-col justify-between`}>
        <div>
          <h4 className="font-bold text-sm sm:text-base text-zinc-900 dark:text-white line-clamp-1">
            {photo.title}
          </h4>
          {photo.description && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2 leading-relaxed">{photo.description}</p>
          )}
        </div>
        <div className="mt-3 pt-2.5 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
          <span className="flex items-center gap-1 truncate max-w-[55%]">
            <MapPin className={`w-3 h-3 ${theme.text} shrink-0`} />
            <span className="truncate">{photo.location}</span>
          </span>
          <span className="font-mono text-[10px] truncate max-w-[42%]" title={fileName}>
            {fileName}
          </span>
        </div>
      </div>
    </article>
  );
}