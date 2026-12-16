import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;
    const folderId =
      process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID ||
      process.env.GOOGLE_DRIVE_FOLDER_ID ||
      null;

    if (!clientId || !clientSecret || !refreshToken) {
      return NextResponse.json(
        {
          configured: false,
          accessToken: null,
          folderId,
          error: 'GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, atau GOOGLE_REFRESH_TOKEN belum lengkap',
        },
        { status: 400 }
      );
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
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

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };

    if (!tokenRes.ok || !tokenData.access_token) {
      return NextResponse.json(
        {
          configured: false,
          accessToken: null,
          folderId,
          error:
            tokenData.error_description ||
            tokenData.error ||
            'Gagal memperbarui access token Google Drive',
        },
        { status: 401 }
      );
    }

    return NextResponse.json({
      configured: true,
      accessToken: tokenData.access_token,
      expiresIn: tokenData.expires_in ?? 3600,
      folderId,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan pada /api/drive-token';
    return NextResponse.json(
      {
        configured: false,
        accessToken: null,
        folderId: null,
        error: message,
      },
      { status: 500 }
    );
  }
}