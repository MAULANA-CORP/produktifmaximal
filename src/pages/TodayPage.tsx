import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Plus, Target } from 'lucide-react';
import { useLifeData } from '../lib/useLifeData';
import { useInvestSub } from '../lib/investSub';
import { accountBalance, formatDate, formatRupiah, greeting, isTransfer, todayISO } from '../lib/format';
import { Empty, PageHeader, Section, Stat } from '../components/ui';
import TaskItem from '../components/TaskItem';
import QuickAddTask from '../components/QuickAddTask';
import HabitToday from '../components/HabitToday';
import TransactionModal from '../components/TransactionModal';

export default function TodayPage() {
  const { data, loading, error, reload } = useLifeData();
  const inv = useInvestSub();
  const [trxOpen, setTrxOpen] = useState(false);
  const today = todayISO();
  const month = today.slice(0, 7);

  if (loading || inv.loading) return <p className="text-sm text-muted">Memuat hari ini...</p>;
  if (error || inv.error) return <p className="rounded-xl bg-block-900 px-4 py-3 text-block-300">{error ?? inv.error}</p>;

  const todayTasks = data.tasks.filter(
    (t) => (!t.done && t.due_date && t.due_date <= today) || (t.done && t.done_at && t.done_at.slice(0, 10) === today),
  );
  const doneCount = todayTasks.filter((t) => t.done).length;
  const focus = todayTasks.find((t) => !t.done && t.priority === 1) ?? todayTasks.find((t) => !t.done);

  const habitsDone = data.habits.filter((h) => data.habitLogs.some((l) => l.habit_id === h.id && l.log_date === today)).length;

  const wallets = data.accounts.filter((a) => !a.archived);
  const totalBalance = wallets.reduce((s, a) => s + accountBalance(a.opening_balance, data.transactions, a.id), 0);
  const spending = data.transactions.filter((t) => t.kind === 'keluar' && !isTransfer(t));
  const monthOut = spending.filter((t) => t.trx_date.startsWith(month)).reduce((s, t) => s + Number(t.amount), 0);
  const todayOut = spending.filter((t) => t.trx_date === today).reduce((s, t) => s + Number(t.amount), 0);
  const overBudget = data.budgets.filter((b) => spending.filter((t) => t.category === b.category && t.trx_date.startsWith(month)).reduce((s, t) => s + Number(t.amount), 0) > Number(b.monthly_limit));
  const activeGoals = data.goals.filter((g) => !g.done).slice(0, 3);

  const dueSoon = data.debts.filter((d) => !d.settled && d.due_date && d.due_date <= todayISO(7));

  const subsDue = inv.data.subsPaid.filter(
    (s) => s.active && s.next_due && (s.next_due <= todayISO(3) || s.next_due < today),
  );
  const bills = inv.data.subsClient.filter(
    (s) => s.active && s.next_billing <= todayISO(3),
  );
  const investValue = inv.data.investments.reduce((s, i) => s + Number(i.units) * Number(i.current_price), 0);

  const dateLabel = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow={dateLabel}
        title={`${greeting()}, bro.`}
        subtitle="Ini semua yang perlu kamu urus hari ini."
        action={
          <button className="btn-gold" onClick={() => setTrxOpen(true)}>
            <Plus size={18} /> Catat transaksi
          </button>
        }
      />

      {focus && (
        <div className="card mb-6 flex items-center gap-4 border-gold-300/40 p-5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold-300 text-[#0B0B0B]">
            <Target size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wider text-gold-300">Fokus utama</p>
            <p className="break-words text-lg font-semibold leading-snug line-clamp-2">{focus.title}</p>
          </div>
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Tugas hari ini" value={`${doneCount}/${todayTasks.length}`} hint="selesai" tone="gold" />
        <Stat label="Habit" value={`${habitsDone}/${data.habits.length}`} hint="tercentang hari ini" tone="pass" />
        <Stat label="Total saldo" value={formatRupiah(totalBalance)} hint={`${wallets.length} dompet`} className="col-span-2 sm:col-span-1" />
        <Stat label="Keluar bulan ini" value={formatRupiah(monthOut)} hint={`Hari ini ${formatRupiah(todayOut)}`} tone="block" className="col-span-2 sm:col-span-1" />
      </div>

      {overBudget.length > 0 && (
        <Link to="/keuangan?tab=budget" className="card mb-6 block border-block-300/40 p-5 transition-colors hover:border-block-300">
          <p className="text-xs font-medium uppercase tracking-wider text-block-300">Budget terlewati</p>
          <p className="mt-1 text-sm">{overBudget.map((b) => b.category).join(', ')} sudah melewati batas bulan ini. Rem dulu, bro.</p>
        </Link>
      )}

      {(subsDue.length > 0 || bills.length > 0) && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2">
          {subsDue.length > 0 && (
            <div className="card border-warn-300/40 p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-warn-300">Langganan perlu dibayar</p>
              <ul className="mt-2 space-y-2 text-sm">
                {subsDue.map((s) => (
                  <li key={s.id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="break-words leading-snug">{s.name}</p>
                      <p className="text-xs text-muted">{s.next_due! < today ? 'Terlambat' : s.next_due === today ? 'Hari ini' : formatDate(s.next_due!)}</p>
                    </div>
                    <span className="num shrink-0">{formatRupiah(Number(s.amount))}</span>
                  </li>
                ))}
              </ul>
              <Link to="/langganan" className="mt-2 inline-block text-xs text-warn-300 hover:underline">Lihat semua langganan</Link>
            </div>
          )}
          {bills.length > 0 && (
            <div className="card border-pass-300/40 p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-pass-300">Siap ditagih dari klien</p>
              <ul className="mt-2 space-y-2 text-sm">
                {bills.map((s) => (
                  <li key={s.id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="break-words leading-snug">{s.client_name}</p>
                      <p className="text-xs text-muted">{s.next_billing < today ? 'Terlambat' : s.next_billing === today ? 'Hari ini' : formatDate(s.next_billing)}</p>
                    </div>
                    <span className="num shrink-0 text-pass-300">{formatRupiah(Number(s.amount))}</span>
                  </li>
                ))}
              </ul>
              <Link to="/langganan" className="mt-2 inline-block text-xs text-pass-300 hover:underline">Lihat semua langganan</Link>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Section title="Tugas hari ini" action={<Link to="/produktivitas" className="inline-flex min-h-[44px] items-center px-1 text-sm text-muted hover:text-gold-300">Semua tugas</Link>}>
            <QuickAddTask reload={reload} />
            <ul className="mt-4 space-y-1">
              {todayTasks.map((t) => (
                <TaskItem key={t.id} task={t} reload={reload} />
              ))}
            </ul>
            {todayTasks.length === 0 && <div className="mt-4"><Empty>Belum ada tugas untuk hari ini. Tulis 3 hal terpenting dulu.</Empty></div>}
          </Section>

          <Section title="Habit hari ini" action={<Link to="/produktivitas?tab=habit" className="inline-flex min-h-[44px] items-center px-1 text-sm text-muted hover:text-gold-300">Atur habit</Link>}>
            {data.habits.length ? <HabitToday habits={data.habits} logs={data.habitLogs} reload={reload} /> : <Empty>Belum ada habit. Tambahkan di halaman Produktivitas.</Empty>}
          </Section>
        </div>

        <div className="space-y-6">
          <Section
            title="Saldo"
            action={<Link to="/keuangan" className="inline-flex min-h-[44px] items-center px-1 text-sm text-muted hover:text-gold-300">Kelola dompet</Link>}
          >
            {wallets.length ? (
              <ul className="space-y-3">
                {wallets.map((a) => {
                  const bal = accountBalance(a.opening_balance, data.transactions, a.id);
                  return (
                    <li key={a.id} className="flex items-start justify-between gap-3">
                      <span className="min-w-0 flex-1 break-words text-sm leading-snug">{a.name}</span>
                      <span className={`num shrink-0 text-sm ${bal < 0 ? 'text-block-300' : ''}`}>{formatRupiah(bal)}</span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Empty>Belum ada dompet.</Empty>
            )}
          </Section>

          {activeGoals.length > 0 && (
            <Section title="Goals aktif" action={<Link to="/goals" className="inline-flex min-h-[44px] items-center px-1 text-sm text-muted hover:text-gold-300">Semua</Link>}>
              <ul className="space-y-4">
                {activeGoals.map((g) => {
                  const pct = g.target_amount ? Math.min(100, (Number(g.saved_amount) / Number(g.target_amount)) * 100) : null;
                  return (
                    <li key={g.id}>
                      <div className="flex justify-between gap-3 text-sm">
                        <span className="min-w-0 flex-1 break-words line-clamp-2">{g.title}</span>
                        {pct !== null && <span className="num shrink-0 text-gold-300">{Math.round(pct)}%</span>}
                      </div>
                      {pct !== null && (
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-subtle">
                          <div className="h-full rounded-full bg-gold-300" style={{ width: `${pct}%` }} />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}

          <Section title="Jatuh tempo 7 hari">
            {dueSoon.length ? (
              <ul className="space-y-3">
                {dueSoon.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm leading-snug">{d.direction === 'utang' ? `Bayar ke ${d.person}` : `Tagih ${d.person}`}</p>
                      <p className={`num text-xs ${d.due_date! < today ? 'text-block-300' : 'text-muted'}`}>{formatDate(d.due_date!)}</p>
                    </div>
                    <span className={`num shrink-0 text-sm ${d.direction === 'utang' ? 'text-block-300' : 'text-pass-300'}`}>{formatRupiah(Number(d.amount))}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Aman, tidak ada tagihan dekat.</Empty>
            )}
          </Section>

          {investValue > 0 && (
            <Link to="/investasi" className="card group flex items-center justify-between p-5 transition-colors hover:border-gold-300">
              <div>
                <p className="font-semibold">Portofolio investasi</p>
                <p className="text-sm text-muted">Nilai sekarang {formatRupiah(investValue)}</p>
              </div>
              <ArrowRight size={18} className="text-gold-300 transition-transform group-hover:translate-x-1" />
            </Link>
          )}

          <Link to="/panduan" className="card group flex items-center justify-between p-5 transition-colors hover:border-gold-300">
            <div>
              <p className="font-semibold">Panduan hidup terpadu</p>
              <p className="text-sm text-muted">Rutinitas harian, mingguan, dan tips optimal</p>
            </div>
            <ArrowRight size={18} className="text-gold-300 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </div>

      <TransactionModal open={trxOpen} onClose={() => setTrxOpen(false)} accounts={data.accounts} reload={reload} />
    </div>
  );
}
