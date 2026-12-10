# Project memory

## Product intent & audience

- Pengguna (Bahasa Indonesia, gaya santai "broo") ingin satu aplikasi harian gabungan: **Hidup Produktif** (tasks, habits, sprint, goals, weekly review, inbox, catatan quran, jadwal sholat, reminder Telegram, kalender, laporan) + **Keuangan Pribadi** (dompet/kas + alokasi otomatis, transaksi templates, investasi + dividen, utang-piutang, murobahah, zakat, unggah bukti, laporan, import, reminder).
- Sumber: repo GitHub `rizkyzaneva-sukses/hidup-produktif` dan `rizkyzaneva-sukses/keuangan-pribadi`.
- Nama app: **Hidup Terpadu**. Tujuan: kurangi context-switching; satu app powerful untuk keseharian.
- Pengguna menuntut **semua fitur dituntaskan dulu** sebelum testing — jangan menyajikan app "setengah jadi".
- Rencana hosting jangka panjang: **server sendiri via Easypanel** dengan Postgres; app harus portabel (data utama di Supabase dulu, migrasi ke self-host nanti).
- Pengguna peduli akurasi syariah: haul wajib dihitung pakai kalender hijriah, bukan ±354 hari.

## Brand personality & voice

- Bahasa Indonesia santai tapi jelas; poin bernomor dan bold untuk langkah teknis; panggilan "bro" cocok dengan gaya pengguna.

## Visual design & UX direction

- Palet: **hitam, putih, dan emas hangat**.
- Sidebar dikelompokkan; drawer "Menu" di mobile.
- Komponen input uang bersama: ketik `1000000` → tampil `1.000.000` + keterangan ("1 juta"); berlaku di semua kolom uang.
- Label utang-piutang: **"Utang" dan "Piutang"**.
- Hari Ini (dashboard gabungan): fokus utama, tugas hari ini, habit, saldo dompet, pengeluaran bulan ini, utang-piutang jatuh tempo 7 hari, ringkasan langganan, kartu portofolio, tombol catat cepat.
- Keuangan: Dompet (CRUD + arsip, transfer + biaya admin non-pengeluaran, riwayat dengan saldo berjalan), ringkasan bulanan, kategori, budget, riwayat, tab Utang/Piutang (lunas → pilih dompet).
- Investasi: saham/reksadana/emas/crypto, beli/jual + fee, harga rata-rata otomatis, ringkasan untung-rugi, update harga via pensil.
- Langganan: dua tab — **Saya bayar** dan **Saya jual ke klien** (lunas → pemasukan kategori Usaha + dompet penerima); bisa diedit & dijeda.
- Fitur lain: Goals (target + setor), Zakat (nisab dari harga emas manual), Ibadah (sholat per kota, metode Kemenag, via server function; catatan tilawah), Laporan gabungan.
- Panduan: 5 sub-tab; checklist reset otomatis; diperbarui tiap menu berubah. Onboarding: dompet → kota sholat → harga emas.
- Pengingat Telegram: menu 5 langkah connect bot @BotFather, ringkasan harian, tombol kirim tes, token privat per akun, reminders jalan di database. Unggah bukti transaksi: foto/PDF ≤5 MB, foto dikompres, ikon paperclip, hapus transaksi = hapus bukti.
- **Kalender (selesai)**: kalender bulanan di menu Lainnya — tugas, tagihan langganan, klien ditagih, utang-piutang jatuh tempo, deadline goal. Filter Semua/Keuangan/Tugas, ringkasan uang masuk/keluar terjadwal, hari ini = cincin emas, tap tanggal bertitik → agenda harian.
- **Murobahah (selesai)**: tab **Murabahah** (cicilan, selalu bayar mundur; peran jual/beli; auto hitung total & angsuran; catat angsuran ke dompet; progress bar) dan **Mudharabah** (pemodal/pelaku usaha; rasio bagi hasil; catat setoran hasil; statistik modal). Akad bisa diedit, selesai, diaktifkan ulang, dihapus.
- **Zakat/Haul (diperbarui)**: tombol "Harga emas & haul" pakai **dropdown kalender hijriah** (tanggal, bulan Muharam–Dzulhijjah, tahun H); app tampilkan konversi masehi otomatis dan haul +1 tahun hijriah; hasil tampil "Haul jatuh pada 1 Ramadan 1448 H" — frasa "±354 hari" dihapus dari UI.
- **Ibadah/Khatam (diperbarui)**: kartu "Menuju khatam" punya tombol **"Atur posisi mulai siklus"** (isi halaman mushaw saat ini + target hari); progres dihitung dari situ sampai 604, ada keterangan "siklus ini mulai dari halaman X"; selesai khatam → tombol mulai lagi dari halaman 1.

## Decisions, constraints & rationale

- Satu app baru (Next.js + Supabase), bukan menempel kode lama; data lama diimpor.
- Fase 1–3 selesai (fondasi, Hari Ini, Panduan, Investasi, Langganan, budget, goals, zakat, ibadah, laporan, dompet penuh, format uang, Telegram reminders, bukti transaksi, kalender, murobahah, haul hijriah, khatam posisi mulai).
- Fitur lama tidak boleh dianggap "belum prioritas" tanpa konfirmasi — pengguna pernah memprotes.
- Konversi hijriah memakai kalender Umm al-Qura dari sistem (beda ±1 hari dengan rukyat hilul Indonesia); dianggap cukup akurat untuk haul — sudah dijelaskan ke pengguna.
- Bug diperbaiki: Investasi & Langganan macet "Memuat..."; tanggal langganan mundur satu hari (timezone); error build MurabahahPage/CalendarPage (cache build lama, bukan kode).
- Export ZIP hanya di Bolt desktop; online gunakan Publish. Data Supabase tidak ikut ZIP; self-host butuh Node.js + `.env` (jangan dibagikan).
- Hosting: pakai template backend lengkap Easypanel (database, auth, storage, server functions) — bukan Postgres + PostgREST mandiri — agar login, storage bukti, sholat, dan Telegram reminders jalan tanpa perubahan kode.
- Murobahah: bisnis pengguna = jual barang cicilan; Murabahah selalu bayar mundur. Kalender: keuangan + tugas saja, bukan Google Calendar.
- Fungsi kirim-tes Telegram dianggap disengaja dan sudah dijelaskan ke pengguna.
- Instruksi global di `.bolt/prompt` berlaku bila ada (saat ini kosong).

## Open questions & assumptions

- **Testing menyeluruh oleh pengguna belum pernah dilakukan**; perlu uji tombol "Kirim tes sekarang" (Telegram) dan dropdown haul hijriah.
- Kalender belum menampilkan tanggal Hijriah — ditawarkan, menunggu jawaban pengguna.
- Sisa pekerjaan: **import data lama** dan **Template transaksi** — menunggu aba-aba pengguna.
- Data lama dua app masih perlu diekspor/diimpor; format & volume belum diketahui.
- Kedalaman konten Panduan belum dikonfirmasi.
- Kategori "Usaha" cukup untuk pemasukan langganan klien, atau perlu entitas klien terpisah — belum dikonfirmasi.
- Faktur/tagihan formal untuk langganan klien vs cukup kartu pengingat — belum dikonfirmasi.