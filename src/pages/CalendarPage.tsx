import { useMemo, useState } from 'react';
import { useLifeData, type LifeData } from '../lib/useLifeData';
import { useInvestSubData, addMonths, cycleMonths } from '../lib/investSub';
import { formatDate, formatRupiah, todayISO } from '../lib/format';
import { Empty, PageHeader, Tabs } from '../components/ui';

type CalItem = { day: number; label: string; kind: 'task' | 'tagihan' | 'klien' | 'utang' | 'piutang' | 'goal'; amount?: number; done?: boolean };

const isoOf = (dt: Date) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;

const dot: Record<CalItem['kind'], string> = {
  task: 'bg-gold-300',
  tagihan: 'bg-block-300',
  klien: 'bg-pass-300',
  utang: 'bg-block-300',
  piutang: 'bg-pass-300',
  goal: 'bg-gold-300',
};

const kindLabel: Record<CalItem['kind'], string> = {
  task: 'Tugas',
  tagihan: 'Tagihan',
  klien: 'Tagih klien',
  utang: 'Bayar utang',
  piutang: 'Terima piutang',
  goal: 'Target goal',
};

function occurrencesInMonth(d: LifeData, subsPaid: { id: string; name: string; amount: number; cycle: string; next_due: string | null; active: boolean }[], subsClient: { id: string; client_name: string; amount: number; cycle: string; next_billing: string; active: boolean }[], y: number, m: number): CalItem[] {
  const first = new Date(y, m, 1);
  const last = new Date(y, m + 1, 0);
  const items: CalItem[] = [];

  d.tasks.forEach((t) => {
    if (!t.due_date) return;
    const dt = new Date(`${t.due_date}T00:00:00`);
    if (dt >= first && dt <= last) items.push({ day: dt.getDate(), label: t.title, kind: 'task', done: t.done });
  });

  subsPaid.forEach((s) => {
    if (!s.active || !s.next_due) return;
    const dt = new Date(`${s.next_due}T00:00:00`);
    while (dt < first) {
      const next = addMonths(isoOf(dt), cycleMonths[s.cycle] ?? 1);
      dt.setTime(new Date(`${next}T00:00:00`).getTime());
    }
    if (dt <= last) items.push({ day: dt.getDate(), label: s.name, kind: 'tagihan', amount: Number(s.amount) });
  });

  subsClient.forEach((s) => {
    if (!s.active) return;
    const dt = new Date(`${s.next_billing}T00:00:00`);
    while (dt < first) {
      const next = addMonths(isoOf(dt), cycleMonths[s.cycle] ?? 1);
      dt.setTime(new Date(`${next}T00:00:00`).getTime());
    }
    if (dt <= last) items.push({ day: dt.getDate(), label: s.client_name, kind: 'klien', amount: Number(s.amount) });
  });

  d.debts.forEach((dbt) => {
    if (dbt.settled || !dbt.due_date) return;
    const dt = new Date(`${dbt.due_date}T00:00:00`);
    if (dt >= first && dt <= last) items.push({ day: dt.getDate(), label: `${dbt.direction === 'utang' ? 'Bayar' : 'Terima dari'} ${dbt.person}`, kind: dbt.direction, amount: Number(dbt.amount) });
  });

  d.goals.forEach((g) => {
    if (g.done || !g.deadline) return;
    const dt = new Date(`${g.deadline}T00:00:00`);
    if (dt >= first && dt <= last) {
      const remaining = Math.max(0, Number(g.target_amount ?? 0) - Number(g.saved_amount));
      items.push({ day: dt.getDate(), label: g.title, kind: 'goal', amount: remaining });
    }
  });

  return items;
}

