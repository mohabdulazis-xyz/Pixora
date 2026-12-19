import fs from 'fs';
import path from 'path';
import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  downloadMediaMessage,
} from '@whiskeysockets/baileys';
import qrcode from 'qrcode-terminal';
import { Boom } from '@hapi/boom';
import { createClient } from '@supabase/supabase-js';

// Load .env.local otomatis saat dijalankan di Windows
function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}
loadEnvLocal();

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const DRIVE_TOKEN_URL = process.env.DRIVE_TOKEN_URL || 'https://pixorami.vercel.app/api/drive/token';
const ROOT_DRIVE_FOLDER_ID = '1CZu5CVj7QGUZltEDvnALmOtQV4g7a8HG';
const SYNCED_IDS_FILE = path.resolve(process.cwd(), 'wa_synced_ids.json');
const CHAT_LOGS_DIR = path.resolve(process.cwd(), 'wa_chat_logs');

if (!fs.existsSync(CHAT_LOGS_DIR)) {
  fs.mkdirSync(CHAT_LOGS_DIR, { recursive: true });
}

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌ NEXT_PUBLIC_SUPABASE_URL atau SUPABASE_SERVICE_ROLE_KEY belum diset di .env.local');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

// Simpan daftar ID pesan yang sudah di-backup agar tidak duplikat
const syncedIds = new Set(
  fs.existsSync(SYNCED_IDS_FILE)
    ? JSON.parse(fs.readFileSync(SYNCED_IDS_FILE, 'utf8'))
    : []
);

function markAsSynced(msgId) {
  if (!msgId) return;
  syncedIds.add(msgId);
  fs.writeFileSync(SYNCED_IDS_FILE, JSON.stringify([...syncedIds]));
}

// ============================================================================
// KONFIGURASI 2 AKUN WA -> 2 AKUN EMAIL PIXORA
// ============================================================================
const WA_ACCOUNTS = [
  {
    id: 'WA-1',
    authDir: './wa_auth_1',
    targetEmail: 'mohabdulazis89@gmail.com',
    targetUserId: process.env.PIXORA_USER_ID_WA1 || '',
    driveSubRootName: 'WhatsApp',
    backupStories: true,        // Backup foto WhatsApp Story kontak
    backupVideoStories: false,  // true = hanya video Story yang ikut masuk Drive (bukan video chat biasa)
    backupOwnSent: true,        // true = foto & teks yang kamu kirim ke kontak juga ikut di-backup
    backupHistoryOnLink: true,  // true = backup foto & chat lama saat baru scan QR
    allowedContacts: ['Trianah'],
  },
  /*
  {
    id: 'WA-2',
    authDir: './wa_auth_2',
    targetEmail: 'retakanbumi@gmail.com',
    targetUserId: process.env.PIXORA_USER_ID_WA2 || '',
    driveSubRootName: 'WhatsApp',
    backupStories: true,
    backupVideoStories: true,   // Khusus video Story saja
    backupOwnSent: true,
    backupHistoryOnLink: true,
    allowedContacts: ['Pio', 'Sri 1', 'Sri 2'],
  },
  */
];

const userIdCache = new Map();

