import { NextRequest, NextResponse } from 'next/server';

// 1. GET Handler: Digunakan Meta saat pertama kali memverifikasi Callback URL
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === 'subscribe' && token === verifyToken) {
    console.log('[WhatsApp Webhook] Verifikasi berhasil!');
    // Meta wajib menerima status 200 dan isi `challenge` dalam bentuk teks biasa
    return new NextResponse(challenge, { status: 200 });
  }

  console.warn('[WhatsApp Webhook] Verifikasi gagal. Token tidak cocok.');
  return new NextResponse('Forbidden', { status: 403 });
}

// 2. POST Handler: Menerima pesan masuk, foto, atau status pengiriman dari WhatsApp
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Pastikan event ini berasal dari WhatsApp Business Account
    if (body.object !== 'whatsapp_business_account') {
      return new NextResponse('Not Found', { status: 404 });
    }

    const entries = body.entry || [];
    for (const entry of entries) {
      const changes = entry.changes || [];
      for (const change of changes) {
        const value = change.value;

        // A. Jika ada pesan masuk dari pengguna
        if (value?.messages && value.messages.length > 0) {
          const message = value.messages[0];
          const from = message.from; // Nomor WhatsApp pengirim (contoh: 6281234567890)
          const type = message.type; // 'text', 'image', 'video', 'document', dll.
          const senderName = value.contacts?.[0]?.profile?.name || 'Unknown';

          if (type === 'text') {
            const textBody = message.text?.body;
            console.log(`[WA Masuk] Dari: ${senderName} (${from}) | Pesan: ${textBody}`);

            // TODO: Hubungkan logika balasan otomatis atau simpan ke Supabase di sini
          } else if (type === 'image') {
            const mediaId = message.image?.id;
            const caption = message.image?.caption || '';
            console.log(`[WA Gambar] Dari: ${senderName} (${from}) | Media ID: ${mediaId} | Caption: ${caption}`);

            // TODO: Ambil URL gambar dari Meta Graph API menggunakan mediaId, lalu simpan ke Google Drive / Pixora
          } else {
            console.log(`[WA ${type}] Dari: ${senderName} (${from})`, message);
          }
        }

        // B. Jika ada pembaruan status pesan (sent, delivered, read)
        if (value?.statuses && value.statuses.length > 0) {
          const status = value.statuses[0];
          console.log(`[WA Status] ID: ${status.id} | Status: ${status.status} | Ke: ${status.recipient_id}`);
        }
      }
    }

    // WAJIB selalu membalas 200 OK secepat mungkin agar Meta tidak mengirim ulang pesan yang sama
    return new NextResponse('EVENT_RECEIVED', { status: 200 });
  } catch (error) {
    console.error('[WhatsApp Webhook Error]:', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}