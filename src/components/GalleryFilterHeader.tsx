'use client';

import type { ThemePaletteSpec, ViewMode } from '@/lib/studio-types';
import GalleryHeaderMobile from './GalleryHeaderMobile';
import GalleryHeaderTablet from './GalleryHeaderTablet';
import GalleryHeaderDesktop from './GalleryHeaderDesktop';

export type StudioViewMode = ViewMode;

interface GalleryFilterHeaderProps {
  filterAlbumPills: string[];
  allAlbumsCount?: number;
  selectedAlbum: string;
  onSelectAlbum: (alb: string) => void;
  viewMode: StudioViewMode;
  onChangeViewMode: (mode: StudioViewMode) => void;
  palette: ThemePaletteSpec;
  /** Sembunyikan header filter saat scroll ke bawah di HP & tablet */
  hiddenOnMobile?: boolean;
  /** Slot untuk baris pencarian, filter album, urutan, dan aksi */
  children?: React.ReactNode;
}

export default function GalleryFilterHeader({
  filterAlbumPills,
  allAlbumsCount = 0,
  selectedAlbum,
  onSelectAlbum,
  viewMode,
  onChangeViewMode,
  palette,
  hiddenOnMobile = false,
  children,
}: GalleryFilterHeaderProps) {
  return (
    <div
      className={`shrink-0 ${palette.bgCard} rounded-2xl lg:rounded-3xl border ${palette.border} p-2 sm:p-2.5 lg:p-3.5 shadow-sm transition-all duration-300 ease-out ${
        hiddenOnMobile
          ? 'opacity-0 -translate-y-4 pointer-events-none lg:opacity-100 lg:translate-y-0 lg:pointer-events-auto'
          : 'opacity-100 translate-y-0'
      }`}
    >
      {/* 1. Visual khusus HP (< 640px) */}
      <GalleryHeaderMobile
        filterAlbumPills={filterAlbumPills}
        allAlbumsCount={allAlbumsCount}
        selectedAlbum={selectedAlbum}
        onSelectAlbum={onSelectAlbum}
        viewMode={viewMode}
        onChangeViewMode={onChangeViewMode}
        palette={palette}
      >
        {children}
      </GalleryHeaderMobile>

      {/* 2. Visual khusus Tablet (640px - 1023px) */}
      <GalleryHeaderTablet
        viewMode={viewMode}
        onChangeViewMode={onChangeViewMode}
        palette={palette}
      >
        {children}
      </GalleryHeaderTablet>

      {/* 3. Visual khusus PC (>= 1024px) */}
      <GalleryHeaderDesktop
        filterAlbumPills={filterAlbumPills}
        selectedAlbum={selectedAlbum}
        onSelectAlbum={onSelectAlbum}
        viewMode={viewMode}
        onChangeViewMode={onChangeViewMode}
        palette={palette}
      >
        {children}
      </GalleryHeaderDesktop>
    </div>
  );
}