export default function CalendarPage() {
  const { data, loading } = useLifeData();
  const { subsPaid, subsClient } = useInvestSubData();
  const [cursor, setCursor] = useState(() => { const n = todayISO().split('-'); return { y: Number(n[0]), m: Number(n[1]) - 1 }; });
  const [picked, setPicked] = useState<string | null>(null);
  const [filter, setFilter] = useState<'semua' | 'keuangan' | 'tugas'>('semua');

  const items = useMemo(
    () => (loading ? [] : occurrencesInMonth(data, subsPaid, subsClient, cursor.y, cursor.m)),
    [data, subsPaid, subsClient, cursor, loading],
  );
  const shown = items.filter((i) => filter === 'semua' || (filter === 'tugas' ? i.kind === 'task' : i.kind !== 'task'));

  const year = cursor.y, month = cursor.m;
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const lead = (firstDow + 6) % 7; // Senin = 0
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);

  const today = todayISO();
  const todayDay = today.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`) ? Number(today.slice(8)) : 0;
  const monthName = new Date(year, month, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

  const move = (delta: number) => {
    const n = new Date(year, month + delta, 1);
    setCursor({ y: n.getFullYear(), m: n.getMonth() });
    setPicked(null);
  };

  const pickedItems = picked ? shown.filter((i) => i.day === Number(picked.slice(8))) : [];
  const totalDue = shown.filter((i) => i.kind === 'tagihan').reduce((s, i) => s + (i.amount ?? 0), 0);
  const totalIn = shown.filter((i) => i.kind === 'klien' || i.kind === 'piutang').reduce((s, i) => s + (i.amount ?? 0), 0);

  return (
    <div className="animate-rise">
      <PageHeader eyebrow="Keuangan" title="Kalender" subtitle="Semua yang ada tanggalnya dalam sebulan: tugas, tagihan, tagihan klien, utang-piutang, dan target goal." />
      {loading ? (
        <p className="text-sm text-muted">Memuat...</p>
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <div className="card flex items-center justify-between p-4 sm:col-span-1">
              <button onClick={() => move(-1)} aria-label="Bulan sebelumnya" className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-subtle hover:text-ink">&#8249;</button>
              <p className="font-semibold">{monthName}</p>
              <button onClick={() => move(1)} aria-label="Bulan berikutnya" className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-subtle hover:text-ink">&#8250;</button>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:contents">
              <div className="card p-3.5 sm:p-4">
                <p className="text-[11px] uppercase tracking-wider text-muted sm:text-xs">Uang keluar bulan ini</p>
                <p className="num mt-1 break-words text-base text-block-300 sm:text-lg">{formatRupiah(totalDue)}</p>
              </div>
              <div className="card p-3.5 sm:p-4">
                <p className="text-[11px] uppercase tracking-wider text-muted sm:text-xs">Uang masuk terjadwal</p>
                <p className="num mt-1 break-words text-base text-pass-300 sm:text-lg">{formatRupiah(totalIn)}</p>
              </div>
            </div>
          </div>

          <Tabs
            tabs={[{ id: 'semua', label: 'Semua' }, { id: 'keuangan', label: 'Keuangan' }, { id: 'tugas', label: 'Tugas' }]}
            value={filter}
            onChange={setFilter}
          />

          <div className="card p-2.5 sm:p-5">
            <div className="mb-2 grid grid-cols-7 text-center text-xs font-medium text-muted">
              {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => <div key={d} className="py-1">{d}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {cells.map((day, idx) => {
                if (day === null) return <div key={`e${idx}`} />;
                const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const dayItems = shown.filter((i) => i.day === day);
                return (
                  <button
                    key={iso}
                    disabled={!dayItems.length}
                    onClick={() => dayItems.length && setPicked(iso)}
                    className={`flex min-h-[48px] flex-col items-center rounded-xl border p-1 text-left transition-colors disabled:cursor-default sm:min-h-[64px] ${
                      picked === iso ? 'border-gold-300 bg-gold-300/10' : dayItems.length ? 'border-line bg-subtle hover:border-gold-300/50' : 'border-transparent'
                    }`}
                  >
                    <span className={`num text-xs ${day === todayDay ? 'flex h-5 w-5 items-center justify-center rounded-full bg-gold-300 font-bold text-[#0B0B0B]' : dayItems.length ? 'text-ink' : 'text-muted'}`}>{day}</span>
                    <span className="mt-auto flex flex-wrap justify-center gap-0.5 pb-0.5">
                      {dayItems.slice(0, 4).map((i, k) => <span key={k} className={`h-1.5 w-1.5 rounded-full ${dot[i.kind]} ${i.done ? 'opacity-40' : ''}`} />)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {picked && (
            <div className="mt-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold">{formatDate(picked)}</h2>
                <button onClick={() => setPicked(null)} className="min-h-[44px] px-3 text-sm text-muted hover:text-ink">Tutup</button>
              </div>
              {pickedItems.length === 0 ? (
                <Empty>Tidak ada agenda di tanggal ini.</Empty>
              ) : (
                <ul className="space-y-2">
                  {pickedItems.map((i, k) => (
                    <li key={k} className="card flex items-center gap-3 p-4">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${dot[i.kind]}`} />
                      <div className="min-w-0 flex-1">
                        <p className={`break-words text-sm font-medium leading-snug line-clamp-2 ${i.done ? 'text-muted line-through' : ''}`}>{i.label}</p>
                        <p className="text-xs text-muted">{kindLabel[i.kind]}</p>
                      </div>
                      {i.amount != null && <span className={`num shrink-0 text-sm ${i.kind === 'tagihan' || i.kind === 'utang' ? 'text-block-300' : 'text-pass-300'}`}>{i.kind === 'tagihan' || i.kind === 'utang' ? '-' : '+'}{formatRupiah(i.amount)}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">
            {(['task', 'tagihan', 'klien', 'utang', 'piutang', 'goal'] as const).map((k) => (
              <span key={k} className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${dot[k]}`} />{kindLabel[k]}</span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
