import { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { supabase, Photo, Profile } from '@/lib/supabase';
import {
  Plus, ShieldCheck, LogOut, Sun, Moon,
  Calendar, Search, ArrowDownUp, LayoutGrid, Columns3,
  CalendarRange, Heart, Bookmark, MapPin, Pencil, Trash2, X, ChevronLeft,
  ChevronRight, Play, Pause, ZoomIn, UploadCloud, Flame, RotateCcw,
  CheckSquare, Square, Check, Download, CalendarSearch, CameraOff, Settings,
  Palette, User, ChevronDown, FolderPlus, LocateFixed, Loader2,
  HardDrive, Folder, RefreshCw, FileImage, Info, ThumbsUp,
  MessageCircle, Forward, Send, Copy, ExternalLink, MoreHorizontal
} from 'lucide-react';