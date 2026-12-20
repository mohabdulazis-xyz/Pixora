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

const envPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let val = trimmed.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

const ROOT_DRIVE_FOLDER_ID = '1CZu5CVj7QGUZltEDvnALmOtQV4g7a8HG';
const WA_SUB_ROOT_NAME = 'WhatsApp';
const AUTH_FOLDER = './wa_auth_1';
const CHAT_LOGS_DIR = './wa_chat_logs';
const SYNCED_IDS_FILE = './wa_synced_ids.json';
const STORAGE_BUCKET = 'gallery-photos';

const ALLOWED_CONTACTS = [
  {
    name: 'Trianah',
    numbers: ['6282117281610'],
    keywords: ['trianah'],
  },
];

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Pastikan NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY ada di .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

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

function sanitizeFileName(name) {
  return (name || 'file').replace(/[<>:"/\\|?*]/g, '_').trim();
}

function formatDateYMD(timestamp) {
  const sec = Number(timestamp);
  const dateObj = sec ? new Date(sec * 1000) : new Date();
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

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
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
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
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': `multipart/related; boundary=${boundary}` },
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
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'text/plain; charset=utf-8' },
        body: buffer,
      }
    );
    return existingId;
  }

  return uploadBufferToDrive(accessToken, buffer, fileName, 'text/plain', folderId);
}

async function appendChatLog(accessToken, contactName, contactFolderId, senderLabel, timestamp, entryText) {
  const timeStr = new Date((timestamp || Date.now() / 1000) * 1000).toLocaleString('id-ID');
  const line = `[${timeStr}] ${senderLabel}: ${entryText}\n`;
  const logFileName = `chat_${contactName}.txt`;
  const logFilePath = path.join(CHAT_LOGS_DIR, logFileName);
  fs.appendFileSync(logFilePath, line, 'utf-8');
  const fullLog = fs.readFileSync(logFilePath, 'utf-8');
  await upsertTextFileInDrive(accessToken, logFileName, fullLog, contactFolderId);
}

async function ensureWaAlbum(contactName) {
  const { error } = await supabase
    .from('albums')
    .upsert({ name: contactName }, { onConflict: 'name', ignoreDuplicates: true });
  if (error && error.code !== '23505') {
    throw new Error(`Gagal memastikan album "${contactName}": ${error.message}`);
  }
}

async function uploadPhotoToSupabaseStorage(buffer, fileName, mimeType, contactName) {
  const storagePath = `whatsapp/${sanitizeFileName(contactName)}/${fileName}`;
  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, buffer, { contentType: mimeType, upsert: true });

  if (error) {
    console.warn(`⚠️ [WA-1] Gagal upload ke bucket ${STORAGE_BUCKET}: ${error.message}`);
    return null;
  }

  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
  return data?.publicUrl || null;
}

async function insertPhotoRowCompat(payload) {
  const currentPayload = { ...payload };
  for (let attempt = 0; attempt < 4; attempt++) {
    const { error } = await supabase.from('photos').insert(currentPayload);
    if (!error) return { ok: true };
    const missingColMatch = error.message?.match(/column "([^"]+)" of relation "photos" does not exist/i);
    if (missingColMatch) {
      delete currentPayload[missingColMatch[1]];
      continue;
    }
    return { ok: false, error };
  }
  return { ok: false, error: new Error('Gagal menyesuaikan skema kolom tabel photos') };
}

function resolveContactName(msg) {
  const remoteJid = msg.key.remoteJid || '';
  const senderNumber = remoteJid.split('@')[0] || '';
  const rawName = (msg.pushName || '').trim();
  for (const contact of ALLOWED_CONTACTS) {
    const matchNumber = contact.numbers.some((num) => num && senderNumber.includes(num));
    const matchKeyword = contact.keywords.some((kw) => rawName.toLowerCase().includes(kw.toLowerCase()));
    if (matchNumber || matchKeyword) return contact.name;
  }
  return null;
}

