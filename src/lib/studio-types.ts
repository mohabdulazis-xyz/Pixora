export type ThemePaletteKey =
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

export type ViewMode = 'masonry' | 'grid' | 'timeline' | 'hierarchy';

export type QuickFilterType = 'all' | 'today' | '7days' | 'month' | 'date' | 'range';

export type SettingsTabType = 'appearance' | 'profile' | 'albums' | 'sync';

export type AuthMode = 'login' | 'register';

export type AddAlbumHandler = (albumName: string) => Promise<void> | void;

export interface StudioStats {
  total: number;
  days: number;
  favs: number;
  driveSynced: number;
}

export interface UploadFormState {
  date: string;
  tone: 'original' | 'bw' | 'vintage' | 'cinematic';
  category: string;
  title: string;
  camera: string;
  location: string;
  description: string;
}

export interface PhotoCommentItem {
  id: string;
  userId?: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface EmoteOption {
  key: 'like' | 'love' | 'care' | 'haha' | 'wow' | 'sad' | 'angry';
  label: string;
  emoji: string;
}

export interface UserPhotoReaction {
  emoteKey: EmoteOption['key'];
}

export interface ThemePaletteSpec {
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
  glow?: string;
}

export const EMOTE_OPTIONS: readonly EmoteOption[] = [
  { key: 'like', label: 'Like', emoji: '👍' },
  { key: 'love', label: 'Love', emoji: '❤️' },
  { key: 'care', label: 'Care', emoji: '🤗' },
  { key: 'haha', label: 'Haha', emoji: '😂' },
  { key: 'wow', label: 'Wow', emoji: '😮' },
  { key: 'sad', label: 'Sad', emoji: '😢' },
  { key: 'angry', label: 'Angry', emoji: '😡' },
] as const;

export const THEME_PALETTES: Record<ThemePaletteKey, ThemePaletteSpec> = {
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
    glow: 'bg-[#D97706]/20',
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
    glow: 'bg-[#4D7C5D]/20',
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
    glow: 'bg-[#6366F1]/25',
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
    glow: 'bg-[#8B5CF6]/25',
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
    glow: 'bg-[#B45309]/20',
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
    glow: 'bg-[#0284C7]/20',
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
    glow: 'bg-[#18181B]/15',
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
    glow: 'bg-[#D4AF37]/25',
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
    glow: 'bg-[#06B6D4]/25',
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
    glow: 'bg-[#E11D48]/25',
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
    glow: 'bg-[#F59E0B]/25',
  },
};

export const PALETTE_KEYS: readonly ThemePaletteKey[] = [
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
] as const;

export const NAMA_BULAN: readonly string[] = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
export const BULAN_SINGKAT: readonly string[] = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];
export const NAMA_HARI: readonly string[] = [
  'Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu',
];
export const INITIAL_ALBUMS: string[] = [];