import { NextResponse } from 'next/server';
import { google } from 'googleapis';

function extractDriveFileId(url: string): string | null {
  if (!url) return null;
  const matchD = url.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (matchD) return matchD[1];
  const matchId = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchId) return matchId[1];
  return null;
}

export async function POST(req: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    return NextResponse.json({ configured: false, deletedIds: [], fileNames: {} });
  }

  try {
    const body = await req.json();
    const items: Array<{ id: string; drive_url: string }> = Array.isArray(body?.items)
      ? body.items
      : [];

    if (items.length === 0) {
      return NextResponse.json({ configured: true, deletedIds: [], fileNames: {} });
    }

    const oauth2Client = new google.auth.OAuth2(
      clientId,
      clientSecret,
      'https://developers.google.com/oauthplayground'
    );
    oauth2Client.setCredentials({ refresh_token: refreshToken });

    const drive = google.drive({ version: 'v3', auth: oauth2Client });
    const deletedIds: string[] = [];
    const fileNames: Record<string, string> = {};

    await Promise.all(
      items.map(async (item) => {
        const fileId = extractDriveFileId(item.drive_url);
        if (!fileId) return;

        try {
          const res = await drive.files.get({
            fileId,
            fields: 'id, name, trashed',
          });
          if (res.data.trashed) {
            deletedIds.push(item.id);
          } else if (res.data.name) {
            // Ambil nama file asli di Google Drive (tanpa lokasi/URL)
            fileNames[item.id] = res.data.name;
          }
        } catch (err: unknown) {
          const status =
            (err as { code?: number; status?: number; response?: { status?: number } })?.code ||
            (err as { status?: number })?.status ||
            (err as { response?: { status?: number } })?.response?.status;

          if (status === 404) {
            deletedIds.push(item.id);
          }
        }
      })
    );

    return NextResponse.json({ configured: true, deletedIds, fileNames });
  } catch (err) {
    console.error('Drive Sync Error:', err);
    return NextResponse.json(
      { configured: true, deletedIds: [], fileNames: {}, error: 'Gagal sinkronisasi dengan Google Drive.' },
      { status: 500 }
    );
  }
}