import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function normalizeWaNumber(raw: string): string {
  const digits = String(raw || '').split('@')[0].replace(/\D/g, '');
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

async function parseIncomingBody(req: Request): Promise<Record<string, unknown>> {
  const contentType = req.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return await req.json().catch(() => ({}));
  }
  const rawText = await req.text().catch(() => '');
  try {
    return JSON.parse(rawText);
  } catch {
    const params = new URLSearchParams(rawText);
    return Object.fromEntries(params.entries());
  }
}

async function replyWa(fonnteToken: string, target: string, message: string) {
  await fetch('https://api.fonnte.com/send', {
    method: 'POST',
    headers: {
      Authorization: fonnteToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ target, message, countryCode: '62' }),
  });
}

export async function GET() {
  return NextResponse.json({ ok: true, status: 'Pixora WA Webhook aktif' });
}

export async function POST(req: Request) {
  try {
    const body = await parseIncomingBody(req);
    console.log('Fonnte Webhook Payload:', JSON.stringify(body));

    const sender = normalizeWaNumber(String(body?.sender || body?.pengirim || ''));
    const rawMsg = String(body?.message || body?.pesan || body?.text || '').trim().toLowerCase();

    const fonnteToken = process.env.FONNTE_TOKEN;
    const adminWa = normalizeWaNumber(process.env.ADMIN_WA_NUMBER || '');
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!fonnteToken || !adminWa || !supabaseUrl || !serviceRoleKey) {
      console.error('Missing env vars in wa-webhook');
      return NextResponse.json({ ok: false, error: 'Env belum lengkap' }, { status: 500 });
    }

    // Abaikan jika bukan dari nomor Admin
    if (!sender || sender !== adminWa) {
      console.log('Ignored sender:', sender, 'expected:', adminWa);
      return NextResponse.json({ ok: true, ignored: 'sender_mismatch' });
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    // Perintah diagnostik: ketik "cek" di WA untuk tes koneksi webhook & database
    if (rawMsg === 'cek') {
      const { data: pendingList, error } = await supabaseAdmin
        .from('profiles')
        .select('full_name, email')
        .or('status.eq.pending,status.is.null')
        .order('created_at', { ascending: false })
        .limit(5);

      if (error) {
        await replyWa(fonnteToken, adminWa, `⚠️ Webhook terhubung, tapi database error: ${error.message}`);
        return NextResponse.json({ ok: false });
      }

      const listText =
        pendingList && pendingList.length > 0
          ? pendingList.map((u, idx) => `${idx + 1}. ${u.full_name || 'Tanpa Nama'} (${u.email})`).join('\n')
          : 'Tidak ada antrean.';

      await replyWa(
        fonnteToken,
        adminWa,
        `✅ *Koneksi Pixora WA Aktif*\n\nAntrean menunggu persetujuan (${pendingList?.length || 0}):\n${listText}\n\nBalas *1* untuk setujui pendaftar terbaru, atau *2* untuk menolak.`
      );
      return NextResponse.json({ ok: true });
    }

    if (rawMsg !== '1' && rawMsg !== '2') {
      return NextResponse.json({ ok: true, ignored: 'not_command' });
    }

    // Ambil pendaftar terbaru yang masih menunggu persetujuan
    const { data: pendingUsers, error: fetchErr } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, status')
      .or('status.eq.pending,status.is.null')
      .order('created_at', { ascending: false })
      .limit(1);

    if (fetchErr || !pendingUsers || pendingUsers.length === 0) {
      await replyWa(fonnteToken, adminWa, 'ℹ️ Tidak ada pendaftar baru yang sedang menunggu persetujuan.');
      return NextResponse.json({ ok: true });
    }

    const targetUser = pendingUsers[0];
    const newStatus = rawMsg === '1' ? 'approved' : 'rejected';

    const { error: updateErr } = await supabaseAdmin
      .from('profiles')
      .update({ status: newStatus })
      .eq('id', targetUser.id);

    if (updateErr) {
      await replyWa(fonnteToken, adminWa, `⚠️ Gagal memperbarui status: ${updateErr.message}`);
      return NextResponse.json({ ok: false });
    }

    const hasil =
      newStatus === 'approved'
        ? `✅ *DISETUJUI*\n\nAkun *${targetUser.full_name || targetUser.email}* (${targetUser.email}) sekarang aktif dan bisa masuk ke Pixora.`
        : `❌ *DITOLAK*\n\nPermintaan akses *${targetUser.full_name || targetUser.email}* (${targetUser.email}) telah ditolak.`;

    await replyWa(fonnteToken, adminWa, hasil);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('WA Webhook error:', err);
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}