import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const { fullName, email } = await req.json();

    const fonnteToken = process.env.FONNTE_TOKEN;
    const adminWa = process.env.ADMIN_WA_NUMBER;

    if (!fonnteToken || !adminWa) {
      return NextResponse.json({ ok: false, error: 'Konfigurasi WA belum lengkap' }, { status: 200 });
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
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json({ ok: false, error: errText }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}