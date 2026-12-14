import { NextResponse } from 'next/server';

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

    const res = await fetch('https://api.fonnte.com/send', {
      method: 'POST',
      headers: {
        Authorization: fonnteToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        target: adminWa,
        message,
        countryCode: '62',
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || data?.status === false) {
      const reason = data?.reason || data?.detail || 'Gagal mengirim pesan via Fonnte';
      console.error('Fonnte send error:', data);
      return NextResponse.json({ ok: false, error: reason }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Notify admin exception:', err);
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}