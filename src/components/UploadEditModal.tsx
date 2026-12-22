'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Upload,
  MapPin,
  Loader2,
  ChevronDown,
  ImagePlus,
  Trash2,
  CheckSquare,
  Square,
  Pencil,
  FolderPlus,
} from 'lucide-react';
import { Photo } from '@/lib/supabase';
import type { ThemePaletteSpec } from '@/lib/studio-types';
import { IndoDateInput } from './StudioControls';

interface UploadEditModalProps {
  open: boolean;
  onClose: () => void;
  palette: ThemePaletteSpec;
  neutralBtnClass: string;
  editingPhoto: Photo | null;
  form: {
    date: string;
    title: string;
    location: string;
    coords: string;
    category: string;
    tone: Photo['tone'];
    camera: string;
    exif: string;
    description: string;
    url: string;
  };
  setForm: React.Dispatch<
    React.SetStateAction<{
      date: string;
      title: string;
      location: string;
      coords: string;
      category: string;
      tone: Photo['tone'];
      camera: string;
      exif: string;
      description: string;
      url: string;
    }>
  >;
  filesToUpload: File[];
  setFilesToUpload: React.Dispatch<React.SetStateAction<File[]>>;
  fileTitles: string[];
  setFileTitles: React.Dispatch<React.SetStateAction<string[]>>;
  fileDates: string[];
  setFileDates: React.Dispatch<React.SetStateAction<string[]>>;
  previewUrls: string[];
  setPreviewUrls: React.Dispatch<React.SetStateAction<string[]>>;
  allUploadSelected: boolean;
  setAllUploadSelected: React.Dispatch<React.SetStateAction<boolean>>;
  uploadInputRef: React.RefObject<HTMLInputElement | null>;
  allAlbums: string[];
  onAddAlbum: (name: string) => Promise<void>;
  detectingLocation: boolean;
  onDetectLocation: () => void;
  onFilesSelected: (fileList: FileList | null) => void;
  onSelectAllUploadFiles: () => void;
  onRemoveSelectedFile: (index: number) => void;
  onUpdateIndividualTitle: (index: number, val: string) => void;
  onUpdateIndividualDate: (index: number, val: string) => void;
  uploading: boolean;
  uploadProgress: string;
  onSubmit: (e: React.FormEvent) => void;
}

