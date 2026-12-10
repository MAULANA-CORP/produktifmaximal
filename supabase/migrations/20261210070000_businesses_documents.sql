/*
# Bisnis & Modal + Dokumen + Zakat Pendapatan

1. businesses      — daftar bisnis/partner tempat modal ditanam.
2. business_trx    — setoran modal, penarikan modal, bagi hasil. `zakat_paid` menandai
                     pendapatan (bagi hasil) yang zakat 2,5%-nya sudah dibayar.
3. documents       — lampiran file generik per record (ref_type + ref_id), file fisik
                     disimpan di bucket storage `receipts` (punya volume persisten).
4. murabahah_payments.zakat_paid — imbal hasil yang sudah dizakati.

RLS: semua tabel milik user (`user_id = auth.uid()`), 4 policy per tabel untuk `authenticated`.
*/

CREATE TABLE IF NOT EXISTS businesses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'bisnis' CHECK (kind IN ('bisnis', 'partner', 'lainnya')),
  note text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif', 'selesai')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS business_trx (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('modal_masuk', 'modal_tarik', 'bagi_hasil')),
  amount numeric(16,2) NOT NULL CHECK (amount > 0),
  trx_date date NOT NULL,
  account_id uuid REFERENCES accounts(id) ON DELETE SET NULL,
  note text NOT NULL DEFAULT '',
  zakat_paid boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS business_trx_business_idx ON business_trx (business_id, trx_date DESC);
CREATE INDEX IF NOT EXISTS business_trx_user_kind_idx ON business_trx (user_id, kind, zakat_paid);

CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  ref_type text NOT NULL,
  ref_id uuid NOT NULL,
  storage_path text NOT NULL,
  file_name text NOT NULL DEFAULT '',
  mime text NOT NULL DEFAULT '',
  size_bytes integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS documents_ref_idx ON documents (ref_type, ref_id);

ALTER TABLE murabahah_payments ADD COLUMN IF NOT EXISTS zakat_paid boolean NOT NULL DEFAULT false;

-- RLS
ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_trx ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['businesses', 'documents'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', 'select_own_' || t, t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', 'insert_own_' || t, t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', 'update_own_' || t, t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', 'delete_own_' || t, t);
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT TO authenticated USING (auth.uid() = user_id)', 'select_own_' || t, t);
    EXECUTE format('CREATE POLICY %I ON %I FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id)', 'insert_own_' || t, t);
    EXECUTE format('CREATE POLICY %I ON %I FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)', 'update_own_' || t, t);
    EXECUTE format('CREATE POLICY %I ON %I FOR DELETE TO authenticated USING (auth.uid() = user_id)', 'delete_own_' || t, t);
  END LOOP;
END $$;

DROP POLICY IF EXISTS select_own_business_trx ON business_trx;
DROP POLICY IF EXISTS insert_own_business_trx ON business_trx;
DROP POLICY IF EXISTS update_own_business_trx ON business_trx;
DROP POLICY IF EXISTS delete_own_business_trx ON business_trx;
CREATE POLICY select_own_business_trx ON business_trx FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY insert_own_business_trx ON business_trx FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM businesses b WHERE b.id = business_id AND b.user_id = auth.uid()));
CREATE POLICY update_own_business_trx ON business_trx FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY delete_own_business_trx ON business_trx FOR DELETE TO authenticated USING (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON businesses, business_trx, documents TO authenticated;
