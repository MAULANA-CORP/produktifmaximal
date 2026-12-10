import { useState, type FormEvent } from 'react';
import { BellRing, Check, Pencil, Plus } from 'lucide-react';
import { run, useLifeData } from '../lib/useLifeData';
import { supabase, type Account } from '../lib/supabase';
import { formatDate, formatRupiah, parseAmount, todayISO } from '../lib/format';
import { Empty, Field, Modal, MoneyInput, PageHeader, Section, Stat, Tabs } from '../components/ui';
import { addMonths, cycleMonths, monthlyOf, useInvestSub, type SubClient, type SubPaid } from '../lib/investSub';

type Tab = 'bayar' | 'jual';
const cyclesPaid = ['bulanan', '3 bulanan', '6 bulanan', 'tahunan'] as const;
const cyclesClient = ['bulanan', '3 bulanan', 'tahunan'] as const;

type Row = { id: string; title: string; subtitle: string; amount: number; cycle: string; date: string | null; active: boolean; note: string; kind: Tab };

const toRowPaid = (s: SubPaid): Row => ({ id: s.id, title: s.name, subtitle: s.vendor, amount: Number(s.amount), cycle: s.cycle, date: s.next_due, active: s.active, note: s.note, kind: 'bayar' });
const toRowClient = (s: SubClient): Row => ({ id: s.id, title: s.client_name, subtitle: s.service, amount: Number(s.amount), cycle: s.cycle, date: s.next_billing, active: s.active, note: s.note, kind: 'jual' });

function daysLeft(iso: string | null) {
  if (!iso) return null;
  return Math.round((new Date(`${iso}T00:00:00`).getTime() - new Date(`${todayISO()}T00:00:00`).getTime()) / 86400000);
}

