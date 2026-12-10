/*
# Tanggal haul hijriah + posisi awal siklus khatam

1. Modified Tables
- `user_settings`
  - `zakat_haul_hijri` (text, nullable): tanggal mulai haul dalam kalender hijriah, format "YYYY-MM-DD"
    contoh "1447-09-01" = 1 Ramadan 1447 H. Kolom `zakat_haul_start` (masehi) tetap ada sebagai
    hasil konversi untuk perhitungan cepat.
  - `tilawah_start_page` (int, default 1): halaman mushaf tempat siklus khatam sekarang dimulai,
    untuk yang sudah terlanjur membaca (misal mulai dari halaman 250).

2. Security
- Tidak ada perubahan policy; kolom baru pada tabel yang sudah dilindungi RLS owner-only.
*/

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_settings' AND column_name = 'zakat_haul_hijri') THEN
    ALTER TABLE user_settings ADD COLUMN zakat_haul_hijri text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_settings' AND column_name = 'tilawah_start_page') THEN
    ALTER TABLE user_settings ADD COLUMN tilawah_start_page int NOT NULL DEFAULT 1 CHECK (tilawah_start_page BETWEEN 1 AND 604);
  END IF;
END $$;
