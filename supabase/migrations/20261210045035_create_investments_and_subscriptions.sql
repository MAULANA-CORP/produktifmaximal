/*
# Investments and subscriptions tables

1. New Tables
- `investments`: one row per investment instrument (saham, reksadana, emas, crypto, deposito...). `name`, `kind`, `unit_label` (lots/gram/unit), `units` (quantity), `cost_per_unit` (avg buy price), `current_price` (latest price, manually updated), `account_id` (optional link to an account).
- `investment_trx`: buy/sell transactions. `investment_id`, `kind` (beli/jual), `units`, `price_per_unit`, `trx_date`, `fee`.
- `subscriptions_paid`: subscriptions the user pays (Netflix, internet, iCloud...). `name`, `vendor`, `amount`, `cycle` (bulanan/3 bulanan/6 bulanan/tahunan), `next_due` (date), `active`, `note`.
- `subscriptions_client`: services the user SELLS to companies/clients. `client_name`, `service`, `amount`, `cycle` (bulanan/3 bulanan/tahunan), `start_date`, `next_billing` (date), `active`, `note`. Renewal amounts computed in app: next_billing + cycle months.

2. Security
- All tables: `user_id uuid NOT NULL DEFAULT auth.uid()`, RLS enabled, 4 owner-only policies for `authenticated`.
- `investment_trx` insert/update checks the parent investment belongs to the same user.
- Grants: SELECT, INSERT, UPDATE, DELETE to `authenticated` only.

3. Notes
1. Unrealized P/L = (current_price - cost_per_unit) * units, computed in the app.
2. Realized P/L from jual rows = (price - avg cost) * units - fee, computed in the app.
3. Cycle stored as text to keep dates human-readable; month arithmetic is done in the app.
*/

CREATE TABLE IF NOT EXISTS investments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'saham' CHECK (kind IN ('saham','reksadana','emas','crypto','deposito','obligasi','lainnya')),
  unit_label text NOT NULL DEFAULT 'lot',
  units numeric(20,6) NOT NULL DEFAULT 0 CHECK (units >= 0),
  cost_per_unit numeric(20,6) NOT NULL DEFAULT 0 CHECK (cost_per_unit >= 0),
  current_price numeric(20,6) NOT NULL DEFAULT 0 CHECK (current_price >= 0),
  account_id uuid REFERENCES accounts(id) ON DELETE SET NULL,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS investments_user_idx ON investments (user_id);

CREATE TABLE IF NOT EXISTS investment_trx (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  investment_id uuid NOT NULL REFERENCES investments(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('beli','jual')),
  units numeric(20,6) NOT NULL CHECK (units > 0),
  price_per_unit numeric(20,6) NOT NULL CHECK (price_per_unit >= 0),
  fee numeric(20,2) NOT NULL DEFAULT 0 CHECK (fee >= 0),
  trx_date date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS investment_trx_user_date_idx ON investment_trx (user_id, trx_date DESC);

CREATE TABLE IF NOT EXISTS subscriptions_paid (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  vendor text NOT NULL DEFAULT '',
  amount numeric(16,2) NOT NULL CHECK (amount > 0),
  cycle text NOT NULL CHECK (cycle IN ('bulanan','3 bulanan','6 bulanan','tahunan')),
  next_due date,
  active boolean NOT NULL DEFAULT true,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS subs_paid_user_idx ON subscriptions_paid (user_id, next_due);

CREATE TABLE IF NOT EXISTS subscriptions_client (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  client_name text NOT NULL,
  service text NOT NULL DEFAULT '',
  amount numeric(16,2) NOT NULL CHECK (amount > 0),
  cycle text NOT NULL CHECK (cycle IN ('bulanan','3 bulanan','tahunan')),
  start_date date NOT NULL DEFAULT current_date,
  next_billing date NOT NULL DEFAULT current_date,
  active boolean NOT NULL DEFAULT true,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS subs_client_user_idx ON subscriptions_client (user_id, next_billing);

ALTER TABLE investments ENABLE ROW LEVEL SECURITY;
ALTER TABLE investment_trx ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions_paid ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions_client ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON investments, investment_trx, subscriptions_paid, subscriptions_client TO authenticated;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['investments','subscriptions_paid','subscriptions_client'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "select_own_%1$s" ON %1$I', t);
    EXECUTE format('CREATE POLICY "select_own_%1$s" ON %1$I FOR SELECT TO authenticated USING (auth.uid() = user_id)', t);
    EXECUTE format('DROP POLICY IF EXISTS "insert_own_%1$s" ON %1$I', t);
    EXECUTE format('CREATE POLICY "insert_own_%1$s" ON %1$I FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id)', t);
    EXECUTE format('DROP POLICY IF EXISTS "update_own_%1$s" ON %1$I', t);
    EXECUTE format('CREATE POLICY "update_own_%1$s" ON %1$I FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)', t);
    EXECUTE format('DROP POLICY IF EXISTS "delete_own_%1$s" ON %1$I', t);
    EXECUTE format('CREATE POLICY "delete_own_%1$s" ON %1$I FOR DELETE TO authenticated USING (auth.uid() = user_id)', t);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "select_own_investment_trx" ON investment_trx;
CREATE POLICY "select_own_investment_trx" ON investment_trx FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_investment_trx" ON investment_trx;
CREATE POLICY "insert_own_investment_trx" ON investment_trx FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM investments i WHERE i.id = investment_id AND i.user_id = auth.uid()));
DROP POLICY IF EXISTS "update_own_investment_trx" ON investment_trx;
CREATE POLICY "update_own_investment_trx" ON investment_trx FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM investments i WHERE i.id = investment_id AND i.user_id = auth.uid()));
DROP POLICY IF EXISTS "delete_own_investment_trx" ON investment_trx;
CREATE POLICY "delete_own_investment_trx" ON investment_trx FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
