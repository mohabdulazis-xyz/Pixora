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

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const driveUrl = searchParams.get('driveUrl') || '';
  const fallbackUrl = searchParams.get('fallbackUrl') || '';
  const rawName = searchParams.get('name') || 'pixora-photo.jpg';
  const safeName = rawName.replace(/["\\/\r\n]/g, '_');

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;
  const fileId = extractDriveFileId(driveUrl);

  // 1. Prioritaskan unduh file asli dari Google Drive secara langsung
  if (fileId && clientId && clientSecret && refreshToken) {
    try {
      const oauth2Client = new google.auth.OAuth2(
        clientId,
        clientSecret,
        'https://developers.google.com/oauthplayground'
      );
      oauth2Client.setCredentials({ refresh_token: refreshToken });

      const drive = google.drive({ version: 'v3', auth: oauth2Client });
      const meta = await drive.files.get({ fileId, fields: 'name, mimeType' });
      const fileRes = await drive.files.get(
        { fileId, alt: 'media' },
        { responseType: 'arraybuffer' }
      );

      const buffer = Buffer.from(fileRes.data as ArrayBuffer);
      const mimeType = meta.data.mimeType || 'application/octet-stream';
      const finalName = (meta.data.name || safeName).replace(/["\\/\r\n]/g, '_');

      return new NextResponse(buffer, {
        status: 200,
        headers: {
          'Content-Type': mimeType,
          'Content-Disposition': `attachment; filename="${finalName}"`,
          'Cache-Control': 'no-store',
        },
      });
    } catch (err) {
      console.error('Drive Download Error:', err);
      // Lanjut ke fallbackUrl jika gagal dari Drive
    }
  }

  // 2. Fallback: unduh dari Supabase / URL gambar
  if (fallbackUrl) {
    try {
      const res = await fetch(fallbackUrl);
      if (res.ok) {
        const arrayBuf = await res.arrayBuffer();
        const contentType = res.headers.get('content-type') || 'application/octet-stream';
        return new NextResponse(Buffer.from(arrayBuf), {
          status: 200,
          headers: {
            'Content-Type': contentType,
            'Content-Disposition': `attachment; filename="${safeName}"`,
            'Cache-Control': 'no-store',
          },
        });
      }
    } catch (err) {
      console.error('Fallback Download Error:', err);
    }
  }

  return NextResponse.json({ error: 'Gagal mengunduh file foto.' }, { status: 404 });
}