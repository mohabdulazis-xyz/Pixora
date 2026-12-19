'use client';

import type { Photo } from '@/lib/supabase';
import { CalendarSearch, ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import {
  BULAN_SINGKAT,
  NAMA_BULAN,
  type ThemePaletteSpec,
} from '@/lib/studio-types';
import { padZero } from '@/lib/studio-helpers';
import { IndoDateInput } from './StudioControls';

interface CalendarSidebarProps {
  palette: ThemePaletteSpec;
  isAnyPopupOpen: boolean;
  showMobileCalendar: boolean;
  setShowMobileCalendar: (val: boolean) => void;
  quickFilter: 'all' | 'today' | '7days' | 'month' | 'date' | 'range';
  setQuickFilter: (val: 'all' | 'today' | '7days' | 'month' | 'date' | 'range') => void;
  selectedDate: string | null;
  setSelectedDate: (val: string | null) => void;
  selectedMonth: string | null;
  setSelectedMonth: (val: string | null) => void;
  currentYM: string;
  todayStr: string;
  calYear: number;
  setCalYear: (val: number) => void;
  calMonth: number;
  setCalMonth: (val: number) => void;
  startOffset: number;
  daysInMonth: number;
  photosByDate: Record<string, Photo[]>;
  onSelectDate: (dateStr: string) => void;
  onDropToDate: (photoId: string, targetDate: string) => void;
  rangeStart: string;
  setRangeStart: (val: string) => void;
  rangeEnd: string;
  setRangeEnd: (val: string) => void;
  monthCounts: number[];
  stats: { total: number; days: number; favs: number; driveSynced: number };
}

export default function CalendarSidebar({
  palette,
  isAnyPopupOpen,
  showMobileCalendar,
  setShowMobileCalendar,
  quickFilter,
  setQuickFilter,
  selectedDate,
  setSelectedDate,
  selectedMonth,
  setSelectedMonth,
  currentYM,
  todayStr,
  calYear,
  setCalYear,
  calMonth,
  setCalMonth,
  startOffset,
  daysInMonth,
  photosByDate,
  onSelectDate,
  onDropToDate,
  rangeStart,
  setRangeStart,
  rangeEnd,
  setRangeEnd,
  monthCounts,
  stats,
}: CalendarSidebarProps) {
  return (
    <aside
      className={`${
        showMobileCalendar ? 'block' : 'hidden'
      } lg:block w-full lg:w-[355px] xl:w-[375px] shrink-0 lg:h-full space-y-3.5 pb-2 overscroll-contain ${
        isAnyPopupOpen ? 'overflow-hidden' : 'lg:overflow-y-auto no-scrollbar'
      }`}
    >
      <div className={`${palette.bgCard} rounded-2xl sm:rounded-3xl border ${palette.border} p-3.5 sm:p-5 shadow-sm`}>
        <div className={`grid grid-cols-4 gap-1 p-1 rounded-2xl ${palette.bgSoft} border ${palette.border} mb-3.5`}>
          {([
            ['all', 'Semua'],
            ['today', 'Hari Ini'],
            ['7days', '7 Hari'],
            ['month', 'Bulan Ini']
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => {
                setQuickFilter(key);
                setSelectedDate(null);
                setRangeStart('');
                setRangeEnd('');
                setSelectedMonth(key === 'month' ? currentYM : null);
                setShowMobileCalendar(false);
              }}
              className={`py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                quickFilter === key
                  ? `${palette.bg} text-white shadow-sm`
                  : `${palette.textSecondary} hover:opacity-85`
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1">
            <select
              value={calMonth}
              onChange={(e) => setCalMonth(Number(e.target.value))}
              className={`font-editorial font-bold text-base sm:text-lg ${palette.textPrimary} bg-transparent px-1.5 py-1 rounded-xl cursor-pointer focus:outline-none`}
            >
              {NAMA_BULAN.map((nama, i) => (
                <option key={nama} value={i} className="bg-zinc-900 text-zinc-100 text-sm font-sans">
                  {nama}
                </option>
              ))}
            </select>
            <select
              value={calYear}
              onChange={(e) => setCalYear(Number(e.target.value))}
              className={`font-mono font-semibold text-xs sm:text-sm ${palette.textSecondary} bg-transparent px-1.5 py-1 rounded-xl cursor-pointer focus:outline-none`}
            >
              {Array.from({ length: 11 }, (_, i) => 2020 + i).map((y) => (
                <option key={y} value={y} className="bg-zinc-900 text-zinc-100">
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                if (calMonth === 0) { setCalMonth(11); setCalYear(calYear - 1); }
                else setCalMonth(calMonth - 1);
              }}
              className={`p-1.5 rounded-xl ${palette.text} hover:opacity-80 transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent]`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                if (calMonth === 11) { setCalMonth(0); setCalYear(calYear + 1); }
                else setCalMonth(calMonth + 1);
              }}
              className={`p-1.5 rounded-xl ${palette.text} hover:opacity-80 transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent]`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className={`grid grid-cols-7 gap-1 text-center mb-1.5 text-[10px] font-mono font-semibold uppercase ${palette.textSecondary}`}>
          <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span>
          <span className={palette.text}>Sab</span><span className={palette.text}>Min</span>
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {Array.from({ length: startOffset }).map((_, i) => <div key={`empty-${i}`} className="aspect-square" />)}
          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const day = idx + 1;
            const dateStr = `${calYear}-${padZero(calMonth + 1)}-${padZero(day)}`;
            const dayPhotos = photosByDate[dateStr] || [];
            const isSelected = quickFilter === 'date' && selectedDate === dateStr;
            const isToday = dateStr === todayStr;

            return (
              <button
                key={dateStr}
                onClick={() => onSelectDate(dateStr)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const pid = e.dataTransfer.getData('text/plain');
                  if (pid) onDropToDate(pid, dateStr);
                }}
                className={`group relative aspect-square rounded-xl sm:rounded-2xl overflow-hidden flex flex-col items-center justify-center text-xs font-mono transition-transform duration-200 cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                  isSelected
                    ? `${dayPhotos.length === 0 ? `${palette.bg} text-white` : ''} ring-2 ${palette.ring} scale-105 shadow-md z-10 font-bold`
                    : isToday
                    ? `ring-2 ${palette.ring} font-bold`
                    : ''
                } ${
                  dayPhotos.length > 0
                    ? 'text-white font-bold shadow-sm'
                    : isSelected
                    ? ''
                    : `${palette.textSecondary} hover:opacity-80`
                }`}
              >
                {dayPhotos.length > 0 && (
                  <>
                    <img src={dayPhotos[0].url} alt="" decoding="async" className="absolute inset-0 w-full h-full object-cover object-[50%_22%]" />
                    <div className="absolute inset-0 bg-black/40 group-hover:bg-black/25 transition-colors" />
                  </>
                )}
                <span className="relative z-10">{day}</span>
                {dayPhotos.length > 0 && (
                  <span className="relative z-10 mt-0.5 px-1.5 py-[1px] rounded-full bg-white/95 text-zinc-900 text-[9px] font-bold leading-none">
                    {dayPhotos.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className={`mt-3.5 pt-3 border-t ${palette.border} space-y-2`}>
          <div className={`flex items-center justify-between text-[11px] font-semibold ${palette.textSecondary}`}>
            <span className="flex items-center gap-1.5">
              <CalendarSearch className={`w-3.5 h-3.5 ${palette.text}`} /> Rentang Kustom
            </span>
            {(rangeStart || rangeEnd) && (
              <button
                onClick={() => { setRangeStart(''); setRangeEnd(''); setQuickFilter('all'); }}
                className={`text-[10px] ${palette.text} hover:underline cursor-pointer`}
              >
                Hapus
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className={`block text-[9px] font-mono uppercase ${palette.textSecondary} mb-1`}>Dari</span>
              <IndoDateInput
                value={rangeStart}
                onChange={(val) => { setRangeStart(val); setQuickFilter(val || rangeEnd ? 'range' : 'all'); }}
                placeholder="Pilih tanggal"
                showIcon={false}
                className={`w-full px-2.5 py-2 rounded-xl ${palette.bgSoft} border ${palette.border} text-[11px] font-medium`}
              />
            </div>
            <div>
              <span className={`block text-[9px] font-mono uppercase ${palette.textSecondary} mb-1`}>Sampai</span>
              <IndoDateInput
                value={rangeEnd}
                onChange={(val) => { setRangeEnd(val); setQuickFilter(rangeStart || val ? 'range' : 'all'); }}
                placeholder="Pilih tanggal"
                showIcon={false}
                className={`w-full px-2.5 py-2 rounded-xl ${palette.bgSoft} border ${palette.border} text-[11px] font-medium`}
              />
            </div>
          </div>
        </div>
      </div>

      <div className={`${palette.bgCard} rounded-2xl sm:rounded-3xl border ${palette.border} p-3.5 sm:p-5 shadow-sm`}>
        <div className="flex items-center justify-between mb-2.5">
          <span className={`text-xs font-bold uppercase tracking-wider ${palette.textSecondary} flex items-center gap-1.5`}>
            <Flame className={`w-3.5 h-3.5 ${palette.text}`} /> Aktivitas {calYear}
          </span>
          <span className={`text-xs font-mono ${palette.text} font-semibold`}>
            {monthCounts.reduce((a, b) => a + b, 0)} foto
          </span>
        </div>
        <div className="grid grid-cols-6 gap-1.5 mb-3">
          {BULAN_SINGKAT.map((label, idx) => {
            const count = monthCounts[idx];
            const ym = `${calYear}-${padZero(idx + 1)}`;
            const isSel = quickFilter === 'month' && selectedMonth === ym;
            return (
              <button
                key={label}
                onClick={() => {
                  setCalMonth(idx);
                  if (isSel) { setQuickFilter('all'); setSelectedMonth(null); }
                  else { setQuickFilter('month'); setSelectedMonth(ym); setSelectedDate(null); setShowMobileCalendar(false); }
                }}
                className={`py-1.5 rounded-xl text-center border text-[10px] transition cursor-pointer touch-manipulation [-webkit-tap-highlight-color:transparent] ${
                  isSel
                    ? `${palette.bg} text-white border-transparent shadow-sm scale-105`
                    : count >= 1
                    ? `${palette.bgSoft} ${palette.textPrimary} ${palette.border} hover:opacity-85`
                    : `${palette.bgSoft} ${palette.textSecondary} border-transparent hover:opacity-85`
                }`}
              >
                <div className="font-bold">{label}</div>
                <div className={`font-mono mt-0.5 ${isSel ? 'text-white/90' : count >= 1 ? palette.text : 'opacity-70'}`}>
                  {count || '·'}
                </div>
              </button>
            );
          })}
        </div>

        <div className={`grid grid-cols-3 gap-2 pt-2.5 border-t ${palette.border} text-center`}>
          <div className={`${palette.bgSoft} rounded-2xl p-2`}>
            <p className={`font-mono font-bold text-sm sm:text-base ${palette.textPrimary}`}>{stats.total}</p>
            <p className={`text-[10px] ${palette.textSecondary}`}>Total Foto</p>
          </div>
          <div className={`${palette.bgSoft} rounded-2xl p-2`}>
            <p className={`font-mono font-bold text-sm sm:text-base ${palette.textPrimary}`}>{stats.days}</p>
            <p className={`text-[10px] ${palette.textSecondary}`}>Hari Aktif</p>
          </div>
          <div className={`${palette.bgSoft} rounded-2xl p-2`}>
            <p className={`font-mono font-bold text-sm sm:text-base ${palette.text}`}>{stats.favs}</p>
            <p className={`text-[10px] ${palette.textSecondary}`}>Favorit</p>
          </div>
        </div>
      </div>
    </aside>
  );
}