import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

interface DriveSyncItem {
  id: string;
  drive_url: string;
}

function extractDriveFileId(driveUrl: string): string | null {
  if (!driveUrl) return null;
  const trimmed = driveUrl.trim();

  // Jika yang tersimpan ternyata langsung File ID (tanpa https://)
  if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) return trimmed;

  const matchPath = trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (matchPath?.[1]) return matchPath[1];

  const matchQuery = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchQuery?.[1]) return matchQuery[1];

  return null;
}

async function getGoogleAccessToken(): Promise<string | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) return null;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
    cache: 'no-store',
  });

  if (!res.ok) return null;
  const data = await res.json();
  return data.access_token || null;
}

export async function POST(req: NextRequest) {
  try {
    // 1. Terima data dari Fonnte (sender, caption, mediaUrl)
    // 2. Download gambar dari mediaUrl
    // 3. Upload file asli ke Google Drive -> dapat driveViewLink
    // 4. Upload gambar ke Supabase Storage -> dapat publicImageUrl

    // >>> TARUH POIN 3 DI SINI <<<
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const { error: dbErr } = await supabaseAdmin.from('photos').insert({
      date: dateStr,
      title: caption || '',
      location: 'WhatsApp',
      coords: '',
      category: 'WhatsApp',
      tone: 'original',
      camera: fileName,
      exif: '',
      description: caption || '',
      url: publicImageUrl,      // URL gambar untuk ditampilkan di Pixora
      drive_url: driveViewLink, // Link file asli di Google Drive
      favorite: false,
    });

    if (dbErr) {
      console.error('[Supabase Insert Error]:', dbErr);
      return NextResponse.json({ error: dbErr.message }, { status: 500 });
    }

    return NextResponse.json({ status: 'saved', url: publicImageUrl }, { status: 200 });
  } catch (err) {
    console.error('Fonnte Webhook Error:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}