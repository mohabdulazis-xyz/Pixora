'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import type { Photo } from '@/lib/supabase';

export interface PhotoComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface PhotoItem {
  id: string;
  src: string;
  alt: string;
  title: string;
  caption: string;
  author: string;
  tone?: Photo['tone'];
  comments: PhotoComment[];
}

export function photoToLightboxItem(photo: Photo, author = 'Anggota Pixora'): PhotoItem {
  return {
    id: photo.id,
    src: photo.url,
    alt: photo.title || photo.location || 'Foto Pixora',
    title: photo.title || photo.category || 'Momen',
    caption: photo.description || '',
    author,
    tone: photo.tone,
    comments: [],
  };
}

interface PhotoLightboxProps {
  photos: PhotoItem[];
  currentIndex: number;
  onClose: () => void;
  onChangeIndex: (nextIndex: number) => void;
  onSubmitComment?: (photoId: string, text: string) => void;
}

export function PhotoLightbox({
  photos,
  currentIndex,
  onClose,
  onChangeIndex,
  onSubmitComment,
}: PhotoLightboxProps) {
  const [showPanel, setShowPanel] = useState(true);
  const [draft, setDraft] = useState('');

  const photo = photos[currentIndex];
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < photos.length - 1;

  useEffect(() => {
    setDraft('');
  }, [photo?.id]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        if (hasPrev) onChangeIndex(currentIndex - 1);
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        if (hasNext) onChangeIndex(currentIndex + 1);
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [currentIndex, hasPrev, hasNext, onChangeIndex, onClose]);

  if (!photo) return null;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSubmitComment?.(photo.id, trimmed);
    setDraft('');
  };

  const toneClass = photo.tone ? `tone-${photo.tone}` : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={photo.title}
      className="fixed inset-0 z-[75] flex flex-col bg-black text-white lg:flex-row"
    >
      <div className="relative flex min-h-[55dvh] flex-1 items-center justify-center overflow-hidden bg-black">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup tampilan foto"
          className="absolute left-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-neutral-900/80 text-lg hover:bg-neutral-800 cursor-pointer"
        >
          ✕
        </button>

        <button
          type="button"
          onClick={() => setShowPanel((prev) => !prev)}
          aria-label={showPanel ? 'Sembunyikan panel info' : 'Tampilkan panel info'}
          className="absolute right-4 top-4 z-20 rounded-full bg-neutral-900/80 px-3 py-2 text-xs font-medium hover:bg-neutral-800 cursor-pointer"
        >
          {showPanel ? 'Sembunyikan Panel' : 'Info & Komentar'}
        </button>

        <div className="relative h-full w-full max-w-5xl p-4 sm:p-8">
          <Image
            src={photo.src}
            alt={photo.alt}
            fill
            priority
            sizes={showPanel ? '(max-width: 1024px) 100vw, 75vw' : '100vw'}
            className={`object-contain select-none ${toneClass}`}
          />
        </div>

        <div className="absolute right-4 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-3">
          <button
            type="button"
            disabled={!hasPrev}
            onClick={() => onChangeIndex(currentIndex - 1)}
            aria-label="Foto sebelumnya"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-900/80 hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
          >
            ↑
          </button>
          <button
            type="button"
            disabled={!hasNext}
            onClick={() => onChangeIndex(currentIndex + 1)}
            aria-label="Foto berikutnya"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-900/80 hover:bg-neutral-800 disabled:opacity-30 cursor-pointer"
          >
            ↓
          </button>
        </div>
      </div>

      {showPanel && (
        <aside className="flex max-h-[45dvh] w-full flex-col border-t border-neutral-800 bg-neutral-950 lg:max-h-none lg:w-[360px] lg:shrink-0 lg:border-l lg:border-t-0">
          <div className="flex-1 overflow-y-auto p-4">
            <div className="border-b border-neutral-800 pb-4">
              <p className="text-sm font-semibold">{photo.author}</p>
              <h2 className="mt-1 text-sm font-medium text-neutral-200">{photo.title}</h2>
              <p className="mt-2 text-sm text-neutral-400">{photo.caption}</p>
            </div>

            <div className="mt-4 space-y-3">
              {photo.comments.map((comment) => (
                <div key={comment.id} className="rounded-xl bg-neutral-900 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-neutral-200">{comment.author}</span>
                    <span className="text-[11px] text-neutral-500">{comment.createdAt}</span>
                  </div>
                  <p className="mt-1 text-sm text-neutral-300">{comment.text}</p>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-neutral-800 p-3">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Tulis komentar..."
              className="flex-1 rounded-full bg-neutral-900 px-4 py-2 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-neutral-600"
            />
            <button
              type="submit"
              className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-neutral-200 cursor-pointer"
            >
              Kirim
            </button>
          </form>
        </aside>
      )}
    </div>
  );
}