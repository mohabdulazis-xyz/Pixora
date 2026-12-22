'use client';

import { useEffect, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown, Plus } from 'lucide-react';
import type { ThemePaletteSpec } from '@/lib/studio-types';
import { formatTanggalIndo } from '@/lib/studio-helpers';

export interface IndoDateInputProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  showIcon?: boolean;
  iconClass?: string;
}

export function IndoDateInput({
  value,
  onChange,
  placeholder = 'Pilih tanggal',
  disabled = false,
  required = false,
  className = '',
  showIcon = true,
  iconClass = '',
}: IndoDateInputProps) {
  return (
    <div
      className={`relative flex items-center justify-between gap-2 select-none ${
        disabled ? 'opacity-75 cursor-default' : 'cursor-pointer'
      } ${className}`}
    >
      <span className={`truncate ${value ? '' : 'opacity-55'}`}>
        {value ? formatTanggalIndo(value) : placeholder}
      </span>
      {showIcon && <Calendar className={`w-3.5 h-3.5 shrink-0 ${iconClass}`} />}
      <input
        type="date"
        required={required}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onClick={(e) => {
          if (!disabled) {
            try {
              (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
            } catch {
              // Fallback browser
            }
          }
        }}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default"
      />
    </div>
  );
}

export interface AlbumDropdownProps {
  value: string;
  albums: string[];
  onChange: (val: string) => void;
  onAddAlbum: (name: string) => Promise<void> | void;
  placeholder?: string;
  direction?: 'down' | 'up';
  palette: ThemePaletteSpec;
  compact?: boolean;
}

export function AlbumDropdown({
  value,
  albums,
  onChange,
  onAddAlbum,
  placeholder = 'Ketik atau pilih folder album...',
  direction = 'down',
  palette,
  compact = false,
}: AlbumDropdownProps) {
  const [open, setOpen] = useState(false);
  const [inputText, setInputText] = useState(value || '');
  const [submitting, setSubmitting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setInputText(value || '');
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const trimmedInput = inputText.trim();
  const filtered = albums.filter((a) => a.toLowerCase().includes(trimmedInput.toLowerCase()));
  const exactExists = albums.some((a) => a.toLowerCase() === trimmedInput.toLowerCase());

  const handleConfirmAdd = async () => {
    const clean = trimmedInput;
    if (!clean || submitting) return;
    setSubmitting(true);
    try {
      if (!exactExists) {
        await onAddAlbum(clean);
      }
      onChange(clean);
      setInputText(clean);
      setOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1 min-w-0">
          <input
            type="text"
            value={inputText}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              const nextVal = e.target.value;
              setInputText(nextVal);
              onChange(nextVal);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && trimmedInput && !exactExists) {
                e.preventDefault();
                void handleConfirmAdd();
              } else if (e.key === 'Escape') {
                setOpen(false);
              }
            }}
            placeholder={placeholder}
            className={`w-full pr-7 text-left transition focus:outline-none ${
              compact
                ? 'px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 text-zinc-100 placeholder:text-zinc-400'
                : `px-3 py-2 rounded-xl ${palette.bgMain}/60 border ${palette.border} ${palette.textPrimary} text-xs font-medium`
            }`}
          />
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 cursor-pointer"
            aria-label="Buka daftar album"
            aria-expanded={open}
          >
            <ChevronDown
              className={`w-3.5 h-3.5 ${palette.text} transition-transform ${
                open ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {trimmedInput && !exactExists && (
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleConfirmAdd()}
            className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl ${palette.bg} text-white text-xs font-semibold shrink-0 shadow-xs cursor-pointer transition disabled:opacity-50`}
          >
            <Plus className="w-3.5 h-3.5 text-white" />
            <span>{submitting ? 'Menambah...' : 'Tambah'}</span>
          </button>
        )}
      </div>

      {open && (filtered.length > 0 || (trimmedInput && !exactExists)) && (
        <div
          className={`absolute left-0 right-0 z-[80] rounded-2xl ${palette.bgCard} border ${palette.border} shadow-2xl overflow-hidden ${palette.textPrimary} ${
            direction === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          }`}
        >
          <div className="max-h-40 overflow-y-auto p-1.5 space-y-0.5">
            {filtered.map((alb) => (
              <button
                key={alb}
                type="button"
                onClick={() => {
                  onChange(alb);
                  setInputText(alb);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium text-left transition cursor-pointer ${
                  value === alb
                    ? `${palette.bg} text-white font-semibold`
                    : `${palette.textPrimary} hover:bg-black/5 dark:hover:bg-white/10`
                }`}
              >
                <span className="truncate">{alb}</span>
                {value === alb && <Check className="w-3.5 h-3.5 shrink-0 text-white" />}
              </button>
            ))}

            {trimmedInput && !exactExists && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirmAdd()}
                className={`w-full flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold ${palette.softBg} ${palette.textPrimary} transition cursor-pointer disabled:opacity-50`}
              >
                <Plus className={`w-3.5 h-3.5 shrink-0 ${palette.text}`} />
                <span className="truncate">+ Tambah &ldquo;{trimmedInput}&rdquo;</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}