async function resolveUserIdByEmail(email) {
  const normalized = email.trim().toLowerCase();
  if (userIdCache.has(normalized)) return userIdCache.get(normalized);

  const { data, error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw new Error(`Gagal listUsers Supabase: ${error.message}`);

  const found = data.users.find((u) => u.email?.toLowerCase() === normalized);
  if (!found) {
    throw new Error(`User dengan email "${email}" tidak ditemukan di Supabase Auth!`);
  }

  userIdCache.set(normalized, found.id);
  return found.id;
}

async function getDriveAccessToken() {
  const res = await fetch(DRIVE_TOKEN_URL);
  if (!res.ok) throw new Error(`Gagal ambil Drive token (${res.status}). Pastikan Next.js sedang jalan.`);
  const json = await res.json();
  if (!json.accessToken) throw new Error('accessToken kosong dari /api/drive/token');
  return json.accessToken;
}

async function getOrCreateDriveFolder(accessToken, folderName, parentId) {
  const safeName = folderName.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `'${parentId}' in parents and name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const searchData = await searchRes.json();
  if (searchData.files?.length > 0) return searchData.files[0].id;

  const createRes = await fetch(
    'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [parentId],
      }),
    }
  );
  const created = await createRes.json();
  if (!created.id) throw new Error(`Gagal buat folder Drive "${folderName}": ${JSON.stringify(created)}`);
  return created.id;
}

async function uploadBufferToDrive(accessToken, buffer, fileName, mimeType, folderId) {
  const boundary = 'pixora_wa_boundary_' + Date.now();
  const metadata = JSON.stringify({ name: fileName, parents: [folderId] });

  const part1 = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`
  );
  const part2 = Buffer.from(`\r\n--${boundary}--`);
  const body = Buffer.concat([part1, buffer, part2]);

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
  if (!data.id) throw new Error(`Gagal upload Drive: ${JSON.stringify(data)}`);
  return data.id;
}

