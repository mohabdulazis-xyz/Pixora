import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

function extractDriveFileId(driveUrl: string): string | null {
  if (!driveUrl) return null;
  const matchPath = driveUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (matchPath?.[1]) return matchPath[1];
  const matchQuery = driveUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchQuery?.[1]) return matchQuery[1];
  return null;
}

async function getGoogleDriveAccessToken(): Promise<string | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    return null;
  }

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
      cache: 'no-store',
    });

    if (!res.ok) return null;
    const json = (await res.json()) as { access_token?: string };
    return json.access_token || null;
  } catch {
    return null;
  }
}

function sanitizeDownloadName(rawName: string, fallbackExt = 'jpg'): string {
  const clean = (rawName || 'foto')
    .replace(/[\\/:*?"<>|\r\n]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) return `foto.${fallbackExt}`;
  if (/\.[a-zA-Z0-9]{2,5}$/.test(clean)) return clean;
  return `${clean}.${fallbackExt}`;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const driveUrl = (searchParams.get('driveUrl') || '').trim();
    const fallbackUrl = (searchParams.get('fallbackUrl') || '').trim();
    const requestedName = (searchParams.get('name') || 'foto').trim();

    const fileId = extractDriveFileId(driveUrl);
    if (fileId) {
      const accessToken = await getGoogleDriveAccessToken();
      if (accessToken) {
        let driveExt = 'jpg';
        let driveMime = 'image/jpeg';
        let resolvedName = requestedName;

        try {
          const metaRes = await fetch(
            `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
              fileId
            )}?fields=name,mimeType,fileExtension&supportsAllDrives=true`,
            {
              headers: { Authorization: `Bearer ${accessToken}` },
              cache: 'no-store',
            }
          );

          if (metaRes.ok) {
            const meta = (await metaRes.json()) as {
              name?: string;
              mimeType?: string;
              fileExtension?: string;
            };
            if (meta.mimeType) driveMime = meta.mimeType;
            if (meta.fileExtension) {
              driveExt = meta.fileExtension.toLowerCase();
            } else if (meta.name && /\.[a-zA-Z0-9]+$/.test(meta.name)) {
              driveExt = meta.name.split('.').pop()!.toLowerCase();
            }
            if (!requestedName && meta.name) {
              resolvedName = meta.name;
            }
          }
        } catch {
          // Gunakan metadata default jika gagal mengambil detail file
        }

        const mediaRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
            fileId
          )}?alt=media&supportsAllDrives=true`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
            cache: 'no-store',
          }
        );

        if (mediaRes.ok) {
          const arrayBuffer = await mediaRes.arrayBuffer();
          const safeName = sanitizeDownloadName(resolvedName, driveExt);
          const contentType =
            mediaRes.headers.get('content-type') || driveMime || 'application/octet-stream';

          return new NextResponse(arrayBuffer, {
            status: 200,
            headers: {
              'Content-Type': contentType,
              'Content-Disposition': `attachment; filename="${safeName}"`,
              'Cache-Control': 'no-store',
            },
          });
        }
      }
    }

    if (fallbackUrl) {
      const fallbackRes = await fetch(fallbackUrl, { cache: 'no-store' });
      if (fallbackRes.ok) {
        const arrayBuffer = await fallbackRes.arrayBuffer();
        const contentType =
          fallbackRes.headers.get('content-type') || 'image/jpeg';
        const fallbackExt = contentType.includes('webp')
          ? 'webp'
          : contentType.includes('png')
          ? 'png'
          : 'jpg';
        const safeName = sanitizeDownloadName(requestedName, fallbackExt);

        return new NextResponse(arrayBuffer, {
          status: 200,
          headers: {
            'Content-Type': contentType,
            'Content-Disposition': `attachment; filename="${safeName}"`,
            'Cache-Control': 'no-store',
          },
        });
      }
    }

    return NextResponse.json(
      { error: 'File tidak ditemukan di Google Drive maupun storage cadangan' },
      { status: 404 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Gagal mengunduh file dari Google Drive';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}