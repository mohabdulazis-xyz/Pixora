'use client';

import { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { supabase, Photo, Profile } from '@/lib/supabase';
import {
  Plus, ShieldCheck, LogOut, Sun, Moon,
  Calendar, Search, ArrowDownUp, LayoutGrid, Columns3,
  CalendarRange, Heart, Bookmark, MapPin, Pencil, Trash2, X, ChevronLeft,
  ChevronRight, Play, Pause, ZoomIn, UploadCloud, Flame, RotateCcw,
  CheckSquare, Square, Check, Download, CalendarSearch, CameraOff, Settings,
  Palette, User, ChevronDown, FolderPlus, LocateFixed, Loader2,
  HardDrive, Folder, RefreshCw, FileImage, Info, ThumbsUp,
  MessageCircle, Forward, Send, Copy, ExternalLink, MoreHorizontal
} from 'lucide-react';

interface PixoraStudioProps {
  profile: Profile;
  onOpenAdmin: () => void;
  onLogout: () => void;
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

type ViewMode = 'masonry' | 'grid' | 'timeline' | 'hierarchy';

interface PhotoCommentItem {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

interface EmoteOption {
  key: 'like' | 'love' | 'care' | 'haha' | 'wow' | 'sad' | 'angry';
  label: string;
  emoji: string;
}

interface UserPhotoReaction {
  emoteKey: EmoteOption['key'];
}

interface ThemePaletteSpec {
  label: string;
  subtitle: string;
  isDarkDefault: boolean;
  bgMain: string;
  bgCard: string;
  bgSoft: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  accentHex: string;
  bg: string;
  hover: string;
  text: string;
  softBg: string;
  ring: string;
  dot: string;
}

const EMOTE_OPTIONS: readonly EmoteOption[] = [
  { key: 'like', label: 'Like', emoji: '👍' },
  { key: 'love', label: 'Love', emoji: '❤️' },
  { key: 'care', label: 'Care', emoji: '🤗' },
  { key: 'haha', label: 'Haha', emoji: '😂' },
  { key: 'wow', label: 'Wow', emoji: '😮' },
  { key: 'sad', label: 'Sad', emoji: '😢' },
  { key: 'angry', label: 'Angry', emoji: '😡' },
] as const;

const THEME_PALETTES: Record<ThemePaletteKey, ThemePaletteSpec> = {
  warm_light: {
    label: 'Editorial Warm Light',
    subtitle: 'Minimalis & Hangat Glass',
    isDarkDefault: false,
    bgMain: 'bg-[#FAF9F6]',
    bgCard: 'bg-white/60 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]',
    bgSoft: 'bg-[#EFECE6]/55 backdrop-blur-xl',
    border: 'border-white/75',
    textPrimary: 'text-[#1C1917]',
    textSecondary: 'text-[#6B635D]',
    accentHex: '#D97706',
    bg: 'bg-[#D97706]',
    hover: 'hover:bg-[#B45309]',
    text: 'text-[#D97706]',
    softBg: 'bg-[#D97706]/15',
    ring: 'ring-[#D97706]',
    dot: 'bg-[#D97706]',
  },
  soft_sage: {
    label: 'Soft Sage & Sand',
    subtitle: 'Organik & Glass Lembut',
    isDarkDefault: false,
    bgMain: 'bg-[#F4F7F5]',
    bgCard: 'bg-white/60 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]',
    bgSoft: 'bg-[#E4E9E1]/55 backdrop-blur-xl',
    border: 'border-white/75',
    textPrimary: 'text-[#1E2923]',
    textSecondary: 'text-[#5C6C63]',
    accentHex: '#4D7C5D',
    bg: 'bg-[#4D7C5D]',
    hover: 'hover:bg-[#3B6349]',
    text: 'text-[#4D7C5D]',
    softBg: 'bg-[#4D7C5D]/15',
    ring: 'ring-[#4D7C5D]',
    dot: 'bg-[#4D7C5D]',
  },
  obsidian_dark: {
    label: 'True Obsidian Dark',
    subtitle: 'Mode Gelap Glass Sinematik',
    isDarkDefault: true,
    bgMain: 'bg-[#080B0D]',
    bgCard: 'bg-zinc-900/45 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]',
    bgSoft: 'bg-zinc-900/35 backdrop-blur-xl',
    border: 'border-white/15',
    textPrimary: 'text-[#F4F4F5]',
    textSecondary: 'text-[#A1A1AA]',
    accentHex: '#6366F1',
    bg: 'bg-[#6366F1]',
    hover: 'hover:bg-[#4F46E5]',
    text: 'text-[#6366F1]',
    softBg: 'bg-[#6366F1]/15',
    ring: 'ring-[#6366F1]',
    dot: 'bg-[#6366F1]',
  },
  nebula_glass: {
    label: 'Cosmic Nebula Glass',
    subtitle: 'Mode Galaxy Modern',
    isDarkDefault: true,
    bgMain: 'bg-[#090A14]',
    bgCard: 'bg-[#181A30]/50 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]',
    bgSoft: 'bg-[#121426]/45 backdrop-blur-xl',
    border: 'border-white/15',
    textPrimary: 'text-[#F8FAFC]',
    textSecondary: 'text-[#94A3B8]',
    accentHex: '#8B5CF6',
    bg: 'bg-[#8B5CF6]',
    hover: 'hover:bg-[#7C3AED]',
    text: 'text-[#8B5CF6]',
    softBg: 'bg-[#8B5CF6]/15',
    ring: 'ring-[#8B5CF6]',
    dot: 'bg-[#8B5CF6]',
  },
  sepia_vintage: {
    label: 'Sepia & Vintage Film',
    subtitle: 'Klasik & Analog Glass',
    isDarkDefault: false,
    bgMain: 'bg-[#F5EFE6]',
    bgCard: 'bg-[#EBE2D5]/60 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]',
    bgSoft: 'bg-[#E2D7C6]/50 backdrop-blur-xl',
    border: 'border-white/65',
    textPrimary: 'text-[#2C221E]',
    textSecondary: 'text-[#7C6D63]',
    accentHex: '#B45309',
    bg: 'bg-[#B45309]',
    hover: 'hover:bg-[#92400E]',
    text: 'text-[#B45309]',
    softBg: 'bg-[#B45309]/15',
    ring: 'ring-[#B45309]',
    dot: 'bg-[#B45309]',
  },
  nordic_mist: {
    label: 'Nordic Cool Mist',
    subtitle: 'Bersih & Skandinavia Glass',
    isDarkDefault: false,
    bgMain: 'bg-[#F2F6FA]',
    bgCard: 'bg-white/65 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]',
    bgSoft: 'bg-[#E8EDF2]/55 backdrop-blur-xl',
    border: 'border-white/80',
    textPrimary: 'text-[#0F172A]',
    textSecondary: 'text-[#64748B]',
    accentHex: '#0284C7',
    bg: 'bg-[#0284C7]',
    hover: 'hover:bg-[#0369A1]',
    text: 'text-[#0284C7]',
    softBg: 'bg-[#0284C7]/15',
    ring: 'ring-[#0284C7]',
    dot: 'bg-[#0284C7]',
  },
  monochrome_gallery: {
    label: 'Monochrome Gallery',
    subtitle: 'High-Fashion Netral Glass',
    isDarkDefault: false,
    bgMain: 'bg-[#F8F8FA]',
    bgCard: 'bg-white/65 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]',
    bgSoft: 'bg-[#EAEAEF]/55 backdrop-blur-xl',
    border: 'border-white/80',
    textPrimary: 'text-[#09090B]',
    textSecondary: 'text-[#71717A]',
    accentHex: '#18181B',
    bg: 'bg-[#18181B]',
    hover: 'hover:bg-[#27272A]',
    text: 'text-[#18181B]',
    softBg: 'bg-[#18181B]/12',
    ring: 'ring-[#18181B]',
    dot: 'bg-[#18181B]',
  },
  midnight_forest: {
    label: 'Midnight Forest',
    subtitle: 'Gelap Organik & Gold Glass',
    isDarkDefault: true,
    bgMain: 'bg-[#0B120E]',
    bgCard: 'bg-[#131E18]/50 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]',
    bgSoft: 'bg-[#0F1813]/45 backdrop-blur-xl',
    border: 'border-white/15',
    textPrimary: 'text-[#ECFDF5]',
    textSecondary: 'text-[#869E91]',
    accentHex: '#D4AF37',
    bg: 'bg-[#D4AF37]',
    hover: 'hover:bg-[#B8941F]',
    text: 'text-[#D4AF37]',
    softBg: 'bg-[#D4AF37]/15',
    ring: 'ring-[#D4AF37]',
    dot: 'bg-[#D4AF37]',
  },
  midnight_neon: {
    label: 'Midnight Neon',
    subtitle: 'Cyberpunk & Glass Elektrik',
    isDarkDefault: true,
    bgMain: 'bg-[#0A0B10]',
    bgCard: 'bg-[#121422]/50 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]',
    bgSoft: 'bg-[#0E101B]/45 backdrop-blur-xl',
    border: 'border-white/15',
    textPrimary: 'text-[#F0F3FF]',
    textSecondary: 'text-[#8E96B3]',
    accentHex: '#06B6D4',
    bg: 'bg-[#06B6D4]',
    hover: 'hover:bg-[#0891B2]',
    text: 'text-[#06B6D4]',
    softBg: 'bg-[#06B6D4]/15',
    ring: 'ring-[#06B6D4]',
    dot: 'bg-[#06B6D4]',
  },
  crimson_night: {
    label: 'Crimson Night',
    subtitle: 'Gelap Hangat Glass',
    isDarkDefault: true,
    bgMain: 'bg-[#0F0A0C]',
    bgCard: 'bg-[#1A1215]/50 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]',
    bgSoft: 'bg-[#150E11]/45 backdrop-blur-xl',
    border: 'border-white/15',
    textPrimary: 'text-[#FBF7F8]',
    textSecondary: 'text-[#9F8D93]',
    accentHex: '#E11D48',
    bg: 'bg-[#E11D48]',
    hover: 'hover:bg-[#BE123C]',
    text: 'text-[#E11D48]',
    softBg: 'bg-[#E11D48]/15',
    ring: 'ring-[#E11D48]',
    dot: 'bg-[#E11D48]',
  },
  industrial_steel: {
    label: 'Industrial Steel',
    subtitle: 'Minimalis & Glass Kokoh',
    isDarkDefault: true,
    bgMain: 'bg-[#111318]',
    bgCard: 'bg-[#1A1D24]/50 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]',
    bgSoft: 'bg-[#15181E]/45 backdrop-blur-xl',
    border: 'border-white/15',
    textPrimary: 'text-[#F1F5F9]',
    textSecondary: 'text-[#94A3B8]',
    accentHex: '#F59E0B',
    bg: 'bg-[#F59E0B]',
    hover: 'hover:bg-[#D97706]',
    text: 'text-[#F59E0B]',
    softBg: 'bg-[#F59E0B]/15',
    ring: 'ring-[#F59E0B]',
    dot: 'bg-[#F59E0B]',
  },
};

const PALETTE_KEYS: ThemePaletteKey[] = [
  'obsidian_dark',
  'nebula_glass',
  'warm_light',
  'soft_sage',
  'sepia_vintage',
  'nordic_mist',
  'monochrome_gallery',
  'midnight_forest',
  'midnight_neon',
  'crimson_night',
  'industrial_steel',
];

const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
const BULAN_SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const INITIAL_ALBUMS: string[] = [];

const padZero = (n: number) => String(n).padStart(2, '0');

const extractFileDateStr = (file: File, fallbackDate: string): string => {
  if (typeof file.lastModified === 'number' && !Number.isNaN(file.lastModified) && file.lastModified > 0) {
    const dt = new Date(file.lastModified);
    if (!Number.isNaN(dt.getTime())) {
      return `${dt.getFullYear()}-${padZero(dt.getMonth() + 1)}-${padZero(dt.getDate())}`;
    }
  }
  return fallbackDate;
};

const formatCountBadge = (num: number): string => {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(num);
};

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

const getManualPhotoTitle = (photo: Photo, driveFileNames: Record<string, string> = {}): string => {
  const rawName =
    driveFileNames[photo.id] ||
    (photo.camera && photo.camera !== 'Fujifilm X100VI' && photo.camera !== 'Pixora Studio'
      ? photo.camera
      : '');

  if (isAutoGeneratedTitle(photo.title, rawName)) {
    return '';
  }
  return (photo.title || '').trim();
};

const getPhotoFileName = (photo: Photo, driveFileNames: Record<string, string> = {}): string => {
  const rawName =
    driveFileNames[photo.id] ||
    (photo.camera && photo.camera !== 'Fujifilm X100VI' && photo.camera !== 'Pixora Studio'
      ? photo.camera
      : photo.title || 'foto');
  return getCleanFileName(rawName);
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

async function fetchDriveTokenSafe(): Promise<{
  configured: boolean;
  accessToken: string | null;
  folderId: string | null;
  reason?: string;
}> {
  try {
    const res = await fetch('/api/drive-token', { cache: 'no-store' });
    const data = await res.json();
    const accessToken = data.accessToken || data.access_token || data.token || null;
    const folderId = data.folderId || data.folder_id || data.rootFolderId || null;
    const configured = Boolean(data.configured && accessToken);
    return {
      configured,
      accessToken,
      folderId,
      reason: data.error || data.message,
    };
  } catch {
    return {
      configured: false,
      accessToken: null,
      folderId: null,
      reason: 'Gagal menghubungi endpoint /api/drive-token',
    };
  }
}

async function renameFileInGoogleDrive(driveUrl: string | null | undefined, newBaseName: string): Promise<string | null> {
  const fileId = extractDriveFileId(driveUrl || '');
  const cleanBase = newBaseName.trim();
  if (!fileId || !cleanBase) return null;

  const tokenData = await fetchDriveTokenSafe();
  if (!tokenData.configured || !tokenData.accessToken) return null;

  try {
    let ext = 'jpg';
    const metaRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}?fields=name,fileExtension&supportsAllDrives=true`,
      {
        headers: { Authorization: `Bearer ${tokenData.accessToken}` },
      }
    );
    if (metaRes.ok) {
      const meta = await metaRes.json();
      if (meta.fileExtension) {
        ext = String(meta.fileExtension).toLowerCase();
      } else if (meta.name && /\.[a-zA-Z0-9]+$/.test(meta.name)) {
        ext = meta.name.split('.').pop()!.toLowerCase();
      }
    }

    const hasExt = new RegExp(`\\.${ext}$`, 'i').test(cleanBase);
    const finalDriveName = hasExt ? cleanBase : `${cleanBase}.${ext}`;

    const patchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}?fields=id,name&supportsAllDrives=true`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${tokenData.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: finalDriveName }),
      }
    );

    if (!patchRes.ok) return null;
    const updated = await patchRes.json();
    return updated.name || finalDriveName;
  } catch {
    return null;
  }
}

