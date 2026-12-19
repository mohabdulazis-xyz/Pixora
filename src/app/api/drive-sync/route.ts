import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID!;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET!;
const GOOGLE_REFRESH_TOKEN = process.env.GOOGLE_REFRESH_TOKEN!;

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  createdTime?: string;
  modifiedTime?: string;
}

// 1. Tukar Refresh Token dengan Access Token Google Drive terbaru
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

// 2. Helper query Google Drive API v3
async function listDriveFiles(accessToken: string, query: string): Promise<DriveFile[]> {
  const url = new URL('https://www.googleapis.com/drive/v3/files');
  url.searchParams.set('q', query);
  url.searchParams.set('fields', 'files(id, name, mimeType, webViewLink, createdTime, modifiedTime)');
  url.searchParams.set('pageSize', '100');

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal membaca Google Drive: ${errText}`);
  }

  const data = await res.json();
  return (data.files || []) as DriveFile[];
}

// 3. Ekstrak tanggal YYYY-MM-DD (WIB) dari nama file WA_Nama_1797688497309.jpg
function extractDateFromFile(fileName: string, fallbackIso?: string): string {
  const match = fileName.match(/_(\d{10,13})\./);
  let dateObj: Date;

  if (match) {
    const ts = Number(match[1]);
    // Jika 10 digit (detik), ubah ke milidetik
    dateObj = new Date(match[1].length === 10 ? ts * 1000 : ts);
  } else if (fallbackIso) {
    dateObj = new Date(fallbackIso);
  } else {
    dateObj = new Date();
  }

  // Konversi ke WIB (UTC+7)
  const wibTime = new Date(dateObj.getTime() + 7 * 60 * 60 * 1000);
  const year = wibTime.getUTCFullYear();
  const month = String(wibTime.getUTCMonth() + 1).padStart(2, '0');
  const day = String(wibTime.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export async function POST(_req: NextRequest) {
  try {
    const accessToken = await getGoogleAccessToken();

    // Cari folder utama "WhatsApp" (bisa di-override via env GOOGLE_WHATSAPP_FOLDER_ID)
    let waFolderId = process.env.GOOGLE_WHATSAPP_FOLDER_ID || '';

    if (!waFolderId) {
      const waFolders = await listDriveFiles(
        accessToken,
        "name = 'WhatsApp' and mimeType = 'application/vnd.google-apps.folder' and trashed = false"
      );

      if (waFolders.length === 0) {
        return NextResponse.json(
          { status: 'error', message: 'Folder WhatsApp tidak ditemukan di Google Drive.' },
          { status: 404 }
        );
      }
      waFolderId = waFolders[0].id;
    }

    // Ambil semua subfolder kontak di dalam folder WhatsApp (contoh: Trianah)
    const contactFolders = await listDriveFiles(
      accessToken,
      `'${waFolderId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
    );

    // Ambil daftar foto yang sudah ada di tabel photos Supabase untuk mencegah duplikat
    const { data: existingRows, error: fetchErr } = await supabaseAdmin
      .from('photos')
      .select('camera, drive_url');

    if (fetchErr) {
      console.error('[Supabase Select Error]:', fetchErr);
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }

    const existingNames = new Set((existingRows || []).map((r) => r.camera).filter(Boolean));
    const existingDriveUrls = new Set((existingRows || []).map((r) => r.drive_url).filter(Boolean));

    const inserted: string[] = [];
    const skipped: string[] = [];

    // Scan setiap subfolder kontak
    for (const folder of contactFolders) {
      const contactName = folder.name;
      const files = await listDriveFiles(
        accessToken,
        `'${folder.id}' in parents and trashed = false`
      );

      for (const file of files) {
        // Lewati file .txt (seperti chat_Trianah.txt) dan semua file non-gambar
        if (
          file.name.toLowerCase().endsWith('.txt') ||
          !file.mimeType.startsWith('image/')
        ) {
          skipped.push(`${contactName}/${file.name}`);
          continue;
        }

        const driveViewLink =
          file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`;

        // Lewati jika foto sudah pernah masuk ke tabel photos
        if (existingNames.has(file.name) || existingDriveUrls.has(driveViewLink)) {
          skipped.push(`${contactName}/${file.name} (sudah ada)`);
          continue;
        }

        // URL direct download agar gambar bisa tampil di UI Pixora
        // (Jika file Drive bersifat private, bisa diganti ke `/api/drive-download?id=${file.id}`)
        const imageUrl = `https://drive.google.com/uc?export=view&id=${file.id}`;
        const dateStr = extractDateFromFile(file.name, file.createdTime || file.modifiedTime);

        const { error: insertErr } = await supabaseAdmin.from('photos').insert({
          date: dateStr,
          title: `WA ${contactName}`,
          location: contactName,
          coords: '',
          category: 'WhatsApp',
          tone: 'original',
          camera: file.name,
          exif: '',
          description: `Backup otomatis dari WhatsApp (${contactName})`,
          url: imageUrl,
          drive_url: driveViewLink,
          favorite: false,
        });

        if (insertErr) {
          console.error(`[Supabase Insert Error] ${file.name}:`, insertErr);
          continue;
        }

        existingNames.add(file.name);
        existingDriveUrls.add(driveViewLink);
        inserted.push(`${contactName}/${file.name}`);
      }
    }

    return NextResponse.json(
      {
        status: 'ok',
        foldersScanned: contactFolders.map((f) => f.name),
        insertedCount: inserted.length,
        inserted,
        skippedCount: skipped.length,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('[Drive Sync Error]:', err);
    return NextResponse.json(
      { status: 'error', message: err instanceof Error ? err.message : 'Internal Server Error' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json(
    { status: 'ok', info: 'Gunakan POST /api/drive-sync untuk sinkronisasi foto WhatsApp dari Google Drive.' },
    { status: 200 }
  );
}