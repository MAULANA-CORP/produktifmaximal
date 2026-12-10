import { useEffect, useState } from 'react';
import { useLifeData } from '../lib/useLifeData';
import { monthlyOf, useInvestSub } from '../lib/investSub';
import { supabase } from '../lib/supabase';
import { accountBalance, formatRupiah, isTransfer, shortAmount, todayISO } from '../lib/format';
import { Empty, PageHeader, Section, Stat } from '../components/ui';

function shiftMonth(ym: string, n: number) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const monthName = (ym: string, style: 'long' | 'short' = 'long') =>
  new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, 1).toLocaleDateString('id-ID', { month: style, ...(style === 'long' ? { year: 'numeric' } : {}) });

export default function ReportPage() {
  const { data, loading, error } = useLifeData();
  const inv = useInvestSub();
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [pickedYm, setPickedYm] = useState<string | null>(null);
  const [quranPages, setQuranPages] = useState<number | null>(null);

  useEffect(() => {
    setQuranPages(null);
    (async () => {
      const { data: rows } = await supabase.from('quran_logs').select('pages').gte('log_date', `${month}-01`).lte('log_date', `${month}-31`);
      setQuranPages((rows ?? []).reduce((s, r) => s + r.pages, 0));
    })();
  }, [month]);

  if (loading || inv.loading) return <p className="text-sm text-muted">Memuat laporan...</p>;
  if (error || inv.error) return <p className="rounded-xl bg-block-900 px-4 py-3 text-block-300">{error ?? inv.error}</p>;

  const flows = data.transactions.filter((t) => !isTransfer(t));
  const sumFor = (ym: string, kind: 'masuk' | 'keluar') => flows.filter((t) => t.kind === kind && t.trx_date.startsWith(ym)).reduce((s, t) => s + Number(t.amount), 0);
  const income = sumFor(month, 'masuk');
  const expense = sumFor(month, 'keluar');
  const prevExpense = sumFor(shiftMonth(month, -1), 'keluar');
  const net = income - expense;

  const byCategory = Object.entries(
    flows.filter((t) => t.kind === 'keluar' && t.trx_date.startsWith(month)).reduce<Record<string, number>>((acc, t) => ({ ...acc, [t.category]: (acc[t.category] ?? 0) + Number(t.amount) }), {}),
  ).sort((a, b) => b[1] - a[1]);

  const trend = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5)).map((ym) => ({ ym, inc: sumFor(ym, 'masuk'), exp: sumFor(ym, 'keluar') }));
  const trendMax = Math.max(1, ...trend.flatMap((t) => [t.inc, t.exp]));
  const selectedTrend = trend.find((t) => t.ym === pickedYm) ?? trend[trend.length - 1];

  const tasksDone = data.tasks.filter((t) => t.done && t.done_at?.startsWith(month)).length;
  const isCurrent = month === todayISO().slice(0, 7);
  const daysElapsed = isCurrent ? Number(todayISO().slice(8, 10)) : new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  const habitChecks = data.habitLogs.filter((l) => l.log_date.startsWith(month)).length;
  const habitRate = data.habits.length && isCurrent ? Math.min(100, Math.round((habitChecks / (data.habits.length * daysElapsed)) * 100)) : null;

  const wallets = data.accounts.filter((a) => !a.archived).reduce((s, a) => s + accountBalance(a.opening_balance, data.transactions, a.id), 0);
  const investValue = inv.data.investments.reduce((s, i) => s + Number(i.units) * Number(i.current_price), 0);
  const open = data.debts.filter((d) => !d.settled);
  const piutang = open.filter((d) => d.direction === 'piutang').reduce((s, d) => s + Number(d.amount), 0);
  const utang = open.filter((d) => d.direction === 'utang').reduce((s, d) => s + Number(d.amount), 0);
  const netWorth = wallets + investValue + piutang - utang;
  const subsOut = inv.data.subsPaid.filter((s) => s.active).reduce((s, x) => s + monthlyOf(Number(x.amount), x.cycle), 0);
  const subsIn = inv.data.subsClient.filter((s) => s.active).reduce((s, x) => s + monthlyOf(Number(x.amount), x.cycle), 0);
  const emergencyMonths = expense ? wallets / expense : null;

  const insights: string[] = [];
  if (income && net / income >= 0.2) insights.push(`Rasio tabungan ${Math.round((net / income) * 100)}%. Mantap, di atas target 20%.`);
  else if (income) insights.push(`Rasio tabungan ${Math.round((net / income) * 100)}%. Coba naikkan ke 20% dengan memangkas kategori terbesar.`);
  if (prevExpense && expense > prevExpense * 1.15) insights.push(`Pengeluaran naik ${Math.round(((expense - prevExpense) / prevExpense) * 100)}% dari bulan lalu.`);
  if (byCategory[0]) insights.push(`Pengeluaran terbesar: ${byCategory[0][0]} (${Math.round((byCategory[0][1] / expense) * 100)}%).`);
  if (emergencyMonths !== null && isCurrent) insights.push(emergencyMonths >= 6 ? `Dana di dompet cukup untuk ${emergencyMonths.toFixed(1)} bulan. Dana darurat aman.` : `Dana di dompet baru cukup ${emergencyMonths.toFixed(1)} bulan pengeluaran. Target dana darurat 6 bulan.`);
  if (subsOut && income && subsOut / income > 0.1) insights.push(`Langganan memakan ${Math.round((subsOut / income) * 100)}% pemasukan. Cek mana yang jarang dipakai.`);

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="Laporan"
        title={monthName(month)}
        subtitle="Satu halaman untuk melihat uang, produktivitas, dan ibadah bulan ini."
        action={<input type="month" className="input w-full sm:w-auto" value={month} max={todayISO().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} aria-label="Pilih bulan" />}
      />

      <div className="mb-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4">
        <Stat label="Pemasukan" value={formatRupiah(income)} tone="pass" />
        <Stat label="Pengeluaran" value={formatRupiah(expense)} tone="block" hint={prevExpense ? `Bulan lalu ${formatRupiah(prevExpense)}` : undefined} />
        <Stat label="Sisa" value={formatRupiah(net)} tone={net >= 0 ? 'gold' : 'block'} hint={income ? `Rasio tabungan ${Math.round((net / income) * 100)}%` : undefined} />
        <Stat label="Kekayaan bersih" value={formatRupiah(netWorth)} hint="dompet + investasi + piutang - utang" />
      </div>

      {insights.length > 0 && (
        <Section title="Catatan bulan ini" className="mb-6">
          <ul className="space-y-2 text-sm">
            {insights.map((s) => (
              <li key={s} className="flex gap-3"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-300" />{s}</li>
            ))}
          </ul>
        </Section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Tren 6 bulan">
          <div className="flex h-48 items-end gap-1.5 sm:gap-2">
            {trend.map((t) => {
              const selected = t.ym === selectedTrend.ym;
              return (
                <button
                  key={t.ym}
                  type="button"
                  onClick={() => setPickedYm(t.ym)}
                  aria-pressed={selected}
                  className={`flex h-full flex-1 flex-col items-center justify-end gap-2 rounded-xl border p-1.5 transition-colors ${
                    selected ? 'border-gold-300/60 bg-gold-300/10' : 'border-transparent hover:bg-subtle'
                  }`}
                >
                  <div className="flex h-full w-full items-end justify-center gap-1">
                    <div className="w-1/2 max-w-[18px] rounded-t bg-pass-300 transition-all duration-500" style={{ height: `${(t.inc / trendMax) * 100}%` }} title={`Masuk ${formatRupiah(t.inc)}`} />
                    <div className="w-1/2 max-w-[18px] rounded-t bg-block-300 transition-all duration-500" style={{ height: `${(t.exp / trendMax) * 100}%` }} title={`Keluar ${formatRupiah(t.exp)}`} />
                  </div>
                  <span className={`text-xs ${selected ? 'font-medium text-gold-300' : t.ym === month ? 'text-ink' : 'text-muted'}`}>{monthName(t.ym, 'short')}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-4 rounded-xl border border-line bg-subtle p-3 text-xs">
            <p className="font-medium text-gold-300">{monthName(selectedTrend.ym)}</p>
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3 sm:gap-2">
              <div className="flex min-w-0 items-center justify-between gap-2 sm:block">
                <p className="text-muted">Masuk</p>
                <p className="num text-pass-300 sm:mt-0.5">{formatRupiah(selectedTrend.inc)}</p>
              </div>
              <div className="flex min-w-0 items-center justify-between gap-2 sm:block">
                <p className="text-muted">Keluar</p>
                <p className="num text-block-300 sm:mt-0.5">{formatRupiah(selectedTrend.exp)}</p>
              </div>
              <div className="flex min-w-0 items-center justify-between gap-2 sm:block">
                <p className="text-muted">Selisih</p>
                <p className={`num sm:mt-0.5 ${selectedTrend.inc - selectedTrend.exp >= 0 ? 'text-gold-300' : 'text-block-300'}`}>
                  {formatRupiah(selectedTrend.inc - selectedTrend.exp)}
                </p>
              </div>
            </div>
          </div>
          <div className="mt-4 flex gap-4 text-xs text-muted">
            <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-pass-300" /> Masuk</span>
            <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-block-300" /> Keluar</span>
          </div>
        </Section>

        <Section title="Pengeluaran per kategori">
          {byCategory.length ? (
            <ul className="space-y-3">
              {byCategory.map(([cat, amt]) => {
                const budget = data.budgets.find((b) => b.category === cat);
                const over = budget && amt > Number(budget.monthly_limit);
                return (
                  <li key={cat}>
                    <div className="mb-1 flex justify-between gap-3 text-sm">
                      <span className="min-w-0 flex-1 break-words">{cat}{budget ? <span className={`ml-2 text-xs ${over ? 'text-block-300' : 'text-muted'}`}>budget {shortAmount(Number(budget.monthly_limit)) || formatRupiah(Number(budget.monthly_limit))}</span> : null}</span>
                      <span className={`num shrink-0 ${over ? 'text-block-300' : 'text-muted'}`}>{formatRupiah(amt)}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-subtle">
                      <div className={`h-full rounded-full ${over ? 'bg-block-300' : 'bg-gold-300'}`} style={{ width: `${(amt / expense) * 100}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty>Tidak ada pengeluaran di bulan ini.</Empty>
          )}
        </Section>

        <Section title="Produktivitas & ibadah">
          <ul className="space-y-3 text-sm">
            <li className="flex justify-between gap-3"><span className="min-w-0 text-muted">Tugas selesai</span><span className="num shrink-0 text-right">{tasksDone}</span></li>
            <li className="flex justify-between gap-3"><span className="min-w-0 text-muted">Konsistensi habit</span><span className="num shrink-0 text-right">{habitRate === null ? (isCurrent ? '-' : 'hanya bulan berjalan') : `${habitRate}%`}</span></li>
            <li className="flex justify-between gap-3"><span className="min-w-0 text-muted">Tilawah Quran</span><span className="num shrink-0 text-right">{quranPages === null ? '...' : `${quranPages} halaman`}</span></li>
            <li className="flex justify-between gap-3"><span className="min-w-0 text-muted">Goals tercapai (total)</span><span className="num shrink-0 text-right">{data.goals.filter((g) => g.done).length} / {data.goals.length}</span></li>
          </ul>
        </Section>

        <Section title="Posisi keuangan saat ini">
          <ul className="space-y-3 text-sm">
            <li className="flex justify-between gap-3"><span className="min-w-0 text-muted">Saldo dompet</span><span className="num shrink-0 text-right">{formatRupiah(wallets)}</span></li>
            <li className="flex justify-between gap-3"><span className="min-w-0 text-muted">Nilai investasi</span><span className="num shrink-0 text-right">{formatRupiah(investValue)}</span></li>
            <li className="flex justify-between gap-3"><span className="min-w-0 text-muted">Piutang</span><span className="num shrink-0 text-right text-pass-300">{formatRupiah(piutang)}</span></li>
            <li className="flex justify-between gap-3"><span className="min-w-0 text-muted">Utang</span><span className="num shrink-0 text-right text-block-300">-{formatRupiah(utang)}</span></li>
            <li className="flex flex-col gap-1 border-t border-line pt-3 sm:flex-row sm:items-center sm:justify-between"><span className="min-w-0 text-muted">Langganan masuk / keluar per bulan</span><span className="num shrink-0 sm:text-right">{formatRupiah(subsIn)} / {formatRupiah(subsOut)}</span></li>
          </ul>
        </Section>
      </div>
    </div>
  );
}