async function deleteFilesFromGoogleDrive(driveUrls: string[]): Promise<void> {
  const fileIds = [...new Set(driveUrls.map(extractDriveFileId).filter((id): id is string => Boolean(id)))];
  if (fileIds.length === 0) return;

  const tokenData = await fetchDriveTokenSafe();
  if (!tokenData.configured || !tokenData.accessToken) return;

  try {
    await Promise.all(
      fileIds.map(async (fileId) => {
        const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?supportsAllDrives=true`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${tokenData.accessToken}` },
        });
        if (!res.ok) {
          await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?supportsAllDrives=true`, {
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

  const tokenData = await fetchDriveTokenSafe();
  if (!tokenData.configured || !tokenData.accessToken) return;

  try {
    const safeName = cleanName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const parentClause = tokenData.folderId ? ` and '${tokenData.folderId}' in parents` : '';
    const query = `name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder'${parentClause} and trashed = false`;
    const searchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
      {
        headers: { Authorization: `Bearer ${tokenData.accessToken}` },
      }
    );

    if (!searchRes.ok) return;
    const searchData = await searchRes.json();
    const folders: { id: string }[] = searchData.files || [];

    await Promise.all(
      folders.map(async (folder) => {
        const delRes = await fetch(`https://www.googleapis.com/drive/v3/files/${folder.id}?supportsAllDrives=true`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${tokenData.accessToken}` },
        });
        if (!delRes.ok) {
          await fetch(`https://www.googleapis.com/drive/v3/files/${folder.id}?supportsAllDrives=true`, {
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
  parentFolderId: string | null
): Promise<string | null> {
  const cleanName = (albumName || 'Album').trim();
  const safeName = cleanName.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

  try {
    const parentClause = parentFolderId ? ` and '${parentFolderId}' in parents` : '';
    const query = `name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder'${parentClause} and trashed = false`;
    const searchRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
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

    const folderBody: { name: string; mimeType: string; parents?: string[] } = {
      name: cleanName,
      mimeType: 'application/vnd.google-apps.folder',
    };
    if (parentFolderId) {
      folderBody.parents = [parentFolderId];
    }

    const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id&supportsAllDrives=true', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(folderBody),
    });

    if (createRes.ok) {
      const created = await createRes.json();
      if (created.id) return created.id;
    }
  } catch {
    // Fallback ke folder induk
  }

  return parentFolderId;
}

async function uploadOriginalToGoogleDrive(
  file: File,
  accessToken: string,
  targetFolderId: string | null
): Promise<{ url: string; name: string } | null> {
  try {
    const metadata: { name: string; parents?: string[] } = {
      name: file.name,
    };
    if (targetFolderId) {
      metadata.parents = [targetFolderId];
    }

    const formData = new FormData();
    formData.append(
      'metadata',
      new Blob([JSON.stringify(metadata)], { type: 'application/json' })
    );
    formData.append('file', file);

    const uploadRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,webContentLink&supportsAllDrives=true',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: formData,
      }
    );

    if (!uploadRes.ok) return null;
    const uploaded = await uploadRes.json();

    if (uploaded.id) {
      await fetch(`https://www.googleapis.com/drive/v3/files/${uploaded.id}/permissions?supportsAllDrives=true`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role: 'reader', type: 'anyone' }),
      }).catch(() => {});
    }

    const link = uploaded.webViewLink || uploaded.webContentLink || (uploaded.id ? `https://drive.google.com/file/d/${uploaded.id}/view` : null);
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
  palette: ThemePaletteSpec;
  compact?: boolean;
}

