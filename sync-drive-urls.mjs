import { createClient } from '@supabase/supabase-js';

const ROOT_DRIVE_FOLDER_ID = '1CZu5CVj7QGUZltEDvnALmOtQV4g7a8HG';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Pastikan NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY ada di .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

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
  if (!data.access_token) throw new Error('Gagal ambil access token Google: ' + JSON.stringify(data));
  return data.access_token;
}

async function listDriveChildren(accessToken, folderId) {
  const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=1000&fields=files(id,name,mimeType)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const data = await res.json();
  return data.files || [];
}

async function upsertAlbum(name, source, driveFolderId) {
  const { data: existing } = await supabase
    .from('albums')
    .select('id, drive_folder_id')
    .eq('name', name)
    .eq('source', source)
    .maybeSingle();

  if (existing) {
    if (existing.drive_folder_id !== driveFolderId) {
      await supabase
        .from('albums')
        .update({ drive_folder_id: driveFolderId })
        .eq('id', existing.id);
    }
    return existing.id;
  }

  const { data: inserted, error } = await supabase
    .from('albums')
    .insert({ name, source, drive_folder_id: driveFolderId })
    .select('id')
    .single();

  if (error) throw new Error(`Gagal insert album "${name}": ${error.message}`);
  console.log(`📁 Album baru di Supabase: "${name}" (${source})`);
  return inserted.id;
}

async function syncFolderImages(accessToken, folderId, albumId, albumName, source) {
  const children = await listDriveChildren(accessToken, folderId);
  let count = 0;

  for (const file of children) {
    if (!file.mimeType?.startsWith('image/')) continue;

    const driveUrl = `https://drive.google.com/file/d/${file.id}/view`;

    const { data: existingPhoto } = await supabase
      .from('photos')
      .select('id')
      .eq('drive_file_id', file.id)
      .maybeSingle();

    if (existingPhoto) {
      await supabase
        .from('photos')
        .update({ album_id: albumId, album_name: albumName, drive_url: driveUrl, source })
        .eq('id', existingPhoto.id);
    } else {
      const { error } = await supabase.from('photos').insert({
        album_id: albumId,
        album_name: albumName,
        file_name: file.name,
        url: driveUrl,
        drive_file_id: file.id,
        drive_url: driveUrl,
        source,
      });
      if (error) {
        console.error(`❌ Gagal insert foto "${file.name}":`, error.message);
        continue;
      }
    }
    count++;
  }
  return count;
}

async function main() {
  const accessToken = await getGoogleAccessToken();
  console.log('✅ Token Google Drive aktif. Membaca struktur Pixora Storage...');

  const rootItems = await listDriveChildren(accessToken, ROOT_DRIVE_FOLDER_ID);
  let totalSynced = 0;

  for (const item of rootItems) {
    if (item.mimeType !== 'application/vnd.google-apps.folder') continue;
    // Folder WhatsApp dikelola khusus agar tidak tercampur dengan album web
    if (item.name.toLowerCase() === 'whatsapp') continue;

    const albumId = await upsertAlbum(item.name, 'web', item.id);
    const synced = await syncFolderImages(accessToken, item.id, albumId, item.name, 'web');
    console.log(`✅ Album "${item.name}" (web): ${synced} foto tersinkron.`);
    totalSynced += synced;
  }

  console.log(`\n🎉 Selesai! Total ${totalSynced} foto berhasil tersinkron ke tabel albums & photos.`);
}

main().catch((err) => console.error('❌ Fatal error:', err.message));