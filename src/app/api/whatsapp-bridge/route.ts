import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function getSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error('Konfigurasi Supabase di environment belum lengkap');
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

async function getAccessTokenFromRefreshToken(): Promise<string | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    return null;
  }

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  if (!res.ok) return null;
  const json = (await res.json()) as { access_token?: string };
  return json.access_token || null;
}

async function resolveGoogleDriveAuth(req: NextRequest): Promise<{
  accessToken: string | null;
  rootFolderId: string | null;
}> {
  const rootFolderId =
    process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID ||
    process.env.GOOGLE_DRIVE_FOLDER_ID ||
    null;

  const refreshedToken = await getAccessTokenFromRefreshToken();
  if (refreshedToken) {
    return { accessToken: refreshedToken, rootFolderId };
  }

  try {
    const tokenRes = await fetch(new URL('/api/drive-token', req.url), {
      cache: 'no-store',
    });
    if (tokenRes.ok) {
      const data = await tokenRes.json();
      return {
        accessToken: data.accessToken || data.access_token || data.token || null,
        rootFolderId: data.folderId || data.folder_id || data.rootFolderId || rootFolderId,
      };
    }
  } catch {
    // Fallback jika /api/drive-token tidak tersedia dari sisi server
  }

  return { accessToken: null, rootFolderId };
}

function sanitizeSegment(input: string, fallback: string): string {
  const clean = (input || '')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return clean || fallback;
}

async function getOrCreateFolder(
  name: string,
  accessToken: string,
  parentId: string | null
): Promise<string | null> {
  const safeName = name.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const parentClause = parentId ? ` and '${parentId}' in parents` : '';
  const q = `name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder'${parentClause} and trashed = false`;

  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (searchRes.ok) {
    const searchJson = await searchRes.json();
    if (Array.isArray(searchJson.files) && searchJson.files.length > 0) {
      return searchJson.files[0].id as string;
    }
  }

  const body: { name: string; mimeType: string; parents?: string[] } = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    body.parents = [parentId];
  }

  const createRes = await fetch(
    'https://www.googleapis.com/drive/v3/files?fields=id&supportsAllDrives=true',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }
  );

  if (!createRes.ok) return parentId;
  const created = await createRes.json();
  return (created.id as string) || parentId;
}

async function uploadBufferToDrive(
  buffer: Buffer,
  fileName: string,
  mimeType: string,
  accessToken: string,
  folderId: string | null
): Promise<{ url: string; name: string } | null> {
  const metadata: { name: string; parents?: string[] } = { name: fileName };
  if (folderId) {
    metadata.parents = [folderId];
  }

  const boundary = `pixora_boundary_${Date.now()}`;
  const partHeader = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
    'utf8'
  );
  const partFooter = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');
  const multipartBody = Buffer.concat([partHeader, buffer, partFooter]);

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,webContentLink&supportsAllDrives=true',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (!uploadRes.ok) return null;
  const uploaded = await uploadRes.json();

  if (uploaded.id) {
    await fetch(
      `https://www.googleapis.com/drive/v3/files/${uploaded.id}/permissions?supportsAllDrives=true`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role: 'reader', type: 'anyone' }),
      }
    ).catch(() => {});
  }

  const url =
    uploaded.webViewLink ||
    uploaded.webContentLink ||
    (uploaded.id ? `https://drive.google.com/file/d/${uploaded.id}/view` : null);

  if (!url) return null;
  return { url, name: uploaded.name || fileName };
}

async function resolveImageBuffer(payload: Record<string, unknown>): Promise<{
  buffer: Buffer;
  mimeType: string;
  ext: string;
}> {
  if (typeof payload.imageBase64 === 'string' && payload.imageBase64.trim()) {
    const raw = payload.imageBase64.trim();
    const match = raw.match(/^data:([^;]+);base64,(.+)$/);
    const mimeType = (payload.mimeType as string) || match?.[1] || 'image/jpeg';
    const b64 = match?.[2] || raw;
    const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
    return { buffer: Buffer.from(b64, 'base64'), mimeType, ext };
  }

  const imageUrl = (payload.imageUrl || payload.mediaUrl || payload.url) as string | undefined;
  if (typeof imageUrl === 'string' && imageUrl.trim()) {
    const headers: Record<string, string> = {};
    if (process.env.WA_BRIDGE_MEDIA_TOKEN) {
      headers.Authorization = `Bearer ${process.env.WA_BRIDGE_MEDIA_TOKEN}`;
    }
    const res = await fetch(imageUrl.trim(), { headers });
    if (!res.ok) {
      throw new Error(`Gagal mengunduh media WhatsApp (${res.status})`);
    }
    const mimeType =
      (payload.mimeType as string) || res.headers.get('content-type') || 'image/jpeg';
    const arrBuf = await res.arrayBuffer();
    const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
    return { buffer: Buffer.from(arrBuf), mimeType, ext };
  }

  throw new Error('Tidak ada imageBase64 atau imageUrl pada payload WhatsApp');
}

