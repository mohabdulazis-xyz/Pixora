import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// Opsional: cek status endpoint jika dibuka di browser
export async function GET() {
  return NextResponse.json({ status: 'ok', gateway: 'fonnte' }, { status: 200 });
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';
    let sender = 'WhatsApp';
    let caption = '';
    let mediaUrl = '';

    // Fonnte bisa mengirim JSON atau form-urlencoded
    if (contentType.includes('application/json')) {
      const body = await req.json();
      sender = String(body.sender || body.pengirim || 'WhatsApp');
      caption = String(body.message || body.pesan || '').trim();
      mediaUrl = String(body.url || body.attachment || '');
    } else {
      const formData = await req.formData();
      sender = String(formData.get('sender') || formData.get('pengirim') || 'WhatsApp');
      caption = String(formData.get('message') || formData.get('pesan') || '').trim();
      mediaUrl = String(formData.get('url') || formData.get('attachment') || '');
    }

    // Abaikan jika pesan tidak mengandung media/foto
    if (!mediaUrl) {
      return NextResponse.json({ status: 'ignored', reason: 'no media' }, { status: 200 });
    }

    // Download foto dari URL media Fonnte
    const fileRes = await fetch(mediaUrl);
    if (!fileRes.ok) {
      return NextResponse.json({ error: 'Gagal mengunduh media dari Fonnte' }, { status: 500 });
    }

    const mimeType = fileRes.headers.get('content-type') || 'image/jpeg';
    if (!mimeType.startsWith('image/')) {
      return NextResponse.json({ status: 'ignored', reason: 'not an image' }, { status: 200 });
    }

    const arrayBuffer = await fileRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';

    // Upload ke Supabase Storage bucket gallery-photos
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const cleanSender = sender.replace(/[^a-zA-Z0-9]/g, '');
    const filePath = `whatsapp/${Date.now()}_${cleanSender}.${ext}`;

    const { error: uploadErr } = await supabaseAdmin.storage
      .from('gallery-photos')
      .upload(filePath, buffer, { contentType: mimeType });

    if (uploadErr) {
      return NextResponse.json({ error: uploadErr.message }, { status: 500 });
    }

    const { data: pub } = supabaseAdmin.storage
      .from('gallery-photos')
      .getPublicUrl(filePath);

    // Simpan metadata ke tabel photos
    const { error: dbErr } = await supabaseAdmin.from('photos').insert({
      date: dateStr,
      title: caption || `WA ${cleanSender}`,
      location: 'WhatsApp',
      coords: '',
      category: 'WhatsApp',
      tone: 'original',
      camera: `WA_${Date.now()}.${ext}`,
      exif: '',
      description: caption,
      url: pub.publicUrl,
      favorite: false,
    });

    if (dbErr) {
      return NextResponse.json({ error: dbErr.message }, { status: 500 });
    }

    return NextResponse.json({ status: 'saved', url: pub.publicUrl }, { status: 200 });
  } catch (err) {
    console.error('Fonnte Webhook Error:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}