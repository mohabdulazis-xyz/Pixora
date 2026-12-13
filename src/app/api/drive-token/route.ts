import { NextResponse } from 'next/server';
import { google } from 'googleapis';

export const runtime = 'nodejs';

export async function GET() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;

  if (!clientId || !clientSecret || !refreshToken || !folderId) {
    return NextResponse.json({ configured: false });
  }

  try {
    const oauth2Client = new google.auth.OAuth2(
      clientId,
      clientSecret,
      'https://developers.google.com/oauthplayground'
    );
    oauth2Client.setCredentials({ refresh_token: refreshToken });

    const { token } = await oauth2Client.getAccessToken();
    if (!token) {
      return NextResponse.json(
        { configured: true, error: 'Gagal mendapatkan akses token Google Drive.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      configured: true,
      accessToken: token,
      folderId,
    });
  } catch (err) {
    console.error('Google Drive Token Error:', err);
    return NextResponse.json(
      { configured: true, error: 'Koneksi Google Drive gagal. Cek Refresh Token.' },
      { status: 500 }
    );
  }
}