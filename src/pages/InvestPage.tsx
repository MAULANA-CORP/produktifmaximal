import { useState, type FormEvent, type ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { run } from '../lib/useLifeData';
import { supabase } from '../lib/supabase';
import { formatDate, formatRupiah, parseAmount, todayISO } from '../lib/format';
import { Empty, Field, Modal, MoneyInput, PageHeader, Section, Stat } from '../components/ui';
import { useInvestSub, type Investment, type InvestmentTrx } from '../lib/investSub';
const kinds = ['saham', 'reksadana', 'emas', 'crypto', 'deposito', 'obligasi', 'lainnya'] as const;

export default function InvestPage() {
  const { data, loading, error, reload } = useInvestSub();

  const value = data.investments.reduce((s, i) => s + Number(i.units) * Number(i.current_price), 0);
  const cost = data.investments.reduce((s, i) => s + Number(i.units) * Number(i.cost_per_unit), 0);
  const pl = value - cost;

  if (loading) return <p className="text-sm text-muted">Memuat...</p>;
  if (error) return <p className="rounded-xl bg-block-900 px-4 py-3 text-block-300">{error}</p>;

  return (
    <div className="animate-rise">
      <PageHeader eyebrow="Keuangan" title="Investasi" subtitle="Simpan harga terkini secara rutin agar nilai portofolio akurat." />
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Nilai sekarang" value={formatRupiah(value)} tone="gold" hint={`${data.investments.length} instrumen`} />
        <Stat label="Total modal" value={formatRupiah(cost)} />
        <Stat label="Untung / rugi" value={`${pl >= 0 ? '+' : ''}${formatRupiah(pl)}`} tone={pl >= 0 ? 'pass' : 'block'} hint={cost ? `${((pl / cost) * 100).toFixed(1)}%` : undefined} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <InvestmentList data={data} reload={reload} />
        </div>
        <TrxHistory data={data} reload={reload} />
      </div>
    </div>
  );
}

function InvestmentList({ data, reload }: { data: { investments: Investment[] }; reload: () => Promise<void> }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Investment | null>(null);

  return (
    <Section title="Portofolio" action={<button className="btn-ghost" onClick={() => { setEditing(null); setFormOpen(true); }}><Plus size={16} /> Instrumen</button>}>
      {data.investments.length ? (
        <ul className="divide-y divide-line">
          {data.investments.map((inv) => {
            const val = Number(inv.units) * Number(inv.current_price);
            const c = Number(inv.units) * Number(inv.cost_per_unit);
            const pl = val - c;
            return (
              <li key={inv.id} className="group py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 flex-1 break-words font-medium leading-snug">{inv.name}</p>
                  <div className="shrink-0 text-right">
                    <p className="num text-sm font-medium sm:text-base">{formatRupiah(val)}</p>
                    <p className={`num text-xs ${pl >= 0 ? 'text-pass-300' : 'text-block-300'}`}>{pl >= 0 ? '+' : ''}{formatRupiah(pl)}</p>
                  </div>
                </div>
                <p className="num mt-1 break-words text-xs text-muted">
                  {inv.kind} · {Number(inv.units)} {inv.unit_label} · beli {formatRupiah(Number(inv.cost_per_unit))} / sekarang {formatRupiah(Number(inv.current_price))}
                </p>
                <TrxButtons
                  inv={inv}
                  reload={reload}
                  actions={
                    <>
                      <button onClick={() => { setEditing(inv); setFormOpen(true); }} aria-label="Perbarui harga" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:text-gold-300 sm:opacity-0 sm:group-hover:opacity-100">
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() => confirm(`Hapus "${inv.name}" beserta riwayat beli-jualnya?`) && run(supabase.from('investments').delete().eq('id', inv.id), reload)}
                        aria-label="Hapus"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:text-block-300 sm:opacity-0 sm:group-hover:opacity-100"
                      >
                        <Trash2 size={16} />
                      </button>
                    </>
                  }
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>Belum ada investasi. Tambahkan instrumen pertamamu, lalu catat pembeliannya.</Empty>
      )}
      <InvestmentForm open={formOpen} onClose={() => setFormOpen(false)} editing={editing} reload={reload} />
    </Section>
  );
}

function TrxButtons({ inv, reload, actions }: { inv: Investment; reload: () => Promise<void>; actions?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<'beli' | 'jual'>('beli');
  const [units, setUnits] = useState('');
  const [price, setPrice] = useState('');
  const [date, setDate] = useState(todayISO());
  const [fee, setFee] = useState('');

  function openWith(k: 'beli' | 'jual') {
    setKind(k);
    setUnits('');
    setPrice(String(Number(inv.current_price) || ''));
    setFee('');
    setDate(todayISO());
    setOpen(true);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const u = Number(units), p = parseAmount(price);
    if (!u || !p) return;
    if (await run(supabase.from('investment_trx').insert({ investment_id: inv.id, kind, units: u, price_per_unit: p, fee: parseAmount(fee), trx_date: date }), reload)) {
      // keep the instrument's quantity and average cost up to date
      const oldUnits = Number(inv.units), oldCost = Number(inv.cost_per_unit);
      const patch =
        kind === 'beli'
          ? { units: oldUnits + u, cost_per_unit: (oldUnits * oldCost + u * p) / (oldUnits + u), current_price: p }
          : { units: Math.max(0, oldUnits - u), current_price: p };
      const ok = await run(supabase.from('investments').update(patch).eq('id', inv.id), reload);
      if (ok) setOpen(false);
    }
  }

  return (
    <>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button onClick={() => openWith('beli')} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-pass-900 px-3.5 text-xs font-medium text-pass-300 transition-colors hover:brightness-125">
            <ArrowUpRight size={14} /> Beli
          </button>
          <button onClick={() => openWith('jual')} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-block-900 px-3.5 text-xs font-medium text-block-300 transition-colors hover:brightness-125">
            <ArrowDownRight size={14} /> Jual
          </button>
        </div>
        {actions && <div className="flex items-center gap-1">{actions}</div>}
      </div>
      <Modal title={`${kind === 'beli' ? 'Beli' : 'Jual'} ${inv.name}`} open={open} onClose={() => setOpen(false)}>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={`Jumlah (${inv.unit_label})`}><input className="input num" inputMode="decimal" autoFocus value={units} onChange={(e) => setUnits(e.target.value)} placeholder="0" /></Field>
            <Field label="Harga per unit"><MoneyInput value={price} onChange={setPrice} /></Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Biaya (fee)"><MoneyInput value={fee} onChange={setFee} /></Field>
            <Field label="Tanggal"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          </div>
          <button className="btn-gold w-full" disabled={!Number(units) || !parseAmount(price)}>Simpan</button>
        </form>
      </Modal>
    </>
  );
}

function InvestmentForm({ open, onClose, editing, reload }: { open: boolean; onClose: () => void; editing: Investment | null; reload: () => Promise<void> }) {
  const [name, setName] = useState(editing?.name ?? '');
  const [kind, setKind] = useState<string>(editing?.kind ?? 'saham');
  const [unitLabel, setUnitLabel] = useState(editing?.unit_label ?? 'lot');
  const [price, setPrice] = useState(editing ? String(Number(editing.current_price)) : '');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = { name: name.trim(), kind, unit_label: unitLabel.trim() || 'lot', current_price: parseAmount(price) };
    const ok = editing
      ? await run(supabase.from('investments').update(payload).eq('id', editing.id), reload)
      : await run(supabase.from('investments').insert(payload), reload);
    if (ok) onClose();
  }

  return (
    <Modal title={editing ? 'Perbarui instrumen' : 'Instrumen baru'} open={open} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" key={editing?.id ?? 'new'}>
        <Field label="Nama"><input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="BBCA, Bibit Suka Nikah, Emas Antam..." /></Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Jenis">
            <select className="input" value={kind} onChange={(e) => setKind(e.target.value)}>
              {kinds.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </Field>
          <Field label="Satuan"><input className="input" value={unitLabel} onChange={(e) => setUnitLabel(e.target.value)} placeholder="lot / gram / unit" /></Field>
        </div>
        <Field label="Harga sekarang per unit (Rp)">
          <MoneyInput value={price} onChange={setPrice} />
        </Field>
        <button className="btn-gold w-full" disabled={!name.trim()}>{editing ? 'Simpan perubahan' : 'Tambah'}</button>
      </form>
    </Modal>
  );
}

function TrxHistory({ data, reload }: { data: { investmentTrx: InvestmentTrx[]; investments: Investment[] }; reload: () => Promise<void> }) {
  const invName = (id: string) => data.investments.find((i) => i.id === id)?.name ?? '-';
  const list = data.investmentTrx.slice(0, 30);

  return (
    <Section title="Riwayat beli-jual">
      {list.length ? (
        <ul className="divide-y divide-line">
          {list.map((t) => (
            <li key={t.id} className="group flex items-center gap-3 py-2.5">
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${t.kind === 'beli' ? 'bg-pass-900 text-pass-300' : 'bg-block-900 text-block-300'}`}>
                {t.kind === 'beli' ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium leading-snug">{invName(t.investment_id)}</p>
                <p className="num break-words text-xs text-muted">{formatDate(t.trx_date)} · {Number(t.units)} unit @ {formatRupiah(Number(t.price_per_unit))}{Number(t.fee) ? ` · fee ${formatRupiah(Number(t.fee))}` : ''}</p>
              </div>
              <button onClick={() => confirm('Hapus catatan ini?') && run(supabase.from('investment_trx').delete().eq('id', t.id), reload)} aria-label="Hapus" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:text-block-300 sm:opacity-0 sm:group-hover:opacity-100">
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Belum ada transaksi beli atau jual.</Empty>
      )}
    </Section>
  );
}
