import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

interface DriveSyncItem {
  id: string;
  drive_url: string;
}

function extractDriveFileId(driveUrl: string): string | null {
  if (!driveUrl) return null;
  const matchPath = driveUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (matchPath?.[1]) return matchPath[1];
  const matchQuery = driveUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchQuery?.[1]) return matchQuery[1];
  return null;
}

async function resolveGoogleDriveAccessToken(req: NextRequest): Promise<string | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (clientId && clientSecret && refreshToken) {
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

      if (res.ok) {
        const json = (await res.json()) as { access_token?: string };
        if (json.access_token) return json.access_token;
      }
    } catch {
      // Lanjut ke fallback /api/drive-token
    }
  }

  try {
    const tokenRes = await fetch(new URL('/api/drive-token', req.url), {
      cache: 'no-store',
    });
    if (tokenRes.ok) {
      const data = await tokenRes.json();
      return data.accessToken || data.access_token || data.token || null;
    }
  } catch {
    // Tidak ada token tersedia
  }

  return null;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { items?: DriveSyncItem[] };
    const items = Array.isArray(body.items) ? body.items : [];

    if (items.length === 0) {
      return NextResponse.json({
        configured: true,
        deletedIds: [],
        fileNames: {},
      });
    }

    const accessToken = await resolveGoogleDriveAccessToken(req);
    if (!accessToken) {
      return NextResponse.json({
        configured: false,
        deletedIds: [],
        fileNames: {},
        reason: 'Token Google Drive belum aktif atau tidak dikonfigurasi',
      });
    }

    const deletedIds: string[] = [];
    const fileNames: Record<string, string> = {};

    await Promise.all(
      items.map(async (item) => {
        const fileId = extractDriveFileId(item.drive_url || '');
        if (!fileId) return;

        try {
          const metaRes = await fetch(
            `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
              fileId
            )}?fields=id,name,trashed&supportsAllDrives=true`,
            {
              headers: { Authorization: `Bearer ${accessToken}` },
              cache: 'no-store',
            }
          );

          if (metaRes.status === 404) {
            deletedIds.push(item.id);
            return;
          }

          if (!metaRes.ok) {
            return;
          }

          const meta = (await metaRes.json()) as {
            id?: string;
            name?: string;
            trashed?: boolean;
          };

          if (meta.trashed) {
            deletedIds.push(item.id);
            return;
          }

          if (meta.name) {
            fileNames[item.id] = meta.name;
          }
        } catch {
          // Lewati item jika gangguan jaringan sesaat
        }
      })
    );

    return NextResponse.json({
      configured: true,
      deletedIds,
      fileNames,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menyinkronkan Google Drive';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}