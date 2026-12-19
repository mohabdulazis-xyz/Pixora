import { NextResponse } from 'next/server';
import { google } from 'googleapis';
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

function getDriveClient() {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  oauth2Client.setCredentials({
    refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
  });
  return google.drive({ version: 'v3', auth: oauth2Client });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const ids: string[] = Array.isArray(body.ids) ? body.ids : body.id ? [body.id] : [];

    if (ids.length === 0) {
      return NextResponse.json({ ok: false, error: 'Tidak ada ID foto yang dikirim.' }, { status: 400 });
    }

    // 1. Ambil drive_file_id dari Supabase sebelum dihapus
    const { data: photos } = await supabaseAdmin
      .from('photos')
      .select('id, drive_file_id')
      .in('id', ids);

    const drive = getDriveClient();

    // 2. Hapus file fisik di Google Drive (abaikan jika sudah terhapus di Drive)
    if (photos && photos.length > 0) {
      await Promise.allSettled(
        photos
          .filter((p) => p.drive_file_id)
          .map((p) => drive.files.delete({ fileId: p.drive_file_id! }))
      );
    }

    // 3. Hapus data dari Supabase (memicu Realtime DELETE ke semua perangkat)
    const { error } = await supabaseAdmin.from('photos').delete().in('id', ids);
    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({ ok: true, deletedIds: ids });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Gagal menghapus foto.' },
      { status: 500 }
    );
  }
}