'use client';

import { useSyncExternalStore } from 'react';

/**
 * Preferensi UI (tema, aksen) yang disimpan di localStorage.
 *
 * Dibaca lewat useSyncExternalStore supaya:
 * - aman untuk SSR/hydration (server selalu memakai nilai default),
 * - tidak perlu setState di dalam useEffect,
 * - semua komponen ikut ter-update saat nilai diubah (termasuk dari tab lain).
 */

const CHANGE_EVENT = 'pixora:preferences-change';

export type AccentKey = 'indigo' | 'emerald' | 'amber' | 'rose';

const ACCENT_KEYS: readonly AccentKey[] = ['indigo', 'emerald', 'amber', 'rose'];

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function usePreference(key: string): string | null {
  return useSyncExternalStore(
    subscribe,
    () => readStorage(key),
    () => null
  );
}

export function setPreference(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Abaikan jika localStorage tidak tersedia (mode privat, dsb.)
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Mode gelap aktif kecuali pengguna pernah memilih tema terang. */
export function useStoredDarkMode(): boolean {
  return usePreference('pixora_theme') !== 'light';
}

export function useStoredAccent(fallback: AccentKey = 'indigo'): AccentKey {
  const saved = usePreference('pixora_accent');
  return ACCENT_KEYS.includes(saved as AccentKey) ? (saved as AccentKey) : fallback;
}
