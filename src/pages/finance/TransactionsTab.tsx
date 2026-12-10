import { useState } from 'react';
import { Paperclip, Pencil, Search, Trash2 } from 'lucide-react';
import { run, type LifeData } from '../../lib/useLifeData';
import { supabase, type Transaction } from '../../lib/supabase';
import { formatDate, formatRupiah, isTransfer, todayISO } from '../../lib/format';
import { Empty, Section } from '../../components/ui';
import TransactionModal from '../../components/TransactionModal';
import { openReceipt, removeReceipts } from '../../lib/receipts';

type Props = { data: LifeData; reload: () => Promise<void> };
type Filter = 'semua' | 'keluar' | 'masuk' | 'transfer';

export default function TransactionsTab({ data, reload }: Props) {
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [filter, setFilter] = useState<Filter>('semua');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Transaction | null>(null);
  const accountName = (id: string) => data.accounts.find((a) => a.id === id)?.name ?? '-';

  const q = query.trim().toLowerCase();
  const list = data.transactions.filter((t) => {
    if (month && !t.trx_date.startsWith(month)) return false;
    if (filter === 'transfer' && !isTransfer(t)) return false;
    if ((filter === 'keluar' || filter === 'masuk') && (isTransfer(t) || t.kind !== filter)) return false;
    return !q || `${t.note} ${t.category} ${accountName(t.account_id)}`.toLowerCase().includes(q);
  });
  const sum = (k: 'masuk' | 'keluar') => list.filter((t) => t.kind === k && !isTransfer(t)).reduce((s, t) => s + Number(t.amount), 0);

  async function remove(t: Transaction) {
    const msg = t.transfer_group ? 'Hapus transfer ini? Catatan di kedua dompet akan ikut terhapus.' : 'Hapus transaksi ini?';
    if (!confirm(msg)) return;
    const ok = await run(t.transfer_group ? supabase.from('transactions').delete().eq('transfer_group', t.transfer_group) : supabase.from('transactions').delete().eq('id', t.id), reload);
    if (ok) await removeReceipts([t.receipt_path]);
  }

  return (
    <Section title="Riwayat transaksi">
      <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-[auto_auto_1fr]">
        <input type="month" className="input" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Bulan" />
        <select className="input" value={filter} onChange={(e) => setFilter(e.target.value as Filter)} aria-label="Jenis">
          <option value="semua">Semua jenis</option>
          <option value="keluar">Pengeluaran</option>
          <option value="masuk">Pemasukan</option>
          <option value="transfer">Transfer</option>
        </select>
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-11" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari catatan, kategori, dompet..." />
        </div>
      </div>
      <div className="mb-4 flex flex-wrap gap-4 text-sm">
        <span className="text-muted">Masuk <span className="num text-pass-300">{formatRupiah(sum('masuk'))}</span></span>
        <span className="text-muted">Keluar <span className="num text-block-300">{formatRupiah(sum('keluar'))}</span></span>
        <span className="text-muted">{list.length} transaksi</span>
      </div>

      {list.length ? (
        <ul className="divide-y divide-line">
          {list.map((t) => (
            <li key={t.id} className="group grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1.5 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-y-0.5">
              <p className="col-start-1 row-start-1 min-w-0 break-words font-medium leading-snug line-clamp-2 sm:line-clamp-none sm:truncate">
                {t.note || t.category}
              </p>
              <span className={`num col-start-2 row-start-1 shrink-0 justify-self-end text-sm font-medium sm:col-start-2 sm:row-start-1 sm:row-span-2 sm:self-center sm:text-base ${isTransfer(t) ? 'text-gold-300' : t.kind === 'masuk' ? 'text-pass-300' : 'text-block-300'}`}>
                {t.kind === 'masuk' ? '+' : '-'}{formatRupiah(Number(t.amount))}
              </span>
              <p className="num col-start-1 row-start-2 min-w-0 self-center break-words text-xs text-muted sm:truncate">
                {formatDate(t.trx_date)} · {t.category} · {accountName(t.account_id)}
              </p>
              <div className="col-start-2 row-start-2 flex shrink-0 items-center justify-self-end gap-0.5 sm:col-start-3 sm:row-start-1 sm:row-span-2 sm:self-center">
                {t.receipt_path && (
                  <button onClick={() => openReceipt(t.receipt_path!)} aria-label="Lihat bukti" className="flex h-10 w-10 items-center justify-center rounded-lg text-gold-300 hover:bg-subtle">
                    <Paperclip size={15} />
                  </button>
                )}
                <div className="flex shrink-0 items-center gap-0.5 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                  {!isTransfer(t) && (
                    <button onClick={() => setEditing(t)} aria-label="Edit transaksi" className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:text-gold-300">
                      <Pencil size={15} />
                    </button>
                  )}
                  <button onClick={() => remove(t)} aria-label="Hapus transaksi" className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:text-block-300">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Tidak ada transaksi yang cocok untuk filter ini.</Empty>
      )}

      {editing && <TransactionModal key={editing.id} open editing={editing} onClose={() => setEditing(null)} accounts={data.accounts} reload={reload} />}
    </Section>
  );
}