async function startWA() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER);
  const sock = makeWASocket({ auth: state, printQRInTerminal: false });

  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      console.log('📱 [WA-1] Scan QR Code berikut dengan WhatsApp HP:');
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'close') {
      const shouldReconnect =
        (lastDisconnect?.error instanceof Boom ? lastDisconnect.error.output?.statusCode : undefined) !==
        DisconnectReason.loggedOut;
      if (shouldReconnect) startWA();
    } else if (connection === 'open') {
      console.log('✅ [WA-1] Terhubung!');
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify' && type !== 'append') return;

    for (const msg of messages) {
      if (!msg.message || !msg.key?.id || syncedIds.has(msg.key.id)) continue;
      const remoteJid = msg.key.remoteJid || '';
      if (remoteJid === 'status@broadcast' || remoteJid.endsWith('@g.us')) continue;
      const contactName = resolveContactName(msg);
      if (!contactName) continue;

      const m = msg.message;
      const senderLabel = msg.key.fromMe ? 'Saya' : contactName;
      const timestamp = msg.messageTimestamp;

      try {
        const accessToken = await getGoogleAccessToken();
        const waRootId = await getOrCreateDriveFolder(accessToken, WA_SUB_ROOT_NAME, ROOT_DRIVE_FOLDER_ID);
        const contactFolderId = await getOrCreateDriveFolder(accessToken, contactName, waRootId);

        let isProcessed = false;
        let photoInsertFailed = false;
        const logParts = [];

        if (m.imageMessage) {
          const buffer = await downloadMediaMessage(msg, 'buffer', {});
          const mimeType = m.imageMessage.mimetype || 'image/jpeg';
          const ext = mimeType.includes('png') ? 'png' : 'jpg';
          const fileName = `WA_${contactName}_${Date.now()}.${ext}`;

          const fileId = await uploadBufferToDrive(accessToken, buffer, fileName, mimeType, contactFolderId);
          await ensureWaAlbum(contactName);
          const driveUrl = `https://drive.google.com/file/d/${fileId}/view`;
          const storageUrl = await uploadPhotoToSupabaseStorage(buffer, fileName, mimeType, contactName);
          const caption = (m.imageMessage.caption || '').trim();

          const { ok, error: insertError } = await insertPhotoRowCompat({
            date: formatDateYMD(timestamp),
            title: caption || fileName.replace(/\.[^.]+$/, ''),
            location: 'WhatsApp',
            category: contactName,
            tone: 'original',
            camera: fileName,
            description: caption || `Backup otomatis WhatsApp dari ${senderLabel}`,
            url: storageUrl || `/api/drive-download?driveUrl=${encodeURIComponent(driveUrl)}&name=${encodeURIComponent(fileName)}`,
            drive_url: driveUrl,
            favorite: false,
          });

          if (!ok) {
            photoInsertFailed = true;
            console.error('❌ [WA-1] Gagal simpan foto ke Supabase:', insertError?.message || insertError);
          } else {
            isProcessed = true;
          }
          logParts.push(`[FOTO: ${fileName}]${caption ? ` - ${caption}` : ''}`);
        }

        if (m.stickerMessage) {
          const buffer = await downloadMediaMessage(msg, 'buffer', {});
          const stickerFolderId = await getOrCreateDriveFolder(accessToken, 'Stickers', contactFolderId);
          const fileName = `STICKER_${contactName}_${Date.now()}.webp`;
          await uploadBufferToDrive(accessToken, buffer, fileName, 'image/webp', stickerFolderId);
          logParts.push(`[STIKER: Stickers/${fileName}]`);
          isProcessed = true;
        }

        if (m.videoMessage) {
          const buffer = await downloadMediaMessage(msg, 'buffer', {});
          const videoFolderId = await getOrCreateDriveFolder(accessToken, 'Videos', contactFolderId);
          const fileName = `VIDEO_${contactName}_${Date.now()}.mp4`;
          await uploadBufferToDrive(accessToken, buffer, fileName, m.videoMessage.mimetype || 'video/mp4', videoFolderId);
          logParts.push(`[VIDEO: Videos/${fileName}]`);
          isProcessed = true;
        }

        if (m.audioMessage) {
          const buffer = await downloadMediaMessage(msg, 'buffer', {});
          const audioFolderId = await getOrCreateDriveFolder(accessToken, 'Audio', contactFolderId);
          const fileName = `AUDIO_${contactName}_${Date.now()}.ogg`;
          await uploadBufferToDrive(accessToken, buffer, fileName, m.audioMessage.mimetype || 'audio/ogg', audioFolderId);
          logParts.push(`[AUDIO: Audio/${fileName}]`);
          isProcessed = true;
        }

        if (m.documentMessage) {
          const buffer = await downloadMediaMessage(msg, 'buffer', {});
          const docFolderId = await getOrCreateDriveFolder(accessToken, 'Documents', contactFolderId);
          const originalName = sanitizeFileName(m.documentMessage.fileName || `dokumen_${Date.now()}`);
          const fileName = `${Date.now()}_${originalName}`;
          await uploadBufferToDrive(accessToken, buffer, fileName, m.documentMessage.mimetype || 'application/octet-stream', docFolderId);
          logParts.push(`[DOKUMEN: Documents/${fileName}]`);
          isProcessed = true;
        }

        const text = m.conversation || m.extendedTextMessage?.text || '';
        if (text.trim()) {
          logParts.push(text.trim());
          isProcessed = true;
        }

        if (logParts.length > 0) {
          await appendChatLog(accessToken, contactName, contactFolderId, senderLabel, timestamp, logParts.join(' | '));
        }

        if (isProcessed && !photoInsertFailed) {
          saveSyncedId(msg.key.id);
        }
      } catch (err) {
        console.error(`❌ [WA-1] Error memproses pesan "${contactName}":`, err.message);
      }
    }
  });
}

startWA();