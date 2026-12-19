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
    // 1. Verifikasi sesi login Supabase
    const authHeader = req.headers.get('authorization');
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json(
        { configured: false, deletedIds: [], fileNames: {}, error: 'Konfigurasi Supabase belum lengkap.' },
        { status: 500, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { configured: false, deletedIds: [], fileNames: {}, error: 'Akses ditolak. Silakan login terlebih dahulu.' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const token = authHeader.replace('Bearer ', '').trim();
    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json(
        { configured: false, deletedIds: [], fileNames: {}, error: 'Sesi login tidak valid.' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // 2. Validasi payload items
    const body = await req.json().catch(() => ({}));
    const rawItems: unknown = body?.items;

    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return NextResponse.json(
        { configured: true, deletedIds: [], fileNames: {} },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Batasi maksimal 150 item per request agar aman dari timeout Vercel
    const items: DriveSyncItem[] = rawItems
      .filter((it): it is DriveSyncItem => Boolean(it && typeof it.id === 'string' && typeof it.drive_url === 'string'))
      .slice(0, 150);

    // 3. Ambil access token Google Drive di sisi server
    const accessToken = await getGoogleAccessToken();
    if (!accessToken) {
      return NextResponse.json(
        { configured: false, deletedIds: [], fileNames: {}, error: 'Token Google Drive belum aktif.' },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const deletedIds: string[] = [];
    const fileNames: Record<string, string> = {};

    // 4. Cek status file per batch (10 request sekaligus) agar aman dari rate limit Google
    const BATCH_SIZE = 10;
    for (let i = 0; i < items.length; i += BATCH_SIZE) {
      const batch = items.slice(i, i + BATCH_SIZE);

      await Promise.all(
        batch.map(async (item) => {
          const fileId = extractDriveFileId(item.drive_url);
          if (!fileId) return;

          try {
            const metaRes = await fetch(
              `https://www.googleapis.com/drive/v3/files/${fileId}?fields=id,name,trashed&supportsAllDrives=true`,
              {
                headers: { Authorization: `Bearer ${accessToken}` },
                cache: 'no-store',
              }
            );

            // HANYA tandai terhapus jika Google Drive benar-benar mengembalikan 404 (Not Found)
            if (metaRes.status === 404) {
              deletedIds.push(item.id);
              return;
            }

            // Abaikan error sementara (401, 429, 500) supaya tidak terjadi FALSE DELETE
            if (!metaRes.ok) return;

            const meta = await metaRes.json();
            if (meta?.trashed === true) {
              deletedIds.push(item.id);
            } else if (meta?.name) {
              fileNames[item.id] = String(meta.name);
            }
          } catch {
            // Abaikan error jaringan sementara agar foto di Supabase tetap aman
          }
        })
      );
    }

    return NextResponse.json(
      {
        configured: true,
        deletedIds,
        fileNames,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
      }
    );
  } catch (err) {
    console.error('Error /api/drive-sync:', err);
    return NextResponse.json(
      { configured: false, deletedIds: [], fileNames: {}, error: 'Terjadi kesalahan internal server.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}