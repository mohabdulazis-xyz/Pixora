'use client';

import React from 'react';
import {
  LayoutGrid,
  FolderOpen,
  Calendar,
  Heart,
  Plus,
} from 'lucide-react';

export type NavTab = 'gallery' | 'albums' | 'timeline' | 'favorites';

interface PixoraNavProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  onOpenUpload: () => void;
}

const navItems: { id: NavTab; label: string; icon: React.ElementType }[] = [
  { id: 'gallery', label: 'Galeri', icon: LayoutGrid },
  { id: 'albums', label: 'Album', icon: FolderOpen },
  { id: 'timeline', label: 'Waktu', icon: Calendar },
  { id: 'favorites', label: 'Favorit', icon: Heart },
];

export default function PixoraNav({
  activeTab,
  onChangeTab,
  onOpenUpload,
}: PixoraNavProps) {
  return (
    <>
      <nav className="hidden md:flex items-center gap-1.5 pixora-glass-nav rounded-2xl p-1.5 w-fit">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all ${
                active
                  ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/30 shadow-sm'
                  : 'text-zinc-300 hover:bg-white/10 hover:text-white border border-transparent'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" strokeWidth={active ? 2.2 : 1.8} />
              <span>{item.label}</span>
            </button>
          );
        })}

        <div className="mx-1 h-5 w-px bg-white/10" />

        <button
          type="button"
          onClick={onOpenUpload}
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 active:scale-95 transition-all"
        >
          <Plus className="w-4 h-4 shrink-0" strokeWidth={2.4} />
          <span>Tambah</span>
        </button>
      </nav>

      <nav className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-md pixora-glass-nav rounded-2xl px-2 py-2 flex items-center justify-around">
        {navItems.slice(0, 2).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              className={`flex flex-col items-center justify-center min-w-[56px] gap-1 py-1 rounded-xl transition-all ${
                active ? 'text-indigo-300' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.8} />
              <span className="text-[11px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenUpload}
          aria-label="Tambah Momen"
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-900/50 active:scale-95 transition-transform"
        >
          <Plus className="w-6 h-6" strokeWidth={2.4} />
        </button>

        {navItems.slice(2).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              className={`flex flex-col items-center justify-center min-w-[56px] gap-1 py-1 rounded-xl transition-all ${
                active ? 'text-indigo-300' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.8} />
              <span className="text-[11px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}