export async function POST(req: NextRequest) {
  try {
    const requiredSecret = process.env.WA_BRIDGE_WEBHOOK_SECRET;
    if (requiredSecret) {
      const providedSecret =
        req.headers.get('x-wa-bridge-secret') ||
        req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ||
        '';
      if (providedSecret !== requiredSecret) {
        return NextResponse.json({ error: 'Unauthorized bridge webhook' }, { status: 401 });
      }
    }

    const body = (await req.json()) as Record<string, unknown>;
    const contactName = sanitizeSegment(
      String(
        body.contactName ||
          body.pushName ||
          body.senderName ||
          body.name ||
          body.sender ||
          'Kontak WA'
      ),
      'Kontak WA'
    );
    const caption = String(body.caption || body.description || body.message || '').trim();
    const title = String(body.title || '').trim();
    const location = String(body.location || `WhatsApp • ${contactName}`).trim();
    const dateStr =
      typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : new Date().toISOString().slice(0, 10);

    const { buffer, mimeType, ext } = await resolveImageBuffer(body);
    const originalFileName = sanitizeSegment(
      String(body.fileName || `WA_${contactName}_${Date.now()}.${ext}`),
      `WA_${Date.now()}.${ext}`
    );

    const { accessToken, rootFolderId } = await resolveGoogleDriveAuth(req);
    let driveUrl: string | null = null;
    let driveFileName = originalFileName;

    if (accessToken) {
      const waFolderId = await getOrCreateFolder('WhatApp', accessToken, rootFolderId);
      const contactFolderId = await getOrCreateFolder(contactName, accessToken, waFolderId);
      const uploadedDrive = await uploadBufferToDrive(
        buffer,
        originalFileName,
        mimeType,
        accessToken,
        contactFolderId
      );
      if (uploadedDrive) {
        driveUrl = uploadedDrive.url;
        driveFileName = uploadedDrive.name;
      }
    }

    const supabaseAdmin = getSupabaseAdminClient();
    const storagePath = `whatsapp/${encodeURIComponent(contactName)}/${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 7)}.${ext}`;

    const { error: storageError } = await supabaseAdmin.storage
      .from('gallery-photos')
      .upload(storagePath, buffer, { contentType: mimeType, upsert: false });

    if (storageError) {
      return NextResponse.json(
        { error: `Gagal simpan ke Storage: ${storageError.message}` },
        { status: 500 }
      );
    }

    const { data: pubData } = supabaseAdmin.storage
      .from('gallery-photos')
      .getPublicUrl(storagePath);

    const defaultOwnerId = process.env.WA_BRIDGE_DEFAULT_USER_ID || null;

    if (contactName && contactName.toLowerCase() !== 'umum' && contactName.toLowerCase() !== 'publik') {
      try {
        await supabaseAdmin
          .from('albums')
          .upsert({ name: contactName, created_by: defaultOwnerId }, { onConflict: 'name' });
      } catch {
        // Abaikan jika tabel albums belum ada atau gagal upsert
      }
    }

    const { data: insertedPhoto, error: dbError } = await supabaseAdmin
      .from('photos')
      .insert({
        uploaded_by: defaultOwnerId,
        date: dateStr,
        title: title || '',
        location,
        coords: '',
        category: contactName,
        tone: 'original',
        camera: driveFileName,
        exif: 'WhatsApp Bridge',
        description: caption,
        url: pubData.publicUrl,
        drive_url: driveUrl,
      })
      .select('*')
      .single();

    if (dbError) {
      return NextResponse.json(
        { error: `Gagal menyimpan metadata foto: ${dbError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      folderPath: `WhatApp/${contactName}`,
      driveUrl,
      photo: insertedPhoto,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan pada bridge WhatsApp';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}