import { useState, type FormEvent } from 'react';
import { Check, Pencil, Plus } from 'lucide-react';
import { run, type LifeData } from '../../lib/useLifeData';
import { supabase, type Debt } from '../../lib/supabase';
import { formatDate, formatRupiah, parseAmount, todayISO } from '../../lib/format';
import { Empty, Field, Modal, MoneyInput, Section, Stat } from '../../components/ui';

type Props = { data: LifeData; reload: () => Promise<void> };

export default function DebtsTab({ data, reload }: Props) {
  const [form, setForm] = useState<Debt | 'new' | null>(null);
  const [settling, setSettling] = useState<Debt | null>(null);
  const today = todayISO();

  const active = data.debts.filter((d) => !d.settled);
  const totalUtang = active.filter((d) => d.direction === 'utang').reduce((s, d) => s + Number(d.amount), 0);
  const totalPiutang = active.filter((d) => d.direction === 'piutang').reduce((s, d) => s + Number(d.amount), 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
        <Stat label="Utang" value={formatRupiah(totalUtang)} tone="block" hint="yang harus saya bayar" />
        <Stat label="Piutang" value={formatRupiah(totalPiutang)} tone="pass" hint="yang harus saya tagih" />
      </div>
      <Section title="Daftar" action={<button className="btn-ghost" onClick={() => setForm('new')}><Plus size={16} /> Catat</button>}>
        {data.debts.length ? (
          <ul className="divide-y divide-line">
            {data.debts.map((d) => (
              <li key={d.id} className={`group py-3 ${d.settled ? 'opacity-50' : ''}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs ${d.direction === 'utang' ? 'bg-block-900 text-block-300' : 'bg-pass-900 text-pass-300'}`}>
                      {d.direction === 'utang' ? 'Utang' : 'Piutang'}
                    </span>
                    <p className={`min-w-0 flex-1 break-words font-medium leading-snug ${d.settled ? 'line-through' : ''}`}>{d.person}</p>
                  </div>
                  <span className="num shrink-0 text-sm font-medium sm:text-base">{formatRupiah(Number(d.amount))}</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <p className={`num min-w-0 flex-1 break-words text-xs ${!d.settled && d.due_date && d.due_date < today ? 'text-block-300' : 'text-muted'}`}>
                    {d.due_date ? `Jatuh tempo ${formatDate(d.due_date)}` : 'Tanpa tanggal'}{d.note ? ` · ${d.note}` : ''}
                  </p>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => (d.settled ? run(supabase.from('debts').update({ settled: false }).eq('id', d.id), reload) : setSettling(d))}
                      aria-label={d.settled ? 'Tandai belum lunas' : 'Tandai lunas'}
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-colors ${d.settled ? 'border-pass-300 text-pass-300' : 'border-line text-muted hover:border-pass-300 hover:text-pass-300'}`}
                    >
                      <Check size={16} />
                    </button>
                    <button onClick={() => setForm(d)} aria-label="Edit" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:text-gold-300 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                      <Pencil size={15} />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Tidak ada utang-piutang. Catat sekecil apa pun agar tidak lupa.</Empty>
        )}
      </Section>

      {form && <DebtForm key={form === 'new' ? 'new' : form.id} debt={form === 'new' ? null : form} reload={reload} onClose={() => setForm(null)} />}
      {settling && <SettleModal debt={settling} data={data} reload={reload} onClose={() => setSettling(null)} />}
    </div>
  );
}

function DebtForm({ debt, reload, onClose }: { debt: Debt | null; reload: () => Promise<void>; onClose: () => void }) {
  const [person, setPerson] = useState(debt?.person ?? '');
  const [direction, setDirection] = useState<'utang' | 'piutang'>(debt?.direction ?? 'utang');
  const [amount, setAmount] = useState(debt ? String(Math.round(Number(debt.amount))) : '');
  const [due, setDue] = useState(debt?.due_date ?? '');
  const [note, setNote] = useState(debt?.note ?? '');
  const value = parseAmount(amount);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!person.trim() || !value) return;
    const payload = { person: person.trim(), direction, amount: value, due_date: due || null, note: note.trim() };
    const op = debt ? supabase.from('debts').update(payload).eq('id', debt.id) : supabase.from('debts').insert(payload);
    if (await run(op, reload)) onClose();
  }

  async function remove() {
    if (debt && confirm('Hapus catatan ini?') && (await run(supabase.from('debts').delete().eq('id', debt.id), reload))) onClose();
  }

  return (
    <Modal title={debt ? 'Edit utang / piutang' : 'Catat utang / piutang'} open onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-subtle p-1">
          {(['utang', 'piutang'] as const).map((k) => (
            <button type="button" key={k} onClick={() => setDirection(k)} className={`min-h-[44px] rounded-lg text-sm font-medium transition-colors ${direction === k ? (k === 'utang' ? 'bg-block-900 text-block-300' : 'bg-pass-900 text-pass-300') : 'text-muted'}`}>
              {k === 'utang' ? 'Utang' : 'Piutang'}
            </button>
          ))}
        </div>
        <p className="-mt-2 text-xs text-muted">{direction === 'utang' ? 'Saya pinjam uang dari orang lain.' : 'Orang lain pinjam uang dari saya.'}</p>
        <Field label="Nama orang"><input className="input" autoFocus value={person} onChange={(e) => setPerson(e.target.value)} /></Field>
        <Field label="Jumlah"><MoneyInput value={amount} onChange={setAmount} /></Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Jatuh tempo"><input className="input" type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
          <Field label="Catatan"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opsional" /></Field>
        </div>
        <button className="btn-gold w-full" disabled={!person.trim() || !value}>Simpan</button>
        {debt && <button type="button" className="btn-ghost w-full" onClick={remove}>Hapus catatan</button>}
      </form>
    </Modal>
  );
}

function SettleModal({ debt, data, reload, onClose }: { debt: Debt; data: LifeData; reload: () => Promise<void>; onClose: () => void }) {
  const wallets = data.accounts.filter((a) => !a.archived);
  const [accountId, setAccountId] = useState(wallets[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  const isUtang = debt.direction === 'utang';

  async function settle() {
    setBusy(true);
    if (accountId) {
      const ok = await run(
        supabase.from('transactions').insert({
          kind: isUtang ? 'keluar' : 'masuk',
          amount: Number(debt.amount),
          account_id: accountId,
          category: 'Lainnya',
          note: isUtang ? `Bayar utang ke ${debt.person}` : `Pelunasan piutang dari ${debt.person}`,
          trx_date: todayISO(),
        }),
        async () => {},
      );
      if (!ok) return setBusy(false);
    }
    await run(supabase.from('debts').update({ settled: true }).eq('id', debt.id), reload);
    setBusy(false);
    onClose();
  }

  return (
    <Modal title="Tandai lunas" open onClose={onClose}>
      <p className="mb-4 text-sm text-muted">
        {isUtang ? `Kamu sudah bayar ${formatRupiah(Number(debt.amount))} ke ${debt.person}?` : `${debt.person} sudah bayar ${formatRupiah(Number(debt.amount))} ke kamu?`}
      </p>
      <Field label={isUtang ? 'Dibayar dari dompet' : 'Masuk ke dompet'}>
        <select className="input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
          {wallets.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          <option value="">Jangan catat ke dompet</option>
        </select>
      </Field>
      <button className="btn-gold mt-4 w-full" onClick={settle} disabled={busy}>{busy ? 'Menyimpan...' : 'Ya, sudah lunas'}</button>
    </Modal>
  );
}
