import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const ROOT_DRIVE_FOLDER_ID =
  process.env.ROOT_DRIVE_FOLDER_ID ||
  process.env.GOOGLE_DRIVE_FOLDER_ID ||
  '1CZu5CVj7QGUZltEDvnALmOtQV4g7a8HG';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function getGoogleAccessToken() {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN || '',
      grant_type: 'refresh_token',
    }),
  });
  const data = await res.json();
  if (!data.access_token) throw new Error('Gagal mendapatkan access token Google Drive');
  return data.access_token as string;
}

async function getOrCreateFolder(accessToken: string, folderName: string, parentId: string) {
  const cleanName = folderName.trim() || 'Umum';
  const safeName = cleanName.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `'${parentId}' in parents and name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );

  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const searchData = await searchRes.json();
  if (searchData.files?.[0]?.id) return searchData.files[0].id as string;

  const createRes = await fetch(
    'https://www.googleapis.com/drive/v3/files?fields=id&supportsAllDrives=true',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: cleanName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [parentId],
      }),
    }
  );
  const created = await createRes.json();
  if (!created.id) throw new Error('Gagal membuat folder album di Google Drive');
  return created.id as string;
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const albumName = ((formData.get('albumName') as string) || 'Umum').trim();
    const source = ((formData.get('source') as string) || 'web').trim();
    const title = ((formData.get('title') as string) || '').trim();
    const location = ((formData.get('location') as string) || '').trim();
    const camera = ((formData.get('camera') as string) || '').trim();
    const caption = ((formData.get('caption') as string) || '').trim();

    if (!file) {
      return NextResponse.json({ error: 'File foto tidak ditemukan' }, { status: 400 });
    }

    const accessToken = await getGoogleAccessToken();
    const folderId = await getOrCreateFolder(accessToken, albumName, ROOT_DRIVE_FOLDER_ID);

    // 1. Upload file ke Google Drive
    const buffer = Buffer.from(await file.arrayBuffer());
    const metadata = { name: file.name, parents: [folderId] };
    const boundary = '-------314159265358979323846';
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`),
      Buffer.from(`--${boundary}\r\nContent-Type: ${file.type || 'image/jpeg'}\r\n\r\n`),
      buffer,
      Buffer.from(`\r\n--${boundary}--`),
    ]);

    const uploadRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name&supportsAllDrives=true',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      }
    );
    const uploaded = await uploadRes.json();
    if (!uploaded.id) {
      return NextResponse.json({ error: 'Gagal upload ke Google Drive', detail: uploaded }, { status: 500 });
    }

    const driveUrl = `https://drive.google.com/file/d/${uploaded.id}/view`;

    // 2. Upsert album di Supabase (onConflict: 'name' sesuai constraint terbaru)
    const { data: albumData, error: albumError } = await supabase
      .from('albums')
      .upsert({ name: albumName, source, drive_folder_id: folderId }, { onConflict: 'name' })
      .select('id')
      .single();

    if (albumError) {
      return NextResponse.json({ error: `Gagal simpan album: ${albumError.message}` }, { status: 500 });
    }

    // 3. Insert metadata foto ke Supabase secara seragam
    const { data: photoData, error: photoError } = await supabase
      .from('photos')
      .insert({
        album_id: albumData?.id || null,
        album_name: albumName,
        category: albumName, // agar filter Album di UI langsung cocok
        file_name: file.name,
        title: title || file.name,
        location: location || null,
        camera: camera || null,
        caption: caption || null,
        url: driveUrl,
        drive_file_id: uploaded.id,
        drive_url: driveUrl,
        mime_type: file.type || 'image/jpeg',
        size: file.size,
        source,
      })
      .select()
      .single();

    if (photoError) {
      return NextResponse.json({ error: `Gagal simpan foto: ${photoError.message}` }, { status: 500 });
    }

    return NextResponse.json({ ok: true, photo: photoData, driveUrl, folderId });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Internal Server Error' }, { status: 500 });
  }
}