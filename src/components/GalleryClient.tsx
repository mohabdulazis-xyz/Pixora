'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  CheckSquare,
  Square,
  Pencil,
  Trash2,
  Heart,
  Image as ImageIcon,
  Calendar,
  LogOut,
} from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  usePixoraRealtime,
  type PixoraPhoto,
  type PixoraAlbum,
} from '@/hooks/usePixoraRealtime';
import PixoraNav, { type NavTab } from '@/components/PixoraNav';
import GalleryToolbar from '@/components/GalleryToolbar';
import UploadPhotoModal from '@/components/UploadPhotoModal';
import EditPhotoModal from '@/components/EditPhotoModal';

interface GalleryClientProps {
  supabase: SupabaseClient;
  initialPhotos?: PixoraPhoto[];
  initialAlbums?: PixoraAlbum[];
}

function getPhotoImageUrl(photo: PixoraPhoto): string {
  if (photo.drive_file_id) {
    return `https://drive.google.com/thumbnail?id=${photo.drive_file_id}&sz=w1000`;
  }
  return photo.url || photo.drive_url || '';
}

function getPhotoDate(photo: PixoraPhoto): string {
  if (photo.date) return photo.date;
  if (photo.created_at) return photo.created_at.split('T')[0];
  return '';
}

export default function GalleryClient({
  supabase,
  initialPhotos = [],
  initialAlbums = [],
}: GalleryClientProps) {
  const [photos, setPhotos] = useState<PixoraPhoto[]>(initialPhotos);
  const [albums, setAlbums] = useState<PixoraAlbum[]>(initialAlbums);
  const [isLoading, setIsLoading] = useState(initialPhotos.length === 0);

  const [activeTab, setActiveTab] = useState<NavTab>('gallery');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [selectedAlbum, setSelectedAlbum] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadDefaultDate, setUploadDefaultDate] = useState('');
  const [editingPhoto, setEditingPhoto] = useState<PixoraPhoto | null>(null);

  const fetchGalleryData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [{ data: photosData }, { data: albumsData }] = await Promise.all([
        supabase
          .from('photos')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('albums')
          .select('*')
          .order('name', { ascending: true }),
      ]);

      if (photosData) setPhotos(photosData as PixoraPhoto[]);
      if (albumsData) setAlbums(albumsData as PixoraAlbum[]);
    } finally {
      setIsLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    if (initialPhotos.length === 0) {
      fetchGalleryData();
    }
  }, [initialPhotos.length, fetchGalleryData]);

  usePixoraRealtime({
    supabase,
    setPhotos,
    setAlbums,
  });

  const locations = useMemo(() => {
    const set = new Set<string>();
    photos.forEach((p) => {
      if (p.location && p.location.trim()) set.add(p.location.trim());
    });
    return Array.from(set).sort((a, b) => (a || '').localeCompare(b || ''));
  }, [photos]);

  const filteredPhotos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return photos.filter((photo) => {
      if (activeTab === 'favorites' && !(photo.is_favorite || photo.favorite)) {
        return false;
      }
      if (
        selectedAlbum &&
        (photo.album_name || photo.category || '').toLowerCase() !==
          selectedAlbum.toLowerCase()
      ) {
        return false;
      }
      if (
        selectedLocation &&
        (photo.location || '').toLowerCase() !== selectedLocation.toLowerCase()
      ) {
        return false;
      }
      if (selectedDate && getPhotoDate(photo) !== selectedDate) {
        return false;
      }
      if (q) {
        const haystack = [
          photo.title,
          photo.album_name,
          photo.category,
          photo.location,
          photo.caption,
          photo.file_name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [photos, activeTab, selectedAlbum, selectedLocation, selectedDate, searchQuery]);

  const toggleSelectPhoto = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleFavorite = async (photo: PixoraPhoto) => {
    const nextVal = !(photo.is_favorite || photo.favorite);
    setPhotos((prev) =>
      prev.map((p) =>
        p.id === photo.id ? { ...p, is_favorite: nextVal, favorite: nextVal } : p
      )
    );
    await supabase
      .from('photos')
      .update({ is_favorite: nextVal, favorite: nextVal })
      .eq('id', photo.id);
  };

  const handleDeleteSingle = async (id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
    setSelectedIds((prev) => prev.filter((item) => item !== id));
    await supabase.from('photos').delete().eq('id', id);
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return;
    const idsToDelete = [...selectedIds];
    setPhotos((prev) => prev.filter((p) => !idsToDelete.includes(p.id)));
    setSelectedIds([]);
    setIsSelectMode(false);
    await supabase.from('photos').delete().in('id', idsToDelete);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedLocation('');
    setSelectedAlbum('');
    setSelectedDate(null);
    setActiveTab('gallery');
    setIsSelectMode(false);
    setSelectedIds([]);
  };

  return (
    <div className="min-h-screen px-4 pt-5 pb-24 md:px-8 md:pb-10 max-w-7xl mx-auto space-y-5 text-zinc-100">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center justify-between md:justify-start gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              Pixora Studio
            </h1>
            <p className="text-xs text-zinc-400">
              {filteredPhotos.length} foto ditampilkan • {albums.length} album
            </p>
          </div>

          <button
            type="button"
            onClick={() => supabase.auth.signOut()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/10 hover:text-white transition"
            title="Keluar"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar</span>
          </button>
        </div>

        <PixoraNav
          activeTab={activeTab}
          onChangeTab={(tab) => {
            setActiveTab(tab);
            if (tab === 'gallery') setSelectedAlbum('');
          }}
          onOpenUpload={() => {
            setUploadDefaultDate(selectedDate || '');
            setIsUploadOpen(true);
          }}
        />
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedAlbum('')}
          className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-medium border transition ${
            selectedAlbum === ''
              ? 'bg-indigo-600 border-indigo-400/50 text-white'
              : 'pixora-glass text-zinc-300 hover:text-white'
          }`}
        >
          Semua
        </button>
        {albums.map((alb) => (
          <button
            key={alb.id}
            type="button"
            onClick={() => setSelectedAlbum(alb.name)}
            className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-medium border transition ${
              selectedAlbum === alb.name
                ? 'bg-indigo-600 border-indigo-400/50 text-white'
                : 'pixora-glass text-zinc-300 hover:text-white'
            }`}
          >
            {alb.name}
          </button>
        ))}

        <div className="ml-auto flex shrink-0 items-center gap-1.5 rounded-xl pixora-glass px-2.5 py-1">
          <Calendar className="h-3.5 w-3.5 text-indigo-400" />
          <input
            type="date"
            value={selectedDate || ''}
            onChange={(e) => setSelectedDate(e.target.value || null)}
            className="bg-transparent text-xs text-zinc-200 focus:outline-none"
          />
        </div>
      </div>

      <GalleryToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        locations={locations}
        selectedLocation={selectedLocation}
        onLocationChange={setSelectedLocation}
        selectedDate={selectedDate}
        photoCount={filteredPhotos.length}
        onAddPhotoForDate={(date) => {
          setUploadDefaultDate(date);
          setIsUploadOpen(true);
        }}
        isSelectMode={isSelectMode}
        onToggleSelectMode={() => {
          setIsSelectMode((prev) => !prev);
          if (isSelectMode) setSelectedIds([]);
        }}
        selectedCount={selectedIds.length}
        onToggleSelectAll={() => {
          const allIds = filteredPhotos.map((p) => p.id);
          setSelectedIds(selectedIds.length === allIds.length ? [] : allIds);
        }}
        onDeleteSelected={handleDeleteSelected}
        onResetFilters={handleResetFilters}
      />

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="aspect-square rounded-2xl pixora-glass animate-pulse"
            />
          ))}
        </div>
      ) : filteredPhotos.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl pixora-glass py-16 px-6 text-center">
          <ImageIcon className="h-10 w-10 text-zinc-500 mb-3" />
          <h3 className="text-sm font-semibold text-white">
            Tidak Ada Momen Ditemukan
          </h3>
          <p className="mt-1 text-xs text-zinc-400 max-w-sm">
            Belum ada foto pada tanggal atau filter ini. Kamu bisa langsung
            mengunggah momen baru di sini.
          </p>
          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetFilters}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 transition"
            >
              Reset Filter
            </button>
            <button
              type="button"
              onClick={() => {
                setUploadDefaultDate(selectedDate || '');
                setIsUploadOpen(true);
              }}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition"
            >
              Tambah Momen
            </button>
          </div>
        </div>
      ) : (
        <div className="columns-2 sm:columns-3 lg:columns-4 gap-3 space-y-3">
          {filteredPhotos.map((photo) => {
            const imgUrl = getPhotoImageUrl(photo);
            const isSelected = selectedIds.includes(photo.id);
            const isFav = Boolean(photo.is_favorite || photo.favorite);

            return (
              <div
                key={photo.id}
                onClick={() => {
                  if (isSelectMode) toggleSelectPhoto(photo.id);
                }}
                className={`group relative break-inside-avoid overflow-hidden rounded-2xl pixora-glass pixora-glass-interactive ${
                  isSelected ? 'ring-2 ring-indigo-400' : ''
                } ${isSelectMode ? 'cursor-pointer' : ''}`}
              >
                {imgUrl ? (
                  <img
                    src={imgUrl}
                    alt={photo.title || photo.file_name || 'Foto Pixora'}
                    loading="lazy"
                    className="w-full h-auto object-cover"
                  />
                ) : (
                  <div className="flex aspect-square items-center justify-center bg-zinc-900 text-zinc-500">
                    <ImageIcon className="h-6 w-6" />
                  </div>
                )}

                {isSelectMode && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelectPhoto(photo.id);
                    }}
                    className="absolute top-2.5 left-2.5 rounded-lg bg-black/60 p-1 text-white backdrop-blur-sm"
                  >
                    {isSelected ? (
                      <CheckSquare className="h-4 w-4 text-indigo-400" />
                    ) : (
                      <Square className="h-4 w-4 text-zinc-300" />
                    )}
                  </button>
                )}

                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-3 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  <p className="truncate text-xs font-medium text-white">
                    {photo.title || photo.file_name || 'Tanpa Judul'}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="truncate text-[10px] text-zinc-300">
                      {photo.album_name || photo.category || 'Umum'}
                    </span>

                    {!isSelectMode && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleFavorite(photo);
                          }}
                          className="rounded-lg bg-black/50 p-1.5 text-zinc-200 hover:bg-white/20 transition"
                          title="Favorit"
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${
                              isFav ? 'fill-rose-500 text-rose-500' : ''
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingPhoto(photo);
                          }}
                          className="rounded-lg bg-black/50 p-1.5 text-zinc-200 hover:bg-white/20 transition"
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSingle(photo.id);
                          }}
                          className="rounded-lg bg-black/50 p-1.5 text-red-300 hover:bg-red-500/30 transition"
                          title="Hapus"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <UploadPhotoModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        albums={albums}
        defaultAlbumName={selectedAlbum || 'Trianah'}
        defaultDate={uploadDefaultDate}
        onSuccess={() => setIsUploadOpen(false)}
      />

      <EditPhotoModal
        isOpen={Boolean(editingPhoto)}
        onClose={() => setEditingPhoto(null)}
        supabase={supabase}
        photo={editingPhoto}
        albums={albums}
        onSuccess={() => setEditingPhoto(null)}
      />
    </div>
  );
}