export default function UploadEditModal({
  open,
  onClose,
  palette,
  neutralBtnClass,
  editingPhoto,
  form,
  setForm,
  filesToUpload,
  setFilesToUpload,
  fileTitles,
  setFileTitles,
  fileDates,
  setFileDates,
  previewUrls,
  setPreviewUrls,
  allUploadSelected,
  setAllUploadSelected,
  uploadInputRef,
  allAlbums,
  onAddAlbum,
  detectingLocation,
  onDetectLocation,
  onFilesSelected,
  onSelectAllUploadFiles,
  onRemoveSelectedFile,
  onUpdateIndividualTitle,
  onUpdateIndividualDate,
  uploading,
  uploadProgress,
  onSubmit,
}: UploadEditModalProps) {
  const [albumOpen, setAlbumOpen] = useState(false);
  const [albumQuery, setAlbumQuery] = useState('');
  const [addingAlbum, setAddingAlbum] = useState(false);
  const albumBoxRef = useRef<HTMLDivElement>(null);
  const [pressedBtn, setPressedBtn] = useState<'cancel' | 'submit' | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (albumBoxRef.current && !albumBoxRef.current.contains(e.target as Node)) {
        setAlbumOpen(false);
        setAlbumQuery('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCloseModal = () => {
    if (uploading) return;
    previewUrls.forEach((u) => {
      if (u.startsWith('blob:')) URL.revokeObjectURL(u);
    });
    setFilesToUpload([]);
    setFileTitles([]);
    setFileDates([]);
    setPreviewUrls([]);
    setAllUploadSelected(false);
    setAlbumOpen(false);
    setAlbumQuery('');
    onClose();
  };

  if (!open) return null;

  const isEdit = Boolean(editingPhoto);
  const typedAlbum = albumQuery.trim();
  const filteredAlbums = typedAlbum
    ? allAlbums.filter((alb) => alb.toLowerCase().includes(typedAlbum.toLowerCase()))
    : allAlbums;
  const albumExists = allAlbums.some((alb) => alb.toLowerCase() === typedAlbum.toLowerCase());

  const handleQuickAddAlbum = async () => {
    if (!typedAlbum || albumExists || addingAlbum) return;
    setAddingAlbum(true);
    try {
      await onAddAlbum(typedAlbum);
      setForm((prev) => ({ ...prev, category: typedAlbum }));
      setAlbumQuery('');
      setAlbumOpen(false);
    } finally {
      setAddingAlbum(false);
    }
  };

  const handleRemoveItem = (idx: number) => {
    const targetUrl = previewUrls[idx];
    if (targetUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(targetUrl);
    }
    onRemoveSelectedFile(idx);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-xl p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div
        className={`${palette.bgCard} rounded-2xl w-full border ${palette.border} overflow-hidden shadow-2xl animate-modal max-h-[90dvh] flex flex-col ${
          isEdit ? 'max-w-sm md:max-w-2xl' : 'max-w-sm'
        }`}
      >
        <div
          className={`px-3.5 py-2.5 border-b ${palette.border} flex items-center justify-between gap-2 shrink-0`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {isEdit ? (
              <Pencil className={`w-4 h-4 ${palette.text} shrink-0`} />
            ) : (
              <Upload className={`w-4 h-4 ${palette.text} shrink-0`} />
            )}
            <h3 className="font-editorial font-bold text-sm sm:text-base truncate">
              {isEdit ? 'Edit Momen' : 'Upload Momen Baru'}
            </h3>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            disabled={uploading}
            className="p-1 rounded-lg hover:opacity-80 shrink-0 cursor-pointer disabled:opacity-50"
          >
            <X className={`w-4 h-4 ${palette.text}`} />
          </button>
        </div>

        <form
          onSubmit={onSubmit}
          className={`p-3 sm:p-3.5 flex-1 min-h-0 ${
            isEdit
              ? 'flex flex-col md:flex-row gap-3 overflow-y-auto md:overflow-hidden'
              : 'space-y-2.5 overflow-y-auto'
          }`}
        >
          {!isEdit ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-semibold">
                  Pilih Foto ({filesToUpload.length})
                </label>
                {filesToUpload.length > 0 && (
                  <button
                    type="button"
                    onClick={onSelectAllUploadFiles}
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold ${palette.text} cursor-pointer`}
                  >
                    {allUploadSelected ? (
                      <CheckSquare className="w-3.5 h-3.5" />
                    ) : (
                      <Square className="w-3.5 h-3.5" />
                    )}
                    <span>{allUploadSelected ? 'Batal Pilih' : 'Pilih Semua'}</span>
                  </button>
                )}
              </div>

              <input
                ref={uploadInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => onFilesSelected(e.target.files)}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                className={`w-full py-3.5 px-3 rounded-xl border border-dashed ${palette.border} ${palette.bgSoft} flex flex-col items-center justify-center gap-1 hover:opacity-90 transition cursor-pointer`}
              >
                <ImagePlus className={`w-5 h-5 ${palette.text}`} />
                <span className="text-xs font-medium">Klik untuk memilih foto</span>
                <span className={`text-[10px] ${palette.textSecondary}`}>
                  Bisa pilih foto sekaligus
                </span>
              </button>

              {filesToUpload.length > 0 && (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {filesToUpload.map((file, idx) => (
                    <div
                      key={`${file.name}-${idx}`}
                      className={`p-1.5 rounded-xl ${palette.bgSoft} border ${palette.border} flex items-center gap-2`}
                    >
                      {previewUrls[idx] && (
                        <img
                          src={previewUrls[idx]}
                          alt={file.name}
                          className={`w-10 h-10 rounded-lg object-cover shrink-0 tone-${form.tone}`}
                        />
                      )}
                      <div className="flex-1 min-w-0 space-y-1">
                        <input
                          type="text"
                          value={fileTitles[idx] || ''}
                          onChange={(e) => onUpdateIndividualTitle(idx, e.target.value)}
                          placeholder="Judul foto (opsional)"
                          className={`w-full h-6 px-2 rounded-lg ${palette.bgCard} border ${palette.border} ${palette.textPrimary} text-[10px] focus:outline-none`}
                        />
                        <IndoDateInput
                          value={fileDates[idx] || form.date}
                          iconClass={palette.text}
                          onChange={(val) => {
                            if (val) onUpdateIndividualDate(idx, val);
                          }}
                          className={`w-full h-6 px-2 rounded-lg ${palette.bgCard} border ${palette.border} ${palette.textPrimary} text-[10px]`}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="p-1 rounded-lg hover:bg-red-500/15 text-red-500 cursor-pointer shrink-0"
                        title="Hapus dari daftar"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            previewUrls[0] && (
              <div
                className={`md:w-[44%] shrink-0 rounded-xl overflow-hidden border ${palette.border} bg-black/30 flex items-center justify-center p-2`}
              >
                <img
                  src={previewUrls[0]}
                  alt={form.title || 'Preview'}
                  className={`w-full max-h-44 md:max-h-[320px] object-contain rounded-lg tone-${form.tone}`}
                />
              </div>
            )
          )}

          <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div className="w-full">
                  <label className="block text-[11px] font-semibold mb-1">Tanggal</label>
                  <IndoDateInput
                    value={form.date}
                    iconClass={palette.text}
                    onChange={(val) => {
                      if (val) setForm((prev) => ({ ...prev, date: val }));
                    }}
                    className={`w-full h-8 px-2.5 rounded-xl ${palette.bgSoft} border ${palette.border} ${palette.textPrimary} text-[11px] font-medium`}
                  />
                </div>

                <div className="w-full">
                  <label className="block text-[11px] font-semibold mb-1">Tone Warna</label>
                  <div className="relative w-full">
                    <select
                      value={form.tone}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, tone: e.target.value as Photo['tone'] }))
                      }
                      className={`appearance-none w-full h-8 pl-2.5 pr-7 rounded-xl ${palette.bgSoft} border ${palette.border} ${palette.textPrimary} text-[11px] font-medium cursor-pointer focus:outline-none transition`}
                    >
                      <option value="original" className="bg-zinc-900 text-zinc-100">
                        Asli
                      </option>
                      <option value="bw" className="bg-zinc-900 text-zinc-100">
                        Hitam Putih
                      </option>
                      <option value="vintage" className="bg-zinc-900 text-zinc-100">
                        Vintage
                      </option>
                      <option value="cinematic" className="bg-zinc-900 text-zinc-100">
                        Sinematik
                      </option>
                    </select>
                    <ChevronDown
                      className={`w-3.5 h-3.5 ${palette.text} pointer-events-none z-10 absolute right-2 top-1/2 -translate-y-1/2`}
                    />
                  </div>
                </div>
              </div>

              <div className="w-full relative" ref={albumBoxRef}>
                <label className="block text-[11px] font-semibold mb-1">Nama Album</label>
                <div className="relative w-full">
                  <input
                    type="text"
                    value={albumOpen ? albumQuery : form.category}
                    onFocus={() => {
                      setAlbumQuery('');
                      setAlbumOpen(true);
                    }}
                    onChange={(e) => {
                      setAlbumQuery(e.target.value);
                      setAlbumOpen(true);
                    }}
                    placeholder="Pilih atau buat album baru"
                    className={`w-full h-8 pl-2.5 pr-7 rounded-xl ${palette.bgSoft} border ${palette.border} ${palette.textPrimary} text-xs font-medium focus:outline-none transition`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!albumOpen) setAlbumQuery('');
                      setAlbumOpen((prev) => !prev);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 cursor-pointer"
                    tabIndex={-1}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 ${palette.text} transition-transform ${
                        albumOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {albumOpen && (
                  <div
                    className={`absolute left-0 right-0 mt-1 z-30 rounded-xl border ${palette.border} ${palette.bgCard} shadow-2xl overflow-hidden max-h-36 overflow-y-auto`}
                  >
                    {filteredAlbums.map((alb) => {
                      const isSelected = alb.toLowerCase() === form.category.trim().toLowerCase();
                      return (
                        <button
                          key={alb}
                          type="button"
                          onClick={() => {
                            setForm((prev) => ({ ...prev, category: alb }));
                            setAlbumQuery('');
                            setAlbumOpen(false);
                          }}
                          className={`w-full px-3 py-1.5 text-left text-xs font-medium transition cursor-pointer flex items-center justify-between ${
                            isSelected
                              ? `${palette.bgSoft} ${palette.text}`
                              : `${palette.textPrimary} hover:bg-white/10`
                          }`}
                        >
                          <span className="truncate">{alb}</span>
                        </button>
                      );
                    })}

                    {typedAlbum && !albumExists && (
                      <button
                        type="button"
                        disabled={addingAlbum}
                        onClick={handleQuickAddAlbum}
                        className={`w-full px-3 py-1.5 text-left text-xs font-semibold flex items-center gap-2 border-t ${palette.border} ${palette.text} hover:bg-white/10 transition cursor-pointer disabled:opacity-50`}
                      >
                        {addingAlbum ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : (
                          <FolderPlus className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="truncate">Tambah folder &quot;{typedAlbum}&quot;</span>
                      </button>
                    )}

                    {filteredAlbums.length === 0 && !typedAlbum && (
                      <div className={`px-3 py-2 text-[11px] ${palette.textSecondary}`}>
                        Belum ada folder. Ketik nama folder baru di atas.
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className={isEdit ? 'grid grid-cols-1 sm:grid-cols-2 gap-2' : 'w-full'}>
                <div className="w-full">
                  <label className="block text-[11px] font-semibold mb-1">Judul Momen</label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="Masukan judul momen"
                    className={`w-full h-8 px-2.5 rounded-xl ${palette.bgSoft} border ${palette.border} ${palette.textPrimary} text-xs focus:outline-none transition`}
                  />
                </div>

                {isEdit && (
                  <div className="w-full">
                    <label className="block text-[11px] font-semibold mb-1">Nama File</label>
                    <input
                      type="text"
                      value={form.camera}
                      onChange={(e) => setForm((prev) => ({ ...prev, camera: e.target.value }))}
                      placeholder="Nama file foto..."
                      className={`w-full h-8 px-2.5 rounded-xl ${palette.bgSoft} border ${palette.border} ${palette.textPrimary} text-xs focus:outline-none transition`}
                    />
                  </div>
                )}
              </div>

              <div className="w-full">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold">Lokasi</label>
                  <button
                    type="button"
                    onClick={onDetectLocation}
                    disabled={detectingLocation}
                    className={`inline-flex items-center gap-1 text-[10px] font-semibold ${palette.text} cursor-pointer disabled:opacity-50`}
                  >
                    {detectingLocation ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <MapPin className="w-3 h-3" />
                    )}
                    <span>{detectingLocation ? 'Mendeteksi...' : 'Deteksi GPS'}</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
                  placeholder="Masukan lokasi momen"
                  className={`w-full h-8 px-2.5 rounded-xl ${palette.bgSoft} border ${palette.border} ${palette.textPrimary} text-xs focus:outline-none transition`}
                />
              </div>

              <div className="w-full">
                <label className="block text-[11px] font-semibold mb-1">Cerita Momen</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Tulis catatan singkat tentang momen ini..."
                  className={`w-full px-2.5 py-1.5 rounded-xl ${palette.bgSoft} border ${palette.border} ${palette.textPrimary} text-xs leading-relaxed resize-none focus:outline-none transition`}
                />
              </div>
            </div>

            {uploading && uploadProgress && (
              <div
                className={`px-3 py-1.5 rounded-xl ${palette.bgSoft} border ${palette.border} flex items-center gap-2 text-[11px] ${palette.textSecondary}`}
              >
                <Loader2 className={`w-3.5 h-3.5 animate-spin ${palette.text} shrink-0`} />
                <span className="truncate">{uploadProgress}</span>
              </div>
            )}

            <div className={`pt-2.5 border-t ${palette.border} grid grid-cols-2 gap-2`}>
              <button
                type="button"
                disabled={uploading}
                onPointerDown={() => setPressedBtn('cancel')}
                onPointerUp={() => setPressedBtn(null)}
                onPointerLeave={() => setPressedBtn(null)}
                onPointerCancel={() => setPressedBtn(null)}
                onClick={handleCloseModal}
                className={`${neutralBtnClass} justify-center py-2.5 active:bg-red-600 active:text-white active:border-red-600 lg:hover:bg-red-500/15 lg:hover:text-red-400 lg:hover:border-red-500/30 disabled:opacity-50 ${
                  pressedBtn === 'cancel' ? 'ring-1 ring-red-400/50' : ''
                }`}
              >
                Batal
              </button>

              <button
                type="submit"
                disabled={uploading}
                onPointerDown={() => setPressedBtn('submit')}
                onPointerUp={() => setPressedBtn(null)}
                onPointerLeave={() => setPressedBtn(null)}
                onPointerCancel={() => setPressedBtn(null)}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold border transition cursor-pointer touch-manipulation disabled:opacity-50 ${
                  pressedBtn === 'submit' || uploading
                    ? `${palette.bg} text-white border-transparent`
                    : `${palette.bgSoft} ${palette.textPrimary} ${palette.border}`
                }`}
              >
                {uploading ? 'Mengunggah...' : editingPhoto ? 'Simpan Perubahan' : 'Upload Foto'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}