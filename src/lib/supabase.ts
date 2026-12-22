import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: 'admin' | 'member';
  status: 'pending' | 'approved' | 'rejected';
  can_delete?: boolean;
  created_at: string;
}

export interface Photo {
  id: string;
  uploaded_by: string | null;
  date: string;
  title: string;
  location: string;
  category: string;
  tone: 'original' | 'bw' | 'vintage' | 'cinematic';
  favorite: boolean;
  is_public?: boolean;
  description: string;
  camera: string;
  exif: string;
  coords: string;
  url: string;
  drive_url?: string | null;
  created_at?: string;
}