import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function getTodayDateWIB(): string {
  const now = new Date();
  const wibTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const year = wibTime.getUTCFullYear();
  const month = String(wibTime.getUTCMonth() + 1).padStart(2, '0');
  const day = String(wibTime.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getExtFromMime(mimeType: string): string {
  if (mimeType.includes('png')) return 'png';
  if (mimeType.includes('webp')) return 'webp';
  if (mimeType.includes('gif')) return 'gif';
  return 'jpg';
}

// Health check untuk Fonnte / browser
export async function GET() {
  return NextResponse.json({ status: 'ok', gateway: 'fonnte' }, { status: 200 });
}

// Handler pesan masuk dari Fonnte
export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';
    let sender = 'WhatsApp';
    let caption = '';
    let mediaUrl = '';

    // Fonnte dapat mengirim payload dalam bentuk JSON atau form-urlencoded
    if (contentType.includes('application/json')) {
      const body = await req.json();
      sender = String(body.sender || body.pengirim || 'WhatsApp');
      caption = String(body.message || body.pesan || '').trim();
      mediaUrl = String(body.url || body.attachment || '').trim();
    } else {
      const formData = await req.formData();
      sender = String(formData.get('sender') || formData.get('pengirim') || 'WhatsApp');
      caption = String(formData.get('message') || formData.get('pesan') || '').trim();
      mediaUrl = String(formData.get('url') || formData.get('attachment') || '').trim();
    }

    // Abaikan jika pesan tidak memiliki lampiran media
    if (!mediaUrl) {
      return NextResponse.json({ status: 'ignored', reason: 'no media' }, { status: 200 });
    }

    // Unduh file media dari URL Fonnte
    const fileRes = await fetch(mediaUrl);
    if (!fileRes.ok) {
      console.error('[Fonnte Webhook] Gagal mengunduh media:', fileRes.status, mediaUrl);
      return NextResponse.json({ error: 'Gagal mengunduh media dari Fonnte' }, { status: 500 });
    }

    const mimeType = (fileRes.headers.get('content-type') || 'image/jpeg').toLowerCase();
    if (!mimeType.startsWith('image/')) {
      return NextResponse.json({ status: 'ignored', reason: 'not an image', mimeType }, { status: 200 });
    }

    const arrayBuffer = await fileRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const ext = getExtFromMime(mimeType);
    const cleanSender = sender.replace(/[^a-zA-Z0-9]/g, '') || 'WA';
    const fileName = `WA_${Date.now()}_${cleanSender}.${ext}`;
    const filePath = `whatsapp/${fileName}`;

    // 1. Upload ke Supabase Storage bucket gallery-photos
    const { error: uploadErr } = await supabaseAdmin.storage
      .from('gallery-photos')
      .upload(filePath, buffer, {
        contentType: mimeType,
        upsert: false,
      });

    if (uploadErr) {
      console.error('[Supabase Storage Upload Error]:', uploadErr);
      return NextResponse.json({ error: uploadErr.message }, { status: 500 });
    }

    const { data: pub } = supabaseAdmin.storage
      .from('gallery-photos')
      .getPublicUrl(filePath);

    const publicImageUrl = pub.publicUrl;
    const dateStr = getTodayDateWIB();

    // 2. Simpan metadata ke tabel photos
    const { error: dbErr } = await supabaseAdmin.from('photos').insert({
      date: dateStr,
      title: caption || '',
      location: 'WhatsApp',
      coords: '',
      category: 'WhatsApp',
      tone: 'original',
      camera: fileName,
      exif: '',
      description: caption || '',
      url: publicImageUrl,
      drive_url: null,
      favorite: false,
    });

    if (dbErr) {
      console.error('[Supabase Insert Error]:', dbErr);
      return NextResponse.json({ error: dbErr.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        status: 'saved',
        fileName,
        url: publicImageUrl,
      },
      { status: 200 }
    );
  } catch (err) {
    console.error('[Fonnte Webhook Error]:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}