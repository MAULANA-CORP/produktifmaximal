import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export type BusinessKind = 'bisnis' | 'partner' | 'lainnya';
export type TrxKind = 'modal_masuk' | 'modal_tarik' | 'bagi_hasil';

export type Business = {
  id: string;
  name: string;
  kind: BusinessKind;
  note: string;
  status: 'aktif' | 'selesai';
  created_at: string;
};

export type BusinessTrx = {
  id: string;
  business_id: string;
  kind: TrxKind;
  amount: number;
  trx_date: string;
  account_id: string | null;
  note: string;
  zakat_paid: boolean;
  created_at: string;
};

export function useBusinesses() {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [trx, setTrx] = useState<BusinessTrx[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [b, t] = await Promise.all([
      supabase.from('businesses').select('*').order('status').order('created_at'),
      supabase.from('business_trx').select('*').order('trx_date', { ascending: false }),
    ]);
    if (b.error || t.error) setError('Data bisnis gagal dimuat.');
    else setError(null);
    if (b.data) setBusinesses(b.data as Business[]);
    if (t.data) setTrx(t.data as BusinessTrx[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { businesses, trx, loading, error, reload };
}

export const trxOf = (trx: BusinessTrx[], businessId: string) => trx.filter((t) => t.business_id === businessId);

export const modalMasuk = (trx: BusinessTrx[], businessId: string) =>
  trxOf(trx, businessId).filter((t) => t.kind === 'modal_masuk').reduce((s, t) => s + Number(t.amount), 0);

export const modalTarik = (trx: BusinessTrx[], businessId: string) =>
  trxOf(trx, businessId).filter((t) => t.kind === 'modal_tarik').reduce((s, t) => s + Number(t.amount), 0);

export const modalNet = (trx: BusinessTrx[], businessId: string) => modalMasuk(trx, businessId) - modalTarik(trx, businessId);

export const bagiHasilTotal = (trx: BusinessTrx[], businessId: string) =>
  trxOf(trx, businessId).filter((t) => t.kind === 'bagi_hasil').reduce((s, t) => s + Number(t.amount), 0);

export const bagiHasilBelumZakat = (trx: BusinessTrx[]) =>
  trx.filter((t) => t.kind === 'bagi_hasil' && !t.zakat_paid);

export const lastTrxDate = (trx: BusinessTrx[], businessId: string) => {
  const list = trxOf(trx, businessId);
  return list.length ? list[0].trx_date : null;
};