function AlbumDropdown({
  value,
  albums,
  onChange,
  onAddAlbum,
  placeholder = 'Ketik atau pilih folder album...',
  direction = 'down',
  palette,
  compact = false
}: AlbumDropdownProps) {
  const [open, setOpen] = useState(false);
  const [inputText, setInputText] = useState(value || '');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setInputText(value || '');
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const trimmedInput = inputText.trim();
  const filtered = albums.filter((a) => a.toLowerCase().includes(trimmedInput.toLowerCase()));
  const exactExists = albums.some((a) => a.toLowerCase() === trimmedInput.toLowerCase());

  const handleConfirmAdd = () => {
    const clean = trimmedInput;
    if (!clean) return;
    if (!exactExists) {
      onAddAlbum(clean);
    }
    onChange(clean);
    setInputText(clean);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1 min-w-0">
          <input
            type="text"
            value={inputText}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              const nextVal = e.target.value;
              setInputText(nextVal);
              onChange(nextVal);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && trimmedInput && !exactExists) {
                e.preventDefault();
                handleConfirmAdd();
              } else if (e.key === 'Escape') {
                setOpen(false);
              }
            }}
            placeholder={placeholder}
            className={`w-full pr-7 text-left transition focus:outline-none ${
              compact
                ? 'px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 text-zinc-100 placeholder:text-zinc-400'
                : `px-3 py-2 rounded-xl ${palette.bgMain}/60 border ${palette.border} ${palette.textPrimary} text-xs font-medium`
            }`}
          />
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 cursor-pointer"
            aria-label="Buka daftar album"
          >
            <ChevronDown className={`w-3.5 h-3.5 ${palette.text} transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {trimmedInput && !exactExists && (
          <button
            type="button"
            onClick={handleConfirmAdd}
            className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl ${palette.bg} text-white text-xs font-semibold shrink-0 shadow-xs cursor-pointer transition`}
          >
            <Plus className="w-3.5 h-3.5 text-white" />
            <span>Tambah</span>
          </button>
        )}
      </div>

      {open && (filtered.length > 0 || (trimmedInput && !exactExists)) && (
        <div
          className={`absolute left-0 right-0 z-[80] rounded-2xl ${palette.bgCard} border ${palette.border} shadow-2xl overflow-hidden ${palette.textPrimary} ${
            direction === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          }`}
        >
          <div className="max-h-40 overflow-y-auto p-1.5 space-y-0.5">
            {filtered.map((alb) => (
              <button
                key={alb}
                type="button"
                onClick={() => {
                  onChange(alb);
                  setInputText(alb);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium text-left transition cursor-pointer ${
                  value === alb
                    ? `${palette.bg} text-white font-semibold`
                    : `${palette.textPrimary} hover:bg-black/5 dark:hover:bg-white/10`
                }`}
              >
                <span className="truncate">{alb}</span>
                {value === alb && <Check className="w-3.5 h-3.5 shrink-0 text-white" />}
              </button>
            ))}

            {trimmedInput && !exactExists && (
              <button
                type="button"
                onClick={handleConfirmAdd}
                className={`w-full flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold ${palette.softBg} ${palette.textPrimary} transition cursor-pointer`}
              >
                <Plus className={`w-3.5 h-3.5 shrink-0 ${palette.text}`} />
                <span className="truncate">+ Tambah &ldquo;{trimmedInput}&rdquo;</span>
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
  const [paletteKey, setPaletteKey] = useState<ThemePaletteKey>('obsidian_dark');
  const [darkMode, setDarkMode] = useState(true);

  const [showMobileCalendar, setShowMobileCalendar] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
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
  const [showCarouselInfo, setShowCarouselInfo] = useState(false);
  const [activeCommentPhotoId, setActiveCommentPhotoId] = useState<string | null>(null);
  const [activeEmotePickerId, setActiveEmotePickerId] = useState<string | null>(null);
  const [activeShareMenuId, setActiveShareMenuId] = useState<string | null>(null);
  const [showMoreActionsMenu, setShowMoreActionsMenu] = useState(false);

  const [photoEmoteCounts, setPhotoEmoteCounts] = useState<Record<string, Record<string, number>>>({});
  const [userReactions, setUserReactions] = useState<Record<string, UserPhotoReaction>>({});
  const [photoComments, setPhotoComments] = useState<Record<string, PhotoCommentItem[]>>({});
  const [commentInput, setCommentInput] = useState('');
  const [slideshow, setSlideshow] = useState(false);
  const [inlineSaved, setInlineSaved] = useState(false);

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

  const persistComments = (next: Record<string, PhotoCommentItem[]>) => {
    setPhotoComments(next);
    try {
      localStorage.setItem('pixora_photo_comments_v1', JSON.stringify(next));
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

  const handleAddComment = (photo: Photo, e: React.FormEvent) => {
    e.preventDefault();
    const clean = commentInput.trim();
    if (!clean) return;

    const newItem: PhotoCommentItem = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      author: (displayName || profile.full_name || profile.email?.split('@')[0] || 'Anggota Pixora').trim(),
      text: clean,
      createdAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };

    const existing = photoComments[photo.id] || [];
    persistComments({
      ...photoComments,
      [photo.id]: [...existing, newItem],
    });
    setCommentInput('');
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
    const isCommentOpen = activeCommentPhotoId === photo.id;
    const isEmoteOpen = activeEmotePickerId === photo.id;
    const isShareOpen = activeShareMenuId === photo.id;
    const selectedEmoteObj = EMOTE_OPTIONS.find((em) => em.key === userReact?.emoteKey);
    const editable = canModify(photo);

    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-30 flex flex-col items-center gap-2 pb-1 shrink-0"
      >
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
            <div className="absolute left-full ml-2 bottom-0 z-40 flex items-center gap-1 px-2.5 py-2 rounded-2xl bg-zinc-900/90 backdrop-blur-2xl border border-white/15 shadow-2xl animate-modal">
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
                    <span className="text-[9px] font-semibold text-zinc-200 mt-1 leading-none">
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
              <span className="text-base leading-none">{selectedEmoteObj.emoji}</span>
            ) : (
              <ThumbsUp
                strokeWidth={2.2}
                className={`w-5 h-5 ${isLikedByUser ? `fill-current ${palette.text}` : palette.text}`}
              />
            )}
          </button>
          <span className="text-[11px] font-mono font-bold text-white leading-none -mt-0.5 drop-shadow">
            {formatCountBadge(likeDisplay)}
          </span>
        </div>

        <div className="flex flex-col items-center">
          <button
            type="button"
            onClick={() => {
              setActiveEmotePickerId(null);
              setActiveShareMenuId(null);
              setShowMoreActionsMenu(false);
              setShowCarouselInfo(false);
              setActiveCommentPhotoId((prev) => (prev === photo.id ? null : photo.id));
            }}
            title="Komentar"
            className="w-8 h-8 flex items-center justify-center hover:scale-110 active:scale-95 transition cursor-pointer"
          >
            <MessageCircle
              strokeWidth={2.2}
              className={`w-5 h-5 ${isCommentOpen ? palette.text : 'text-white'}`}
            />
          </button>
          <span
            className={`text-[11px] font-mono font-bold leading-none mt-0.5 drop-shadow ${
              isCommentOpen ? palette.text : 'text-white'
            }`}
          >
            {formatCountBadge(commentsList.length)}
          </span>
        </div>

        <div className="relative flex flex-col items-center">
          {isShareOpen && (
            <div className="absolute left-full ml-2 bottom-0 z-40 w-48 rounded-2xl bg-zinc-900/90 backdrop-blur-2xl border border-white/15 p-2 shadow-2xl space-y-1 animate-modal">
              <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                Bagikan ke
              </div>
              <button
                type="button"
                onClick={() => handleShareToSocial('whatsapp', photo)}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-zinc-100 hover:bg-white/10 transition cursor-pointer"
              >
                <span>WhatsApp</span>
                <ExternalLink className={`w-3.5 h-3.5 ${palette.text}`} />
              </button>
              <button
                type="button"
                onClick={() => handleShareToSocial('threads', photo)}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-zinc-100 hover:bg-white/10 transition cursor-pointer"
              >
                <span>Threads</span>
                <ExternalLink className={`w-3.5 h-3.5 ${palette.text}`} />
              </button>
              <button
                type="button"
                onClick={() => handleShareToSocial('facebook', photo)}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-zinc-100 hover:bg-white/10 transition cursor-pointer"
              >
                <span>Facebook</span>
                <ExternalLink className={`w-3.5 h-3.5 ${palette.text}`} />
              </button>
              <button
                type="button"
                onClick={() => handleShareToSocial('instagram', photo)}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-zinc-100 hover:bg-white/10 transition cursor-pointer"
              >
                <span>Instagram</span>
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
            <Forward strokeWidth={2.2} className={`w-5 h-5 ${palette.text}`} />
          </button>
        </div>

        {!compact && (
          <div className="relative flex flex-col items-center">
            {showMoreActionsMenu && (
              <div className="absolute left-full ml-2 bottom-0 z-40 w-44 rounded-2xl bg-zinc-900/90 backdrop-blur-2xl border border-white/15 p-1.5 shadow-2xl space-y-1 animate-modal">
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
                        setShowCarouselInfo(false);
                        setActiveCommentPhotoId(null);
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
              <MoreHorizontal strokeWidth={2.2} className={`w-5 h-5 ${palette.text}`} />
            </button>
          </div>
        )}
      </div>
    );
  };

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
    const cleaned = next.filter((a: string) => a.toLowerCase() !== 'umum' && a.toLowerCase() !== 'publik');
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
  }, []);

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
      if (runDriveSync) {
        syncDeletedDrivePhotos(loaded, false);
      }
      return;
    }
    setLoading(false);
  }, [fetchSharedAlbums, syncDeletedDrivePhotos]);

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
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchPhotos, fetchSharedAlbums]);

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
        setActiveCommentPhotoId(null);
        setActiveEmotePickerId(null);
        setActiveShareMenuId(null);
        setShowMoreActionsMenu(false);
      } else if (!isTyping && filteredPhotos.length > 1) {
        if (e.key === 'ArrowLeft') {
          setCarouselIndex((prev) => (prev === null ? null : (prev - 1 + filteredPhotos.length) % filteredPhotos.length));
          setCarouselZoom(1);
          setActiveEmotePickerId(null);
          setActiveShareMenuId(null);
          setShowMoreActionsMenu(false);
        } else if (e.key === 'ArrowRight') {
          setCarouselIndex((prev) => (prev === null ? null : (prev + 1) % filteredPhotos.length));
          setCarouselZoom(1);
          setActiveEmotePickerId(null);
          setActiveShareMenuId(null);
          setShowMoreActionsMenu(false);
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
      setActiveEmotePickerId(null);
      setActiveShareMenuId(null);
      setShowMoreActionsMenu(false);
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
        if (renamedDrive) {
          finalDriveName = renamedDrive;
        }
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

    let driveConfig: { accessToken: string; folderId: string | null } | null = null;
    let driveWarning = '';
    if (filesToUpload.length > 0) {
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
          setUploadProgress(`[${i + 1}/${filesToUpload.length}] Mengunggah asli ke folder "${albumVal}" Google Drive...`);
          const driveRes = await uploadOriginalToGoogleDrive(file, driveConfig.accessToken, driveConfig.folderId);
          if (driveRes) {
            driveLink = driveRes.url;
            driveFileName = driveRes.name;
            driveSuccessCount++;
          } else if (!driveWarning) {
            driveWarning = 'Gagal mengunggah file asli ke Google Drive';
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
        const perPhotoTitle = (fileTitles[i] || '').trim();
        const generalTitle = form.title.trim();

        const finalTitle =
          perPhotoTitle ||
          (generalTitle
            ? filesToUpload.length > 1
              ? `${generalTitle} (${i + 1})`
              : generalTitle
            : '');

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
      setActiveCommentPhotoId(null);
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

  const activeCarouselPhoto = carouselIndex !== null ? filteredPhotos[carouselIndex] : null;
  const prevCarouselPhoto =
    carouselIndex !== null && filteredPhotos.length > 1
      ? filteredPhotos[(carouselIndex - 1 + filteredPhotos.length) % filteredPhotos.length]
      : null;
  const nextCarouselPhoto =
    carouselIndex !== null && filteredPhotos.length > 1
      ? filteredPhotos[(carouselIndex + 1) % filteredPhotos.length]
      : null;

  const activeCommentPhoto = activeCommentPhotoId
    ? photos.find((p) => p.id === activeCommentPhotoId) || activeCarouselPhoto
    : null;
  const activeCommentList = activeCommentPhoto ? photoComments[activeCommentPhoto.id] || [] : [];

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
        className={`relative min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden flex flex-col ${palette.bgMain} ${palette.textPrimary} [-webkit-text-size-adjust:100%] ${
          isAnyPopupOpen ? 'overflow-hidden h-[100dvh]' : ''
        }`}
      >
        {/* AMBIENT GLASS GLOW */}
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <div className={`absolute -top-32 -left-24 w-[360px] h-[360px] sm:w-[520px] sm:h-[520px] rounded-full ${palette.softBg} blur-[110px] opacity-80`} />
          <div className={`absolute bottom-0 right-0 w-[300px] h-[300px] sm:w-[460px] sm:h-[460px] rounded-full ${palette.softBg} blur-[120px] opacity-60`} />
        </div>

        {toast && (
          <div className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-[95] px-4 py-3 rounded-2xl bg-zinc-900/90 backdrop-blur-2xl text-white border border-white/15 shadow-2xl text-xs font-medium text-center sm:text-left animate-modal">
            {toast}
          </div>
        )}

        {/* HEADER PIXORA GLASS */}
        <header className={`relative shrink-0 sticky top-0 z-30 ${palette.bgCard} border-b ${palette.border} pt-[max(0.25rem,env(safe-area-inset-top))]`}>
          <div className="w-full px-3 sm:px-6 h-13 sm:h-16 flex items-center justify-between gap-2">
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
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-semibold ${neutralHeaderBtnClass}`}
                >
                  <ShieldCheck className={`w-4 h-4 ${palette.text}`} />
                  <span className="hidden sm:inline">Admin</span>
                </button>
              )}

              <button
                onClick={toggleTheme}
                title={darkMode ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
                className={`p-2 sm:p-2.5 ${neutralHeaderBtnClass}`}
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
                className={`hidden lg:flex p-2.5 rounded-xl border transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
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
                className={`flex items-center gap-1.5 p-2 sm:px-3 sm:py-2.5 text-xs font-semibold ${neutralHeaderBtnClass}`}
              >
                <LogOut className={`w-4 h-4 ${palette.text}`} />
                <span className="hidden md:inline">Keluar</span>
              </button>
            </div>
          </div>
        </header>

        {/* KONTEN UTAMA FULL-PAGE */}
        <main className="relative z-10 flex-1 w-full px-2.5 sm:px-6 py-2.5 sm:py-4 lg:py-5 flex flex-col lg:flex-row gap-3 sm:gap-5 lg:gap-6 lg:overflow-hidden min-h-0">

          {/* SIDEBAR KALENDER */}
          <aside
            className={`${
              showMobileCalendar ? 'block' : 'hidden'
            } lg:block w-full lg:w-[355px] xl:w-[375px] shrink-0 lg:h-full space-y-3.5 pb-2 overscroll-contain ${
              isAnyPopupOpen ? 'overflow-hidden' : 'lg:overflow-y-auto no-scrollbar'
            }`}
          >
            <div className={`${palette.bgCard} rounded-2xl sm:rounded-3xl border ${palette.border} p-3.5 sm:p-5 shadow-sm`}>
              <div className={`grid grid-cols-4 gap-1 p-1 rounded-2xl ${palette.bgSoft} border ${palette.border} mb-3.5`}>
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
                    className={`py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                      quickFilter === key
                        ? `${palette.bg} text-white shadow-sm`
                        : `${palette.textSecondary} hover:opacity-85`
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-1">
                  <select
                    value={calMonth}
                    onChange={(e) => setCalMonth(Number(e.target.value))}
                    className={`font-editorial font-bold text-base sm:text-lg ${palette.textPrimary} bg-transparent px-1.5 py-1 rounded-xl cursor-pointer focus:outline-none`}
                  >
                    {NAMA_BULAN.map((nama, i) => (
                      <option key={nama} value={i} className="bg-zinc-900 text-zinc-100 text-sm font-sans">
                        {nama}
                      </option>
                    ))}
                  </select>
                  <select
                    value={calYear}
                    onChange={(e) => setCalYear(Number(e.target.value))}
                    className={`font-mono font-semibold text-xs sm:text-sm ${palette.textSecondary} bg-transparent px-1.5 py-1 rounded-xl cursor-pointer focus:outline-none`}
                  >
                    {Array.from({ length: 11 }, (_, i) => 2020 + i).map((y) => (
                      <option key={y} value={y} className="bg-zinc-900 text-zinc-100">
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
                    className={`p-1.5 rounded-xl ${palette.text} hover:opacity-80 transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent]`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (calMonth === 11) { setCalMonth(0); setCalYear(calYear + 1); }
                      else setCalMonth(calMonth + 1);
                    }}
                    className={`p-1.5 rounded-xl ${palette.text} hover:opacity-80 transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent]`}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className={`grid grid-cols-7 gap-1 text-center mb-1.5 text-[10px] font-mono font-semibold uppercase ${palette.textSecondary}`}>
                <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span>
                <span className={palette.text}>Sab</span><span className={palette.text}>Min</span>
              </div>

              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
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
                      className={`group relative aspect-square rounded-xl sm:rounded-2xl overflow-hidden flex flex-col items-center justify-center text-xs font-mono transition-transform duration-200 cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                        isSelected
                          ? `${dayPhotos.length === 0 ? `${palette.bg} text-white` : ''} ring-2 ${palette.ring} scale-105 shadow-md z-10 font-bold`
                          : isToday
                          ? `ring-2 ${palette.ring} font-bold`
                          : ''
                      } ${
                        dayPhotos.length > 0
                          ? 'text-white font-bold shadow-sm'
                          : isSelected
                          ? ''
                          : `${palette.textSecondary} hover:opacity-80`
                      }`}
                    >
                      {dayPhotos.length > 0 && (
                        <>
                          <img src={dayPhotos[0].url} alt="" decoding="async" className="absolute inset-0 w-full h-full object-cover object-[50%_22%]" />
                          <div className="absolute inset-0 bg-black/40 group-hover:bg-black/25 transition-colors" />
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

              <div className={`mt-3.5 pt-3 border-t ${palette.border} space-y-2`}>
                <div className={`flex items-center justify-between text-[11px] font-semibold ${palette.textSecondary}`}>
                  <span className="flex items-center gap-1.5">
                    <CalendarSearch className={`w-3.5 h-3.5 ${palette.text}`} /> Rentang Kustom
                  </span>
                  {(rangeStart || rangeEnd) && (
                    <button
                      onClick={() => { setRangeStart(''); setRangeEnd(''); setQuickFilter('all'); }}
                      className={`text-[10px] ${palette.text} hover:underline cursor-pointer`}
                    >
                      Hapus
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className={`block text-[9px] font-mono uppercase ${palette.textSecondary} mb-1`}>Dari</span>
                    <IndoDateInput
                      value={rangeStart}
                      onChange={(val) => { setRangeStart(val); setQuickFilter(val || rangeEnd ? 'range' : 'all'); }}
                      placeholder="Pilih tanggal"
                      showIcon={false}
                      className={`w-full px-2.5 py-2 rounded-xl ${palette.bgSoft} border ${palette.border} text-[11px] font-medium`}
                    />
                  </div>
                  <div>
                    <span className={`block text-[9px] font-mono uppercase ${palette.textSecondary} mb-1`}>Sampai</span>
                    <IndoDateInput
                      value={rangeEnd}
                      onChange={(val) => { setRangeEnd(val); setQuickFilter(rangeStart || val ? 'range' : 'all'); }}
                      placeholder="Pilih tanggal"
                      showIcon={false}
                      className={`w-full px-2.5 py-2 rounded-xl ${palette.bgSoft} border ${palette.border} text-[11px] font-medium`}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className={`${palette.bgCard} rounded-2xl sm:rounded-3xl border ${palette.border} p-3.5 sm:p-5 shadow-sm`}>
              <div className="flex items-center justify-between mb-2.5">
                <span className={`text-xs font-bold uppercase tracking-wider ${palette.textSecondary} flex items-center gap-1.5`}>
                  <Flame className={`w-3.5 h-3.5 ${palette.text}`} /> Aktivitas {calYear}
                </span>
                <span className={`text-xs font-mono ${palette.text} font-semibold`}>
                  {monthCounts.reduce((a, b) => a + b, 0)} foto
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5 mb-3">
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
                      className={`py-1.5 rounded-xl text-center border text-[10px] transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                        isSel
                          ? `${palette.bg} text-white border-transparent shadow-sm scale-105`
                          : count >= 1
                          ? `${palette.bgSoft} ${palette.textPrimary} ${palette.border} hover:opacity-85`
                          : `${palette.bgSoft} ${palette.textSecondary} border-transparent hover:opacity-85`
                      }`}
                    >
                      <div className="font-bold">{label}</div>
                      <div className={`font-mono mt-0.5 ${isSel ? 'text-white/90' : count >= 1 ? palette.text : 'opacity-70'}`}>
                        {count || '·'}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className={`grid grid-cols-3 gap-2 pt-2.5 border-t ${palette.border} text-center`}>
                <div className={`${palette.bgSoft} rounded-2xl p-2`}>
                  <p className={`font-mono font-bold text-sm sm:text-base ${palette.textPrimary}`}>{stats.total}</p>
                  <p className={`text-[10px] ${palette.textSecondary}`}>Total Foto</p>
                </div>
                <div className={`${palette.bgSoft} rounded-2xl p-2`}>
                  <p className={`font-mono font-bold text-sm sm:text-base ${palette.textPrimary}`}>{stats.days}</p>
                  <p className={`text-[10px] ${palette.textSecondary}`}>Hari Aktif</p>
                </div>
                <div className={`${palette.bgSoft} rounded-2xl p-2`}>
                  <p className={`font-mono font-bold text-sm sm:text-base ${palette.text}`}>{stats.favs}</p>
                  <p className={`text-[10px] ${palette.textSecondary}`}>Favorit</p>
                </div>
              </div>
            </div>
          </aside>

          {/* KANVAS GALERI KANAN */}
          <section className="flex-1 w-full min-w-0 flex flex-col lg:h-full lg:overflow-hidden gap-2.5 sm:gap-4 lg:gap-5">
            {/* BILAH KONTROL GALERI GLASS */}
            <div className={`shrink-0 ${palette.bgCard} rounded-2xl sm:rounded-3xl border ${palette.border} p-3 sm:p-5 space-y-2.5 sm:space-y-3.5 shadow-sm`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
                <div>
                  <h2 className={`font-editorial font-bold text-base sm:text-[26px] ${palette.textPrimary} leading-tight`}>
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
                  <p className={`text-[11px] sm:text-xs ${palette.textSecondary} mt-0.5 hidden sm:block`}>
                    {viewMode === 'masonry'
                      ? 'Masonry View — rasio asli foto tersusun dinamis tanpa terpotong.'
                      : viewMode === 'grid'
                      ? 'Uniform Grid — kotak seragam full-frame dengan komposisi proporsional.'
                      : viewMode === 'timeline'
                      ? 'Timeline View — jurnal kronologis berurutan.'
                      : 'Album Hierarchy — struktur folder album yang dapat dibuka dan ditutup.'}
                  </p>
                </div>

                <div className={`${palette.bgSoft} p-1 rounded-xl grid grid-cols-4 sm:flex items-center justify-between sm:justify-start border ${palette.border} w-full sm:w-auto`}>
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

              <div className={`flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2.5 sm:pt-3 border-t ${palette.border}`}>
                <div className="flex items-center gap-1.5 flex-1 min-w-0">
                  <div className="relative flex-1 min-w-0">
                    <Search className={`w-3.5 h-3.5 ${palette.text} absolute left-3 top-1/2 -translate-y-1/2`} />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari judul, album, lokasi..."
                      className={`w-full pl-8 pr-3 py-2 rounded-xl ${palette.bgSoft} border ${palette.border} ${palette.textPrimary} text-xs focus:outline-none transition`}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => searchInputRef.current?.focus()}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold ${palette.bgSoft} ${palette.textPrimary} hover:opacity-90 border ${palette.border} transition cursor-pointer shrink-0 touch-manipulation [-webkit-tap-highlight-color:transparent]`}
                  >
                    <Search className={`w-3.5 h-3.5 ${palette.text}`} />
                    <span>Cari</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <select
                    value={selectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    className={`px-2 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-semibold ${palette.bgSoft} border ${palette.border} ${palette.textPrimary} cursor-pointer truncate sm:max-w-[170px]`}
                  >
                    <option value="Semua" className="bg-zinc-900 text-zinc-100">Lokasi ({uniqueLocations.length})</option>
                    {uniqueLocations.map((loc) => (
                      <option key={loc} value={loc} className="bg-zinc-900 text-zinc-100">{loc}</option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')}
                    className={`flex items-center justify-center gap-1 px-2 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-semibold ${palette.bgSoft} border ${palette.border} ${palette.textPrimary} hover:opacity-90 transition cursor-pointer shrink-0 touch-manipulation [-webkit-tap-highlight-color:transparent]`}
                  >
                    <ArrowDownUp className={`w-3.5 h-3.5 ${palette.text}`} />
                    <span>{sortOrder === 'desc' ? 'Terbaru' : 'Terlama'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setQuickAlbumName(''); setShowAddAlbumModal(true); }}
                    title="Tambah Album Baru"
                    className={`flex items-center justify-center gap-1 px-2 sm:px-3 py-2 rounded-xl text-[11px] sm:text-xs font-semibold ${palette.bgSoft} ${palette.textPrimary} hover:opacity-90 border ${palette.border} transition cursor-pointer shrink-0 touch-manipulation [-webkit-tap-highlight-color:transparent]`}
                  >
                    <FolderPlus className={`w-3.5 h-3.5 ${palette.text}`} />
                    <span>Album</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
                  {filterAlbumPills.map((alb) => (
                    <button
                      key={alb}
                      onClick={() => setSelectedAlbum(alb)}
                      className={`px-3 py-1 rounded-xl text-[11px] sm:text-xs font-semibold whitespace-nowrap transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                        selectedAlbum === alb
                          ? `${palette.bg} text-white shadow-sm`
                          : `${palette.bgSoft} ${palette.textSecondary} hover:opacity-85`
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
                    className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                      selectionMode
                        ? `${palette.bg} text-white border-transparent shadow-sm`
                        : `${palette.bgSoft} ${palette.textPrimary} hover:opacity-90 ${palette.border}`
                    }`}
                  >
                    <CheckSquare className={`w-3.5 h-3.5 ${selectionMode ? 'text-white' : palette.text}`} />
                    <span>Pilih</span>
                  </button>

                  {hasActiveFilter && (
                    <button
                      onClick={resetAllFilters}
                      className={`${neutralBtnClass} shrink-0`}
                    >
                      <RotateCcw className={`w-3.5 h-3.5 ${palette.text}`} />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* AREA SCROLL KHUSUS FOTO GALERI */}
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
                    Belum ada foto pada tanggal atau filter ini. Kamu bisa langsung mengunggah momen baru di sini.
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
                      className={`${neutralBtnClass} px-4 py-2`}
                    >
                      <Plus className={`w-3.5 h-3.5 ${palette.text}`} />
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
                          else {
                            setCarouselZoom(1);
                            setShowCarouselInfo(false);
                            setActiveCommentPhotoId(null);
                            setActiveEmotePickerId(null);
                            setActiveShareMenuId(null);
                            setShowMoreActionsMenu(false);
                            setCarouselIndex(idx);
                          }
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
                        else {
                          setCarouselZoom(1);
                          setShowCarouselInfo(false);
                          setActiveCommentPhotoId(null);
                          setActiveEmotePickerId(null);
                          setActiveShareMenuId(null);
                          setShowMoreActionsMenu(false);
                          setCarouselIndex(idx);
                        }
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
                            className={`self-start sm:self-center ${neutralBtnClass}`}
                          >
                            <Plus className={`w-3.5 h-3.5 ${palette.text}`} />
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
                                  else {
                                    setCarouselZoom(1);
                                    setShowCarouselInfo(false);
                                    setActiveCommentPhotoId(null);
                                    setActiveEmotePickerId(null);
                                    setActiveShareMenuId(null);
                                    setShowMoreActionsMenu(false);
                                    setCarouselIndex(filteredPhotos.findIndex((p) => p.id === photo.id));
                                  }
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
                                      <span className="inline-flex items-center gap-1 font-mono text-[10px]">
                                        <MessageCircle className={`w-3 h-3 ${palette.text}`} />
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
                                  else {
                                    setCarouselZoom(1);
                                    setShowCarouselInfo(false);
                                    setActiveCommentPhotoId(null);
                                    setActiveEmotePickerId(null);
                                    setActiveShareMenuId(null);
                                    setShowMoreActionsMenu(false);
                                    setCarouselIndex(filteredPhotos.findIndex((p) => p.id === photo.id));
                                  }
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
                            className={`${neutralBtnClass} shrink-0`}
                          >
                            <Plus className={`w-3.5 h-3.5 ${palette.text}`} />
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
                                  else {
                                    setCarouselZoom(1);
                                    setShowCarouselInfo(false);
                                    setActiveCommentPhotoId(null);
                                    setActiveEmotePickerId(null);
                                    setActiveShareMenuId(null);
                                    setShowMoreActionsMenu(false);
                                    setCarouselIndex(filteredPhotos.findIndex((p) => p.id === photo.id));
                                  }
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

        {/* BOTTOM NAVIGATION BAR GLASS KHUSUS MOBILE */}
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

        {/* MODAL TAMBAH ALBUM CEPAT */}
        {showAddAlbumModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xl p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className={`${palette.bgCard} rounded-2xl sm:rounded-3xl max-w-md w-full border ${palette.border} overflow-hidden shadow-2xl animate-modal max-h-[86dvh] flex flex-col`}>
              <div className={`px-4 sm:px-6 py-3.5 sm:py-4 border-b ${palette.border} flex items-center justify-between gap-3 shrink-0`}>
                <div className="flex items-center gap-2">
                  <FolderPlus className={`w-5 h-5 ${palette.text}`} />
                  <h3 className="font-editorial font-bold text-base sm:text-xl">Tambah Album Baru</h3>
                </div>
                <button
                  onClick={() => setShowAddAlbumModal(false)}
                  className="p-2 rounded-xl hover:opacity-80 shrink-0 cursor-pointer"
                >
                  <X className={`w-5 h-5 ${palette.text}`} />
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
                className="p-4 sm:p-6 space-y-4 overflow-y-auto"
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
                    className={`w-full px-3.5 py-2.5 rounded-xl ${palette.bgSoft} border ${palette.border} text-xs focus:outline-none`}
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
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xl p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className={`${palette.bgCard} rounded-2xl sm:rounded-3xl max-w-xl w-full border ${palette.border} overflow-hidden shadow-2xl animate-modal max-h-[86dvh] flex flex-col`}>
              <div className={`px-4 sm:px-6 py-3.5 sm:py-4 border-b ${palette.border} flex items-center justify-between gap-3 shrink-0`}>
                <div className="flex items-center gap-2">
                  <Settings className={`w-5 h-5 ${palette.text}`} />
                  <h3 className="font-editorial font-bold text-base sm:text-xl">Pengaturan Pixora</h3>
                </div>
                <button
                  onClick={() => { setShowSettings(false); setEditingAlbumName(null); }}
                  className="p-2 rounded-xl hover:opacity-80 shrink-0 cursor-pointer"
                >
                  <X className={`w-5 h-5 ${palette.text}`} />
                </button>
              </div>

              <div className="px-4 sm:px-6 pt-3.5 shrink-0">
                <div className={`grid grid-cols-4 gap-1 p-1 rounded-2xl ${palette.bgSoft} border ${palette.border}`}>
                  {([
                    ['appearance', Palette, 'Palet'],
                    ['profile', User, 'Profil'],
                    ['albums', Folder, 'Album'],
                    ['sync', RefreshCw, 'Sinkron']
                  ] as const).map(([tabKey, Icon, label]) => {
                    const active = settingsTab === tabKey;
                    return (
                      <button
                        key={tabKey}
                        onClick={() => setSettingsTab(tabKey)}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-[11px] sm:text-xs font-semibold transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                          active ? `${palette.bg} text-white shadow-sm` : `${palette.textSecondary} hover:opacity-85`
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : palette.text}`} />
                        <span className="hidden sm:inline">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 sm:p-6 space-y-5 overflow-y-auto">
                {settingsTab === 'appearance' && (
                  <div>
                    <label className={`block text-xs font-semibold ${palette.textSecondary} uppercase tracking-wider mb-2.5`}>
                      Pilihan Palet Tema Glass ({PALETTE_KEYS.length} Palet)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {PALETTE_KEYS.map((key) => {
                        const spec = THEME_PALETTES[key];
                        const active = paletteKey === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => changePalette(key)}
                            className={`flex items-center justify-between gap-3 p-3 rounded-2xl border text-left transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                              active
                                ? `${spec.bg} text-white border-transparent shadow-sm`
                                : `${palette.bgSoft} ${palette.border} ${palette.textPrimary} hover:opacity-90`
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold truncate">{spec.label}</p>
                              <p className={`text-[10px] truncate mt-0.5 ${active ? 'text-white/85' : palette.textSecondary}`}>
                                {spec.subtitle}
                              </p>
                            </div>
                            <span className={`w-4 h-4 rounded-full shrink-0 border border-white/30 ${active ? 'bg-white' : spec.dot}`} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {settingsTab === 'profile' && (
                  <form onSubmit={saveProfileName} className="space-y-4">
                    <div className={`p-3.5 rounded-2xl ${palette.bgSoft} border ${palette.border} text-xs space-y-1`}>
                      <div className="flex justify-between gap-2">
                        <span className={palette.textSecondary}>Email</span>
                        <span className="font-mono truncate">{profile.email}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className={palette.textSecondary}>Peran Akun</span>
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
                        className={`w-full px-3.5 py-2.5 rounded-xl ${palette.bgSoft} border ${palette.border} text-xs focus:outline-none`}
                      />
                    </div>

                    <div className={`flex items-center justify-between pt-2 border-t ${palette.border}`}>
                      <button
                        type="button"
                        onClick={onLogout}
                        className={neutralBtnClass}
                      >
                        <LogOut className={`w-3.5 h-3.5 ${palette.text}`} /> Keluar Akun
                      </button>
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className={`${neutralBtnClass} px-5 py-2 disabled:opacity-50 ${savingProfile ? `${palette.bg} text-white border-transparent` : ''}`}
                      >
                        {savingProfile ? 'Menyimpan...' : 'Simpan Nama'}
                      </button>
                    </div>
                  </form>
                )}

                {settingsTab === 'albums' && (
                  <div className="space-y-4">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (newAlbumInput.trim()) {
                          await handleAddAlbum(newAlbumInput);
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
                        className={`flex-1 px-3.5 py-2.5 rounded-xl ${palette.bgSoft} border ${palette.border} text-xs focus:outline-none`}
                      />
                      <button
                        type="submit"
                        className={`${neutralBtnClass} px-4 py-2.5 shrink-0`}
                      >
                        <Plus className={`w-4 h-4 ${palette.text}`} /> Tambah
                      </button>
                    </form>

                    <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                      {allAlbums.length === 0 ? (
                        <p className={`text-center text-xs ${palette.textSecondary} py-6`}>Belum ada album.</p>
                      ) : (
                        allAlbums.map((alb) => {
                          const count = albumPhotoCounts[alb] || 0;
                          const isEditing = editingAlbumName === alb;

                          return (
                            <div
                              key={alb}
                              className={`flex items-center justify-between gap-2 p-3 rounded-2xl ${palette.bgSoft} border ${palette.border}`}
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
                                    className={`flex-1 px-2.5 py-1.5 rounded-lg ${palette.bgCard} border ${palette.border} text-xs focus:outline-none`}
                                  />
                                  <button
                                    type="button"
                                    disabled={savingAlbumAction}
                                    onClick={() => handleRenameAlbum(alb, editingAlbumValue)}
                                    className={`p-1.5 rounded-lg border ${palette.border} hover:opacity-85 cursor-pointer disabled:opacity-50`}
                                    title="Simpan"
                                  >
                                    <Check className={`w-4 h-4 ${palette.text}`} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingAlbumName(null)}
                                    className="p-1.5 rounded-lg hover:opacity-85 cursor-pointer"
                                    title="Batal"
                                  >
                                    <X className={`w-4 h-4 ${palette.text}`} />
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <div className="min-w-0">
                                    <p className={`text-xs font-semibold ${palette.textPrimary} truncate`}>{alb}</p>
                                    <p className={`text-[10px] font-mono ${palette.textSecondary}`}>{count} foto</p>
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
                                      className="p-2 rounded-xl hover:opacity-85 transition cursor-pointer"
                                    >
                                      <Pencil className={`w-3.5 h-3.5 ${palette.text}`} />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={savingAlbumAction}
                                      onClick={() => handleDeleteAlbum(alb)}
                                      title="Hapus Album & Semua Fotonya (termasuk Google Drive)"
                                      className="p-2 rounded-xl hover:opacity-85 transition cursor-pointer"
                                    >
                                      <Trash2 className={`w-3.5 h-3.5 ${palette.text}`} />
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
                    <div className={`p-4 rounded-2xl ${palette.bgSoft} border ${palette.border} space-y-2`}>
                      <div className="flex items-center justify-between text-xs">
                        <span className={`${palette.textSecondary} flex items-center gap-1.5`}>
                          <HardDrive className={`w-4 h-4 ${palette.text}`} /> Foto Terhubung Google Drive
                        </span>
                        <span className={`font-mono font-bold ${palette.textPrimary}`}>
                          {stats.driveSynced} / {stats.total} foto
                        </span>
                      </div>
                      <p className={`text-[11px] ${palette.textSecondary} leading-relaxed`}>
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
                        <RefreshCw className={`w-4 h-4 ${palette.text} ${syncingDrive ? 'animate-spin' : ''}`} />
                        <span>{syncingDrive ? 'Menyinkronkan...' : 'Sinkronkan Google Drive Sekarang'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* FLOATING BULK ACTION BAR GLASS */}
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

        {/* MODAL UPLOAD MASSAL & EDIT FOTO */}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xl p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <div className={`${palette.bgCard} rounded-2xl sm:rounded-3xl max-w-xl w-full border ${palette.border} overflow-hidden shadow-2xl animate-modal max-h-[86dvh] flex flex-col`}>
              <div className={`px-4 sm:px-6 py-3.5 sm:py-4 border-b ${palette.border} flex items-center justify-between gap-3 shrink-0`}>
                <div>
                  <h3 className="font-editorial font-bold text-base sm:text-xl">
                    {editingPhoto ? 'Edit Detail Momen' : 'Abadikan Momen Baru'}
                  </h3>
                  {!editingPhoto && (
                    <p className={`text-[10px] sm:text-[11px] ${palette.textSecondary} mt-0.5`}>
                      Otomatis masuk ke tanggal masing-masing foto • Tetap rapi dalam 1 folder album
                    </p>
                  )}
                </div>
                <button onClick={() => setShowModal(false)} className="p-2 rounded-xl hover:opacity-80 shrink-0 cursor-pointer">
                  <X className={`w-5 h-5 ${palette.text}`} />
                </button>
              </div>

              <form onSubmit={handleSavePhoto} className="p-4 sm:p-6 space-y-3.5 sm:space-y-4 overflow-y-auto">
                {editingPhoto ? (
                  <div className="space-y-3">
                    {previewUrls[0] && (
                      <div className={`w-full h-52 sm:h-72 rounded-2xl overflow-hidden border ${palette.border} ${palette.bgSoft}`}>
                        <img
                          src={previewUrls[0]}
                          alt={form.title || 'Preview Foto'}
                          className={`w-full h-full object-cover object-[50%_22%] tone-${form.tone}`}
                        />
                      </div>
                    )}

                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-semibold mb-1">
                        <FileImage className={`w-3.5 h-3.5 ${palette.text}`} />
                        <span>Nama File (Sinkron ke Supabase &amp; Google Drive)</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Masukkan nama file foto..."
                        value={form.camera}
                        onChange={(e) => setForm({ ...form, camera: e.target.value })}
                        className={`w-full px-3.5 py-2.5 rounded-xl ${palette.bgSoft} border ${palette.border} text-xs font-mono focus:outline-none`}
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-semibold ${palette.textPrimary}`}>
                        {filesToUpload.length > 0
                          ? `${filesToUpload.length} foto siap masuk ke tanggal filenya`
                          : 'Pilih foto dari galeri / file HP'}
                      </span>
                      <button
                        type="button"
                        onClick={handleSelectAllUploadFiles}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                          allUploadSelected && filesToUpload.length > 0
                            ? `${palette.bg} text-white border-transparent shadow-sm`
                            : `${palette.bgSoft} ${palette.textPrimary} hover:opacity-90 ${palette.border}`
                        }`}
                      >
                        <CheckSquare className={`w-3.5 h-3.5 ${allUploadSelected && filesToUpload.length > 0 ? 'text-white' : palette.text}`} />
                        <span>Pilih Semua</span>
                      </button>
                    </div>

                    <label className={`flex flex-col items-center justify-center w-full h-24 sm:h-28 border-2 border-dashed ${palette.border} rounded-2xl cursor-pointer hover:opacity-90 transition`}>
                      <UploadCloud className={`w-6 h-6 ${palette.text} mb-1`} />
                      <span className="text-xs font-semibold text-center px-4">
                        {filesToUpload.length > 0
                          ? `${filesToUpload.length} foto dipilih — ketuk untuk menambah foto lainnya`
                          : 'Ketuk untuk memilih banyak foto sekaligus dari HP'}
                      </span>
                      <input
                        ref={uploadInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => handleFilesSelected(e.target.files)}
                      />
                    </label>

                    {previewUrls.length > 0 && (
                      <div className="space-y-2">
                        <div className={`flex items-center justify-between text-[11px] ${palette.textSecondary}`}>
                          <span>Tanggal otomatis sesuai file ({filesToUpload.length} foto)</span>
                          <button
                            type="button"
                            onClick={() => {
                              setFilesToUpload([]);
                              setFileTitles([]);
                              setFileDates([]);
                              setPreviewUrls([]);
                              setAllUploadSelected(false);
                            }}
                            className={`${palette.text} hover:underline cursor-pointer shrink-0`}
                          >
                            Hapus semua
                          </button>
                        </div>
                        <div className={`grid gap-2.5 ${previewUrls.length === 1 ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-3'}`}>
                          {previewUrls.map((src, idx) => (
                            <div key={idx} className={`rounded-xl overflow-hidden border ${palette.border} ${palette.bgSoft} flex flex-col`}>
                              <div className={`relative ${previewUrls.length === 1 ? 'h-44' : 'aspect-square'}`}>
                                <img src={src} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover object-[50%_22%]" />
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

                              <IndoDateInput
                                value={fileDates[idx] || form.date}
                                onChange={(val) => updateIndividualDate(idx, val)}
                                showIcon={false}
                                className={`w-full px-2.5 py-1.5 text-[10px] font-mono ${palette.textPrimary} border-t ${palette.border}`}
                              />

                              {filesToUpload.length > 1 && (
                                <input
                                  type="text"
                                  value={fileTitles[idx] || ''}
                                  onChange={(e) => updateIndividualTitle(idx, e.target.value)}
                                  placeholder="Judul momen (opsional)"
                                  className={`w-full px-2.5 py-1.5 bg-transparent text-[11px] border-t ${palette.border} focus:outline-none`}
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tanggal File *</label>
                    <IndoDateInput
                      required
                      value={form.date}
                      iconClass={palette.text}
                      onChange={(val) => {
                        setForm({ ...form, date: val });
                        if (val && filesToUpload.length > 0) {
                          setFileDates(filesToUpload.map((f) => extractFileDateStr(f, val)));
                        }
                      }}
                      className={`w-full px-3 py-2 rounded-xl ${palette.bgSoft} border ${palette.border} text-xs font-medium`}
                    />
                  </div>
                  <div className="sm:col-span-2 sm:col-start-2">
                    <label className="block text-xs font-semibold mb-1">Folder Album</label>
                    <AlbumDropdown
                      value={form.category}
                      albums={allAlbums}
                      palette={palette}
                      onAddAlbum={handleAddAlbum}
                      onChange={(val) => setForm({ ...form, category: val })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tone</label>
                    <select
                      value={form.tone}
                      onChange={(e) => setForm({ ...form, tone: e.target.value as Photo['tone'] })}
                      className={`w-full px-3 py-2 rounded-xl ${palette.bgSoft} border ${palette.border} text-xs`}
                    >
                      <option value="original" className="bg-zinc-900 text-zinc-100">Asli</option>
                      <option value="bw" className="bg-zinc-900 text-zinc-100">Hitam Putih</option>
                      <option value="vintage" className="bg-zinc-900 text-zinc-100">Vintage</option>
                      <option value="cinematic" className="bg-zinc-900 text-zinc-100">Sinematik</option>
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
                      placeholder="Kosongkan jika tanpa judul"
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      className={`w-full px-3.5 py-2 rounded-xl ${palette.bgSoft} border ${palette.border} text-xs`}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold">Lokasi Upload</label>
                      <button
                        type="button"
                        onClick={detectUploadLocation}
                        disabled={detectingLocation}
                        className={`inline-flex items-center gap-1 text-[10px] font-semibold ${palette.text} hover:underline cursor-pointer disabled:opacity-50`}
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
                      className={`w-full px-3.5 py-2 rounded-xl ${palette.bgSoft} border ${palette.border} text-xs`}
                    />
                    {form.coords && (
                      <p className={`text-[10px] font-mono ${palette.textSecondary} mt-1`}>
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
                  className={`w-full px-3.5 py-2 rounded-xl ${palette.bgSoft} border ${palette.border} text-xs`}
                />

                <div className="flex items-center justify-between gap-2 pt-2">
                  <span className={`text-xs font-mono ${palette.textSecondary} truncate`}>{uploadProgress}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button type="button" onClick={() => setShowModal(false)} className={neutralBtnClass}>
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={uploading}
                      className={`${neutralBtnClass} px-5 py-2 disabled:opacity-50 ${uploading ? `${palette.bg} text-white border-transparent` : ''}`}
                    >
                      {uploading
                        ? 'Menyimpan...'
                        : editingPhoto
                        ? 'Simpan Perubahan'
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

        {/* CAROUSEL VIEW + ACTION DOCK GLASS */}
        {activeCarouselPhoto && carouselIndex !== null && (
          <div className="fixed inset-0 z-[70] bg-black/92 backdrop-blur-2xl flex flex-col h-[100dvh] w-full overflow-hidden animate-modal select-none">
            <div className="shrink-0 flex items-center justify-between gap-2 px-3 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2.5 border-b border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2.5 py-1 rounded-xl bg-white/10 border border-white/15 text-white text-xs font-mono shrink-0">
                  {carouselIndex + 1} / {filteredPhotos.length}
                </span>
                <div className="min-w-0 hidden sm:block">
                  {getManualPhotoTitle(activeCarouselPhoto, driveFileNames) && (
                    <p className="text-sm font-bold text-white truncate">
                      {getManualPhotoTitle(activeCarouselPhoto, driveFileNames)}
                    </p>
                  )}
                  <p className="text-[11px] text-zinc-400 truncate">
                    {activeCarouselPhoto.location} • {formatTanggalIndo(activeCarouselPhoto.date)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => setSlideshow(!slideshow)}
                  title={slideshow ? 'Jeda Slideshow' : 'Mulai Slideshow'}
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    slideshow
                      ? `${palette.bg} text-white border-transparent`
                      : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                  }`}
                >
                  {slideshow ? (
                    <Pause className="w-3.5 h-3.5 text-white" />
                  ) : (
                    <Play className={`w-3.5 h-3.5 ${palette.text}`} />
                  )}
                  <span className="hidden sm:inline">{slideshow ? 'Jeda' : 'Slideshow'}</span>
                </button>

                <button
                  onClick={cycleCarouselZoom}
                  title="Zoom 1x hingga 4x"
                  className={`flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-mono border transition cursor-pointer ${
                    carouselZoom > 1
                      ? `${palette.bg} text-white border-transparent`
                      : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                  }`}
                >
                  <ZoomIn className={`w-3.5 h-3.5 ${carouselZoom > 1 ? 'text-white' : palette.text}`} /> {carouselZoom}x
                </button>

                <button
                  onClick={() => {
                    setShowCarouselInfo(!showCarouselInfo);
                    if (!showCarouselInfo) setActiveCommentPhotoId(null);
                  }}
                  title="Info & Edit Detail"
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                    showCarouselInfo
                      ? `${palette.bg} text-white border-transparent`
                      : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                  }`}
                >
                  <Info className={`w-3.5 h-3.5 ${showCarouselInfo ? 'text-white' : palette.text}`} />
                  <span className="hidden sm:inline">Info</span>
                </button>

                <button
                  onClick={() => {
                    setCarouselIndex(null);
                    setSlideshow(false);
                    setCarouselZoom(1);
                    setShowCarouselInfo(false);
                    setActiveCommentPhotoId(null);
                    setActiveEmotePickerId(null);
                    setActiveShareMenuId(null);
                    setShowMoreActionsMenu(false);
                  }}
                  title="Tutup (Esc)"
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 transition cursor-pointer"
                >
                  <X className={`w-4 h-4 ${palette.text}`} />
                </button>
              </div>
            </div>

            <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden relative">
              <div
                onTouchStart={handleCarouselTouchStart}
                onTouchEnd={handleCarouselTouchEnd}
                className="relative flex-1 flex items-center justify-center gap-2 sm:gap-5 px-2 sm:px-8 py-2.5 sm:py-4 overflow-hidden min-h-0"
              >
                {prevCarouselPhoto && carouselZoom === 1 && !activeCommentPhoto && !showCarouselInfo && (
                  <button
                    type="button"
                    onClick={() => {
                      setCarouselIndex((carouselIndex - 1 + filteredPhotos.length) % filteredPhotos.length);
                      setCarouselZoom(1);
                    }}
                    className="hidden xl:block w-24 h-[44vh] rounded-2xl overflow-hidden opacity-25 hover:opacity-60 scale-95 hover:scale-100 transition-all duration-300 shrink-0 cursor-pointer border border-white/10"
                  >
                    <img
                      src={prevCarouselPhoto.url}
                      alt=""
                      className={`w-full h-full object-cover object-[50%_22%] tone-${prevCarouselPhoto.tone}`}
                    />
                  </button>
                )}

                <div className="relative h-full max-w-full flex items-end justify-center gap-1.5 sm:gap-3.5 min-w-0">
                  <div className={`relative h-full flex items-center justify-center min-w-0 ${carouselZoom > 1 ? 'overflow-auto' : 'overflow-hidden'}`}>
                    <img
                      key={activeCarouselPhoto.id}
                      src={activeCarouselPhoto.url}
                      alt={getManualPhotoTitle(activeCarouselPhoto, driveFileNames) || 'Foto'}
                      onClick={cycleCarouselZoom}
                      style={{ transform: `scale(${carouselZoom})`, transformOrigin: 'center center' }}
                      className={`max-h-[56dvh] sm:max-h-full max-w-full w-auto h-auto object-contain rounded-2xl transition-all duration-300 tone-${activeCarouselPhoto.tone} ${
                        carouselZoom >= 4 ? 'cursor-zoom-out' : 'cursor-zoom-in'
                      }`}
                    />

                    {filteredPhotos.length > 1 && (
                      <>
                        <button
                          onClick={() => {
                            setCarouselIndex((carouselIndex - 1 + filteredPhotos.length) % filteredPhotos.length);
                            setCarouselZoom(1);
                          }}
                          className="absolute left-1.5 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-black/55 backdrop-blur-md hover:bg-black/80 border border-white/15 flex items-center justify-center transition cursor-pointer z-20"
                        >
                          <ChevronLeft className={`w-4 h-4 sm:w-5 sm:h-5 ${palette.text}`} />
                        </button>
                        <button
                          onClick={() => {
                            setCarouselIndex((carouselIndex + 1) % filteredPhotos.length);
                            setCarouselZoom(1);
                          }}
                          className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/55 backdrop-blur-md hover:bg-black/80 border border-white/15 flex items-center justify-center transition cursor-pointer z-20"
                        >
                          <ChevronRight className={`w-5 h-5 ${palette.text}`} />
                        </button>
                      </>
                    )}
                  </div>

                  {renderPhotoActionDock(activeCarouselPhoto, false)}
                </div>

                {nextCarouselPhoto && carouselZoom === 1 && !activeCommentPhoto && !showCarouselInfo && (
                  <button
                    type="button"
                    onClick={() => {
                      setCarouselIndex((carouselIndex + 1) % filteredPhotos.length);
                      setCarouselZoom(1);
                    }}
                    className="hidden xl:block w-24 h-[44vh] rounded-2xl overflow-hidden opacity-25 hover:opacity-60 scale-95 hover:scale-100 transition-all duration-300 shrink-0 cursor-pointer border border-white/10"
                  >
                    <img
                      src={nextCarouselPhoto.url}
                      alt=""
                      className={`w-full h-full object-cover object-[50%_22%] tone-${nextCarouselPhoto.tone}`}
                    />
                  </button>
                )}
              </div>

              {activeCommentPhoto && carouselIndex !== null && (
                <aside className="w-full lg:w-[370px] shrink-0 bg-zinc-950/80 backdrop-blur-2xl text-zinc-100 border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col max-h-[42dvh] lg:max-h-full">
                  <div className="px-4 sm:px-5 py-3 border-b border-white/10 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-2">
                      <MessageCircle className={`w-4 h-4 ${palette.text}`} />
                      <h4 className="font-bold text-sm text-white">
                        Komentar ({activeCommentList.length})
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveCommentPhotoId(null)}
                      className="p-1.5 rounded-xl hover:bg-white/10 transition cursor-pointer"
                    >
                      <X className={`w-4 h-4 ${palette.text}`} />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
                    {activeCommentList.length === 0 ? (
                      <div className="text-center py-8 text-xs text-zinc-400">
                        Belum ada komentar untuk foto ini. Tulis komentar pertama di bawah.
                      </div>
                    ) : (
                      activeCommentList.map((c) => (
                        <div
                          key={c.id}
                          className="p-3 rounded-2xl bg-white/5 border border-white/10 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white truncate">{c.author}</span>
                            <span className="text-[10px] font-mono text-zinc-400 shrink-0">{c.createdAt}</span>
                          </div>
                          <p className="text-xs text-zinc-200 leading-relaxed break-words">{c.text}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <form
                    onSubmit={(e) => handleAddComment(activeCommentPhoto, e)}
                    className="p-3 sm:p-4 border-t border-white/10 bg-black/30 flex items-center gap-2 shrink-0"
                  >
                    <input
                      type="text"
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                      placeholder="Tulis komentar..."
                      className="flex-1 px-3.5 py-2 rounded-xl bg-white/5 border border-white/15 text-xs text-white placeholder:text-zinc-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      title="Kirim Komentar"
                      className={`p-2.5 rounded-xl border transition cursor-pointer ${
                        commentInput.trim()
                          ? `${palette.bg} text-white border-transparent`
                          : 'bg-white/5 border-white/15 text-zinc-300 hover:bg-white/15'
                      }`}
                    >
                      <Send className={`w-4 h-4 ${commentInput.trim() ? 'text-white' : palette.text}`} />
                    </button>
                  </form>
                </aside>
              )}

              {showCarouselInfo && !activeCommentPhoto && (
                <aside className="w-full lg:w-[360px] shrink-0 bg-zinc-950/80 backdrop-blur-2xl text-zinc-100 border-t lg:border-t-0 lg:border-l border-white/10 p-4 sm:p-6 overflow-y-auto max-h-[42dvh] lg:max-h-full space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <IndoDateInput
                      disabled={!canModify(activeCarouselPhoto)}
                      value={activeCarouselPhoto.date}
                      iconClass={palette.text}
                      onChange={(val) => {
                        if (val) updatePhotoField(activeCarouselPhoto, 'date', val);
                      }}
                      className="px-3 py-1 rounded-xl bg-white/5 border border-white/15 text-zinc-200 text-xs font-semibold"
                    />
                    <span className="px-2.5 py-0.5 rounded-xl bg-white/10 text-[10px] font-mono font-semibold uppercase text-zinc-200">
                      Album: {activeCarouselPhoto.category || 'Album'}
                    </span>
                  </div>

                  <div>
                    {getManualPhotoTitle(activeCarouselPhoto, driveFileNames) && (
                      <h3 className="font-editorial font-bold text-xl leading-snug text-white">
                        {getManualPhotoTitle(activeCarouselPhoto, driveFileNames)}
                      </h3>
                    )}
                    <p className="text-xs text-zinc-400 flex items-center gap-1.5 mt-1">
                      <MapPin className={`w-3.5 h-3.5 ${palette.text} shrink-0`} />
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
                          className={`py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                            activeCarouselPhoto.tone === t
                              ? `${palette.text} underline underline-offset-4`
                              : 'text-zinc-400 hover:text-white'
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
                      {inlineSaved && <span className={`text-[10px] font-mono ${palette.text}`}>Tersimpan ✓</span>}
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
                      className="w-full p-2.5 rounded-xl bg-white/5 border border-white/15 text-xs text-zinc-200 leading-relaxed resize-none focus:outline-none"
                    />
                  </div>

                  {activeCarouselPhoto.coords && (
                    <div className="p-3 rounded-2xl bg-white/5 border border-white/10 text-xs font-mono">
                      <div className="flex justify-between gap-3">
                        <span className="text-zinc-400 shrink-0">Koordinat</span>
                        <span className="truncate text-zinc-300">{activeCarouselPhoto.coords}</span>
                      </div>
                    </div>
                  )}
                </aside>
              )}
            </div>

            <div className="shrink-0 px-3 sm:px-6 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-2">
              <div className="flex items-center justify-center max-w-4xl mx-auto">
                <div className="inline-flex items-center justify-center gap-2.5 sm:gap-3 py-0.5 flex-wrap">
                  {(['original', 'bw', 'vintage', 'cinematic'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => updatePhotoField(activeCarouselPhoto, 'tone', t)}
                      className={`px-2 py-1 text-[11px] sm:text-xs font-semibold transition cursor-pointer ${
                        activeCarouselPhoto.tone === t
                          ? `${palette.text} underline underline-offset-4`
                          : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      {t === 'original' ? 'Asli' : t === 'bw' ? 'Hitam Putih' : t === 'vintage' ? 'Vintage' : 'Sinematik'}
                    </button>
                  ))}
                </div>
              </div>

              {filteredPhotos.length > 1 && (
                <div className="flex items-center justify-start sm:justify-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                  {filteredPhotos.map((item, idx) => (
                    <button
                      key={item.id}
                      onClick={() => { setCarouselIndex(idx); setCarouselZoom(1); }}
                      className={`relative w-12 h-8 sm:w-14 sm:h-10 rounded-lg overflow-hidden shrink-0 transition cursor-pointer ${
                        idx === carouselIndex ? `ring-2 ${palette.ring} scale-105 opacity-100` : 'opacity-40 hover:opacity-80'
                      }`}
                    >
                      <img src={item.url} alt="" decoding="async" className={`w-full h-full object-cover object-[50%_22%] tone-${item.tone}`} />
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
  manualTitle: string;
  likeCount: number;
  commentCount: number;
  isLikedByUser: boolean;
  palette: ThemePaletteSpec;
  showDate?: boolean;
  isMasonry?: boolean;
  isUniform?: boolean;
  photoFirstMobile?: boolean;
  selectionMode: boolean;
  isSelected: boolean;
  canEdit: boolean;
  onSelect: () => void;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onToggleFav: () => void;
}

function PhotoCard({
  photo,
  manualTitle,
  likeCount,
  commentCount,
  isLikedByUser,
  palette,
  showDate = false,
  isMasonry = false,
  isUniform = false,
  photoFirstMobile = false,
  selectionMode,
  isSelected,
  canEdit,
  onSelect,
  onOpen,
  onEdit,
  onDelete,
  onToggleFav
}: PhotoCardProps) {
  return (
    <article
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/plain', photo.id)}
      onClick={onOpen}
      className={`group ${palette.bgCard} rounded-2xl sm:rounded-3xl border overflow-hidden shadow-xs hover:shadow-xl hover:-translate-y-0.5 transition-[transform,box-shadow] duration-200 cursor-pointer flex flex-col touch-manipulation [-webkit-tap-highlight-color:transparent] ${
        isSelected ? `ring-2 ${palette.ring} border-transparent` : palette.border
      }`}
    >
      <div
        className={`relative ${
          isMasonry ? 'w-full' : isUniform ? 'aspect-[4/3]' : 'aspect-[5/4]'
        } w-full overflow-hidden`}
      >
        <img
          src={photo.url}
          alt={manualTitle || photo.location || 'Foto'}
          loading="lazy"
          decoding="async"
          className={`w-full ${
            isMasonry
              ? 'h-auto block'
              : 'h-full object-cover object-[50%_22%]'
          } tone-${photo.tone} group-hover:scale-105 transition-transform duration-500`}
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

        <button
          onClick={(e) => { e.stopPropagation(); onSelect(); }}
          title="Pilih Foto"
          className={`absolute top-2 left-2 sm:top-3 sm:left-3 z-10 p-1 flex items-center justify-center transition-opacity cursor-pointer ${
            selectionMode || isSelected ? 'opacity-100' : 'opacity-80 sm:opacity-0 sm:group-hover:opacity-100'
          }`}
        >
          {isSelected ? (
            <CheckSquare className={`w-4 h-4 sm:w-5 sm:h-5 ${palette.text} drop-shadow`} />
          ) : (
            <Square className={`w-4 h-4 sm:w-5 sm:h-5 ${palette.text} drop-shadow`} />
          )}
        </button>

        {canEdit && (
          <div className="absolute top-2 right-2 sm:top-3 sm:right-3 z-10 flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onEdit(); }}
              title="Edit Momen"
              className="p-1 flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
            >
              <Pencil className={`w-4 h-4 ${palette.text} drop-shadow`} />
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
              title="Hapus Momen"
              className="p-1 flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
            >
              <Trash2 className={`w-4 h-4 ${palette.text} drop-shadow`} />
            </button>
          </div>
        )}

        <div className="absolute bottom-2 left-2 right-2 sm:bottom-3 sm:left-3 sm:right-3 flex items-center justify-between gap-1 pointer-events-none">
          <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-xl bg-black/55 backdrop-blur-md border border-white/10 text-white text-[9px] sm:text-[10px] font-semibold truncate">
            {photo.category || 'Album'}
          </span>
          {showDate && !photoFirstMobile && (
            <span className="px-2.5 py-1 rounded-xl bg-white/85 dark:bg-zinc-900/75 backdrop-blur-md text-zinc-800 dark:text-zinc-100 text-[10px] font-semibold shadow-sm shrink-0">
              {formatTanggalIndo(photo.date)}
            </span>
          )}
        </div>
      </div>

      <div className={`${photoFirstMobile ? 'hidden sm:flex' : 'flex'} px-3.5 py-2.5 sm:px-4 sm:py-3 flex-1 flex-col justify-between bg-transparent`}>
        {(manualTitle || photo.description) && (
          <div className="mb-2">
            {manualTitle && (
              <h4 className={`font-bold text-sm sm:text-base ${palette.textPrimary} line-clamp-1`}>
                {manualTitle}
              </h4>
            )}
            {photo.description && (
              <p className={`text-xs ${palette.textSecondary} line-clamp-2 leading-relaxed ${manualTitle ? 'mt-1' : ''}`}>
                {photo.description}
              </p>
            )}
          </div>
        )}
        <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
          <span className="flex items-center gap-1 truncate min-w-0">
            <MapPin className={`w-3 h-3 ${palette.text} shrink-0`} />
            <span className="truncate">{photo.location}</span>
          </span>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onToggleFav(); }}
              title="Tag Foto Favorit"
              className="inline-flex items-center p-0.5 cursor-pointer"
            >
              <Bookmark className={`w-3.5 h-3.5 ${photo.favorite ? `fill-current ${palette.text}` : palette.text}`} />
            </button>
            <span className="inline-flex items-center gap-1 font-mono text-[10px]">
              <Heart className={`w-3 h-3 ${isLikedByUser ? `fill-current ${palette.text}` : palette.text}`} />
              <span>{formatCountBadge(likeCount)}</span>
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[10px]">
              <MessageCircle className={`w-3 h-3 ${palette.text}`} />
              <span>{formatCountBadge(commentCount)}</span>
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
