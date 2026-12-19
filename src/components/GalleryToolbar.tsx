'use client';

import React from 'react';
import {
  Search,
  Plus,
  CheckSquare,
  Square,
  RotateCcw,
  MapPin,
  Trash2,
} from 'lucide-react';

interface GalleryToolbarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  locations: string[];
  selectedLocation: string;
  onLocationChange: (value: string) => void;
  selectedDate?: string | null;
  photoCount: number;
  onAddPhotoForDate: (date: string) => void;
  isSelectMode: boolean;
  onToggleSelectMode: () => void;
  selectedCount: number;
  onToggleSelectAll: () => void;
  onDeleteSelected?: () => void;
  onResetFilters: () => void;
}

export default function GalleryToolbar({
  searchQuery,
  onSearchChange,
  locations,
  selectedLocation,
  onLocationChange,
  selectedDate,
  photoCount,
  onAddPhotoForDate,
  isSelectMode,
  onToggleSelectMode,
  selectedCount,
  onToggleSelectAll,
  onDeleteSelected,
  onResetFilters,
}: GalleryToolbarProps) {
  const isAllSelected = photoCount > 0 && selectedCount === photoCount;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl pixora-glass p-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-44 sm:w-52">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari judul, album..."
              className="h-9 w-full rounded-xl border border-white/10 bg-zinc-950/60 pl-8 pr-3 text-xs text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none transition"
            />
          </div>

          <div className="relative flex items-center">
            <MapPin className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-400" />
            <select
              value={selectedLocation}
              onChange={(e) => onLocationChange(e.target.value)}
              className="h-9 rounded-xl border border-white/10 bg-zinc-950/60 pl-8 pr-7 text-xs text-white focus:border-indigo-500 focus:outline-none transition"
            >
              <option value="">Lokasi ({locations.length})</option>
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {selectedDate && photoCount > 0 && (
            <button
              type="button"
              onClick={() => onAddPhotoForDate(selectedDate)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-500 active:scale-95 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleSelectMode}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition ${
              isSelectMode
                ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-200'
                : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10'
            }`}
          >
            <CheckSquare className="h-3.5 w-3.5" />
            <span>{isSelectMode ? 'Selesai' : 'Pilih'}</span>
          </button>

          <button
            type="button"
            onClick={onResetFilters}
            title="Reset Filter"
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2.5 text-xs text-zinc-300 hover:bg-white/10 hover:text-white transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>

      {isSelectMode && photoCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-400/25 bg-indigo-950/40 backdrop-blur-md px-3.5 py-2 text-xs">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleSelectAll}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 font-medium text-white hover:bg-white/20 transition"
            >
              {isAllSelected ? (
                <>
                  <CheckSquare className="h-3.5 w-3.5 text-indigo-300" />
                  <span>Batal Pilih Semua</span>
                </>
              ) : (
                <>
                  <Square className="h-3.5 w-3.5 text-zinc-300" />
                  <span>Pilih Semua</span>
                </>
              )}
            </button>
            <span className="text-zinc-300">
              <strong className="text-white">{selectedCount}</strong> dari{' '}
              {photoCount} foto dipilih
            </span>
          </div>

          {onDeleteSelected && selectedCount > 0 && (
            <button
              type="button"
              onClick={onDeleteSelected}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-500/20 border border-red-500/30 px-2.5 py-1.5 font-medium text-red-200 hover:bg-red-500/30 transition"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Hapus Terpilih</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}