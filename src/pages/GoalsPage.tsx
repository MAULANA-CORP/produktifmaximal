import { useState, type FormEvent } from 'react';
import { Check, Flag, PiggyBank, Pencil, Plus } from 'lucide-react';
import { run, useLifeData } from '../lib/useLifeData';
import { supabase, type Goal } from '../lib/supabase';
import { formatDate, formatRupiah, parseAmount, todayISO } from '../lib/format';
import { Empty, Field, Modal, MoneyInput, PageHeader, Section, Stat } from '../components/ui';

function monthsUntil(iso: string) {
  const [y, m] = iso.split('-').map(Number);
  const [ty, tm] = todayISO().split('-').map(Number);
  return Math.max(1, (y - ty) * 12 + (m - tm));
}

export default function GoalsPage() {
  const { data, loading, error, reload } = useLifeData();
  const [form, setForm] = useState<Goal | 'new' | null>(null);
  const [deposit, setDeposit] = useState<Goal | null>(null);

  if (loading) return <p className="text-sm text-muted">Memuat...</p>;
  if (error) return <p className="rounded-xl bg-block-900 px-4 py-3 text-block-300">{error}</p>;

  const active = data.goals.filter((g) => !g.done);
  const done = data.goals.filter((g) => g.done);
  const savings = active.filter((g) => g.kind === 'tabungan');
  const saved = savings.reduce((s, g) => s + Number(g.saved_amount), 0);
  const target = savings.reduce((s, g) => s + Number(g.target_amount ?? 0), 0);

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="Produktivitas"
        title="Goals & Target"
        subtitle="Mimpi besar dipecah jadi target yang bisa dikejar tiap bulan."
        action={<button className="btn-gold" onClick={() => setForm('new')}><Plus size={18} /> Goal baru</button>}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Goal aktif" value={`${active.length}`} tone="gold" hint={`${done.length} sudah tercapai`} />
        <Stat label="Tabungan terkumpul" value={formatRupiah(saved)} tone="pass" hint={target ? `dari ${formatRupiah(target)}` : undefined} />
        <div className="col-span-2 lg:col-span-1">
          <Stat label="Progres tabungan" value={target ? `${Math.round((saved / target) * 100)}%` : '-'} />
        </div>
      </div>

      <Section title="Sedang dikejar">
        {active.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {active.map((g) => {
              const t = Number(g.target_amount ?? 0);
              const s = Number(g.saved_amount);
              const pct = g.kind === 'tabungan' && t ? Math.min(100, (s / t) * 100) : null;
              const perMonth = g.kind === 'tabungan' && t > s && g.deadline ? (t - s) / monthsUntil(g.deadline) : null;
              const late = g.deadline && g.deadline < todayISO();
              return (
                <li key={g.id} className="rounded-2xl border border-line bg-subtle p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface text-gold-300">
                      {g.kind === 'tabungan' ? <PiggyBank size={18} /> : <Flag size={18} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{g.title}</p>
                      <p className={`text-xs ${late ? 'text-block-300' : 'text-muted'}`}>
                        {g.deadline ? `Target ${formatDate(g.deadline)} ${g.deadline.slice(0, 4)}` : 'Tanpa tenggat'}{g.note ? ` · ${g.note}` : ''}
                      </p>
                    </div>
                    <button onClick={() => setForm(g)} aria-label="Edit goal" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:text-gold-300">
                      <Pencil size={15} />
                    </button>
                  </div>
                  {pct !== null && (
                    <div className="mt-4">
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="num">{formatRupiah(s)}</span>
                        <span className="num text-muted">{formatRupiah(t)}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface">
                        <div className="h-full rounded-full bg-gold-300 transition-all duration-500" style={{ width: `${pct}%` }} />
                      </div>
                      {perMonth && <p className="mt-2 text-xs text-muted">Sisihkan <span className="num text-gold-300">{formatRupiah(perMonth)}</span> / bulan agar tepat waktu.</p>}
                    </div>
                  )}
                  <div className="mt-4 flex gap-2">
                    {g.kind === 'tabungan' && (
                      <button className="btn-ghost flex-1" onClick={() => setDeposit(g)}><Plus size={16} /> Setor</button>
                    )}
                    <button className="btn-ghost flex-1" onClick={() => run(supabase.from('goals').update({ done: true }).eq('id', g.id), reload)}>
                      <Check size={16} /> Tercapai
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>Belum ada goal. Contoh: "Dana darurat 6x pengeluaran", "Umroh 2027", "Khatam Quran tahun ini".</Empty>
        )}
      </Section>

      {done.length > 0 && (
        <Section title="Sudah tercapai" className="mt-6">
          <ul className="divide-y divide-line">
            {done.map((g) => (
              <li key={g.id} className="flex items-center gap-3 py-3">
                <Check size={16} className="shrink-0 text-pass-300" />
                <span className="min-w-0 flex-1 break-words leading-snug">{g.title}</span>
                <button className="min-h-[44px] shrink-0 px-2 text-xs text-muted hover:text-gold-300" onClick={() => run(supabase.from('goals').update({ done: false }).eq('id', g.id), reload)}>Aktifkan lagi</button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {form && <GoalForm key={form === 'new' ? 'new' : form.id} goal={form === 'new' ? null : form} reload={reload} onClose={() => setForm(null)} />}
      {deposit && <DepositModal key={deposit.id} goal={deposit} reload={reload} onClose={() => setDeposit(null)} />}
    </div>
  );
}

function GoalForm({ goal, reload, onClose }: { goal: Goal | null; reload: () => Promise<void>; onClose: () => void }) {
  const [title, setTitle] = useState(goal?.title ?? '');
  const [kind, setKind] = useState<Goal['kind']>(goal?.kind ?? 'tabungan');
  const [targetAmount, setTargetAmount] = useState(goal?.target_amount ? String(Math.round(Number(goal.target_amount))) : '');
  const [savedAmount, setSavedAmount] = useState(goal ? String(Math.round(Number(goal.saved_amount))) : '');
  const [deadline, setDeadline] = useState(goal?.deadline ?? '');
  const [note, setNote] = useState(goal?.note ?? '');
  const valid = title.trim() && (kind === 'pribadi' || parseAmount(targetAmount) > 0);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    const payload = {
      title: title.trim(),
      kind,
      target_amount: kind === 'tabungan' ? parseAmount(targetAmount) : null,
      saved_amount: kind === 'tabungan' ? parseAmount(savedAmount) : 0,
      deadline: deadline || null,
      note: note.trim(),
    };
    const op = goal ? supabase.from('goals').update(payload).eq('id', goal.id) : supabase.from('goals').insert(payload);
    if (await run(op, reload)) onClose();
  }

  async function remove() {
    if (goal && confirm(`Hapus goal "${goal.title}"?`) && (await run(supabase.from('goals').delete().eq('id', goal.id), reload))) onClose();
  }

  return (
    <Modal title={goal ? 'Edit goal' : 'Goal baru'} open onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-subtle p-1">
          {(['tabungan', 'pribadi'] as const).map((k) => (
            <button type="button" key={k} onClick={() => setKind(k)} className={`min-h-[44px] rounded-lg text-sm font-medium transition-colors ${kind === k ? 'bg-gold-300 text-[#0B0B0B]' : 'text-muted'}`}>
              {k === 'tabungan' ? 'Target tabungan' : 'Target pribadi'}
            </button>
          ))}
        </div>
        <Field label="Nama goal"><input className="input" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 'tabungan' ? 'Dana darurat, DP rumah, umroh...' : 'Khatam Quran, lari 10K, sertifikasi...'} /></Field>
        {kind === 'tabungan' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Target"><MoneyInput value={targetAmount} onChange={setTargetAmount} /></Field>
            <Field label="Sudah terkumpul"><MoneyInput value={savedAmount} onChange={setSavedAmount} /></Field>
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Tenggat"><input className="input" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field>
          <Field label="Catatan"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opsional" /></Field>
        </div>
        <button className="btn-gold w-full" disabled={!valid}>Simpan goal</button>
        {goal && <button type="button" className="btn-ghost w-full" onClick={remove}>Hapus goal</button>}
      </form>
    </Modal>
  );
}

function DepositModal({ goal, reload, onClose }: { goal: Goal; reload: () => Promise<void>; onClose: () => void }) {
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<'setor' | 'ambil'>('setor');
  const value = parseAmount(amount);
  const current = Number(goal.saved_amount);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!value) return;
    const next = mode === 'setor' ? current + value : Math.max(0, current - value);
    if (await run(supabase.from('goals').update({ saved_amount: next }).eq('id', goal.id), reload)) onClose();
  }

  return (
    <Modal title={goal.title} open onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-subtle p-1">
          {(['setor', 'ambil'] as const).map((k) => (
            <button type="button" key={k} onClick={() => setMode(k)} className={`min-h-[44px] rounded-lg text-sm font-medium transition-colors ${mode === k ? (k === 'setor' ? 'bg-pass-900 text-pass-300' : 'bg-block-900 text-block-300') : 'text-muted'}`}>
              {k === 'setor' ? 'Setor' : 'Ambil'}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted">Terkumpul sekarang <span className="num text-ink">{formatRupiah(current)}</span></p>
        <Field label="Jumlah"><MoneyInput value={amount} onChange={setAmount} autoFocus /></Field>
        <button className="btn-gold w-full" disabled={!value}>Simpan</button>
      </form>
    </Modal>
  );
}
