import { NextResponse } from 'next/server';

async function sendFonnteMessage(fonnteToken: string, target: string, message: string) {
  const res = await fetch('https://api.fonnte.com/send', {
    method: 'POST',
    headers: {
      Authorization: fonnteToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      target,
      message,
      countryCode: '62',
    }),
  });

  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && data?.status !== false, data };
}

// Buka URL /api/notify-admin di browser untuk tes kirim WA langsung
export async function GET() {
  const fonnteToken = process.env.FONNTE_TOKEN;
  const adminWa = process.env.ADMIN_WA_NUMBER;

  if (!fonnteToken || !adminWa) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Environment variable belum terbaca di Vercel. Pastikan sudah git push & Redeploy.',
        envCheck: {
          FONNTE_TOKEN: Boolean(fonnteToken),
          ADMIN_WA_NUMBER: Boolean(adminWa),
        },
      },
      { status: 500 }
    );
  }

  const result = await sendFonnteMessage(
    fonnteToken,
    adminWa,
    '🧪 *Tes Koneksi Pixora Bot*\n\nJika pesan ini masuk ke HP kamu, berarti pengiriman notifikasi dari Vercel ke Fonnte sudah berjalan normal.'
  );

  return NextResponse.json({
    ok: result.ok,
    fonnteResponse: result.data,
  });
}

export async function POST(req: Request) {
  try {
    const { fullName, email } = await req.json();

    const fonnteToken = process.env.FONNTE_TOKEN;
    const adminWa = process.env.ADMIN_WA_NUMBER;

    if (!fonnteToken || !adminWa) {
      return NextResponse.json(
        { ok: false, error: 'FONNTE_TOKEN atau ADMIN_WA_NUMBER belum diatur di server' },
        { status: 500 }
      );
    }

    const waktu = new Date().toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    const message = [
      '🔔 *PENDAFTAR BARU PIXORA*',
      '',
      `👤 *Nama:* ${fullName || 'Tanpa Nama'}`,
      `📧 *Email:* ${email}`,
      `🕒 *Waktu:* ${waktu} WIB`,
      '',
      'Balas pesan ini dengan angka:',
      '*1* ➡️ Setujui Akses',
      '*2* ➡️ Tolak Akses',
    ].join('\n');

    const result = await sendFonnteMessage(fonnteToken, adminWa, message);

    if (!result.ok) {
      const reason = result.data?.reason || result.data?.detail || 'Gagal mengirim pesan via Fonnte';
      console.error('Fonnte send error:', result.data);
      return NextResponse.json({ ok: false, error: reason, detail: result.data }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Notify admin exception:', err);
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}