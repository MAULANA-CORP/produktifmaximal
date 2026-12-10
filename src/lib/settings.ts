import { useCallback, useEffect, useState } from 'react';
import { supabase, type UserSettings } from './supabase';

const defaults: UserSettings = { city: 'Jakarta', country: 'Indonesia', gold_price_per_gram: 1500000, zakat_haul_start: null, nisab_grams: 85, tilawah_base_pages: 0, tilawah_target_days: null, zakat_haul_hijri: null, tilawah_start_page: 1 };

export function useSettings() {
  const [settings, setSettings] = useState<UserSettings>(defaults);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('user_settings').select('city, country, gold_price_per_gram, zakat_haul_start, nisab_grams, tilawah_base_pages, tilawah_target_days, zakat_haul_hijri, tilawah_start_page').maybeSingle();
      if (data) setSettings({ ...defaults, ...data });
      setLoading(false);
    })();
  }, []);

  const save = useCallback(async (patch: Partial<UserSettings>) => {
    const next = { ...settings, ...patch };
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await supabase.from('user_settings').upsert({ ...next, user_id: auth.user?.id, updated_at: new Date().toISOString() });
    if (error) {
      alert('Gagal menyimpan pengaturan. Coba lagi sebentar.');
      return false;
    }
    setSettings(next);
    return true;
  }, [settings]);

  return { settings, loading, save };
}
