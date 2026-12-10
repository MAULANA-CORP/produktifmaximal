import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
);

export type Task = {
  id: string;
  title: string;
  due_date: string | null;
  priority: 1 | 2 | 3;
  done: boolean;
  done_at: string | null;
  created_at: string;
};

export type Habit = { id: string; name: string; active: boolean };
export type HabitLog = { id: string; habit_id: string; log_date: string };

export type AccountKind = 'cash' | 'bank' | 'ewallet' | 'investasi';
export type Account = { id: string; name: string; kind: AccountKind; opening_balance: number; archived: boolean };

export type Transaction = {
  id: string;
  account_id: string;
  kind: 'masuk' | 'keluar';
  amount: number;
  category: string;
  note: string;
  trx_date: string;
  transfer_group: string | null;
  receipt_path: string | null;
};

export type Budget = { id: string; category: string; monthly_limit: number };

export type Goal = {
  id: string;
  title: string;
  kind: 'pribadi' | 'tabungan';
  target_amount: number | null;
  saved_amount: number;
  deadline: string | null;
  done: boolean;
  note: string;
};

export type QuranLog = { id: string; log_date: string; pages: number; note: string };

export type UserSettings = { city: string; country: string; gold_price_per_gram: number; zakat_haul_start: string | null; nisab_grams: number; tilawah_base_pages: number; tilawah_target_days: number | null; zakat_haul_hijri: string | null; tilawah_start_page: number };

export type HafalanItem = {
  id: string;
  surah: string;
  ayat_from: number;
  ayat_to: number;
  group_name: string;
  status: 'baru' | 'murojaah' | 'kuat';
  review_count: number;
  last_review: string | null;
  target_date: string | null;
  note: string;
};

export type Debt = {
  id: string;
  person: string;
  direction: 'utang' | 'piutang';
  amount: number;
  due_date: string | null;
  note: string;
  settled: boolean;
};
