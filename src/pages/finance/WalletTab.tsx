import { useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeftRight, Archive, ArchiveRestore, History, Pencil, Plus, Trash2 } from 'lucide-react';
import { run, type LifeData } from '../../lib/useLifeData';
import { supabase, type Account, type AccountKind, type Transaction } from '../../lib/supabase';
import { removeReceipts } from '../../lib/receipts';
import { accountBalance, formatDate, formatRupiah, isTransfer, parseAmount, todayISO } from '../../lib/format';
import { Empty, Field, Modal, MoneyInput, Section, Stat } from '../../components/ui';

type Props = { data: LifeData; reload: () => Promise<void> };

export const kindLabel: Record<AccountKind, string> = { cash: 'Tunai', bank: 'Bank', ewallet: 'E-wallet', investasi: 'Rekening investasi' };

export default function WalletTab({ data, reload }: Props) {
  const [form, setForm] = useState<Account | 'new' | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [history, setHistory] = useState<Account | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const month = todayISO().slice(0, 7);

  const monthTrx = data.transactions.filter((t) => t.trx_date.startsWith(month) && !isTransfer(t));
  const income = monthTrx.filter((t) => t.kind === 'masuk').reduce((s, t) => s + Number(t.amount), 0);
  const expense = monthTrx.filter((t) => t.kind === 'keluar').reduce((s, t) => s + Number(t.amount), 0);
  const active = data.accounts.filter((a) => !a.archived);
  const archived = data.accounts.filter((a) => a.archived);
  const total = active.reduce((s, a) => s + accountBalance(a.opening_balance, data.transactions, a.id), 0);
  const list = showArchived ? archived : active;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4">
        <Stat label="Total saldo" value={formatRupiah(total)} hint={`${active.length} dompet aktif`} tone="gold" />
        <Stat label="Masuk bulan ini" value={formatRupiah(income)} tone="pass" />
        <Stat label="Keluar bulan ini" value={formatRupiah(expense)} tone="block" />
        <Stat
          label="Sisa bulan ini"
          value={formatRupiah(income - expense)}
          tone={income - expense >= 0 ? 'ink' : 'block'}
          hint={income ? `Rasio tabungan ${Math.round(((income - expense) / income) * 100)}%` : undefined}
        />
      </div>

      <Section
        title={showArchived ? 'Dompet diarsipkan' : 'Dompet saya'}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              className="btn-ghost px-3 text-xs sm:px-4 sm:text-sm"
              onClick={() => setTransferOpen(true)}
              disabled={active.length < 2}
              aria-label="Transfer antar dompet"
            >
              <ArrowLeftRight size={16} /> <span>Transfer</span>
            </button>
            <button
              className="btn-ghost px-3 text-xs sm:px-4 sm:text-sm"
              onClick={() => setForm('new')}
              aria-label="Tambah dompet"
            >
              <Plus size={16} /> <span>Dompet</span>
            </button>
          </div>
        }
      >
        {list.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {list.map((a) => {
              const bal = accountBalance(a.opening_balance, data.transactions, a.id);
              return (
                <li key={a.id} className="rounded-2xl border border-line bg-subtle p-4 transition-colors hover:border-gold-300/50">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-semibold leading-snug">{a.name}</p>
                      <p className="text-xs text-muted">{kindLabel[a.kind]}</p>
                    </div>
                    <div className="flex shrink-0">
                      <IconBtn label="Riwayat" onClick={() => setHistory(a)}><History size={16} /></IconBtn>
                      <IconBtn label="Edit dompet" onClick={() => setForm(a)}><Pencil size={16} /></IconBtn>
                    </div>
                  </div>
                  <p className={`num mt-3 break-words text-lg sm:text-xl ${bal < 0 ? 'text-block-300' : ''}`}>{formatRupiah(bal)}</p>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>{showArchived ? 'Tidak ada dompet yang diarsipkan.' : 'Mulai dengan membuat dompet, misalnya "Dompet", "BCA", atau "GoPay".'}</Empty>
        )}
        {(archived.length > 0 || showArchived) && (
          <button className="mt-4 text-sm text-muted hover:text-gold-300" onClick={() => setShowArchived((v) => !v)}>
            {showArchived ? 'Kembali ke dompet aktif' : `Lihat ${archived.length} dompet diarsipkan`}
          </button>
        )}
      </Section>

      {form && <WalletForm key={form === 'new' ? 'new' : form.id} account={form === 'new' ? null : form} data={data} reload={reload} onClose={() => setForm(null)} />}
      <TransferModal open={transferOpen} onClose={() => setTransferOpen(false)} accounts={active} data={data} reload={reload} />
      {history && <HistoryModal account={history} data={data} reload={reload} onClose={() => setHistory(null)} />}
    </div>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className="flex h-10 w-10 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-gold-300">
      {children}
    </button>
  );
}

function WalletForm({ account, data, reload, onClose }: { account: Account | null; data: LifeData; reload: () => Promise<void>; onClose: () => void }) {
  const [name, setName] = useState(account?.name ?? '');
  const [kind, setKind] = useState<AccountKind>(account?.kind ?? 'cash');
  const [opening, setOpening] = useState(account ? String(Math.round(Number(account.opening_balance))) : '');
  const trxCount = account ? data.transactions.filter((t) => t.account_id === account.id).length : 0;

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = { name: name.trim(), kind, opening_balance: parseAmount(opening) };
    const op = account ? supabase.from('accounts').update(payload).eq('id', account.id) : supabase.from('accounts').insert(payload);
    if (await run(op, reload)) onClose();
  }

  async function toggleArchive() {
    if (account && (await run(supabase.from('accounts').update({ archived: !account.archived }).eq('id', account.id), reload))) onClose();
  }

  async function remove() {
    if (!account) return;
    const msg = trxCount
      ? `Dompet "${account.name}" punya ${trxCount} transaksi. Menghapus dompet akan ikut menghapus semua transaksinya. Lebih aman diarsipkan saja. Tetap hapus?`
      : `Hapus dompet "${account.name}"?`;
    if (confirm(msg) && (await run(supabase.from('accounts').delete().eq('id', account.id), reload))) onClose();
  }

  return (
    <Modal title={account ? 'Edit dompet' : 'Dompet baru'} open onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Nama dompet"><input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Dompet, BCA, GoPay..." /></Field>
        <Field label="Jenis">
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value as AccountKind)}>
            {Object.entries(kindLabel).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field label="Saldo awal">
          <MoneyInput value={opening} onChange={setOpening} />
        </Field>
        {account && <p className="text-xs text-muted">Saldo awal adalah saldo saat kamu mulai mencatat. Saldo sekarang dihitung otomatis dari transaksi.</p>}
        <button className="btn-gold w-full" disabled={!name.trim()}>{account ? 'Simpan perubahan' : 'Simpan dompet'}</button>
        {account && (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn-ghost" onClick={toggleArchive}>
              {account.archived ? <><ArchiveRestore size={16} /> Aktifkan</> : <><Archive size={16} /> Arsipkan</>}
            </button>
            <button type="button" className="btn-ghost hover:!border-block-300 hover:!text-block-300" onClick={remove}>
              <Trash2 size={16} /> Hapus
            </button>
          </div>
        )}
      </form>
    </Modal>
  );
}

