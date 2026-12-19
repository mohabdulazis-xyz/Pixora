import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  downloadMediaMessage,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import qrcode from 'qrcode-terminal';
import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

// ============================================================
// KONFIGURASI UTAMA
// ============================================================
const ROOT_DRIVE_FOLDER_ID = '1CZu5CVj7QGUZltEDvnALmOtQV4g7a8HG';
const WA_SUB_ROOT_NAME = 'WhatsApp';
const AUTH_FOLDER = './wa_auth_1';
const CHAT_LOGS_DIR = './wa_chat_logs';
const SYNCED_IDS_FILE = './wa_synced_ids.json';

// Daftar kontak yang diizinkan (tambahkan nomor WA format 628... tanpa tanda +)
const ALLOWED_CONTACTS = [
  {
    name: 'Trianah',
    numbers: ['6282117281610'], // <-- Ganti dengan nomor WA Trianah
    keywords: ['trianah'],
  },
];

// ============================================================
// INISIALISASI SUPABASE (ADMIN / SERVICE ROLE)
// ============================================================
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Pastikan NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY ada di .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Pastikan folder log lokal & file ID tersimpan ada
if (!fs.existsSync(CHAT_LOGS_DIR)) fs.mkdirSync(CHAT_LOGS_DIR, { recursive: true });
let syncedIds = new Set();
if (fs.existsSync(SYNCED_IDS_FILE)) {
  try {
    syncedIds = new Set(JSON.parse(fs.readFileSync(SYNCED_IDS_FILE, 'utf-8')));
  } catch {
    syncedIds = new Set();
  }
}

function saveSyncedId(id) {
  syncedIds.add(id);
  fs.writeFileSync(SYNCED_IDS_FILE, JSON.stringify([...syncedIds], null, 2));
}

// ============================================================
// HELPER GOOGLE DRIVE
// ============================================================
let cachedToken = null;
let tokenExpiresAt = 0;

async function getGoogleAccessToken() {
  if (cachedToken && Date.now() < tokenExpiresAt - 60_000) return cachedToken;

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error('GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, atau GOOGLE_REFRESH_TOKEN belum lengkap di .env.local');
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

  const data = await res.json();
  if (!data.access_token) throw new Error('Gagal ambil access token Google: ' + JSON.stringify(data));

  cachedToken = data.access_token;
  tokenExpiresAt = Date.now() + (data.expires_in || 3500) * 1000;
  return cachedToken;
}

const folderCache = new Map();

async function getOrCreateDriveFolder(accessToken, folderName, parentId) {
  const cleanName = folderName.trim();
  const cacheKey = `${parentId}::${cleanName.toLowerCase()}`;
  if (folderCache.has(cacheKey)) return folderCache.get(cacheKey);

  const safeName = cleanName.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `'${parentId}' in parents and name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );

  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const searchData = await searchRes.json();

  if (searchData.files?.[0]?.id) {
    const id = searchData.files[0].id;
    folderCache.set(cacheKey, id);
    return id;
  }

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
  if (!created.id) throw new Error(`Gagal membuat folder "${cleanName}": ${JSON.stringify(created)}`);

  folderCache.set(cacheKey, created.id);
  console.log(`📁 [WA-1] Folder baru di Drive: "${cleanName}"`);
  return created.id;
}

async function uploadBufferToDrive(accessToken, buffer, fileName, mimeType, folderId) {
  const metadata = { name: fileName, parents: [folderId] };
  const boundary = '-------314159265358979323846';
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`),
    Buffer.from(`--${boundary}\r\nContent-Type: ${mimeType || 'application/octet-stream'}\r\n\r\n`),
    buffer,
    Buffer.from(`\r\n--${boundary}--`),
  ]);

  const res = await fetch(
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
  const data = await res.json();
  if (!data.id) throw new Error('Gagal upload ke Drive: ' + JSON.stringify(data));
  return data.id;
}

