import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

async function replyWa(fonnteToken: string, target: string, message: string) {
  await fetch('https://api.fonnte.com/send', {
    method: 'POST',
    headers: {
      Authorization: fonnteToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ target, message }),
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const sender = String(body?.sender || '').replace(/\D/g, '');
    const rawMsg = String(body?.message || body?.text || '').trim();

    const fonnteToken = process.env.FONNTE_TOKEN;
    const adminWa = String(process.env.ADMIN_WA_NUMBER || '').replace(/\D/g, '');
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!fonnteToken || !adminWa || !supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ ok: false }, { status: 500 });
    }

    // Keamanan: abaikan pesan jika bukan dari nomor Admin
    if (!sender || sender !== adminWa) {
      return NextResponse.json({ ok: true });
    }

    if (rawMsg !== '1' && rawMsg !== '2') {
      return NextResponse.json({ ok: true });
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    // Ambil pendaftar terbaru yang masih menunggu persetujuan
    const { data: pendingUsers, error: fetchErr } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email')
      .eq('status', 'pending')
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
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}