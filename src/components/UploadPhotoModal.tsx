'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  X,
  Image as ImageIcon,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Calendar,
  FolderOpen,
} from 'lucide-react';

interface AlbumOption {
  id: string;
  name: string;
}

interface UploadPhotoModalProps {
  isOpen: boolean;
  onClose: () => void;
  albums: AlbumOption[];
  defaultAlbumName?: string;
  defaultDate?: string; // format: YYYY-MM-DD
  onSuccess?: () => void;
}

export default function UploadPhotoModal({
  isOpen,
  onClose,
  albums,
  defaultAlbumName = 'Trianah',
  defaultDate = '',
  onSuccess,
}: UploadPhotoModalProps) {
  const todayStr = new Date().toISOString().split('T')[0];

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [albumName, setAlbumName] = useState<string>(defaultAlbumName);
  const [lastAlbumName, setLastAlbumName] = useState<string>(defaultAlbumName);
  const [photoDate, setPhotoDate] = useState<string>(defaultDate || todayStr);

  const [title, setTitle] = useState<string>('');
  const [location, setLocation] = useState<string>('');
  const [camera, setCamera] = useState<string>('');
  const [caption, setCaption] = useState<string>('');

  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    previewUrlRef.current = previewUrl;
  }, [previewUrl]);

  useEffect(() => {
    if (isOpen) {
      setPhotoDate(defaultDate || todayStr);
      const initialAlbum = defaultAlbumName || 'Trianah';
      setAlbumName(initialAlbum);
      setLastAlbumName(initialAlbum);
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [isOpen, defaultDate, defaultAlbumName, todayStr]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current?.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  if (!isOpen) return null;

  const handleFileChange = (file: File | null) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Hanya file gambar (JPG, JPEG, PNG, WebP) yang diperbolehkan.');
      return;
    }

    setSelectedFile(file);
    if (!title) {
      setTitle(file.name.replace(/\.[^/.]+$/, ''));
    }
    if (previewUrlRef.current?.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    previewUrlRef.current = nextUrl;
    setPreviewUrl(nextUrl);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    handleFileChange(e.dataTransfer.files?.[0] || null);
  };

  const resetForm = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setSelectedFile(null);
    if (previewUrlRef.current?.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = null;
    setPreviewUrl(null);
    setTitle('');
    setLocation('');
    setCamera('');
    setCaption('');
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleAlbumFocus = () => {
    if (albumName.trim()) {
      setLastAlbumName(albumName.trim());
    }
    setAlbumName('');
  };

  const handleAlbumBlur = () => {
    if (!albumName.trim()) {
      setAlbumName(lastAlbumName || defaultAlbumName || 'Trianah');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMsg('Pilih minimal 1 foto terlebih dahulu.');
      return;
    }

    const finalAlbum = albumName.trim() || lastAlbumName || 'Trianah';
    const finalDate = photoDate || todayStr;

    setIsUploading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('albumName', finalAlbum);
      formData.append('source', 'web');
      formData.append('date', finalDate);
      formData.append('title', title.trim() || selectedFile.name);
      formData.append('location', location.trim());
      formData.append('camera', camera.trim());
      formData.append('caption', caption.trim());

      const res = await fetch('/api/drive-upload', {
        method: 'POST',
        body: formData,
      });

      const data = (await res.json()) as { ok?: boolean; error?: string };

      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Gagal mengunggah foto ke Google Drive & Supabase.');
      }

      setSuccessMsg(`Berhasil! Foto tersimpan ke album "${finalAlbum}" (${finalDate}).`);
      onSuccess?.();

      closeTimerRef.current = setTimeout(() => {
        resetForm();
        onClose();
      }, 1000);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Terjadi kesalahan saat mengunggah foto.';
      setErrorMsg(message);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 text-zinc-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <h2 className="text-base sm:text-lg font-semibold flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-indigo-400" />
            Tambah Momen Baru
          </h2>
          <button
            type="button"
            onClick={() => {
              resetForm();
              onClose();
            }}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white transition cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className="relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-zinc-700 bg-zinc-950/60 p-5 text-center cursor-pointer hover:border-indigo-500 hover:bg-zinc-950 transition"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
            />

            {previewUrl ? (
              <div className="relative w-full">
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="mx-auto max-h-44 rounded-lg object-contain"
                />
                <p className="mt-2 text-xs text-zinc-400 truncate">
                  {selectedFile?.name} ({((selectedFile?.size || 0) / 1024 / 1024).toFixed(2)} MB)
                </p>
              </div>
            ) : (
              <>
                <div className="mb-2 rounded-full bg-indigo-500/10 p-3 text-indigo-400">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-sm font-medium">Klik atau seret foto ke sini</p>
                <p className="mt-1 text-xs text-zinc-500">JPG, PNG, WebP • PC & HP</p>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                <FolderOpen className="w-3.5 h-3.5 text-indigo-400" />
                Folder / Album Tujuan
              </label>
              <input
                type="text"
                list="pixora-album-recommendations"
                value={albumName}
                onFocus={handleAlbumFocus}
                onClick={handleAlbumFocus}
                onBlur={handleAlbumBlur}
                onChange={(e) => setAlbumName(e.target.value)}
                placeholder="Pilih atau ketik album..."
                className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              <datalist id="pixora-album-recommendations">
                {albums.map((alb) => (
                  <option key={alb.id} value={alb.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                Tanggal Momen
              </label>
              <input
                type="date"
                value={photoDate}
                onChange={(e) => setPhotoDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">Judul Momen</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Liburan sore"
              className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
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
                className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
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
                className="h-10 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Catatan / Caption
            </label>
            <textarea
              rows={2}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Ceritakan singkat momen ini..."
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                onClose();
              }}
              disabled={isUploading}
              className="rounded-xl border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-zinc-800 transition disabled:opacity-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isUploading || !selectedFile}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition disabled:opacity-50 cursor-pointer"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Mengunggah...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  Simpan Momen
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}