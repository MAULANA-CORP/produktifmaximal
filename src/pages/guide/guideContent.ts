export type GuideBlock =
  | { type: 'steps'; title: string; items: { title: string; body: string }[] }
  | { type: 'timeline'; title: string; items: { time: string; title: string; body: string }[] }
  | { type: 'checklist'; id: string; title: string; note: string; items: string[] }
  | { type: 'tips'; title: string; items: { title: string; body: string; tone?: 'do' | 'dont' }[] };

export type GuideTab = { id: string; label: string; heading: string; intro: string; blocks: GuideBlock[] };

export const guideTabs: GuideTab[] = [
  {
    id: 'mulai',
    label: 'Mulai',
    heading: 'Setup 30 menit pertama',
    intro: 'Lakukan sekali saja di awal. Setelah ini, aplikasi tinggal dipakai 5 menit pagi dan 5 menit malam.',
    blocks: [
      {
        type: 'steps',
        title: 'Urutan setup',
        items: [
          { title: 'Buat semua dompet', body: 'Di Keuangan > Dompet, buat satu dompet untuk setiap tempat uangmu: tunai, rekening bank, e-wallet. Isi saldo awal sesuai saldo hari ini, bukan perkiraan. Isi saldo GoPay dari BCA? Pakai tombol Transfer agar tidak tercatat sebagai pengeluaran.' },
          { title: 'Pasang budget 3 kategori terbesar', body: 'Di Keuangan > Budget, beri batas bulanan untuk Makan, Transport, dan Belanja dulu. Garis tipis di bar menunjukkan posisi tanggal hari ini, kalau bar sudah lewat garis berarti belanja terlalu cepat.' },
          { title: 'Atur kota sholat & harga emas', body: 'Di Ibadah, ketuk nama kota agar jadwal sholat sesuai lokasimu. Di Zakat, isi harga emas per gram supaya nisab dihitung tepat. Bisa juga ganti berat nisab (standar 85 gram) dan atur tanggal haul langsung di kalender hijriah, misal 1 Ramadan 1447 H — app mengonversinya ke tanggal masehi sendiri.' },
          { title: 'Pasang target khatam', body: 'Di menu Ibadah, kartu "Menuju khatam": tekan "Pasang target khatam" lalu isi target dalam berapa hari, app memberi tahu berapa halaman per hari. Tombol "Mulai siklus khatam dari awal" mereset hitungan ke halaman 1 kapan saja — riwayat tilawah tidak hilang.' },
          { title: 'Catat hafalan di menu Hafalan', body: 'Setiap setoran baru masuk ke menu Hafalan. Review rutin dengan tekan "Review sekarang". Hafalan yang lebih dari 7 hari tidak diulang akan diberi peringatan. Punya halaqah atau grup setoran? Isi nama grupnya, nanti bisa difilter.' },
          { title: 'Catat semua utang-piutang', body: 'Tulis siapa saja yang kamu utangi dan yang berutang padamu, lengkap dengan tanggal jatuh tempo. Yang tidak tercatat biasanya terlupa.' },
          { title: 'Sambungkan Telegram', body: 'Di Lainnya > Pengingat Telegram, ikuti 5 langkahnya. Tiap pagi kamu dapat ringkasan tugas, tagihan, klien yang harus ditagih, dan utang jatuh tempo tanpa perlu buka aplikasi.' },
          { title: 'Biasakan lampirkan bukti', body: 'Untuk transaksi penting (transfer ke klien, bayar tagihan, belanja besar), foto struk atau screenshot bukti transfer lalu lampirkan saat mencatat. Ikon klip di riwayat transaksi membuka buktinya kapan saja.' },
          { title: 'Pilih maksimal 3 habit', body: 'Di Produktivitas > Habit, pilih 3 kebiasaan paling berdampak. Contoh: sholat tepat waktu, olahraga 20 menit, catat pengeluaran. Tambah habit baru hanya setelah 3 ini konsisten 21 hari.' },
          { title: 'Kosongkan kepala ke Inbox', body: 'Tulis semua hal yang mengganjal di pikiran sebagai tugas tanpa tanggal. Jangan disortir dulu, yang penting keluar dari kepala.' },
          { title: 'Pasang di layar utama HP', body: 'Buka aplikasi di browser HP, lalu pilih "Tambahkan ke Layar Utama". Aplikasi yang satu ketukan jauhnya jauh lebih sering dibuka.' },
        ],
      },
      {
        type: 'tips',
        title: 'Prinsip dasar',
        items: [
          { title: 'Satu sumber kebenaran', body: 'Semua tugas dan semua uang masuk ke sini. Kalau masih ada catatan di kertas atau app lain, sistem ini tidak akan bisa dipercaya.' },
          { title: 'Mulai jelek, lalu rapikan', body: 'Catatan yang tidak sempurna jauh lebih berguna daripada catatan yang tidak ada. Kategori bisa dirapikan saat review mingguan.' },
        ],
      },
    ],
  },
  {
    id: 'harian',
    label: 'Rutinitas Harian',
    heading: 'Satu hari bersama Hidup Terpadu',
    intro: 'Ritme harian yang menempel ke waktu sholat, jadi mudah diingat tanpa alarm tambahan.',
    blocks: [
      {
        type: 'timeline',
        title: 'Alur harian',
        items: [
          { time: 'Setelah Subuh', title: 'Rencana pagi (5 menit)', body: 'Buka Hari Ini. Pilih 1 tugas Penting sebagai Fokus Utama, maksimal 3 tugas wajib, dan geser sisanya ke hari lain. Cek apakah ada tagihan jatuh tempo.' },
          { time: 'Pagi - Dzuhur', title: 'Kerjakan Fokus Utama', body: 'Kerjakan tugas Penting saat energi paling tinggi, sebelum membuka chat dan media sosial. Centang begitu selesai.' },
          { time: 'Setiap belanja', title: 'Catat langsung', body: 'Tekan "Catat transaksi" sebelum dompet masuk ke saku lagi. Cukup 10 detik. Menunda catat ke malam membuat 30% transaksi kecil terlupa.' },
          { time: 'Setelah Ashar', title: 'Cek progres', body: 'Lihat berapa tugas tersisa. Kalau Fokus Utama belum tersentuh, ini sinyal untuk menolak gangguan sampai Maghrib.' },
          { time: 'Setelah Isya', title: 'Tutup hari (5 menit)', body: 'Centang habit hari ini, pindahkan tugas yang tidak selesai ke besok, cocokkan saldo dompet tunai dengan saldo di aplikasi.' },
        ],
      },
      {
        type: 'checklist',
        id: 'daily',
        title: 'Checklist tutup hari',
        note: 'Centang tersimpan di perangkat ini dan reset otomatis setiap hari.',
        items: ['Semua habit hari ini sudah dicentang', 'Semua pengeluaran hari ini sudah tercatat', 'Saldo tunai di aplikasi sama dengan isi dompet', 'Tugas yang tersisa sudah dijadwalkan ulang', 'Fokus Utama besok sudah ditentukan'],
      },
    ],
  },
  {
    id: 'mingguan',
    label: 'Mingguan & Bulanan',
    heading: 'Review: kunci agar sistem tetap hidup',
    intro: 'Tanpa review, aplikasi pelan-pelan jadi tempat sampah. Jadwalkan 30 menit setiap Ahad dan 1 jam di akhir bulan.',
    blocks: [
      {
        type: 'checklist',
        id: 'weekly',
        title: 'Review mingguan (Ahad, 30 menit)',
        note: 'Centang reset otomatis setiap pekan.',
        items: [
          'Kosongkan Inbox: beri tanggal, atau hapus',
          'Lihat tugas terlambat: kerjakan, jadwalkan ulang, atau hapus',
          'Cek tabel habit 7 hari: habit mana yang bolong dan kenapa',
          'Bandingkan pengeluaran per kategori dengan pekan lalu',
          'Cek utang-piutang yang jatuh tempo pekan depan',
          'Tentukan 3 hasil terpenting untuk pekan depan, masukkan sebagai tugas Penting',
        ],
      },
      {
        type: 'checklist',
        id: 'monthly',
        title: 'Tutup buku bulanan (tanggal 1, 1 jam)',
        note: 'Centang reset otomatis setiap bulan.',
        items: [
          'Cocokkan saldo setiap dompet dengan saldo bank dan e-wallet asli',
          'Buka Laporan: cek rasio tabungan, kategori terbesar, dan tren 6 bulan',
          'Pilih 1 kategori pengeluaran terbesar untuk dihemat bulan ini',
          'Sisihkan tabungan dan sedekah di awal, bukan dari sisa',
          'Lunasi atau jadwalkan ulang utang yang sudah lewat',
          'Evaluasi habit: pertahankan, ganti, atau tambah satu',
        ],
      },
    ],
  },
  {
    id: 'keuangan',
    label: 'Strategi Keuangan',
    heading: 'Mengelola uang dengan tenang',
    intro: 'Aplikasi hanya mencatat. Yang membuat keuangan sehat adalah aturan yang kamu pegang. Ini kerangka sederhana yang bisa langsung dipakai.',
    blocks: [
      {
        type: 'steps',
        title: 'Urutan prioritas uang masuk',
        items: [
          { title: 'Kewajiban dulu', body: 'Saat gaji atau pemasukan masuk, sisihkan zakat (2,5% bila sudah mencapai nisab), cicilan, dan tagihan tetap. Ini bukan uangmu untuk dibelanjakan.' },
          { title: 'Bayar diri sendiri', body: 'Langsung pindahkan minimal 10-20% ke akun tabungan terpisah. Buat goal tabungan "Dana darurat" di menu Goals agar saldonya terlihat tumbuh.' },
          { title: 'Dana darurat', body: 'Target 3-6 kali pengeluaran bulanan. Sampai tercapai, inilah prioritas tabungan nomor satu, sebelum investasi.' },
          { title: 'Sedekah rutin', body: 'Tetapkan nominal tetap di awal bulan, catat dengan kategori Sedekah. Yang terjadwal lebih konsisten daripada yang spontan.' },
          { title: 'Sisanya untuk hidup', body: 'Setelah empat langkah di atas, sisanya bebas dipakai tanpa rasa bersalah. Pantau lewat Keluar bulan ini di Hari Ini.' },
        ],
      },
      {
        type: 'tips',
        title: 'Aturan praktis',
        items: [
          { title: 'Aturan 24 jam', body: 'Untuk belanja non-rutin di atas Rp500.000, tulis dulu sebagai tugas "Pertimbangkan beli X" untuk besok. Kalau besok masih ingin, baru beli.', tone: 'do' },
          { title: 'Utang selalu bertanggal', body: 'Setiap utang-piutang wajib punya jatuh tempo, supaya muncul di Hari Ini sebelum terlambat.', tone: 'do' },
          { title: 'Akad tertulis walau di aplikasi', body: 'Jual beli cicilan catat di Murobahah tab Murabahah: isi harga pokok, margin, dan jumlah angsuran. Bagi hasil modal catat di tab Mudharabah dengan rasio yang disepakati di awal.', tone: 'do' },
          { title: 'Pisahkan uang usaha', body: 'Kalau punya usaha, buat akun terpisah. Mencampur uang pribadi dan usaha adalah sumber bocor paling umum.', tone: 'do' },
          { title: 'Jangan tunda mencatat', body: 'Transaksi yang dicatat belakangan hampir selalu lebih kecil dari kenyataan.', tone: 'dont' },
          { title: 'Jangan pinjam untuk gaya hidup', body: 'Utang hanya untuk kebutuhan produktif atau darurat, bukan untuk konsumsi.', tone: 'dont' },
        ],
      },
    ],
  },
  {
    id: 'tips',
    label: 'Tips Optimal',
    heading: 'Cara memaksimalkan aplikasi',
    intro: 'Kebiasaan kecil yang membedakan pengguna yang terbantu dengan yang berhenti di pekan kedua.',
    blocks: [
      {
        type: 'tips',
        title: 'Produktivitas',
        items: [
          { title: 'Aturan 1-3-5', body: 'Setiap hari: 1 tugas besar (Penting), 3 tugas sedang, 5 tugas kecil. Lebih dari itu artinya kamu sedang berharap, bukan merencanakan.', tone: 'do' },
          { title: 'Tugas = kata kerja', body: 'Tulis "Telepon Pak Budi soal invoice", bukan "Pak Budi". Tugas yang jelas langkahnya lebih cepat dimulai.', tone: 'do' },
          { title: 'Pecah yang besar', body: 'Kalau sebuah tugas butuh lebih dari 2 jam, pecah jadi beberapa tugas kecil yang bisa selesai dalam sekali duduk.', tone: 'do' },
          { title: 'Jangan semua jadi Penting', body: 'Kalau semuanya Penting, tidak ada yang penting. Batasi maksimal 1-2 tugas Penting per hari.', tone: 'dont' },
        ],
      },
      {
        type: 'tips',
        title: 'Habit',
        items: [
          { title: 'Tempelkan ke kebiasaan lama', body: '"Setelah sholat Subuh, saya baca Quran 1 halaman." Habit baru yang menempel ke rutinitas lama jauh lebih awet.', tone: 'do' },
          { title: 'Jangan putus dua kali', body: 'Bolong sehari itu wajar. Bolong dua hari berturut-turut adalah awal kebiasaan baru yang buruk. Jaga streak.', tone: 'do' },
          { title: 'Mulai terlalu kecil', body: 'Olahraga 5 menit yang konsisten mengalahkan olahraga 1 jam yang cuma sepekan.', tone: 'do' },
          { title: 'Jangan tambah habit terlalu cepat', body: 'Habit baru hanya setelah yang lama konsisten minimal 21 hari.', tone: 'dont' },
        ],
      },
      {
        type: 'tips',
        title: 'Menghubungkan waktu dan uang',
        items: [
          { title: 'Jadikan catat keuangan sebuah habit', body: 'Tambahkan habit "Catat semua pengeluaran". Streak-nya adalah ukuran seberapa akurat data keuanganmu.', tone: 'do' },
          { title: 'Tagihan jadi tugas', body: 'Untuk tagihan rutin (listrik, internet, cicilan), buat tugas bertanggal agar muncul di Hari Ini tepat waktu.', tone: 'do' },
          { title: 'Review kalender tiap akhir pekan', body: 'Buka menu Kalender sekali seminggu. Lihat tagihan dan klien yang jatuh tempo pekan depan, lalu pastikan saldo dompet cukup.', tone: 'do' },
          { title: 'Target keuangan sebagai tugas Penting', body: 'Mau menabung untuk sesuatu? Pecah target jadi setoran pekanan dan jadikan tugas Penting setiap gajian.', tone: 'do' },
        ],
      },
    ],
  },
];
