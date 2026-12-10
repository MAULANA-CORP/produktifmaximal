import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export type MurabahahKind = 'murabahah' | 'mudharabah';
export type MurabahahRole = 'penjual' | 'pembeli' | 'pemilik_modal' | 'mudharib';

export type MurabahahContract = {
  id: string;
  kind: MurabahahKind;
  role: MurabahahRole;
  counterparty: string;
  item: string;
  cost: number;
  margin: number;
  total: number;
  ratio_percent: number;
  installments: number;
  start_date: string;
  status: 'aktif' | 'selesai';
  note: string;
};

export type MurabahahPayment = {
  id: string;
  contract_id: string;
  payment_no: number;
  amount: number;
  profit: number;
  pay_date: string;
  account_id: string | null;
  zakat_paid: boolean;
};

export function useMurabahah() {
  const [contracts, setContracts] = useState<MurabahahContract[]>([]);
  const [payments, setPayments] = useState<MurabahahPayment[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const [c, p] = await Promise.all([
      supabase.from('murabahah_contracts').select('*').order('status').order('start_date', { ascending: false }),
      supabase.from('murabahah_payments').select('*').order('pay_date', { ascending: false }),
    ]);
    if (c.data) setContracts(c.data);
    if (p.data) setPayments(p.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { contracts, payments, loading, reload };
}
