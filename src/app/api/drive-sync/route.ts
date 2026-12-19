import { NextRequest, NextResponse } from 'next/server';

interface SyncItem {
  id: string;
  drive_url: string;
}

function extractDriveFileId(input: string): string | null {
  const clean = (input || '').trim();
  if (!clean) return null;

  if (/^[a-zA-Z0-9_-]{15,}$/.test(clean)) return clean;

  const dMatch = clean.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (dMatch?.[1]) return dMatch[1];

  const idMatch = clean.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch?.[1]) return idMatch[1];

  return null;
}

async function getDriveAccessToken(): Promise<string | null> {
  const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_DRIVE_REFRESH_TOKEN;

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

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const items: SyncItem[] = Array.isArray(body?.items) ? body.items : [];

    if (items.length === 0) {
      return NextResponse.json({
        configured: true,
        deletedIds: [],
        fileNames: {},
      });
    }

    const accessToken = await getDriveAccessToken();
    if (!accessToken) {
      return NextResponse.json({
        configured: false,
        deletedIds: [],
        fileNames: {},
        reason: 'Kredensial Google Drive belum lengkap di .env.local',
      });
    }

    const deletedIds: string[] = [];
    const fileNames: Record<string, string> = {};

    // Cek paralel dengan batch agar tidak kena rate-limit Drive API
    const batchSize = 10;
    for (let i = 0; i < items.length; i += batchSize) {
      const batch = items.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (item) => {
          const fileId = extractDriveFileId(item.drive_url);
          if (!fileId) return;

          try {
            const res = await fetch(
              `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
                fileId
              )}?fields=id,name,trashed`,
              {
                headers: { Authorization: `Bearer ${accessToken}` },
              }
            );

            if (res.status === 404) {
              deletedIds.push(item.id);
              return;
            }

            if (res.ok) {
              const data = await res.json();
              if (data.trashed) {
                deletedIds.push(item.id);
              } else if (typeof data.name === 'string' && data.name.trim()) {
                fileNames[item.id] = data.name.trim();
              }
            }
          } catch {
            // Abaikan error jaringan per item agar tidak salah menghapus foto
          }
        })
      );
    }

    return NextResponse.json({
      configured: true,
      deletedIds,
      fileNames,
    });
  } catch (err: unknown) {
    console.error('[Drive Sync Exception]:', err);
    return NextResponse.json(
      {
        configured: false,
        deletedIds: [],
        fileNames: {},
        error: err instanceof Error ? err.message : 'Internal Server Error',
      },
      { status: 500 }
    );
  }
}