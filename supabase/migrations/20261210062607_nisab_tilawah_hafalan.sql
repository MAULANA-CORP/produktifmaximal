/*
# Nisab fleksibel, siklus tilawah, dan hafalan

1. Modified Tables
- `user_settings`
  - `nisab_grams` (numeric, default 85): berat emas untuk nisab zakat maal, bisa diubah.
  - `tilawah_base_pages` (int, default 0): halaman yang sudah "dipakai" siklus khatam sebelumnya,
    sehingga tombol "khatam lagi / mulai dari awal" bisa direset kapan saja.
  - `tilawah_target_days` (int, nullable): target khatam dalam berapa hari; dipakai untuk hitung
    halaman per hari yang dibutuhkan.

2. New Tables
- `hafalan_items`: daftar hafalan (bisa banyak, bisa dikelompokkan per halaqah/grup).
  - `user_id` (uuid, owner, default auth.uid())
  - `surah` (text): nama surah
  - `ayat_from` / `ayat_to` (int): rentang ayat
  - `group_name` (text, default ''): nama grup/halaqah, boleh kosong
  - `status` (text): 'baru' (sedang menyhafal) | 'murojaah' (perlu diulang) | 'kuat' (sudah stabil)
  - `review_count` (int): berapa kali sudah di-review
  - `last_review` (date, nullable): terakhir kali di-review
  - `target_date` (date, nullable): target tuntas
  - `note` (text)

3. Security
- RLS enabled pada `hafalan_items`, 4 policy owner-only `TO authenticated`.
- GRANT SELECT/INSERT/UPDATE/DELETE hanya ke `authenticated`.
- Index pada (user_id, status).
*/

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_settings' AND column_name = 'nisab_grams') THEN
    ALTER TABLE user_settings ADD COLUMN nisab_grams numeric(6,2) NOT NULL DEFAULT 85;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_settings' AND column_name = 'tilawah_base_pages') THEN
    ALTER TABLE user_settings ADD COLUMN tilawah_base_pages int NOT NULL DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_settings' AND column_name = 'tilawah_target_days') THEN
    ALTER TABLE user_settings ADD COLUMN tilawah_target_days int;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS hafalan_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  surah text NOT NULL,
  ayat_from int NOT NULL DEFAULT 1 CHECK (ayat_from >= 1),
  ayat_to int NOT NULL DEFAULT 1 CHECK (ayat_to >= ayat_from),
  group_name text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'baru' CHECK (status IN ('baru','murojaah','kuat')),
  review_count int NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  last_review date,
  target_date date,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS hafalan_items_user_idx ON hafalan_items (user_id, status);

ALTER TABLE hafalan_items ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON hafalan_items TO authenticated;

DROP POLICY IF EXISTS "select_own_hafalan_items" ON hafalan_items;
CREATE POLICY "select_own_hafalan_items" ON hafalan_items FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_hafalan_items" ON hafalan_items;
CREATE POLICY "insert_own_hafalan_items" ON hafalan_items FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_hafalan_items" ON hafalan_items;
CREATE POLICY "update_own_hafalan_items" ON hafalan_items FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_hafalan_items" ON hafalan_items;
CREATE POLICY "delete_own_hafalan_items" ON hafalan_items FOR DELETE TO authenticated USING (auth.uid() = user_id);
