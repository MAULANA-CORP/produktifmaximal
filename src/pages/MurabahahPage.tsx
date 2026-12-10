import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { run } from '../lib/useLifeData';
import { useMurabahah, type MurabahahContract, type MurabahahKind, type MurabahahRole } from '../lib/murabahah';
import { formatDate, formatRupiah, parseAmount, todayISO } from '../lib/format';
import { Empty, Field, Modal, MoneyInput, PageHeader, Stat, Tabs } from '../components/ui';

type LifeAccount = { id: string; name: string; archived: boolean };

const roleLabel: Record<MurabahahRole, string> = {
  penjual: 'Saya penjual — terima cicilan',
  pembeli: 'Saya pembeli — bayar cicilan',
  pemilik_modal: 'Saya pemberi modal',
  mudharib: 'Saya pengelola usaha',
};

const rolePaysMe: Record<MurabahahRole, boolean> = {
  penjual: true,
  pembeli: false,
  pemilik_modal: true,
  mudharib: true,
};

function ContractForm({ onClose, kind, editing, reload }: {
  onClose: () => void; kind: MurabahahKind; editing: MurabahahContract | null; reload: () => Promise<void>;
}) {
  const roles: MurabahahRole[] = kind === 'murabahah' ? ['penjual', 'pembeli'] : ['pemilik_modal', 'mudharib'];
  const [role, setRole] = useState<MurabahahRole>(editing?.role ?? roles[0]);
  const [counterparty, setCounterparty] = useState(editing?.counterparty ?? '');
  const [item, setItem] = useState(editing?.item ?? '');
  const [cost, setCost] = useState(editing ? String(Math.round(Number(editing.cost))) : '');
  const [margin, setMargin] = useState(editing ? String(Math.round(Number(editing.margin))) : kind === 'murabahah' ? '' : '0');
  const [ratio, setRatio] = useState(editing?.ratio_percent ? String(Math.round(Number(editing.ratio_percent))) : kind === 'mudharabah' ? '50' : '0');
  const [installments, setInstallments] = useState(editing ? String(editing.installments) : kind === 'murabahah' ? '12' : '0');
  const [startDate, setStartDate] = useState(editing?.start_date ?? todayISO());
  const [note, setNote] = useState(editing?.note ?? '');
  const [busy, setBusy] = useState(false);

  const costN = parseAmount(cost);
  const marginN = kind === 'mudharabah' ? 0 : parseAmount(margin);
  const totalN = costN + marginN;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!counterparty.trim() || !costN) return;
    setBusy(true);
    const payload = {
      kind,
      role,
      counterparty: counterparty.trim(),
      item: item.trim(),
      cost: costN,
      margin: marginN,
      total: totalN,
      ratio_percent: kind === 'mudharabah' ? Number(ratio) || 0 : 0,
      installments: Math.max(0, Number(installments) || 0),
      start_date: startDate,
      note: note.trim(),
    };
    const ok = await run(
      editing ? supabase.from('murabahah_contracts').update(payload).eq('id', editing.id) : supabase.from('murabahah_contracts').insert(payload),
      reload,
    );
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <Modal title={editing ? 'Edit akad' : kind === 'murabahah' ? 'Akad murabahah baru' : 'Akad mudharabah baru'} open onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 gap-2 rounded-xl bg-subtle p-1 sm:grid-cols-2">
          {roles.map((r) => (
            <button type="button" key={r} onClick={() => setRole(r)} className={`min-h-[44px] rounded-lg px-3 text-xs font-medium transition-colors sm:text-sm ${role === r ? 'bg-gold-300 text-[#0B0B0B]' : 'text-muted'}`}>
              {roleLabel[r]}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={kind === 'murabahah' ? (role === 'penjual' ? 'Nama pembeli' : 'Nama penjual') : role === 'pemilik_modal' ? 'Nama pelaksana usaha' : 'Nama pemberi modal'}>
            <input className="input" value={counterparty} onChange={(e) => setCounterparty(e.target.value)} placeholder="Nama orang / perusahaan" required />
          </Field>
          <Field label={kind === 'murabahah' ? 'Barang yang dijual/beli' : 'Nama usaha'}>
            <input className="input" value={item} onChange={(e) => setItem(e.target.value)} placeholder={kind === 'murabahah' ? 'Misal: Motor Vario 2024' : 'Misal: Toko sembako online'} />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={kind === 'murabahah' ? 'Harga pokok barang' : 'Modal'}>
            <MoneyInput value={cost} onChange={setCost} />
          </Field>
          {kind === 'murabahah' && (
            <Field label="Margin (untung)">
              <MoneyInput value={margin} onChange={setMargin} />
            </Field>
          )}
          {kind === 'mudharabah' && (
            <Field label="Bagian saya dari hasil (%)">
              <input className="input num" inputMode="numeric" value={ratio} onChange={(e) => setRatio(e.target.value)} placeholder="50" />
            </Field>
          )}
        </div>
        <p className="rounded-xl bg-subtle px-4 py-3 text-sm">
          {kind === 'murabahah'
            ? <>Total tagihan: <span className="num font-semibold text-gold-300">{formatRupiah(totalN)}</span>{parseAmount(installments) > 0 && <> · per angsuran kira-kira <span className="num font-semibold text-gold-300">{formatRupiah(Math.ceil(totalN / (Number(installments) || 1)))}</span></>}</>
            : <>Modal <span className="num font-semibold text-gold-300">{formatRupiah(costN)}</span>, keuntungan dibagi {100 - (Number(ratio) || 0)} : {Number(ratio) || 0}.</>}
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {kind === 'murabahah' && (
            <Field label="Jumlah angsuran">
              <input className="input num" inputMode="numeric" value={installments} onChange={(e) => setInstallments(e.target.value)} placeholder="12" />
            </Field>
          )}
          <Field label="Tanggal akad">
            <input className="input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Catatan">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opsional" />
        </Field>
        <div className="grid gap-2 sm:grid-cols-2">
          <button className="btn-gold" disabled={busy || !costN}>{busy ? 'Menyimpan...' : 'Simpan akad'}</button>
          <button type="button" className="btn-ghost" onClick={onClose}>Batal</button>
        </div>
      </form>
    </Modal>
  );
}

function PayModal({ contract, accounts, onClose, reload, nextNo }: {
  contract: MurabahahContract; accounts: LifeAccount[]; onClose: () => void; reload: () => Promise<void>; nextNo: number;
}) {
  const per = contract.installments > 0 ? Math.ceil((Number(contract.total) - 0) / contract.installments) : 0;
  const [amount, setAmount] = useState(String(per));
  const [profit, setProfit] = useState('');
  const [date, setDate] = useState(todayISO());
  const [accountId, setAccountId] = useState('');
  const [busy, setBusy] = useState(false);
  const live = accounts.filter((a) => !a.archived);
  const earns = rolePaysMe[contract.role];
  const profitN = contract.kind === 'mudharabah' ? parseAmount(profit) : 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = parseAmount(amount);
    if (!value) return;
    setBusy(true);
    const payload = {
      contract_id: contract.id,
      payment_no: contract.kind === 'mudharabah' ? 0 : nextNo,
      amount: value,
      profit: profitN,
      pay_date: date,
      account_id: accountId || null,
    };
    const ok = await run(supabase.from('murabahah_payments').insert(payload), async () => {});
    if (ok && accountId) {
      await run(
        supabase.from('transactions').insert({
          kind: earns ? 'masuk' : 'keluar',
          amount: value,
          account_id: accountId,
          category: earns ? 'Usaha' : 'Belanja',
          note: `${contract.kind === 'mudharabah' ? 'Bagi hasil' : 'Angsuran'} ${contract.item || contract.counterparty}`.trim(),
          trx_date: date,
        }),
        async () => {},
      );
    }
    setBusy(false);
    if (ok) {
      await reload();
      onClose();
    }
  }

  return (
    <Modal title={contract.kind === 'mudharabah' ? 'Catat bagi hasil' : `Catat angsuran ke-${nextNo}`} open onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label={contract.kind === 'mudharabah' ? 'Jumlah setoran' : 'Jumlah angsuran'}>
          <MoneyInput value={amount} onChange={setAmount} autoFocus />
        </Field>
        {contract.kind === 'mudharabah' && (
          <Field label={`Bagian saya (${Number(contract.ratio_percent)}%)`}>
            <MoneyInput value={profit} onChange={setProfit} placeholder="0" />
          </Field>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Tanggal">
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label={earns ? 'Masuk ke dompet' : 'Bayar dari dompet'}>
            <select className="input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              <option value="">Tidak dicatat ke dompet</option>
              {live.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <button className="btn-gold" disabled={busy || !parseAmount(amount)}>{busy ? 'Menyimpan...' : 'Simpan'}</button>
          <button type="button" className="btn-ghost" onClick={onClose}>Batal</button>
        </div>
      </form>
    </Modal>
  );
}

export default function MurabahahPage() {
  const { contracts, payments, loading, reload } = useMurabahah();
  const [tab, setTab] = useState<MurabahahKind>('murabahah');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<MurabahahContract | null>(null);
  const [paying, setPaying] = useState<MurabahahContract | null>(null);
  const [accounts, setAccounts] = useState<LifeAccount[]>([]);

  useEffect(() => {
    supabase.from('accounts').select('id, name, archived').order('created_at').then(({ data }) => data && setAccounts(data));
  }, []);

  const list = contracts.filter((c) => c.kind === tab);
  const paidOf = (c: MurabahahContract) => payments.filter((p) => p.contract_id === c.id).reduce((s, p) => s + Number(p.amount), 0);
  const profitOf = (c: MurabahahContract) => payments.filter((p) => p.contract_id === c.id).reduce((s, p) => s + Number(p.profit), 0);
  const nextNo = (c: MurabahahContract) => payments.filter((p) => p.contract_id === c.id).reduce((m, p) => Math.max(m, p.payment_no), 0) + 1;

  const active = list.filter((c) => c.status === 'aktif');
  const incoming = active.filter((c) => rolePaysMe[c.role]).reduce((s, c) => s + Number(c.total) - paidOf(c), 0);
  const outgoing = active.filter((c) => !rolePaysMe[c.role]).reduce((s, c) => s + Number(c.total) - paidOf(c), 0);
  const profitIn = active.filter((c) => c.kind === 'mudharabah' && c.role === 'mudharib').reduce((s, c) => s + (Number(c.cost) * Number(c.ratio_percent)) / 100, 0);

  async function toggleDone(c: MurabahahContract) {
    await run(supabase.from('murabahah_contracts').update({ status: c.status === 'aktif' ? 'selesai' : 'aktif' }).eq('id', c.id), reload);
  }
  async function remove(c: MurabahahContract) {
    if (!confirm(`Hapus akad ${c.item || c.counterparty}? Angsuran yang sudah dicatat juga ikut terhapus.`)) return;
    await run(supabase.from('murabahah_contracts').delete().eq('id', c.id), reload);
  }

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="Keuangan"
        title="Murabahah"
        subtitle="Jual beli cicilan dan bagi hasil modal — dari sisi penjual, pembeli, pemodal, atau pengelola usaha."
        action={<button className="btn-gold inline-flex items-center gap-2" onClick={() => setAdding(true)}><Plus size={16} /> Akad baru</button>}
      />
      <Tabs
        tabs={[{ id: 'murabahah', label: 'Jual beli cicilan' }, { id: 'mudharabah', label: 'Bagi hasil modal' }]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'murabahah' ? (
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          <Stat label="Cicilan yang saya tagih" value={formatRupiah(incoming)} tone="pass" />
          <Stat label="Cicilan yang saya bayar" value={formatRupiah(outgoing)} tone="block" />
          <Stat label="Akad aktif" value={String(active.length)} />
        </div>
      ) : (
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          <Stat label="Modal yang saya tanamkan" value={formatRupiah(active.filter((c) => c.role === 'pemilik_modal').reduce((s, c) => s + Number(c.cost) - profitOf(c), 0))} tone="gold" />
          <Stat label="Modal yang saya kelola" value={formatRupiah(active.filter((c) => c.role === 'mudharib').reduce((s, c) => s + Number(c.cost), 0))} tone="block" />
          <Stat label="Perkiraan bagi hasil saya" value={formatRupiah(profitIn)} tone="pass" />
        </div>
      )}

      {loading ? (
        <p className="text-sm text-muted">Memuat...</p>
      ) : list.length === 0 ? (
        <Empty>
          Belum ada akad {tab === 'murabahah' ? 'murabahah' : 'mudharabah'}. Tekan "Akad baru" untuk mulai mencatat.
        </Empty>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {list.map((c) => {
            const paid = paidOf(c);
            const pct = Number(c.total) ? Math.min(100, Math.round((paid / Number(c.total)) * 100)) : 0;
            const profit = profitOf(c);
            return (
              <div key={c.id} className={`card p-5 ${c.status === 'selesai' ? 'opacity-60' : ''}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words font-semibold leading-snug">{c.item || (c.kind === 'mudharabah' ? 'Usaha' : 'Barang')}</p>
                    <p className="mt-0.5 break-words text-xs leading-snug text-muted">{c.counterparty} · {roleLabel[c.role]}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs ${c.status === 'aktif' ? 'bg-pass-900 text-pass-300' : 'bg-subtle text-muted'}`}>
                    {c.status === 'aktif' ? 'Aktif' : 'Selesai'}
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
                  <div className="flex items-baseline justify-between gap-2 sm:block">
                    <p className="text-xs text-muted">{c.kind === 'mudharabah' ? 'Modal' : 'Harga pokok'}</p>
                    <p className="num">{formatRupiah(Number(c.cost))}</p>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 sm:block">
                    <p className="text-xs text-muted">{c.kind === 'mudharabah' ? 'Rasio saya' : 'Margin'}</p>
                    <p className="num">{c.kind === 'mudharabah' ? `${Number(c.ratio_percent)}%` : formatRupiah(Number(c.margin))}</p>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 sm:block">
                    <p className="text-xs text-muted">{c.kind === 'mudharabah' ? 'Untung saya' : 'Total tagihan'}</p>
                    <p className="num text-gold-300">{c.kind === 'mudharabah' ? formatRupiah(profit) : formatRupiah(Number(c.total))}</p>
                  </div>
                </div>
                {c.kind === 'murabahah' && (
                  <div className="mt-4">
                    <div className="h-2 overflow-hidden rounded-full bg-subtle">
                      <div className={`h-full rounded-full ${rolePaysMe[c.role] ? 'bg-pass-300' : 'bg-gold-300'}`} style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1 num text-xs text-muted">
                      {c.installments > 0 && `Angsuran ke-${nextNo(c)} / ${c.installments} · `}
                      Terbayar {formatRupiah(paid)} dari {formatRupiah(Number(c.total))} ({pct}%)
                    </p>
                  </div>
                )}
                {c.kind === 'mudharabah' && (
                  <p className="mt-3 num text-xs text-muted">Setoran diterima: {formatRupiah(paid)} · mulai {formatDate(c.start_date)}</p>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {c.status === 'aktif' && (
                    <button className="btn-gold inline-flex !min-h-[40px] items-center gap-2 !px-4 !py-2 text-xs" onClick={() => setPaying(c)}>
                      {c.kind === 'mudharabah' ? 'Catat bagi hasil' : 'Catat angsuran'}
                    </button>
                  )}
                  <button onClick={() => setEditing(c)} aria-label="Edit akad" className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:text-gold-300"><Pencil size={15} /></button>
                  <button onClick={() => toggleDone(c)} aria-label={c.status === 'aktif' ? 'Tandai selesai' : 'Aktifkan lagi'} className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:text-pass-300">
                    {c.status === 'aktif' ? <CheckCircle2 size={16} /> : <RotateCcw size={15} />}
                  </button>
                  <button onClick={() => remove(c)} aria-label="Hapus akad" className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:text-block-300"><Trash2 size={15} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {adding && <ContractForm onClose={() => setAdding(false)} kind={tab} editing={null} reload={reload} />}
      {editing && <ContractForm key={editing.id} onClose={() => setEditing(null)} kind={tab} editing={editing} reload={reload} />}
      {paying && <PayModal key={paying.id} contract={paying} accounts={accounts} onClose={() => setPaying(null)} reload={reload} nextNo={nextNo(paying)} />}
    </div>
  );
}
