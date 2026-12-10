import { useState, type FormEvent } from 'react';
import { Paperclip, X } from 'lucide-react';
import { supabase, type Account, type Transaction } from '../lib/supabase';
import { parseAmount, todayISO } from '../lib/format';
import { run } from '../lib/useLifeData';
import { openReceipt, RECEIPT_ACCEPT, removeReceipts, uploadReceipt } from '../lib/receipts';
import { Field, Modal, MoneyInput } from './ui';

export const categories = {
  keluar: ['Makan', 'Transport', 'Belanja', 'Tagihan', 'Langganan', 'Sedekah', 'Zakat', 'Kesehatan', 'Hiburan', 'Pendidikan', 'Keluarga', 'Lainnya'],
  masuk: ['Gaji', 'Usaha', 'Bonus', 'Hadiah', 'Investasi', 'Lainnya'],
};

type Props = { open: boolean; onClose: () => void; accounts: Account[]; reload: () => Promise<void>; editing?: Transaction | null };

export default function TransactionModal({ open, onClose, accounts: allAccounts, reload, editing }: Props) {
  const accounts = allAccounts.filter((a) => !a.archived || a.id === editing?.account_id);
  const [kind, setKind] = useState<'keluar' | 'masuk'>(editing?.kind ?? 'keluar');
  const [amount, setAmount] = useState(editing ? String(Math.round(Number(editing.amount))) : '');
  const [accountId, setAccountId] = useState(editing?.account_id ?? '');
  const [category, setCategory] = useState(editing?.category ?? 'Makan');
  const [note, setNote] = useState(editing?.note ?? '');
  const [date, setDate] = useState(editing?.trx_date ?? todayISO());
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<string | null>(editing?.receipt_path ?? null);
  const [file, setFile] = useState<File | null>(null);

  const selectedAccount = accountId || accounts[0]?.id || '';
  const value = parseAmount(amount);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!value || !selectedAccount) return;
    setBusy(true);
    let receiptPath = receipt;
    if (file) {
      receiptPath = await uploadReceipt(file);
      if (!receiptPath) {
        setBusy(false);
        return;
      }
    }
    const payload = { kind, amount: value, account_id: selectedAccount, category, note: note.trim(), trx_date: date, receipt_path: receiptPath };
    const ok = await run(
      editing ? supabase.from('transactions').update(payload).eq('id', editing.id) : supabase.from('transactions').insert(payload),
      reload,
    );
    setBusy(false);
    if (!ok) {
      if (file) await removeReceipts([receiptPath]);
      return;
    }
    if (editing?.receipt_path && editing.receipt_path !== receiptPath) await removeReceipts([editing.receipt_path]);
    if (!editing) {
      setAmount('');
      setNote('');
      setFile(null);
      setReceipt(null);
    }
    onClose();
  }

  return (
    <Modal title={editing ? 'Edit transaksi' : 'Catat transaksi'} open={open} onClose={onClose}>
      {accounts.length === 0 ? (
        <p className="text-sm text-muted">Buat dompet dulu di menu Keuangan, tab Dompet. Misalnya "Dompet", "BCA", atau "GoPay".</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-subtle p-1">
            {(['keluar', 'masuk'] as const).map((k) => (
              <button
                type="button"
                key={k}
                onClick={() => {
                  setKind(k);
                  setCategory(categories[k][0]);
                }}
                className={`min-h-[44px] rounded-lg text-sm font-medium transition-colors ${
                  kind === k ? (k === 'keluar' ? 'bg-block-900 text-block-300' : 'bg-pass-900 text-pass-300') : 'text-muted'
                }`}
              >
                {k === 'keluar' ? 'Pengeluaran' : 'Pemasukan'}
              </button>
            ))}
          </div>
          <Field label="Jumlah">
            <MoneyInput value={amount} onChange={setAmount} autoFocus />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Dompet">
              <select className="input" value={selectedAccount} onChange={(e) => setAccountId(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Kategori">
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
                {(categories[kind].includes(category) ? categories[kind] : [...categories[kind], category]).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Catatan">
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opsional" />
            </Field>
            <Field label="Tanggal">
              <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </div>
          <Field label="Bukti (foto struk / PDF)">
            {file || receipt ? (
              <div className="flex min-h-[44px] items-center gap-2 rounded-xl border border-line bg-subtle px-4">
                <Paperclip size={15} className="shrink-0 text-gold-300" />
                {file ? (
                  <span className="flex-1 truncate text-sm">{file.name}</span>
                ) : (
                  <button type="button" onClick={() => receipt && openReceipt(receipt)} className="flex-1 truncate text-left text-sm text-gold-300 hover:underline">
                    Lihat bukti
                  </button>
                )}
                <button type="button" aria-label="Hapus bukti" onClick={() => { setFile(null); setReceipt(null); }} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:text-block-300">
                  <X size={15} />
                </button>
              </div>
            ) : (
              <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line text-sm text-muted transition-colors hover:border-gold-300 hover:text-gold-300">
                <Paperclip size={15} /> Lampirkan bukti
                <input type="file" accept={RECEIPT_ACCEPT} className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              </label>
            )}
          </Field>
          <button className="btn-gold w-full" disabled={busy || !value}>
            {busy ? 'Menyimpan...' : 'Simpan'}
          </button>
        </form>
      )}
    </Modal>
  );
}
