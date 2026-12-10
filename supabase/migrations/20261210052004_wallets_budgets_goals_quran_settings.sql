/*
# Wallet transfers, budgets, goals, quran logs, user settings

1. Modified Tables
- `transactions`: new nullable column `transfer_group` (uuid). Two rows (keluar from source wallet, masuk to target wallet) share one transfer_group. Rows with a transfer_group are excluded from income/expense reports in the app.
- `accounts`: new column `archived` (bool, default false) so a wallet can be hidden without deleting its history.

2. New Tables
- `budgets`: monthly spending limit per expense category. `category` (unique per user), `monthly_limit`.
- `goals`: personal or savings goals. `title`, `kind` (pribadi/tabungan), `target_amount` (nullable, for savings), `saved_amount`, `deadline`, `done`, `note`.
- `quran_logs`: daily Quran reading. `log_date`, `pages`, `note` (surah/ayat).
- `user_settings`: one row per user. `city` and `country` for prayer times, `gold_price_per_gram` for zakat nisab, `zakat_haul_start` date.

3. Security
- All new tables: `user_id uuid NOT NULL DEFAULT auth.uid()`, RLS enabled, 4 owner-only policies for `authenticated`.
- `user_settings` uses user_id as primary key (one row per user).
- Grants: SELECT, INSERT, UPDATE, DELETE to `authenticated` only.
*/

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'transactions' AND column_name = 'transfer_group') THEN
    ALTER TABLE transactions ADD COLUMN transfer_group uuid;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'accounts' AND column_name = 'archived') THEN
    ALTER TABLE accounts ADD COLUMN archived boolean NOT NULL DEFAULT false;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS transactions_transfer_group_idx ON transactions (transfer_group);

CREATE TABLE IF NOT EXISTS budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  category text NOT NULL,
  monthly_limit numeric(16,2) NOT NULL CHECK (monthly_limit > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, category)
);

CREATE TABLE IF NOT EXISTS goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  kind text NOT NULL DEFAULT 'pribadi' CHECK (kind IN ('pribadi','tabungan')),
  target_amount numeric(16,2) CHECK (target_amount IS NULL OR target_amount > 0),
  saved_amount numeric(16,2) NOT NULL DEFAULT 0 CHECK (saved_amount >= 0),
  deadline date,
  done boolean NOT NULL DEFAULT false,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS goals_user_idx ON goals (user_id);

CREATE TABLE IF NOT EXISTS quran_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  log_date date NOT NULL DEFAULT current_date,
  pages integer NOT NULL CHECK (pages > 0),
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS quran_logs_user_date_idx ON quran_logs (user_id, log_date DESC);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  city text NOT NULL DEFAULT 'Jakarta',
  country text NOT NULL DEFAULT 'Indonesia',
  gold_price_per_gram numeric(16,2) NOT NULL DEFAULT 1500000 CHECK (gold_price_per_gram > 0),
  zakat_haul_start date,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE quran_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON budgets, goals, quran_logs, user_settings TO authenticated;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['budgets','goals','quran_logs','user_settings'] LOOP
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
