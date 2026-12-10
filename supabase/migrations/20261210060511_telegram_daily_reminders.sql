/*
# Telegram daily reminders

Sends each user a daily summary to their own Telegram bot, fully inside Postgres
(pg_cron + pg_net), so it keeps working on a self-hosted Supabase without extra servers.

1. New Tables
- `telegram_settings` (one row per user)
  - `user_id` (uuid, PK, defaults to the signed-in user)
  - `bot_token` (text): token of the user's own bot from @BotFather
  - `chat_id` (text): the user's Telegram chat id
  - `enabled` (bool, default false)
  - `reminder_hour` (int 0-23, WIB, default 6)
  - `last_sent_on` (date): prevents double sends on the same day
  - `updated_at` (timestamptz)

2. New Functions
- `tg_esc(text)`: escapes text for Telegram HTML.
- `tg_rp(numeric)`: formats a number as 1.000.000.
- `build_reminder_text(uuid, date)`: composes the summary (overdue/today tasks, bills due in 3 days,
  client invoices due in 3 days, utang/piutang due in 3 days, over-budget categories). Internal only.
- `send_daily_reminders()`: called hourly by pg_cron; sends to users whose `reminder_hour` matches the
  current hour in Asia/Jakarta and who have not been sent today. Internal only.
- `send_telegram_now()`: lets a signed-in user trigger their own summary immediately (test button).

3. Security
- RLS enabled on `telegram_settings`, 4 owner-only policies for `authenticated`.
- Internal functions: EXECUTE revoked from PUBLIC, anon and authenticated.
- `send_telegram_now` only acts on `auth.uid()`; granted to authenticated only.

4. Schedule
- pg_cron job `telegram-daily-reminders` runs at minute 0 of every hour.
*/

CREATE EXTENSION IF NOT EXISTS pg_net;
CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE TABLE IF NOT EXISTS telegram_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  bot_token text NOT NULL DEFAULT '',
  chat_id text NOT NULL DEFAULT '',
  enabled boolean NOT NULL DEFAULT false,
  reminder_hour int NOT NULL DEFAULT 6 CHECK (reminder_hour BETWEEN 0 AND 23),
  last_sent_on date,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE telegram_settings ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON telegram_settings TO authenticated;