async function uploadOrUpdateTextToDrive(accessToken, textContent, fileName, folderId) {
  const safeName = fileName.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `'${folderId}' in parents and name = '${safeName}' and trashed = false`
  );

  // Cek apakah file .txt sudah ada di folder Drive kontak tersebut
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const searchData = await searchRes.json();
  const existingFileId = searchData.files?.[0]?.id;

  const buffer = Buffer.from(textContent, 'utf8');

  if (existingFileId) {
    // Update isi file yang sudah ada (PATCH)
    const updateRes = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=media&supportsAllDrives=true`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'text/plain; charset=UTF-8',
        },
        body: buffer,
      }
    );
    const updated = await updateRes.json();
    if (!updated.id) throw new Error(`Gagal update chat txt: ${JSON.stringify(updated)}`);
    return updated.id;
  } else {
    // Buat file .txt baru kalau belum ada
    return await uploadBufferToDrive(accessToken, buffer, fileName, 'text/plain', folderId);
  }
}

async function getOrCreatePrivateAlbum(userId, albumTitle, isStory = false) {
  const { data: existing } = await supabase
    .from('albums')
    .select('id')
    .eq('user_id', userId)
    .eq('title', albumTitle)
    .limit(1)
    .maybeSingle();

  if (existing?.id) return existing.id;

  const { data: created, error } = await supabase
    .from('albums')
    .insert({
      user_id: userId,
      title: albumTitle,
      description: isStory ? 'Auto-backup Story WhatsApp' : 'Auto-backup dari WhatsApp',
      color: isStory ? '#a855f7' : '#10b981',
      is_public: false,
    })
    .select('id')
    .single();

  if (error) throw new Error(`Gagal buat album Supabase: ${error.message}`);
  return created.id;
}

function isContactAllowed(account, contactName, senderJid) {
  if (!account.allowedContacts || account.allowedContacts.length === 0) return true;
  const target = (contactName || '').toLowerCase();
  const num = (senderJid || '').split('@')[0].toLowerCase();
  return account.allowedContacts.some((c) => {
    const key = c.trim().toLowerCase();
    return target.includes(key) || num.includes(key);
  });
}

async function processMediaMessage(account, userId, msg, isHistory = false) {
  try {
    if (!msg.message) return;

    const msgId = msg.key?.id;
    if (msgId && syncedIds.has(`${account.id}:${msgId}`)) return;

    const remoteJid = msg.key.remoteJid || '';
    const isStory = remoteJid === 'status@broadcast';

    // Story milik sendiri selalu di-skip; chat biasa ikut opsi backupOwnSent
    if (msg.key.fromMe && (isStory || !account.backupOwnSent)) return;
    if (isStory && !account.backupStories) return;

    const content =
      msg.message.ephemeralMessage?.message ||
      msg.message.viewOnceMessage?.message ||
      msg.message.viewOnceMessageV2?.message ||
      msg.message;

    const imgMsg = content.imageMessage;
    // Hanya mem-backup video dari Story saja (bukan video dari chat biasa)
    const vidMsg = isStory && account.backupVideoStories ? content.videoMessage : null;
    const mediaMsg = imgMsg || vidMsg;
    if (!mediaMsg) return;

    const senderJid = isStory ? (msg.key.participant || '') : remoteJid;
    const senderNumber = senderJid.split('@')[0] || 'Unknown';
    // Kalau kita yang kirim (fromMe), pushName adalah nama kita; pakai nomor tujuan saja kalau pushName kosong/milik kita
    const contactName = msg.key.fromMe
      ? senderNumber
      : (msg.pushName || senderNumber).trim();

    if (!isContactAllowed(account, contactName, senderJid)) return;

    const isVideo = Boolean(vidMsg);
    const label = isStory ? (isVideo ? 'Story Video' : 'Story Foto') : (isHistory ? 'Foto Lama' : 'Foto');
    console.log(`📸 [${account.id}] ${label} dari "${contactName}" (${senderNumber}) -> ${account.targetEmail}`);

    let buffer;
    try {
      buffer = await downloadMediaMessage(msg, 'buffer', {});
    } catch (dlErr) {
      if (isHistory) {
        console.log(`⏭️ [${account.id}] Skip media lama (sudah expired di server WA): ${dlErr.message}`);
        return;
      }
      throw dlErr;
    }

    const mimeType = mediaMsg.mimetype || (isVideo ? 'video/mp4' : 'image/jpeg');
    const ext = isVideo ? 'mp4' : mimeType.includes('png') ? 'png' : 'jpg';
    const prefix = isStory ? 'STORY' : 'WA';
    const fileName = `${prefix}_${msg.messageTimestamp || Date.now()}.${ext}`;

    const accessToken = await getDriveAccessToken();
    const subRootId = await getOrCreateDriveFolder(
      accessToken,
      account.driveSubRootName,
      ROOT_DRIVE_FOLDER_ID
    );

    const folderTitle = isStory ? `${contactName} (Story)` : contactName;
    const contactFolderId = await getOrCreateDriveFolder(
      accessToken,
      folderTitle,
      subRootId
    );

    const driveId = await uploadBufferToDrive(
      accessToken,
      buffer,
      fileName,
      mimeType,
      contactFolderId
    );

    const albumId = await getOrCreatePrivateAlbum(userId, folderTitle, isStory);
    const msgDate = msg.messageTimestamp
      ? new Date(Number(msg.messageTimestamp) * 1000).toLocaleDateString('id-ID')
      : new Date().toLocaleDateString('id-ID');
    const baseTitle = mediaMsg.caption?.trim() || `${contactName} (${msgDate})`;
    const finalTitle = isStory ? `[Story] ${baseTitle}` : baseTitle;

    const { error: photoErr } = await supabase.from('photos').insert({
      user_id: userId,
      album_id: albumId,
      title: finalTitle,
      image_url: `https://drive.google.com/uc?export=download&id=${driveId}`,
      thumb_url: `https://drive.google.com/thumbnail?id=${driveId}&sz=w1200`,
      is_public: false,
      mood: isStory ? 'WA Story' : 'WhatsApp',
      color: isStory ? '#a855f7' : '#10b981',
    });

    if (photoErr) throw new Error(photoErr.message);
    if (msgId) markAsSynced(`${account.id}:${msgId}`);
    console.log(`✅ [${account.id}] ${label} sukses masuk album "${folderTitle}" milik ${account.targetEmail}`);
  } catch (err) {
    console.error(`❌ [${account.id}] Error proses media:`, err.message);
  }
}