export default function SubscriptionPage() {
  const [tab, setTab] = useState<Tab>('bayar');
  const [form, setForm] = useState<Row | 'new' | null>(null);
  const [paying, setPaying] = useState<Row | null>(null);
  const { data, loading, error, reload } = useInvestSub();
  const life = useLifeData();

  if (loading || life.loading) return <p className="text-sm text-muted">Memuat...</p>;
  if (error || life.error) return <p className="rounded-xl bg-block-900 px-4 py-3 text-block-300">{error ?? life.error}</p>;

  const paid = data.subsPaid.map(toRowPaid);
  const client = data.subsClient.map(toRowClient);
  const outMonthly = paid.filter((s) => s.active).reduce((s, x) => s + monthlyOf(x.amount, x.cycle), 0);
  const inMonthly = client.filter((s) => s.active).reduce((s, x) => s + monthlyOf(x.amount, x.cycle), 0);
  const upcoming = client.filter((s) => s.active && (daysLeft(s.date) ?? 99) <= 7);
  const rows = tab === 'bayar' ? paid : client;
  const reloadAll = async () => {
    await Promise.all([reload(), life.reload()]);
  };

  return (
    <div className="animate-rise">
      <PageHeader eyebrow="Keuangan" title="Langganan" subtitle="Yang kamu bayar rutin, dan yang harus ditagih dari klien." />
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Tagihan klien 7 hari" value={`${upcoming.length}`} tone={upcoming.length ? 'gold' : 'ink'} hint={upcoming.length ? formatRupiah(upcoming.reduce((s, x) => s + x.amount, 0)) : 'belum ada'} />
        <Stat label="Pemasukan langganan / bulan" value={formatRupiah(inMonthly)} tone="pass" />
        <Stat label="Beban langganan / bulan" value={formatRupiah(outMonthly)} tone="block" hint={`Bersih ${formatRupiah(inMonthly - outMonthly)}`} />
      </div>
      <Tabs tabs={[{ id: 'bayar', label: 'Yang saya bayar' }, { id: 'jual', label: 'Yang saya tagih' }]} value={tab} onChange={setTab} />

      <Section
        title={tab === 'bayar' ? 'Langganan yang saya bayar' : 'Langganan yang saya tagih dari klien'}
        action={<button className="btn-ghost" onClick={() => setForm('new')}><Plus size={16} /> {tab === 'bayar' ? 'Tambah langganan' : 'Tambah tagihan'}</button>}
      >
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((s) => {
              const left = daysLeft(s.date);
              const urgent = s.active && left !== null && left <= (tab === 'bayar' ? 3 : 0);
              const tone = tab === 'bayar' ? { chip: 'bg-block-900 text-block-300', text: 'text-block-300' } : { chip: 'bg-pass-900 text-pass-300', text: 'text-pass-300' };
              return (
                <li key={s.id} className={`group py-3.5 ${s.active ? '' : 'opacity-50'}`}>
                  <div className="flex items-start gap-3">
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${urgent ? tone.chip : 'bg-subtle text-muted'}`}>
                      <BellRing size={16} />
                    </span>
                    <p className="min-w-0 flex-1 break-words font-medium leading-snug line-clamp-2">
                      {s.title}{s.subtitle ? ` · ${s.subtitle}` : ''}
                    </p>
                    <span className={`num shrink-0 text-sm font-medium sm:text-base ${tab === 'jual' ? 'text-pass-300' : ''}`}>
                      {formatRupiah(s.amount)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 sm:pl-[52px]">
                    <p className={`num min-w-0 flex-1 break-words text-xs ${urgent ? tone.text : 'text-muted'}`}>
                      {s.cycle} · {!s.active ? 'Dijeda' : !s.date ? 'Tanpa tanggal' : left! < 0 ? `Lewat ${formatDate(s.date)}` : left === 0 ? (tab === 'bayar' ? 'Jatuh tempo hari ini' : 'Tagih hari ini') : `${formatDate(s.date)} (${left} hari)`}
                    </p>
                    <div className="flex shrink-0 items-center gap-1">
                      {s.active && (
                        <button onClick={() => setPaying(s)} aria-label={tab === 'bayar' ? 'Sudah dibayar' : 'Sudah ditagih'} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line text-muted transition-colors hover:border-pass-300 hover:text-pass-300">
                          <Check size={16} />
                        </button>
                      )}
                      <button onClick={() => setForm(s)} aria-label="Edit" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:text-gold-300 sm:opacity-0 sm:group-hover:opacity-100">
                        <Pencil size={15} />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>
            {tab === 'bayar'
              ? 'Belum ada langganan. Catat internet, streaming, storage, dan lainnya agar tidak ada tagihan kejutan.'
              : 'Belum ada langganan klien. Daftarkan layanan bulanan, 3 bulanan, atau tahunan yang kamu jual agar tidak ada tagihan terlewat.'}
          </Empty>
        )}
      </Section>

      {form && <SubForm key={form === 'new' ? `new-${tab}` : form.id} kind={tab} row={form === 'new' ? null : form} reload={reload} onClose={() => setForm(null)} />}
      {paying && <PayModal row={paying} accounts={life.data.accounts.filter((a) => !a.archived)} reload={reloadAll} onClose={() => setPaying(null)} />}
    </div>
  );
}

function SubForm({ kind, row, reload, onClose }: { kind: Tab; row: Row | null; reload: () => Promise<void>; onClose: () => void }) {
  const cycles = kind === 'bayar' ? cyclesPaid : cyclesClient;
  const [title, setTitle] = useState(row?.title ?? '');
  const [subtitle, setSubtitle] = useState(row?.subtitle ?? '');
  const [amount, setAmount] = useState(row ? String(Math.round(row.amount)) : '');
  const [cycle, setCycle] = useState(row?.cycle ?? 'bulanan');
  const [date, setDate] = useState(row?.date ?? todayISO());
  const [note, setNote] = useState(row?.note ?? '');
  const value = parseAmount(amount);
  const table = kind === 'bayar' ? 'subscriptions_paid' : 'subscriptions_client';

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !value) return;
    const payload: Record<string, string | number | null> =
      kind === 'bayar'
        ? { name: title.trim(), vendor: subtitle.trim(), amount: value, cycle, next_due: date || null, note: note.trim() }
        : { client_name: title.trim(), service: subtitle.trim(), amount: value, cycle, next_billing: date || todayISO(), note: note.trim() };
    const op = row ? supabase.from(table).update(payload).eq('id', row.id) : supabase.from(table).insert(payload);
    if (await run(op, reload)) onClose();
  }

  async function toggleActive() {
    if (row && (await run(supabase.from(table).update({ active: !row.active }).eq('id', row.id), reload))) onClose();
  }

  async function remove() {
    if (row && confirm(`Hapus "${row.title}"?`) && (await run(supabase.from(table).delete().eq('id', row.id), reload))) onClose();
  }

  return (
    <Modal title={`${row ? 'Edit' : 'Tambah'} ${kind === 'bayar' ? 'langganan' : 'tagihan klien'}`} open onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label={kind === 'bayar' ? 'Nama layanan' : 'Nama klien / perusahaan'}>
          <input className="input" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 'bayar' ? 'Netflix, Internet IndiHome...' : 'PT Maju Jaya'} />
        </Field>
        <Field label={kind === 'bayar' ? 'Penyedia' : 'Layanan yang dijual'}>
          <input className="input" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder={kind === 'bayar' ? 'Opsional' : 'Maintenance website, hosting...'} />
        </Field>
        <Field label="Harga per siklus"><MoneyInput value={amount} onChange={setAmount} /></Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Siklus">
            <select className="input" value={cycle} onChange={(e) => setCycle(e.target.value)}>
              {cycles.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label={kind === 'bayar' ? 'Jatuh tempo berikutnya' : 'Tagih berikutnya'}>
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        {value > 0 && cycleMonths[cycle] > 1 && <p className="-mt-2 text-xs text-muted">Setara {formatRupiah(monthlyOf(value, cycle))} per bulan.</p>}
        <Field label="Catatan"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opsional" /></Field>
        <button className="btn-gold w-full" disabled={!title.trim() || !value}>Simpan</button>
        {row && (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn-ghost" onClick={toggleActive}>{row.active ? 'Jeda' : 'Aktifkan lagi'}</button>
            <button type="button" className="btn-ghost" onClick={remove}>Hapus</button>
          </div>
        )}
      </form>
    </Modal>
  );
}

function PayModal({ row, accounts, reload, onClose }: { row: Row; accounts: Account[]; reload: () => Promise<void>; onClose: () => void }) {
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  const isPaid = row.kind === 'bayar';
  const next = addMonths(row.date ?? todayISO(), cycleMonths[row.cycle] ?? 1);

  async function confirmPay() {
    setBusy(true);
    if (accountId) {
      const ok = await run(
        supabase.from('transactions').insert({
          account_id: accountId,
          kind: isPaid ? 'keluar' : 'masuk',
          amount: row.amount,
          category: isPaid ? 'Langganan' : 'Usaha',
          note: `Langganan ${row.title}${row.subtitle ? ` - ${row.subtitle}` : ''}`,
          trx_date: todayISO(),
        }),
        async () => {},
      );
      if (!ok) return setBusy(false);
    }
    const op = isPaid
      ? supabase.from('subscriptions_paid').update({ next_due: next }).eq('id', row.id)
      : supabase.from('subscriptions_client').update({ next_billing: next }).eq('id', row.id);
    await run(op, reload);
    setBusy(false);
    onClose();
  }

  return (
    <Modal title={isPaid ? 'Tandai sudah saya bayar?' : 'Tandai klien sudah bayar?'} open onClose={onClose}>
      <p className="mb-4 text-sm text-muted">
        {row.title} · <span className="num text-ink">{formatRupiah(row.amount)}</span>. Tanggal berikutnya akan digeser ke <span className="num text-ink">{formatDate(next)}</span>.
      </p>
      <Field label={isPaid ? 'Dibayar dari dompet' : 'Masuk ke dompet'}>
        <select className="input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          <option value="">Jangan catat ke dompet</option>
        </select>
      </Field>
      <button className="btn-gold mt-4 w-full" onClick={confirmPay} disabled={busy}>{busy ? 'Menyimpan...' : 'Ya, catat'}</button>
    </Modal>
  );
}
