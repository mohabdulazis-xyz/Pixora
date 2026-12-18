import { NextRequest, NextResponse, connection } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function GET(req: NextRequest) {
  await connection();

  try {
    // 1. Cek autentikasi user dari Supabase (via Authorization Bearer token)
    const authHeader = req.headers.get('authorization');
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json(
        { configured: false, error: 'Konfigurasi Supabase belum lengkap di server.' },
        { status: 500, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { configured: false, error: 'Akses ditolak. Silakan login terlebih dahulu.' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const token = authHeader.replace('Bearer ', '').trim();
    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json(
        { configured: false, error: 'Sesi login tidak valid atau sudah berakhir.' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // 2. Ambil kredensial Google Drive dari environment variable server
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;
    const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID || null;

    if (!clientId || !clientSecret || !refreshToken) {
      return NextResponse.json(
        { configured: false, error: 'Kredensial Google Drive belum lengkap di .env / Vercel.' },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // 3. Tukar refresh_token menjadi access_token baru di sisi server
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

    if (!tokenRes.ok) {
      const errText = await tokenRes.text().catch(() => '');
      console.error('Google OAuth token error:', tokenRes.status, errText);
      return NextResponse.json(
        { configured: false, error: 'Gagal memperbarui token Google Drive.' },
        { status: 502, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const tokenData = await tokenRes.json();
    const accessToken = tokenData.access_token || null;

    if (!accessToken) {
      return NextResponse.json(
        { configured: false, error: 'Access token tidak ditemukan dari respons Google.' },
        { status: 502, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // 4. Kembalikan access_token saja (refresh_token & client_secret tetap rahasia di server)
    return NextResponse.json(
      {
        configured: true,
        accessToken,
        folderId,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  } catch (err) {
    console.error('Error /api/drive-token:', err);
    return NextResponse.json(
      { configured: false, error: 'Terjadi kesalahan internal pada server.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}