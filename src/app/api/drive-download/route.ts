import { NextRequest, NextResponse, connection } from 'next/server';

function extractDriveFileId(driveUrl: string): string | null {
  if (!driveUrl) return null;
  const matchPath = driveUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (matchPath?.[1]) return matchPath[1];
  const matchQuery = driveUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchQuery?.[1]) return matchQuery[1];
  return null;
}

function sanitizeFileName(rawName: string): string {
  const cleaned = rawName
    .replace(/[\r\n"]/g, '')
    .replace(/[<>:"/\\|?*]/g, '_')
    .trim();
  return cleaned || 'pixora-photo';
}

function isAllowedFallbackUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'https:') return false;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (supabaseUrl) {
      const supabaseHost = new URL(supabaseUrl).hostname;
      return parsed.hostname === supabaseHost;
    }
    return parsed.hostname.endsWith('.supabase.co');
  } catch {
    return false;
  }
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

export async function GET(req: NextRequest) {
  await connection();

  try {
    const { searchParams } = new URL(req.url);
    const driveUrl = searchParams.get('driveUrl') || '';
    const fallbackUrl = searchParams.get('fallbackUrl') || '';
    const rawName = searchParams.get('name') || 'pixora-photo';
    const fileName = sanitizeFileName(rawName);

    // 1. Coba unduh file asli dari Google Drive terlebih dahulu
    const fileId = extractDriveFileId(driveUrl);
    if (fileId) {
      const accessToken = await getGoogleAccessToken();
      if (accessToken) {
        const driveRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&supportsAllDrives=true`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
            cache: 'no-store',
          }
        );

        if (driveRes.ok && driveRes.body) {
          const contentType = driveRes.headers.get('content-type') || 'application/octet-stream';
          const ext = contentType.includes('png')
            ? 'png'
            : contentType.includes('webp')
            ? 'webp'
            : 'jpg';
          const finalName = /\.[a-zA-Z0-9]+$/.test(fileName) ? fileName : `${fileName}.${ext}`;

          return new NextResponse(driveRes.body, {
            status: 200,
            headers: {
              'Content-Type': contentType,
              'Content-Disposition': `attachment; filename="${finalName}"`,
              'Cache-Control': 'no-store',
            },
          });
        }
      }
    }

    // 2. Fallback ke Supabase Storage (hanya izinkan domain Supabase milik sendiri)
    if (fallbackUrl && isAllowedFallbackUrl(fallbackUrl)) {
      const fallbackRes = await fetch(fallbackUrl, { cache: 'no-store' });
      if (fallbackRes.ok && fallbackRes.body) {
        const contentType = fallbackRes.headers.get('content-type') || 'image/jpeg';
        const ext = contentType.includes('png')
          ? 'png'
          : contentType.includes('webp')
          ? 'webp'
          : 'jpg';
        const finalName = /\.[a-zA-Z0-9]+$/.test(fileName) ? fileName : `${fileName}.${ext}`;

        return new NextResponse(fallbackRes.body, {
          status: 200,
          headers: {
            'Content-Type': contentType,
            'Content-Disposition': `attachment; filename="${finalName}"`,
            'Cache-Control': 'no-store',
          },
        });
      }
    }

    return NextResponse.json(
      { error: 'File tidak ditemukan di Google Drive maupun Supabase.' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('Error /api/drive-download:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat mengunduh file.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}