DROP POLICY IF EXISTS "select_own_telegram_settings" ON telegram_settings;
CREATE POLICY "select_own_telegram_settings" ON telegram_settings FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_telegram_settings" ON telegram_settings;
CREATE POLICY "insert_own_telegram_settings" ON telegram_settings FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_telegram_settings" ON telegram_settings;
CREATE POLICY "update_own_telegram_settings" ON telegram_settings FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_telegram_settings" ON telegram_settings;
CREATE POLICY "delete_own_telegram_settings" ON telegram_settings FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.tg_esc(t text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT replace(replace(replace(coalesce(t, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;');
$$;

CREATE OR REPLACE FUNCTION public.tg_rp(n numeric) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT 'Rp ' || replace(to_char(round(coalesce(n, 0)), 'FM999,999,999,999,990'), ',', '.');
$$;

CREATE OR REPLACE FUNCTION public.build_reminder_text(uid uuid, d date) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  msg text := '<b>Hidup Terpadu - ' || to_char(d, 'DD/MM/YYYY') || '</b>' || chr(10);
  sec text;
  r record;
BEGIN
  sec := '';
  FOR r IN SELECT title, due_date FROM public.tasks
           WHERE user_id = uid AND NOT done AND due_date IS NOT NULL AND due_date <= d
           ORDER BY due_date, priority LIMIT 10 LOOP
    sec := sec || '- ' || public.tg_esc(r.title) || CASE WHEN r.due_date < d THEN ' (telat)' ELSE '' END || chr(10);
  END LOOP;
  IF sec <> '' THEN msg := msg || chr(10) || '<b>Tugas hari ini</b>' || chr(10) || sec; END IF;

  sec := '';
  FOR r IN SELECT name, amount, next_due FROM public.subscriptions_paid
           WHERE user_id = uid AND active AND next_due IS NOT NULL AND next_due <= d + 3
           ORDER BY next_due LOOP
    sec := sec || '- ' || public.tg_esc(r.name) || ' ' || public.tg_rp(r.amount) || ' (' || to_char(r.next_due, 'DD/MM') || ')' || chr(10);
  END LOOP;
  IF sec <> '' THEN msg := msg || chr(10) || '<b>Tagihan yang harus dibayar</b>' || chr(10) || sec; END IF;

  sec := '';
  FOR r IN SELECT client_name, amount, next_billing FROM public.subscriptions_client
           WHERE user_id = uid AND active AND next_billing <= d + 3
           ORDER BY next_billing LOOP
    sec := sec || '- ' || public.tg_esc(r.client_name) || ' ' || public.tg_rp(r.amount) || ' (' || to_char(r.next_billing, 'DD/MM') || ')' || chr(10);
  END LOOP;
  IF sec <> '' THEN msg := msg || chr(10) || '<b>Tagih klien</b>' || chr(10) || sec; END IF;

  sec := '';
  FOR r IN SELECT person, direction, amount, due_date FROM public.debts
           WHERE user_id = uid AND NOT settled AND due_date IS NOT NULL AND due_date <= d + 3
           ORDER BY due_date LOOP
    sec := sec || '- ' || CASE WHEN r.direction = 'utang' THEN 'Bayar ke ' ELSE 'Tagih ' END
           || public.tg_esc(r.person) || ' ' || public.tg_rp(r.amount) || ' (' || to_char(r.due_date, 'DD/MM') || ')' || chr(10);
  END LOOP;
  IF sec <> '' THEN msg := msg || chr(10) || '<b>Utang & Piutang</b>' || chr(10) || sec; END IF;

  sec := '';
  FOR r IN SELECT b.category, b.monthly_limit, coalesce(sum(t.amount), 0) AS spent
           FROM public.budgets b
           LEFT JOIN public.transactions t ON t.user_id = uid AND t.kind = 'keluar' AND t.transfer_group IS NULL
             AND t.category = b.category AND t.trx_date >= date_trunc('month', d)::date AND t.trx_date <= d
           WHERE b.user_id = uid
           GROUP BY b.category, b.monthly_limit
           HAVING coalesce(sum(t.amount), 0) > b.monthly_limit LOOP
    sec := sec || '- ' || public.tg_esc(r.category) || ' lewat ' || public.tg_rp(r.spent - r.monthly_limit) || chr(10);
  END LOOP;
  IF sec <> '' THEN msg := msg || chr(10) || '<b>Budget jebol</b>' || chr(10) || sec; END IF;

  IF msg NOT LIKE '%<b>%<b>%' THEN
    msg := msg || chr(10) || 'Aman bro, tidak ada yang mendesak hari ini. Fokus ke prioritas utama.';
  END IF;
  RETURN msg;
END $$;

CREATE OR REPLACE FUNCTION public.send_daily_reminders() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  now_wib timestamp := now() AT TIME ZONE 'Asia/Jakarta';
  d date := now_wib::date;
  r record;
BEGIN
  FOR r IN SELECT * FROM public.telegram_settings
           WHERE enabled AND bot_token <> '' AND chat_id <> ''
             AND reminder_hour = extract(hour FROM now_wib)::int
             AND (last_sent_on IS NULL OR last_sent_on < d) LOOP
    PERFORM net.http_post(
      url := 'https://api.telegram.org/bot' || r.bot_token || '/sendMessage',
      body := jsonb_build_object('chat_id', r.chat_id, 'text', public.build_reminder_text(r.user_id, d), 'parse_mode', 'HTML'),
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
    UPDATE public.telegram_settings SET last_sent_on = d WHERE user_id = r.user_id;
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.send_telegram_now() RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  r public.telegram_settings%ROWTYPE;
BEGIN
  SELECT * INTO r FROM public.telegram_settings WHERE user_id = auth.uid();
  IF NOT FOUND OR r.bot_token = '' OR r.chat_id = '' THEN
    RETURN false;
  END IF;
  PERFORM net.http_post(
    url := 'https://api.telegram.org/bot' || r.bot_token || '/sendMessage',
    body := jsonb_build_object('chat_id', r.chat_id, 'text', public.build_reminder_text(r.user_id, (now() AT TIME ZONE 'Asia/Jakarta')::date), 'parse_mode', 'HTML'),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
  RETURN true;
END $$;

REVOKE EXECUTE ON FUNCTION public.build_reminder_text(uuid, date) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.send_daily_reminders() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.send_telegram_now() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_telegram_now() TO authenticated;

SELECT cron.schedule('telegram-daily-reminders', '0 * * * *', 'SELECT public.send_daily_reminders()');