async function processTextMessage(account, msg, isHistory = false) {
  try {
    if (!msg.message) return;

    const msgId = msg.key?.id;
    const syncKey = `${account.id}:TXT:${msgId}`;
    if (msgId && syncedIds.has(syncKey)) return;

    const remoteJid = msg.key.remoteJid || '';
    if (remoteJid === 'status@broadcast') return; // Skip teks Story
    if (msg.key.fromMe && !account.backupOwnSent) return;

    const content =
      msg.message.ephemeralMessage?.message ||
      msg.message.viewOnceMessage?.message ||
      msg.message.viewOnceMessageV2?.message ||
      msg.message;

    // Ambil isi teks dari chat biasa maupun pesan balasan (reply)
    const textBody =
      content.conversation ||
      content.extendedTextMessage?.text ||
      '';

    if (!textBody.trim()) return;

    const senderNumber = remoteJid.split('@')[0] || 'Unknown';
    const contactName = msg.key.fromMe
      ? senderNumber
      : (msg.pushName || senderNumber).trim();

    if (!isContactAllowed(account, contactName, remoteJid)) return;

    const timestamp = msg.messageTimestamp
      ? new Date(Number(msg.messageTimestamp) * 1000).toLocaleString('id-ID')
      : new Date().toLocaleString('id-ID');
    const senderLabel = msg.key.fromMe ? 'Saya' : contactName;
    const line = `[${timestamp}] ${senderLabel}: ${textBody.replace(/\r?\n/g, ' ')}\n`;

    // 1. Simpan / tambahkan ke file .txt lokal dulu
    const safeContactFile = contactName.replace(/[^a-zA-Z0-9 _-]/g, '_');
    const localFileName = `chat_${safeContactFile}.txt`;
    const localFilePath = path.join(CHAT_LOGS_DIR, `${account.id}_${localFileName}`);
    fs.appendFileSync(localFilePath, line, 'utf8');

    // 2. Upload / perbarui file .txt di Google Drive
    const accessToken = await getDriveAccessToken();
    const subRootId = await getOrCreateDriveFolder(
      accessToken,
      account.driveSubRootName,
      ROOT_DRIVE_FOLDER_ID
    );
    const contactFolderId = await getOrCreateDriveFolder(
      accessToken,
      contactName,
      subRootId
    );

    const fullText = fs.readFileSync(localFilePath, 'utf8');
    await uploadOrUpdateTextToDrive(accessToken, fullText, localFileName, contactFolderId);

    if (msgId) markAsSynced(syncKey);
    console.log(`💬 [${account.id}] Teks chat "${contactName}" tersimpan ke ${localFileName}`);
  } catch (err) {
    console.error(`❌ [${account.id}] Error proses teks:`, err.message);
  }
}

async function startAccount(account, userId) {
  const { state, saveCreds } = await useMultiFileAuthState(account.authDir);
  const sock = makeWASocket({
    auth: state,
    syncFullHistory: Boolean(account.backupHistoryOnLink),
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      console.log(`\n📱 [${account.id} -> ${account.targetEmail}] Scan QR ini dari WhatsApp Linked Devices:`);
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'open') {
      console.log(`✅ [${account.id}] Terhubung! Backup khusus untuk: ${account.targetEmail} (${userId})`);
    }
    if (connection === 'close') {
      const code = new Boom(lastDisconnect?.error)?.output?.statusCode;
      const shouldReconnect = code !== DisconnectReason.loggedOut;
      console.log(`⚠️ [${account.id}] Terputus (code: ${code}). Reconnect: ${shouldReconnect}`);
      if (shouldReconnect) setTimeout(() => startAccount(account, userId), 3000);
    }
  });

  // Backup foto, Story & teks chat baru secara realtime
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const msg of messages) {
      await processMediaMessage(account, userId, msg, false);
      await processTextMessage(account, msg, false);
    }
  });

  // Backup foto & teks chat lama dari riwayat saat baru scan QR
  sock.ev.on('messaging-history.set', async ({ messages }) => {
    if (!account.backupHistoryOnLink || !messages?.length) return;
    console.log(`🕒 [${account.id}] Memeriksa ${messages.length} pesan riwayat...`);
    for (const msg of messages) {
      await processMediaMessage(account, userId, msg, true);
      await processTextMessage(account, msg, true);
    }
    console.log(`🏁 [${account.id}] Selesai memeriksa batch riwayat chat.`);
  });
}

async function main() {
  for (const acc of WA_ACCOUNTS) {
    const userId = acc.targetUserId || (await resolveUserIdByEmail(acc.targetEmail));
    await startAccount(acc, userId);
  }
}

main().catch((err) => {
  console.error('❌ Fatal error:', err.message);
  process.exit(1);
});
