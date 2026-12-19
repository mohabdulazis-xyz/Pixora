'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  Calendar,
  Pencil,
} from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { PixoraPhoto, PixoraAlbum } from '@/hooks/usePixoraRealtime';

interface EditPhotoModalProps {
  isOpen: boolean;
  onClose: () => void;
  supabase: SupabaseClient;
  photo: PixoraPhoto | null;
  albums: PixoraAlbum[];
  onSuccess?: (updatedPhoto: PixoraPhoto) => void;
}

export default function EditPhotoModal({
  isOpen,
  onClose,
  supabase,
  photo,
  albums,
  onSuccess,
}: EditPhotoModalProps) {
  const [title, setTitle] = useState('');
  const [albumName, setAlbumName] = useState('');
  const [lastAlbumName, setLastAlbumName] = useState('');
  const [photoDate, setPhotoDate] = useState('');
  const [location, setLocation] = useState('');
  const [camera, setCamera] = useState('');
  const [caption, setCaption] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && photo) {
      const initialAlbum = photo.album_name || photo.category || 'Umum';
      setTitle(photo.title || photo.file_name || '');
      setAlbumName(initialAlbum);
      setLastAlbumName(initialAlbum);
      setPhotoDate(
        photo.date ||
          (photo.created_at ? photo.created_at.split('T')[0] : '') ||
          ''
      );
      setLocation(photo.location || '');
      setCamera(photo.camera || '');
      setCaption(photo.caption || '');
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [isOpen, photo]);

  if (!isOpen || !photo) return null;

  const handleAlbumFocus = () => {
    if (albumName.trim()) {
      setLastAlbumName(albumName.trim());
    }
    setAlbumName('');
  };

  const handleAlbumBlur = () => {
    if (!albumName.trim()) {
      setAlbumName(lastAlbumName || photo.album_name || 'Umum');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSaving(true);

    const finalAlbum = albumName.trim() || lastAlbumName || 'Umum';

    try {
      const matchedAlbum = albums.find(
        (alb) => alb.name.toLowerCase() === finalAlbum.toLowerCase()
      );

      const updates = {
        title: title.trim() || photo.file_name || 'Tanpa Judul',
        album_name: finalAlbum,
        category: finalAlbum,
        album_id: matchedAlbum?.id ?? photo.album_id ?? null,
        date: photoDate || null,
        location: location.trim() || null,
        camera: camera.trim() || null,
        caption: caption.trim() || null,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from('photos')
        .update(updates)
        .eq('id', photo.id)
        .select()
        .single();

      if (error) {
        throw new Error(error.message || 'Gagal menyimpan perubahan foto.');
      }

      setSuccessMsg('Perubahan berhasil disimpan.');
      if (onSuccess && data) {
        onSuccess(data as PixoraPhoto);
      }

      setTimeout(() => {
        onClose();
      }, 700);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Terjadi kesalahan saat memperbarui foto.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl pixora-glass text-zinc-100 overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="flex items-center gap-2 text-base sm:text-lg font-semibold">
            <Pencil className="h-4 w-4 text-indigo-400" />
            Edit Momen
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white transition"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-4 max-h-[82vh] overflow-y-auto"
        >
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                <FolderOpen className="h-3.5 w-3.5 text-indigo-400" />
                Folder / Album Tujuan
              </label>
              <input
                type="text"
                list="pixora-edit-album-recommendations"
                value={albumName}
                onFocus={handleAlbumFocus}
                onClick={handleAlbumFocus}
                onBlur={handleAlbumBlur}
                onChange={(e) => setAlbumName(e.target.value)}
                placeholder="Pilih atau ketik album..."
                className="h-10 w-full rounded-xl border border-white/10 bg-zinc-950/70 px-3 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              <datalist id="pixora-edit-album-recommendations">
                {albums.map((alb) => (
                  <option key={alb.id} value={alb.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                <Calendar className="h-3.5 w-3.5 text-indigo-400" />
                Tanggal Momen
              </label>
              <input
                type="date"
                value={photoDate}
                onChange={(e) => setPhotoDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-white/10 bg-zinc-950/70 px-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Judul Momen
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Judul foto..."
              className="h-10 w-full rounded-xl border border-white/10 bg-zinc-950/70 px-3.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Lokasi (Opsional)
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Contoh: Depok"
                className="h-10 w-full rounded-xl border border-white/10 bg-zinc-950/70 px-3.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Kamera / HP (Opsional)
              </label>
              <input
                type="text"
                value={camera}
                onChange={(e) => setCamera(e.target.value)}
                placeholder="Contoh: iPhone 15"
                className="h-10 w-full rounded-xl border border-white/10 bg-zinc-950/70 px-3.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Catatan / Caption
            </label>
            <textarea
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Ceritakan singkat momen ini..."
              className="w-full rounded-xl border border-white/10 bg-zinc-950/70 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-white/5 transition disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Simpan Perubahan
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}