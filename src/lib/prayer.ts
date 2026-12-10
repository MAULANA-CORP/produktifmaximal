import { todayISO } from './format';

export type PrayerTimes = Record<string, string>;
export type PrayerResult = { timings: PrayerTimes; hijri: string } | { error: string };

/**
 * Jadwal sholat diambil lewat reverse proxy same-origin (`/prayer/...` -> api.aladhan.com).
 * Dulu memakai Supabase Edge Function `prayer-times`; self-hosted tidak menjalankan
 * edge runtime, jadi pemanggilan dipindah ke proxy nginx di container yang sama.
 */
export async function fetchPrayerTimes(city: string, country: string, date?: string): Promise<PrayerResult> {
  const iso = date ?? todayISO();
  const [y, m, d] = iso.split('-');
  const params = new URLSearchParams({ city, country, method: '20' });
  try {
    const res = await fetch(`/prayer/v1/timingsByCity/${d}-${m}-${y}?${params.toString()}`);
    if (!res.ok) return { error: 'Kota tidak ditemukan atau layanan jadwal sedang sibuk.' };
    const payload: any = await res.json();
    const t = payload?.data?.timings;
    if (!t) return { error: 'Jadwal tidak tersedia untuk kota ini.' };
    const pick = (k: string) => String(t[k] ?? '').slice(0, 5);
    return {
      timings: {
        Subuh: pick('Fajr'),
        Terbit: pick('Sunrise'),
        Dzuhur: pick('Dhuhr'),
        Ashar: pick('Asr'),
        Maghrib: pick('Maghrib'),
        Isya: pick('Isha'),
      },
      hijri: payload?.data?.date?.hijri
        ? `${payload.data.date.hijri.day} ${payload.data.date.hijri.month?.en ?? ''} ${payload.data.date.hijri.year}`
        : '',
    };
  } catch {
    return { error: 'Gagal mengambil jadwal sholat. Coba lagi sebentar.' };
  }
}
