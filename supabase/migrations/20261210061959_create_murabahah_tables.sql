/*
# Murobahah: kontrak murabahah & mudharabah + angsuran

Mencatat dua jenis akad, dari dua sisi peran:

1. MURABAHAH (jual beli bayar mundur / cicilan):
- Peran "penjual": saya beli barang, saya jual ke pembeli dengan harga pokok + margin,
  pembayar mencicil. Setiap angsuran yang diterima bisa dicatat ke dompet (pemasukan).
- Peran "pembeli": saya beli barang secara cicilan dari penjual. Setiap angsuran yang
  dibayar bisa dicatat ke dompet (pengeluaran).

2. MUDHARABAH (bagi hasil):
- Peran "pemilik modal" (shahibul maal): saya memberi modal ke pelaksana usaha.
- Peran "pelaksana" (mudharib): saya menjalankan usaha dengan modal orang lain.
- Tidak ada angsuran; ada penyetoran bagi hasil sesuai rasio. Setoran bisa dicatat ke dompet.

1. New Tables
- `murabahah_contracts`
  - `user_id` (uuid, owner, default auth.uid())
  - `kind` (text): 'murabahah' | 'mudharabah'
  - `role` (text): 'penjual' | 'pembeli' untuk murabahah; 'pemilik_modal' | 'mudharib' untuk mudharabah
  - `counterparty` (text): nama lawan transaksi (pembeli / penjual / pelaksana / pemberi modal)
  - `item` (text): deskripsi barang atau usaha
  - `cost` (numeric): harga pokok / modal yang diberikan atau diterima
  - `margin` (numeric): keuntungan (murabahah) atau estimasi bagi hasil (mudharabah, boleh 0)
  - `total` (numeric): total tagihan (cost + margin untuk murabahah; = cost untuk mudharabah)
  - `ratio_percent` (numeric): bagian saya dalam bagi hasil, hanya mudharabah (0-100)
  - `installments` (int): jumlah angsuran, 0 kalau tidak dicicil (mudharabah = 0)
  - `start_date` (date): tanggal akad
  - `status` (text): 'aktif' | 'selesai'
  - `note` (text)
- `murabahah_payments`
  - `user_id`, `contract_id` (FK ke contracts, cascade)
  - `payment_no` (int): angsuran ke- (0 untuk bagi hasil)
  - `amount` (numeric > 0)
  - `profit` (numeric >= 0, default 0): porsi bagi hasil saya, hanya mudharabah
  - `pay_date` (date)
  - `account_id` (uuid nullable): dompet tujuan/sumber, boleh tidak dicatat ke dompet
  - `note` (text)

2. Security
- RLS enabled pada kedua tabel, 4 policy owner-only `TO authenticated` per tabel.
- GRANT SELECT/INSERT/UPDATE/DELETE hanya ke `authenticated`.
- Index pada (user_id, status) dan (contract_id).

3. Notes
- Menghapus kontrak ikut menghapus angsurannya (ON DELETE CASCADE).
- Angsuran tidak otomatis membuat transaksi dompet; aplikasi yang menentukan (opsional).
*/

CREATE TABLE IF NOT EXISTS murabahah_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('murabahah','mudharabah')),
  role text NOT NULL CHECK (role IN ('penjual','pembeli','pemilik_modal','mudharib')),
  counterparty text NOT NULL,
  item text NOT NULL DEFAULT '',
  cost numeric(16,2) NOT NULL CHECK (cost >= 0),
  margin numeric(16,2) NOT NULL DEFAULT 0 CHECK (margin >= 0),
  total numeric(16,2) NOT NULL CHECK (total >= 0),
  ratio_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK (ratio_percent BETWEEN 0 AND 100),
  installments int NOT NULL DEFAULT 0 CHECK (installments BETWEEN 0 AND 120),
  start_date date NOT NULL DEFAULT current_date,
  status text NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif','selesai')),
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT murabahah_role_kind CHECK (
    (kind = 'murabahah' AND role IN ('penjual','pembeli'))
    OR (kind = 'mudharabah' AND role IN ('pemilik_modal','mudharib'))
  )
);

CREATE TABLE IF NOT EXISTS murabahah_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  contract_id uuid NOT NULL REFERENCES murabahah_contracts(id) ON DELETE CASCADE,
  payment_no int NOT NULL DEFAULT 0 CHECK (payment_no >= 0),
  amount numeric(16,2) NOT NULL CHECK (amount > 0),
  profit numeric(16,2) NOT NULL DEFAULT 0 CHECK (profit >= 0),
  pay_date date NOT NULL DEFAULT current_date,
  account_id uuid REFERENCES accounts(id) ON DELETE SET NULL,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS murabahah_contracts_user_idx ON murabahah_contracts (user_id, status);
CREATE INDEX IF NOT EXISTS murabahah_payments_contract_idx ON murabahah_payments (contract_id, payment_no);

ALTER TABLE murabahah_contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE murabahah_payments ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON murabahah_contracts, murabahah_payments TO authenticated;

DROP POLICY IF EXISTS "select_own_murabahah_contracts" ON murabahah_contracts;
CREATE POLICY "select_own_murabahah_contracts" ON murabahah_contracts FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_murabahah_contracts" ON murabahah_contracts;
CREATE POLICY "insert_own_murabahah_contracts" ON murabahah_contracts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_murabahah_contracts" ON murabahah_contracts;
CREATE POLICY "update_own_murabahah_contracts" ON murabahah_contracts FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_murabahah_contracts" ON murabahah_contracts;
CREATE POLICY "delete_own_murabahah_contracts" ON murabahah_contracts FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select_own_murabahah_payments" ON murabahah_payments;
CREATE POLICY "select_own_murabahah_payments" ON murabahah_payments FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_murabahah_payments" ON murabahah_payments;
CREATE POLICY "insert_own_murabahah_payments" ON murabahah_payments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_murabahah_payments" ON murabahah_payments;
CREATE POLICY "update_own_murabahah_payments" ON murabahah_payments FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_murabahah_payments" ON murabahah_payments;
CREATE POLICY "delete_own_murabahah_payments" ON murabahah_payments FOR DELETE TO authenticated USING (auth.uid() = user_id);