function TransferModal({ open, onClose, accounts, data, reload }: { open: boolean; onClose: () => void; accounts: Account[]; data: LifeData; reload: () => Promise<void> }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [amount, setAmount] = useState('');
  const [fee, setFee] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(todayISO());
  const [busy, setBusy] = useState(false);

  const src = from || accounts[0]?.id || '';
  const dst = to || accounts.find((a) => a.id !== src)?.id || '';
  const value = parseAmount(amount);
  const feeValue = parseAmount(fee);
  const srcAcc = accounts.find((a) => a.id === src);
  const srcBal = srcAcc ? accountBalance(srcAcc.opening_balance, data.transactions, srcAcc.id) : 0;
  const name = (id: string) => accounts.find((a) => a.id === id)?.name ?? '';

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!value || !src || !dst || src === dst) return;
    setBusy(true);
    const group = crypto.randomUUID();
    const memo = note.trim() || `Transfer ${name(src)} ke ${name(dst)}`;
    const rows = [
      { kind: 'keluar', amount: value, account_id: src, category: 'Transfer', note: memo, trx_date: date, transfer_group: group },
      { kind: 'masuk', amount: value, account_id: dst, category: 'Transfer', note: memo, trx_date: date, transfer_group: group },
    ];
    const ok = await run(supabase.from('transactions').insert(rows), async () => {});
    if (ok && feeValue) {
      await run(supabase.from('transactions').insert({ kind: 'keluar', amount: feeValue, account_id: src, category: 'Tagihan', note: `Biaya admin transfer ke ${name(dst)}`, trx_date: date }), async () => {});
    }
    await reload();
    setBusy(false);
    if (ok) {
      setAmount('');
      setFee('');
      setNote('');
      onClose();
    }
  }

  return (
    <Modal title="Transfer antar dompet" open={open} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Dari">
            <select className="input" value={src} onChange={(e) => setFrom(e.target.value)}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
          <Field label="Ke">
            <select className="input" value={dst} onChange={(e) => setTo(e.target.value)}>
              {accounts.filter((a) => a.id !== src).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
        </div>
        <p className="-mt-2 text-xs text-muted">Saldo {name(src)}: <span className="num">{formatRupiah(srcBal)}</span></p>
        <Field label="Jumlah"><MoneyInput value={amount} onChange={setAmount} autoFocus /></Field>
        {value > srcBal && <p className="-mt-2 text-xs text-warn-300">Jumlah melebihi saldo dompet asal.</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Biaya admin"><MoneyInput value={fee} onChange={setFee} placeholder="Opsional" /></Field>
          <Field label="Tanggal"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
        <Field label="Catatan"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opsional, misal: isi saldo GoPay" /></Field>
        <p className="text-xs text-muted">Transfer tidak dihitung sebagai pemasukan atau pengeluaran, hanya memindahkan saldo.</p>
        <button className="btn-gold w-full" disabled={busy || !value || src === dst}>{busy ? 'Memindahkan...' : 'Transfer sekarang'}</button>
      </form>
    </Modal>
  );
}

function HistoryModal({ account, data, reload, onClose }: { account: Account; data: LifeData; reload: () => Promise<void>; onClose: () => void }) {
  const trx = data.transactions.filter((t) => t.account_id === account.id);
  let running = accountBalance(account.opening_balance, data.transactions, account.id);
  const rows = trx.map((t) => {
    const after = running;
    running -= t.kind === 'masuk' ? Number(t.amount) : -Number(t.amount);
    return { t, after };
  });

  async function remove({ id, transfer_group: group, receipt_path }: Transaction) {
    const msg = group ? 'Hapus transfer ini? Catatan di kedua dompet akan ikut terhapus.' : 'Hapus transaksi ini?';
    if (!confirm(msg)) return;
    const ok = await run(group ? supabase.from('transactions').delete().eq('transfer_group', group) : supabase.from('transactions').delete().eq('id', id), reload);
    if (ok) await removeReceipts([receipt_path]);
  }

  return (
    <Modal title={`Riwayat ${account.name}`} open onClose={onClose}>
      <div className="mb-4 flex justify-between rounded-xl bg-subtle px-4 py-3 text-sm">
        <span className="text-muted">Saldo sekarang</span>
        <span className="num">{formatRupiah(rows[0]?.after ?? Number(account.opening_balance))}</span>
      </div>
      {rows.length ? (
        <ul className="divide-y divide-line">
          {rows.map(({ t, after }) => (
            <li key={t.id} className="flex flex-col gap-1.5 py-3">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 flex-1 break-words text-sm font-medium leading-snug line-clamp-2">{t.note || t.category}</p>
                <span className={`num shrink-0 text-sm font-medium ${isTransfer(t) ? 'text-gold-300' : t.kind === 'masuk' ? 'text-pass-300' : 'text-block-300'}`}>
                  {t.kind === 'masuk' ? '+' : '-'}{formatRupiah(Number(t.amount))}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="num min-w-0 flex-1 break-words text-xs text-muted">{formatDate(t.trx_date)} · {t.category} · saldo {formatRupiah(after)}</p>
                <button onClick={() => remove(t)} aria-label="Hapus" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:text-block-300">
                  <Trash2 size={15} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Belum ada transaksi di dompet ini.</Empty>
      )}
      <p className="mt-4 text-xs text-muted">Saldo awal: <span className="num">{formatRupiah(Number(account.opening_balance))}</span></p>
    </Modal>
  );
}
