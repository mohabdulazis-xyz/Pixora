import { NextRequest, NextResponse } from 'next/server';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID!;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET!;
const GOOGLE_REFRESH_TOKEN = process.env.GOOGLE_REFRESH_TOKEN!;

// Tukar Refresh Token dengan Access Token Google Drive terbaru
async function getGoogleAccessToken(): Promise<string> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      refresh_token: GOOGLE_REFRESH_TOKEN,
      grant_type: 'refresh_token',
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal refresh token Google Drive: ${errText}`);
  }

  const data = await res.json();
  return data.access_token;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const fileId = searchParams.get('id')?.trim();

    if (!fileId) {
      return NextResponse.json(
        { error: 'Parameter ?id= wajib diisi' },
        { status: 400 }
      );
    }

    const accessToken = await getGoogleAccessToken();

    // Ambil isi file langsung dari Google Drive API v3 (alt=media)
    const driveRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!driveRes.ok) {
      const errText = await driveRes.text();
      console.error('[Drive Download Error]:', driveRes.status, errText);
      return NextResponse.json(
        { error: 'Gagal mengambil file dari Google Drive' },
        { status: driveRes.status }
      );
    }

    const contentType = driveRes.headers.get('content-type') || 'image/jpeg';
    const arrayBuffer = await driveRes.arrayBuffer();

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        // Cache di browser & CDN Vercel selama 1 hari agar galeri cepat dan hemat kuota API
        'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  } catch (err) {
    console.error('[Drive Download Exception]:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Internal Server Error' },
      { status: 500 }
    );
  }
}