'use client';

import { useEffect } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface PixoraPhoto {
  id: string;
  album_id?: string | null;
  album_name?: string | null;
  category?: string | null;
  file_name?: string | null;
  title?: string | null;
  caption?: string | null;
  location?: string | null;
  camera?: string | null;
  url?: string | null;
  drive_file_id?: string | null;
  drive_url?: string | null;
  is_favorite?: boolean | null;
  favorite?: boolean | null;
  created_at?: string | null;
  [key: string]: any;
}

export interface PixoraAlbum {
  id: string;
  name: string;
  source?: string | null;
  drive_folder_id?: string | null;
  created_at?: string | null;
  [key: string]: any;
}

interface UsePixoraRealtimeOptions {
  supabase: SupabaseClient;
  setPhotos: React.Dispatch<React.SetStateAction<PixoraPhoto[]>>;
  setAlbums?: React.Dispatch<React.SetStateAction<PixoraAlbum[]>>;
  onStatusChange?: (status: 'CONNECTED' | 'DISCONNECTED' | 'ERROR') => void;
}

/**
 * Hook Realtime untuk Pixora:
 * Otomatis menyinkronkan INSERT, UPDATE, dan DELETE tabel `photos` & `albums`
 * ke semua tab/perangkat (PC & HP) tanpa perlu reload halaman.
 */
export function usePixoraRealtime({
  supabase,
  setPhotos,
  setAlbums,
  onStatusChange,
}: UsePixoraRealtimeOptions) {
  useEffect(() => {
    const channel = supabase
      .channel('pixora-realtime-channel')
      // Listener untuk tabel photos
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'photos' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newPhoto = payload.new as PixoraPhoto;
            setPhotos((prev) => {
              // Hindari duplikat jika sudah ditambahkan secara lokal/optimistik
              if (prev.some((p) => p.id === newPhoto.id)) return prev;
              return [newPhoto, ...prev];
            });
          } else if (payload.eventType === 'UPDATE') {
            const updatedPhoto = payload.new as PixoraPhoto;
            setPhotos((prev) =>
              prev.map((p) =>
                p.id === updatedPhoto.id ? { ...p, ...updatedPhoto } : p
              )
            );
          } else if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as { id?: string })?.id;
            if (!deletedId) return;
            setPhotos((prev) => prev.filter((p) => p.id !== deletedId));
          }
        }
      )
      // Listener untuk tabel albums (jika setAlbums dikirim)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'albums' },
        (payload) => {
          if (!setAlbums) return;

          if (payload.eventType === 'INSERT') {
            const newAlbum = payload.new as PixoraAlbum;
            setAlbums((prev) => {
              if (prev.some((a) => a.id === newAlbum.id)) return prev;
              return [...prev, newAlbum].sort((a, b) =>
                (a.name || '').localeCompare(b.name || '')
              );
            });
          } else if (payload.eventType === 'UPDATE') {
            const updatedAlbum = payload.new as PixoraAlbum;
            setAlbums((prev) =>
              prev
                .map((a) =>
                  a.id === updatedAlbum.id ? { ...a, ...updatedAlbum } : a
                )
                .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
            );
          } else if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as { id?: string })?.id;
            if (!deletedId) return;
            setAlbums((prev) => prev.filter((a) => a.id !== deletedId));
          }
        }
      )
      .subscribe((status) => {
        if (!onStatusChange) return;
        if (status === 'SUBSCRIBED') {
          onStatusChange('CONNECTED');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          onStatusChange('ERROR');
        } else if (status === 'CLOSED') {
          onStatusChange('DISCONNECTED');
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, setPhotos, setAlbums, onStatusChange]);
}