'use client';

import type { RefObject } from 'react';
import type { Photo } from '@/lib/supabase';
import {
  CheckSquare,
  FileImage,
  Loader2,
  LocateFixed,
  UploadCloud,
  X,
} from 'lucide-react';
import type { ThemePaletteSpec } from '@/lib/studio-types';
import { extractFileDateStr } from '@/lib/studio-helpers';
import { AlbumDropdown, IndoDateInput } from './StudioControls';

export interface UploadFormState {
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
}

interface UploadEditModalProps {
  open: boolean;
  onClose: () => void;
  palette: ThemePaletteSpec;
  neutralBtnClass: string;
  editingPhoto: Photo | null;
  form: UploadFormState;
  setForm: React.Dispatch<React.SetStateAction<UploadFormState>>;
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
  uploadInputRef: RefObject<HTMLInputElement | null>;
  allAlbums: string[];
  onAddAlbum: (name: string) => void;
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
  if (!open) return null;

  return (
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
          <button onClick={onClose} className="p-2 rounded-xl hover:opacity-80 shrink-0 cursor-pointer">
            <X className={`w-5 h-5 ${palette.text}`} />
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-4 sm:p-6 space-y-3.5 sm:space-y-4 overflow-y-auto">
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
                  onClick={onSelectAllUploadFiles}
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
                  onChange={(e) => onFilesSelected(e.target.files)}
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
                              onClick={() => onRemoveSelectedFile(idx)}
                              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 hover:bg-black/90 text-white flex items-center justify-center transition cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <IndoDateInput
                          value={fileDates[idx] || form.date}
                          onChange={(val) => onUpdateIndividualDate(idx, val)}
                          showIcon={false}
                          className={`w-full px-2.5 py-1.5 text-[10px] font-mono ${palette.textPrimary} border-t ${palette.border}`}
                        />

                        {filesToUpload.length > 1 && (
                          <input
                            type="text"
                            value={fileTitles[idx] || ''}
                            onChange={(e) => onUpdateIndividualTitle(idx, e.target.value)}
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
                onAddAlbum={onAddAlbum}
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
                  onClick={onDetectLocation}
                  disabled={detectingLocation}
                  className={`inline-flex items-center gap-1 text-[10px] font-semibold ${palette.text} hover:underline cursor-pointer disabled:opacity-50`}
                >
                  {detectingLocation ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" /> Mendeteksi...
                    </>
                  ) : (
                    <>
                      <LocateFixed className="w-3 h-3" /> Deteksi Lokasi
                    </>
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
              <button type="button" onClick={onClose} className={neutralBtnClass}>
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
  );
}