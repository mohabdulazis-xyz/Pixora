import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const ROOT_DRIVE_FOLDER_ID =
  process.env.GOOGLE_DRIVE_FOLDER_ID || '1CZu5CVj7QGUZltEDvnALmOtQV4g7a8HG';

const IGNORED_FOLDERS = new Set(['stickers', 'videos', 'audio', 'documents']);

interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  createdTime?: string;
}

function getDriveIdFromUrl(url?: string | null): string | null {
  if (!url) return null;
  const m =
    url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return m ? m[1] : null;
}

async function getAccessToken(): Promise<string> {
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
  if (!data.access_token) {
    throw new Error('Token Google Drive tidak valid atau kedaluwarsa');
  }
  return data.access_token as string;
}

async function listFolderChildren(
  accessToken: string,
  folderId: string
): Promise<DriveFileItem[]> {
  const q = encodeURIComponent(
    `'${folderId}' in parents and trashed = false`
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,createdTime)&pageSize=200&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const data = await res.json();
  return Array.isArray(data.files) ? data.files : [];
}

async function collectDriveImages(
  accessToken: string,
  folderId: string,
  currentAlbum: string,
  visited = new Set<string>()
): Promise<Array<DriveFileItem & { albumName: string }>> {
  if (visited.has(folderId)) return [];
  visited.add(folderId);

  const children = await listFolderChildren(accessToken, folderId);
  const results: Array<DriveFileItem & { albumName: string }> = [];

  for (const item of children) {
    if (item.mimeType === 'application/vnd.google-apps.folder') {
      const lower = item.name.trim().toLowerCase();
      if (IGNORED_FOLDERS.has(lower)) continue;

      const nextAlbum =
        lower === 'whatsapp' ? currentAlbum : item.name.trim();
      const nested = await collectDriveImages(
        accessToken,
        item.id,
        nextAlbum,
        visited
      );
      results.push(...nested);
      continue;
    }

    const isImage =
      item.mimeType?.startsWith('image/') &&
      item.mimeType !== 'image/webp' &&
      !item.name.toLowerCase().startsWith('sticker_') &&
      !item.name.toLowerCase().startsWith('chat_');

    if (isImage) {
      results.push({ ...item, albumName: currentAlbum });
    }
  }

  return results;
}

export async function POST(req: NextRequest) {
  try {
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'Konfigurasi Supabase belum lengkap' },
        { status: 500 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const uploadedBy: string | null = body?.uploadedBy || null;
    const requestedAlbum: string | undefined =
      typeof body?.album === 'string' && body.album.trim()
        ? body.album.trim()
        : undefined;

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const accessToken = await getAccessToken();

    const driveImages = await collectDriveImages(
      accessToken,
      ROOT_DRIVE_FOLDER_ID,
      requestedAlbum || 'Album'
    );

    const filteredImages = requestedAlbum
      ? driveImages.filter(
          (img) => img.albumName.toLowerCase() === requestedAlbum.toLowerCase()
        )
      : driveImages;

    const { data: existingRows, error: existingErr } = await admin
      .from('photos')
      .select('id, drive_url');

    if (existingErr) {
      return NextResponse.json(
        { error: existingErr.message },
        { status: 400 }
      );
    }

    const existingDriveIds = new Set(
      (existingRows || [])
        .map((r) => getDriveIdFromUrl(r.drive_url))
        .filter((id): id is string => Boolean(id))
    );

    const toInsert = filteredImages
      .filter((img) => !existingDriveIds.has(img.id))
      .map((img) => {
        const driveUrl = `https://drive.google.com/file/d/${img.id}/view`;
        const dateStr = (img.createdTime || new Date().toISOString()).slice(
          0,
          10
        );
        const albumName = requestedAlbum || img.albumName || 'Album';

        return {
          uploaded_by: uploadedBy,
          date: dateStr,
          title: img.name.replace(/\.[^.]+\$/, ''),
          location: 'Google Drive',
          coords: '',
          category: albumName,
          tone: 'original',
          camera: img.name,
          exif: '',
          description: 'Diimpor dari Google Drive',
          url: `/api/drive-download?driveUrl=${encodeURIComponent(
            driveUrl
          )}&name=${encodeURIComponent(img.name)}`,
          drive_url: driveUrl,
          favorite: false,
        };
      });

    if (toInsert.length === 0) {
      return NextResponse.json({ imported: [] });
    }

    const uniqueAlbums = [...new Set(toInsert.map((row) => row.category))];
    await admin.from('albums').upsert(
      uniqueAlbums.map((name) => ({ name })),
      { onConflict: 'name', ignoreDuplicates: true }
    );

    const { data: inserted, error: insertErr } = await admin
      .from('photos')
      .insert(toInsert)
      .select('*');

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 400 });
    }

    return NextResponse.json({ imported: inserted || [] });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Gagal mengimpor dari Drive';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}