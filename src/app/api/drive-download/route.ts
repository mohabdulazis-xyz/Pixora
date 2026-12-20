import { NextRequest, NextResponse } from 'next/server';

function extractDriveFileId(input: string): string | null {
  const clean = input.trim();
  if (!clean) return null;

  // Jika sudah berupa ID langsung (tanpa slash/http)
  if (/^[a-zA-Z0-9_-]{15,}$/.test(clean)) return clean;

  // Format: https://drive.google.com/file/d/FILE_ID/view...
  const dMatch = clean.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (dMatch?.[1]) return dMatch[1];

  // Format: https://drive.google.com/open?id=FILE_ID atau uc?id=FILE_ID
  const idMatch = clean.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch?.[1]) return idMatch[1];

  return null;
}

async function getDriveAccessToken(): Promise<string | null> {
  const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_DRIVE_REFRESH_TOKEN || process.env.GOOGLE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) return null;

  try {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.access_token || null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawId = searchParams.get('id')?.trim() || '';
    const driveUrl = searchParams.get('driveUrl')?.trim() || '';
    const fallbackUrl = searchParams.get('fallbackUrl')?.trim() || '';
    const requestedName = searchParams.get('name')?.trim() || 'pixora-photo.jpg';
    const isDownload = searchParams.get('download') === '1';

    const fileId = rawId || extractDriveFileId(driveUrl);

    // 1. Coba ambil file asli dari Google Drive terlebih dahulu
    if (fileId) {
      const accessToken = await getDriveAccessToken();
      if (accessToken) {
        const driveRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );

        if (driveRes.ok) {
          const contentType = driveRes.headers.get('content-type') || 'image/jpeg';
          const buffer = await driveRes.arrayBuffer();
          return new NextResponse(buffer, {
            status: 200,
            headers: {
              'Content-Type': contentType,
              'Content-Disposition': `${isDownload ? 'attachment' : 'inline'}; filename="${requestedName.replace(/"/g, '')}"`,
              'Cache-Control': 'public, max-age=3600',
            },
          });
        }
      }
    }

    // 2. Fallback: ambil dari Supabase / URL langsung jika Drive tidak tersedia
    if (fallbackUrl && /^https?:\/\//i.test(fallbackUrl)) {
      const fbRes = await fetch(fallbackUrl);
      if (fbRes.ok) {
        const contentType = fbRes.headers.get('content-type') || 'image/jpeg';
        const buffer = await fbRes.arrayBuffer();
        return new NextResponse(buffer, {
          status: 200,
          headers: {
            'Content-Type': contentType,
            'Content-Disposition': `${isDownload ? 'attachment' : 'inline'}; filename="${requestedName.replace(/"/g, '')}"`,
            'Cache-Control': 'public, max-age=3600',
          },
        });
      }
    }

    return NextResponse.json(
      { error: 'File tidak ditemukan di Google Drive maupun fallback URL.' },
      { status: 404 }
    );
  } catch (err: unknown) {
    // Biarkan Next.js 16 (cacheComponents) menangani sinyal dynamic route tanpa log error
    if (
      err &&
      typeof err === 'object' &&
      'digest' in err &&
      err.digest === 'NEXT_PRERENDER_INTERRUPTED'
    ) {
      throw err;
    }

    console.error('[Drive Download Exception]:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal Server Error' },
      { status: 500 }
    );
  }
}