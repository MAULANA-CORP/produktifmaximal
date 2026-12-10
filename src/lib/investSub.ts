import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export type Investment = {
  id: string;
  name: string;
  kind: string;
  unit_label: string;
  units: number;
  cost_per_unit: number;
  current_price: number;
  account_id: string | null;
  note: string;
};

export type InvestmentTrx = { id: string; investment_id: string; kind: 'beli' | 'jual'; units: number; price_per_unit: number; fee: number; trx_date: string };

export type SubPaid = {
  id: string; name: string; vendor: string; amount: number;
  cycle: 'bulanan' | '3 bulanan' | '6 bulanan' | 'tahunan'; next_due: string | null; active: boolean; note: string;
};

export type SubClient = {
  id: string; client_name: string; service: string; amount: number;
  cycle: 'bulanan' | '3 bulanan' | 'tahunan'; start_date: string; next_billing: string; active: boolean; note: string;
};

export type InvestSubData = {
  investments: Investment[];
  investmentTrx: InvestmentTrx[];
  subsPaid: SubPaid[];
  subsClient: SubClient[];
};

const empty: InvestSubData = { investments: [], investmentTrx: [], subsPaid: [], subsClient: [] };

export function useInvestSub() {
  const [data, setData] = useState<InvestSubData>(empty);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [inv, trx, paid, client] = await Promise.all([
      supabase.from('investments').select('*').order('created_at'),
      supabase.from('investment_trx').select('*').order('trx_date', { ascending: false }),
      supabase.from('subscriptions_paid').select('*').order('active').order('next_due', { nullsFirst: false }),
      supabase.from('subscriptions_client').select('*').order('active').order('next_billing'),
    ]);
    const failed = [inv, trx, paid, client].find((r) => r.error);
    if (failed?.error) {
      setError('Data gagal dimuat. Periksa koneksi internet lalu coba lagi.');
    } else {
      setError(null);
      setData({ investments: inv.data ?? [], investmentTrx: trx.data ?? [], subsPaid: paid.data ?? [], subsClient: client.data ?? [] });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, loading, error, reload };
}

export function useInvestSubData() {
  const { data, loading } = useInvestSub();
  return { ...data, loading };
}

export function addMonths(iso: string, months: number) {
  const [y, m, day] = iso.split('-').map(Number);
  const target = new Date(y, m - 1 + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, lastDay));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}`;
}

export const cycleMonths: Record<string, number> = { bulanan: 1, '3 bulanan': 3, '6 bulanan': 6, tahunan: 12 };

export const monthlyOf = (amount: number, cycle: string) => amount / (cycleMonths[cycle] ?? 1);
