'use client';

import {
  Aperture, Calendar, UploadCloud, ShieldCheck, Sparkles,
  MapPin, ArrowRight, Lock, Layers, Sliders, CheckCircle2, Heart
} from 'lucide-react';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
}

export default function LandingPage({ onOpenAuth }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 selection:bg-indigo-500/30 selection:text-indigo-200 overflow-x-hidden">
      {/* Aksen Cahaya Latar */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-44 left-1/2 -translate-x-1/2 w-[720px] h-[480px] rounded-full bg-indigo-600/15 blur-[130px]" />
        <div className="absolute top-[45%] -right-40 w-[420px] h-[420px] rounded-full bg-emerald-500/10 blur-[120px]" />
      </div>

      {/* NAVBAR */}
      <header className="sticky top-0 z-40 bg-[#09090B]/80 backdrop-blur-xl border-b border-zinc-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center text-white shadow-lg shadow-indigo-600/25">
              <Aperture className="w-5 h-5" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-editorial font-bold text-xl tracking-tight text-white">Pixora</span>
              <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                Studio Pro
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-zinc-400">
            <a href="#fitur" className="hover:text-white transition">Fitur Utama</a>
            <a href="#cara-kerja" className="hover:text-white transition">Cara Kerja</a>
            <a href="#privasi" className="hover:text-white transition">Privasi</a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onOpenAuth('login')}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-200 hover:text-white hover:bg-zinc-800/80 transition cursor-pointer"
            >
              Masuk
            </button>
            <button
              onClick={() => onOpenAuth('register')}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/25 transition cursor-pointer"
            >
              <span>Ajukan Akses</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section className="relative pt-14 pb-20 sm:pt-20 sm:pb-28 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-900/90 border border-zinc-800 text-[11px] font-mono text-indigo-300 mb-6">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Studio Arsip Visual & Kalender Editorial Bersama</span>
            </div>

            <h1 className="font-editorial font-bold text-4xl sm:text-6xl tracking-tight text-white leading-[1.12]">
              Abadikan Momen.{' '}
              <span className="bg-gradient-to-r from-indigo-400 via-sky-300 to-emerald-300 bg-clip-text text-transparent">
                Susun dalam Kronologi.
              </span>
            </h1>

            <p className="mt-5 text-sm sm:text-base text-zinc-400 max-w-2xl mx-auto leading-relaxed">
              Pixora adalah ruang galeri bersama yang menggabungkan kalender visual interaktif,
              pengelompokan album pintar, dan keamanan akses berbasis persetujuan admin—dirancang
              agar setiap kenangan tetap rapi, cepat dicari, dan terjaga privasinya.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={() => onOpenAuth('register')}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] text-white text-sm font-semibold shadow-xl shadow-indigo-600/25 transition cursor-pointer"
              >
                <span>Ajukan Akses Sekarang</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onOpenAuth('login')}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-sm font-semibold transition cursor-pointer"
              >
                <span>Sudah Punya Akun? Masuk</span>
              </button>
            </div>
          </div>

          {/* PRATINJAU VISUAL STUDIO MOCKUP */}
          <div className="mt-14 sm:mt-16 rounded-3xl bg-[#101013]/90 border border-zinc-800/90 p-4 sm:p-6 shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-zinc-800/80">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                <span className="ml-2 text-[11px] font-mono text-zinc-500">pixora.studio / arsip-bersama</span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                <Lock className="w-3 h-3" /> Privat & Terverifikasi
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Mini Kalender Mockup */}
              <div className="lg:col-span-4 rounded-2xl bg-[#09090B] border border-zinc-800/80 p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-editorial font-bold text-base text-white">Desember 2026</span>
                    <span className="text-[10px] font-mono text-indigo-400">12 foto</span>
                  </div>
                  <div className="grid grid-cols-7 gap-1 text-center text-[9px] font-mono text-zinc-500 mb-2">
                    <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span>
                    <span className="text-rose-400">Sab</span><span className="text-rose-400">Min</span>
                  </div>
                  <div className="grid grid-cols-7 gap-1.5 text-[10px] font-mono">
                    {Array.from({ length: 28 }, (_, i) => {
                      const d = i + 1;
                      const active = [5, 9, 12, 18, 22].includes(d);
                      const isToday = d === 12;
                      return (
                        <div
                          key={d}
                          className={`aspect-square rounded-lg flex items-center justify-center ${
                            isToday
                              ? 'bg-indigo-600 text-white font-bold ring-2 ring-amber-400/80'
                              : active
                              ? 'bg-indigo-500/25 text-indigo-200 border border-indigo-500/30 font-semibold'
                              : 'bg-zinc-900/80 text-zinc-500'
                          }`}
                        >
                          {d}
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-400">
                  <span>Rentang Kustom</span>
                  <span className="font-mono text-zinc-300">12 Desember 2026</span>
                </div>
              </div>

              {/* Mini Galeri Cards Mockup */}
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="group rounded-2xl bg-[#09090B] border border-zinc-800/80 overflow-hidden flex flex-col">
                  <div className="relative aspect-[16/10] overflow-hidden">
                    <img
                      src="https://images.unsplash.com/photo-1588668214407-6ea9a6d8c272?auto=format&fit=crop&w=900&q=80"
                      alt="Kaldera Bromo"
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-xl bg-black/60 backdrop-blur-md text-[10px] font-semibold text-white">
                      Alam
                    </span>
                    <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-rose-500 text-white flex items-center justify-center">
                      <Heart className="w-3.5 h-3.5 fill-current" />
                    </span>
                  </div>
                  <div className="p-3.5">
                    <h3 className="font-bold text-sm text-white">Lautan Kabut Kaldera Bromo</h3>
                    <p className="text-[11px] text-zinc-400 mt-1 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-rose-400" /> Bromo, Jawa Timur • 12 Desember 2026
                    </p>
                  </div>
                </div>

                <div className="group rounded-2xl bg-[#09090B] border border-zinc-800/80 overflow-hidden flex flex-col">
                  <div className="relative aspect-[16/10] overflow-hidden">
                    <img
                      src="https://images.unsplash.com/photo-1516690561799-46d8f74f9abf?auto=format&fit=crop&w=900&q=80"
                      alt="Raja Ampat"
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-xl bg-black/60 backdrop-blur-md text-[10px] font-semibold text-white">
                      Perjalanan
                    </span>
                  </div>
                  <div className="p-3.5">
                    <h3 className="font-bold text-sm text-white">Gugusan Pulau Karst & Laguna</h3>
                    <p className="text-[11px] text-zinc-400 mt-1 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-rose-400" /> Raja Ampat, Papua Barat • 9 Desember 2026
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FITUR UTAMA */}
      <section id="fitur" className="relative py-20 px-4 sm:px-6 border-t border-zinc-800/70">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-2xl mb-12">
            <span className="text-xs font-mono uppercase tracking-widest text-indigo-400">Fitur Studio Pro</span>
            <h2 className="font-editorial font-bold text-3xl sm:text-4xl text-white mt-2">
              Dirancang khusus untuk merawat setiap cerita visual.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: Calendar,
                title: 'Kalender Editorial & Heatmap',
                desc: 'Jelajahi foto berdasarkan tanggal, rentang kustom, atau peta aktivitas tahunan. Seret kartu foto ke tanggal kalender untuk memindahkan jadwalnya.'
              },
              {
                icon: UploadCloud,
                title: 'Upload Massal & Lokasi Otomatis',
                desc: 'Unggah puluhan foto sekaligus ke cloud dengan deteksi lokasi otomatis dan koordinat langsung dari perangkatmu.'
              },
              {
                icon: Layers,
                title: 'Album Pintar & 4 Mode Tampilan',
                desc: 'Buat album baru langsung dari dropdown pencarian dan nikmati galeri dalam mode Grup Tanggal, Grid, Masonry, atau Jurnal Cerita.'
              },
              {
                icon: Sliders,
                title: 'Lightbox Studio & Filter Tone',
                desc: 'Putar slideshow otomatis, zoom 2x, ubah tone warna (Asli, Hitam Putih, Vintage, Sinematik), dan edit catatan cerita secara langsung.'
              },
              {
                icon: ShieldCheck,
                title: 'Persetujuan Admin Ketat',
                desc: 'Tidak semua orang bisa masuk. Pendaftar baru otomatis masuk ruang tunggu sampai disetujui langsung melalui Panel Admin.'
              },
              {
                icon: Sparkles,
                title: 'Tema Gelap/Terang & Aksen Warna',
                desc: 'Sesuaikan suasana galeri dengan mode terang atau gelap serta 4 pilihan aksen warna studio sesuai selera.'
              }
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-3xl bg-[#101013]/90 border border-zinc-800/90 p-6 hover:border-indigo-500/40 transition"
              >
                <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 border border-indigo-500/25 text-indigo-400 flex items-center justify-center mb-4">
                  <item.icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-base text-white">{item.title}</h3>
                <p className="text-xs sm:text-sm text-zinc-400 mt-2 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CARA KERJA */}
      <section id="cara-kerja" className="relative py-20 px-4 sm:px-6 border-t border-zinc-800/70 bg-[#0D0D10]">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-xl mx-auto mb-12">
            <span className="text-xs font-mono uppercase tracking-widest text-indigo-400">Alur Akses Privat</span>
            <h2 className="font-editorial font-bold text-3xl sm:text-4xl text-white mt-2">
              3 Langkah Bergabung ke Pixora
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: '01',
                title: 'Daftar Akun',
                desc: 'Isi nama lengkap, email, dan password melalui tombol Ajukan Akses.'
              },
              {
                step: '02',
                title: 'Verifikasi Admin',
                desc: 'Akunmu masuk ruang tunggu sementara Admin meninjau dan menyetujui permintaanmu.'
              },
              {
                step: '03',
                title: 'Mulai Berbagi Momen',
                desc: 'Begitu disetujui, kamu langsung bebas melihat, mengunggah, dan menyusun album bersama.'
              }
            ].map((s) => (
              <div key={s.step} className="rounded-3xl bg-[#101013] border border-zinc-800 p-6">
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
                  LANGKAH {s.step}
                </span>
                <h3 className="font-bold text-lg text-white mt-4">{s.title}</h3>
                <p className="text-xs sm:text-sm text-zinc-400 mt-2 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PRIVASI & CTA BAWAH */}
      <section id="privasi" className="relative py-20 px-4 sm:px-6 border-t border-zinc-800/70">
        <div className="max-w-4xl mx-auto rounded-3xl bg-gradient-to-br from-indigo-600/20 via-[#101013] to-emerald-600/10 border border-indigo-500/30 p-8 sm:p-12 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 text-xs font-semibold mb-4">
            <CheckCircle2 className="w-3.5 h-3.5" /> Keamanan Tingkat Database (RLS)
          </div>
          <h2 className="font-editorial font-bold text-3xl sm:text-4xl text-white">
            Siap Menyimpan Kenangan Bersama?
          </h2>
          <p className="text-xs sm:text-sm text-zinc-300 max-w-xl mx-auto mt-3 leading-relaxed">
            Seluruh foto tersimpan aman di cloud dan hanya dapat diakses oleh anggota yang telah disetujui secara resmi oleh Admin Pixora.
          </p>
          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={() => onOpenAuth('register')}
              className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold shadow-lg shadow-indigo-600/25 transition cursor-pointer"
            >
              Daftar & Ajukan Akses
            </button>
            <button
              onClick={() => onOpenAuth('login')}
              className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-sm font-semibold transition cursor-pointer"
            >
              Masuk ke Akun
            </button>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-zinc-800/80 py-8 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500">
          <div className="flex items-center gap-2">
            <Aperture className="w-4 h-4 text-indigo-500" />
            <span className="font-editorial font-bold text-zinc-300">Pixora</span>
            <span>• Studio Arsip Visual & Kalender Editorial</span>
          </div>
          <p className="font-mono text-[11px]">© 2026 Pixora. Hak Akses Terbatas.</p>
        </div>
      </footer>
    </div>
  );
}