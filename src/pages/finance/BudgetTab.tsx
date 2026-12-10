import { useState, type FormEvent } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { run, type LifeData } from '../../lib/useLifeData';
import { supabase, type Budget } from '../../lib/supabase';
import { formatRupiah, isTransfer, parseAmount, todayISO } from '../../lib/format';
import { Empty, Field, Modal, MoneyInput, Section, Stat } from '../../components/ui';
import { categories } from '../../components/TransactionModal';

type Props = { data: LifeData; reload: () => Promise<void> };

export default function BudgetTab({ data, reload }: Props) {
  const [form, setForm] = useState<Budget | 'new' | null>(null);
  const today = todayISO();
  const month = today.slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const dayOfMonth = Number(today.slice(8, 10));
  const daysLeft = daysInMonth - dayOfMonth + 1;

  const spent = data.transactions
    .filter((t) => t.kind === 'keluar' && !isTransfer(t) && t.trx_date.startsWith(month))
    .reduce<Record<string, number>>((acc, t) => ({ ...acc, [t.category]: (acc[t.category] ?? 0) + Number(t.amount) }), {});

  const totalLimit = data.budgets.reduce((s, b) => s + Number(b.monthly_limit), 0);
  const totalSpentBudgeted = data.budgets.reduce((s, b) => s + (spent[b.category] ?? 0), 0);
  const unbudgeted = Object.entries(spent).filter(([c]) => !data.budgets.some((b) => b.category === c)).sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Total budget" value={formatRupiah(totalLimit)} hint={`${data.budgets.length} kategori`} />
        <Stat label="Terpakai" value={formatRupiah(totalSpentBudgeted)} tone={totalSpentBudgeted > totalLimit ? 'block' : 'gold'} hint={totalLimit ? `${Math.round((totalSpentBudgeted / totalLimit) * 100)}% dari budget` : undefined} />
        <div className="col-span-2 lg:col-span-1">
          <Stat label="Aman per hari" value={formatRupiah(Math.max(0, (totalLimit - totalSpentBudgeted) / daysLeft))} tone="pass" hint={`${daysLeft} hari tersisa bulan ini`} />
        </div>
      </div>

      <Section title="Budget bulan ini" action={<button className="btn-ghost" onClick={() => setForm('new')}><Plus size={16} /> Budget</button>}>
        {data.budgets.length ? (
          <ul className="space-y-5">
            {data.budgets.map((b) => {
              const used = spent[b.category] ?? 0;
              const limit = Number(b.monthly_limit);
              const pct = Math.min(100, (used / limit) * 100);
              const expectedPct = (dayOfMonth / daysInMonth) * 100;
              const tone = used > limit ? 'block' : pct > expectedPct + 10 ? 'warn' : 'pass';
              const bar = { block: 'bg-block-300', warn: 'bg-warn-300', pass: 'bg-pass-300' }[tone];
              const text = { block: 'text-block-300', warn: 'text-warn-300', pass: 'text-muted' }[tone];
              return (
                <li key={b.id} className="group">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 break-words font-medium">{b.category}</span>
                    <button onClick={() => setForm(b)} aria-label={`Edit budget ${b.category}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:text-gold-300">
                      <Pencil size={15} />
                    </button>
                  </div>
                  <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2 text-xs sm:text-sm">
                    <span className="num text-ink">{formatRupiah(used)}</span>
                    <span className="num text-muted">dari {formatRupiah(limit)}</span>
                  </div>
                  <div className="relative h-2.5 overflow-hidden rounded-full bg-subtle">
                    <div className={`h-full rounded-full transition-all duration-500 ${bar}`} style={{ width: `${pct}%` }} />
                    <div className="absolute top-0 h-full w-px bg-ink/40" style={{ left: `${expectedPct}%` }} title="Posisi hari ini" />
                  </div>
                  <p className={`mt-1 text-xs ${text}`}>
                    {used > limit ? `Lewat ${formatRupiah(used - limit)}` : `Sisa ${formatRupiah(limit - used)}${tone === 'warn' ? ', terlalu cepat untuk tanggal segini' : ''}`}
                  </p>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>Belum ada budget. Mulai dari 3 kategori terbesar: Makan, Transport, Belanja.</Empty>
        )}
      </Section>

      {unbudgeted.length > 0 && (
        <Section title="Pengeluaran tanpa budget">
          <ul className="space-y-2">
            {unbudgeted.map(([c, amt]) => (
              <li key={c} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 break-words">{c}</span>
                <span className="num shrink-0 text-muted">{formatRupiah(amt)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {form && <BudgetForm key={form === 'new' ? 'new' : form.id} budget={form === 'new' ? null : form} data={data} reload={reload} onClose={() => setForm(null)} />}
    </div>
  );
}

function BudgetForm({ budget, data, reload, onClose }: { budget: Budget | null; data: LifeData; reload: () => Promise<void>; onClose: () => void }) {
  const available = categories.keluar.filter((c) => c === budget?.category || !data.budgets.some((b) => b.category === c));
  const [category, setCategory] = useState(budget?.category ?? available[0] ?? '');
  const [limit, setLimit] = useState(budget ? String(Math.round(Number(budget.monthly_limit))) : '');
  const value = parseAmount(limit);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!value || !category) return;
    const op = budget
      ? supabase.from('budgets').update({ category, monthly_limit: value }).eq('id', budget.id)
      : supabase.from('budgets').insert({ category, monthly_limit: value });
    if (await run(op, reload)) onClose();
  }

  async function remove() {
    if (budget && confirm(`Hapus budget ${budget.category}?`) && (await run(supabase.from('budgets').delete().eq('id', budget.id), reload))) onClose();
  }

  return (
    <Modal title={budget ? 'Edit budget' : 'Budget baru'} open onClose={onClose}>
      {available.length === 0 ? (
        <p className="text-sm text-muted">Semua kategori sudah punya budget.</p>
      ) : (
        <form onSubmit={save} className="space-y-4">
          <Field label="Kategori">
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {available.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Batas per bulan"><MoneyInput value={limit} onChange={setLimit} autoFocus /></Field>
          <button className="btn-gold w-full" disabled={!value}>Simpan budget</button>
          {budget && <button type="button" className="btn-ghost w-full" onClick={remove}>Hapus budget</button>}
        </form>
      )}
    </Modal>
  );
}