async function upsertTextFileInDrive(accessToken, fileName, content, folderId) {
  const safeName = fileName.replace(/'/g, "\\'");
  const q = encodeURIComponent(`'${folderId}' in parents and name = '${safeName}' and trashed = false`);
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const searchData = await searchRes.json();
  const existingId = searchData.files?.[0]?.id;

  const buffer = Buffer.from(content, 'utf-8');

  if (existingId) {
    await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=media&supportsAllDrives=true`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'text/plain; charset=utf-8',
        },
        body: buffer,
      }
    );
    return existingId;
  }

  return uploadBufferToDrive(accessToken, buffer, fileName, 'text/plain', folderId);
}

// ============================================================
// HELPER SUPABASE (TABEL ALBUMS & PHOTOS BARU)
// ============================================================
async function upsertWaAlbum(contactName, driveFolderId) {
  const { data: existing } = await supabase
    .from('albums')
    .select('id, drive_folder_id')
    .eq('name', contactName)
    .eq('source', 'whatsapp')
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
    .insert({ name: contactName, source: 'whatsapp', drive_folder_id: driveFolderId })
    .select('id')
    .single();

  if (error) throw new Error(`Gagal buat album WA "${contactName}": ${error.message}`);
  return inserted.id;
}

// ============================================================
// RESOLUSI NAMA KONTAK
// ============================================================
function resolveContactName(msg) {
  const remoteJid = msg.key.remoteJid || '';
  const senderNumber = remoteJid.split('@')[0] || '';
  const rawName = (msg.pushName || '').trim();

  for (const contact of ALLOWED_CONTACTS) {
    const matchNumber = contact.numbers.some((num) => num && senderNumber.includes(num));
    const matchKeyword = contact.keywords.some((kw) => rawName.toLowerCase().includes(kw.toLowerCase()));
    if (matchNumber || matchKeyword) return contact.name;
  }
  return null; // Abaikan kontak yang tidak masuk daftar
}

// ============================================================
// KONEKSI WHATSAPP (BAILEYS)
// ============================================================
async function startWA() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER);

  const sock = makeWASocket({
    auth: state,
    printQRInTerminal: false,
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      console.log('📱 [WA-1] Scan QR Code berikut dengan WhatsApp HP:');
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'close') {
      const shouldReconnect =
        (lastDisconnect?.error instanceof Boom
          ? lastDisconnect.error.output?.statusCode
          : undefined) !== DisconnectReason.loggedOut;
      console.log('⚠️ [WA-1] Koneksi terputus. Reconnect:', shouldReconnect);
      if (shouldReconnect) startWA();
    } else if (connection === 'open') {
      console.log('✅ [WA-1] Terhubung! Siap mem-backup chat & foto ke WhatsApp/[Kontak]...');
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const msg of messages) {
      if (!msg.message || !msg.key?.id) continue;
      if (syncedIds.has(msg.key.id)) continue;

      const remoteJid = msg.key.remoteJid || '';
      if (remoteJid === 'status@broadcast' || remoteJid.endsWith('@g.us')) continue;

      const contactName = resolveContactName(msg);
      if (!contactName) continue;

      try {
        const accessToken = await getGoogleAccessToken();
        const waRootId = await getOrCreateDriveFolder(accessToken, WA_SUB_ROOT_NAME, ROOT_DRIVE_FOLDER_ID);
        const contactFolderId = await getOrCreateDriveFolder(accessToken, contactName, waRootId);

        // 1. CEK & BACKUP FOTO
        const imageMessage = msg.message.imageMessage;
        if (imageMessage) {
          console.log(`📸 [WA-1] Foto masuk dari "${contactName}"...`);
          const buffer = await downloadMediaMessage(msg, 'buffer', {});
          const mimeType = imageMessage.mimetype || 'image/jpeg';
          const ext = mimeType.includes('png') ? 'png' : 'jpg';
          const fileName = `WA_${contactName}_${Date.now()}.${ext}`;

          const fileId = await uploadBufferToDrive(accessToken, buffer, fileName, mimeType, contactFolderId);
          const albumId = await upsertWaAlbum(contactName, contactFolderId);
          const driveUrl = `https://drive.google.com/file/d/${fileId}/view`;

          const { error: insertError } = await supabase.from('photos').insert({
            album_id: albumId,
            album_name: contactName,
            file_name: fileName,
            url: driveUrl,
            drive_file_id: fileId,
            drive_url: driveUrl,
            source: 'whatsapp',
          });

          if (insertError) {
            console.error(`❌ [WA-1] Gagal simpan foto ke Supabase:`, insertError.message);
          } else {
            console.log(`✅ [WA-1] Foto sukses masuk album WA "${contactName}" di Drive & Supabase.`);
          }
          saveSyncedId(msg.key.id);
        }

        // 2. CEK & BACKUP TEKS CHAT (termasuk caption foto)
        const text =
          msg.message.conversation ||
          msg.message.extendedTextMessage?.text ||
          imageMessage?.caption ||
          '';

        if (text.trim()) {
          const senderLabel = msg.key.fromMe ? 'Saya' : contactName;
          const timeStr = new Date((msg.messageTimestamp || Date.now() / 1000) * 1000).toLocaleString('id-ID');
          const line = `[${timeStr}] ${senderLabel}: ${text.trim()}\n`;

          const logFileName = `chat_${contactName}.txt`;
          const logFilePath = path.join(CHAT_LOGS_DIR, logFileName);
          fs.appendFileSync(logFilePath, line, 'utf-8');

          const fullLog = fs.readFileSync(logFilePath, 'utf-8');
          await upsertTextFileInDrive(accessToken, logFileName, fullLog, contactFolderId);
          console.log(`💬 [WA-1] Teks chat "${contactName}" tersimpan ke ${logFileName}`);
          saveSyncedId(msg.key.id);
        }
      } catch (err) {
        console.error(`❌ [WA-1] Error memproses pesan "${contactName}":`, err.message);
      }
    }
  });
}

startWA();