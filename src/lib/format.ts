const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });

export const formatRupiah = (n: number) => rupiah.format(n);

export function todayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const HIJRI_MONTHS = [
  'Muharam', 'Safar', 'Rabiul Awal', 'Rabiul Akhir', 'Jumadil Awal', 'Jumadil Akhir',
  'Rajab', 'Syaaban', 'Ramadan', 'Syawal', 'Dzulqaidah', 'Dzulhijjah',
];

export function hijriToday() {
  try {
    return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' }).format(new Date());
  } catch {
    return '';
  }
}

export function hijriToDate(h: string) {
  const [y, m, d] = h.split('-').map(Number);
  if (!y || !m || !d) return '';
  // 1 Muharam 1440 H = 11 Sep 2018 M (kalender Umm al-Qura); 1 tahun hijriah = 354,367 hari
  const days = Math.round((y - 1440) * 354.367 + (m - 1) * 29.53 + (d - 1));
  const approx = new Date(Date.UTC(2018, 8, 11) + days * 86400000);
  try {
    const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
    for (let off = -30; off <= 30; off++) {
      const probe = new Date(approx.getTime() + off * 86400000);
      const g: Record<string, number> = {};
      fmt.formatToParts(probe).forEach((x) => {
        if (x.type !== 'literal' && x.type !== 'era') g[x.type] = Number(x.value);
      });
      if (g.year === y && g.month === m && g.day === d) {
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${probe.getUTCFullYear()}-${pad(probe.getUTCMonth() + 1)}-${pad(probe.getUTCDate())}`;
      }
    }
  } catch {
    return '';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${approx.getUTCFullYear()}-${pad(approx.getUTCMonth() + 1)}-${pad(approx.getUTCDate())}`;
}

export function hijriLabel(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return '';
  return `${d} ${HIJRI_MONTHS[m - 1]} ${y} H`;
}

export function greeting() {
  const h = new Date().getHours();
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export function accountBalance(opening: number, trx: { account_id: string; kind: string; amount: number }[], accountId: string) {
  return trx
    .filter((t) => t.account_id === accountId)
    .reduce((sum, t) => sum + (t.kind === 'masuk' ? Number(t.amount) : -Number(t.amount)), Number(opening));
}

export const parseAmount = (v: string) => Number(v.replace(/\D/g, ''));

export function shortAmount(n: number) {
  if (n >= 1e12) return `${+(n / 1e12).toFixed(2)} triliun`;
  if (n >= 1e9) return `${+(n / 1e9).toFixed(2)} miliar`;
  if (n >= 1e6) return `${+(n / 1e6).toFixed(2)} juta`;
  if (n >= 1e3) return `${+(n / 1e3).toFixed(1)} ribu`;
  return '';
}

export const isTransfer = (t: { transfer_group?: string | null }) => Boolean(t.transfer_group);
