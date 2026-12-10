import { useMemo, useState, type FormEvent } from 'react';
import { Building2, HandCoins, Paperclip, Pencil, Plus, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { run, useLifeData } from '../lib/useLifeData';
import {
  bagiHasilTotal,
  lastTrxDate,
  modalNet,
  modalTarik,
  modalMasuk,
  trxOf,
  useBusinesses,
  type Business,
  type BusinessTrx,
  type TrxKind,
} from '../lib/business';
import { formatDate, formatRupiah, parseAmount, todayISO } from '../lib/format';
import { Empty, Field, Modal, MoneyInput, PageHeader, Section, Stat } from '../components/ui';
import { DocList } from '../components/DocList';

const kindLabel: Record<TrxKind, string> = {
  modal_masuk: 'Setor modal',
  modal_tarik: 'Tarik modal',
  bagi_hasil: 'Bagi hasil',
};

const bisnisKindLabel: Record<Business['kind'], string> = {
  bisnis: 'Bisnis',
  partner: 'Partner',
  lainnya: 'Lainnya',
};

export default function BusinessPage() {
  const { businesses, trx, loading, error, reload } = useBusinesses();
  const life = useLifeData();
  const [form, setForm] = useState<Business | 'new' | null>(null);
  const [trxForm, setTrxForm] = useState<{ business: Business; kind: TrxKind; editing?: BusinessTrx } | null>(null);
  const [detail, setDetail] = useState<Business | null>(null);
  const [docsFor, setDocsFor] = useState<BusinessTrx | null>(null);

  const stats = useMemo(() => {
    const aktif = businesses.filter((b) => b.status === 'aktif');
    return {
      modal: aktif.reduce((s, b) => s + modalNet(trx, b.id), 0),
      hasil: businesses.reduce((s, b) => s + bagiHasilTotal(trx, b.id), 0),
      aktif: aktif.length,
    };
  }, [businesses, trx]);

  if (loading || life.loading) return <p className="text-sm text-muted">Memuat...</p>;
  if (error || life.error) return <p className="rounded-xl bg-block-900 px-4 py-3 text-block-300">{error ?? life.error}</p>;

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="Keuangan"
        title="Bisnis & Modal"
        subtitle="Modal yang kamu tanam di bisnis/partner, penarikan, dan bagi hasil yang masuk."
        action={<button className="btn-gold" onClick={() => setForm('new')}><Plus size={16} /> Bisnis baru</button>}
      />

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Modal ditanam" value={formatRupiah(stats.modal)} tone="gold" hint={`${stats.aktif} bisnis aktif`} />
        <Stat label="Bagi hasil diterima" value={formatRupiah(stats.hasil)} tone="pass" hint="akumulasi semua bisnis" />
        <Stat label="Rata-rata hasil" value={stats.modal > 0 ? `${((stats.hasil / stats.modal) * 100).toFixed(1)}%` : '-'} hint="bagi hasil ÷ modal" />
      </div>

      <Section
        title="Daftar bisnis"
        action={<button className="btn-ghost" onClick={() => setForm('new')}><Plus size={16} /> Tambah</button>}
      >
        {businesses.length ? (
          <ul className="divide-y divide-line">
            {businesses.map((b) => {
              const net = modalNet(trx, b.id);
              const hasil = bagiHasilTotal(trx, b.id);
              const last = lastTrxDate(trx, b.id);
              return (
                <li key={b.id} className={`py-3.5 ${b.status === 'selesai' ? 'opacity-60' : ''}`}>
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-subtle text-gold-300">
                      <Building2 size={17} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="break-words text-base font-semibold leading-snug text-ink">{b.name}</p>
                        <span className="shrink-0 rounded-md bg-subtle px-2 py-0.5 text-[11px] uppercase tracking-wide text-muted">
                          {bisnisKindLabel[b.kind]}{b.status === 'selesai' ? ' · selesai' : ''}
                        </span>
                      </div>
                      <div className="num mt-1.5 flex flex-col gap-0.5 text-xs text-muted sm:flex-row sm:flex-wrap sm:gap-x-3">
                        <span>Modal <span className="text-ink">{formatRupiah(net)}</span></span>
                        <span>Bagi hasil <span className="text-pass-300">{formatRupiah(hasil)}</span></span>
                        {last && <span>Terakhir {formatDate(last)}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button className="btn-ghost !min-h-[40px] px-3 text-xs sm:text-sm" onClick={() => setTrxForm({ business: b, kind: 'modal_masuk' })}>
                      <TrendingUp size={15} /> Setor
                    </button>
                    <button className="btn-ghost !min-h-[40px] px-3 text-xs sm:text-sm" onClick={() => setTrxForm({ business: b, kind: 'bagi_hasil' })}>
                      <HandCoins size={15} /> Bagi hasil
                    </button>
                    <div className="ml-auto flex items-center gap-1">
                      <button className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:text-gold-300" aria-label="Riwayat" onClick={() => setDetail(b)}>
                        <Paperclip size={15} />
                      </button>
                      <button className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:text-gold-300" aria-label="Edit bisnis" onClick={() => setForm(b)}>
                        <Pencil size={15} />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>Belum ada bisnis. Tambahkan bisnis/partner tempat kamu menanam modal, lalu catat setoran modalnya.</Empty>
        )}
      </Section>

      {form && (
        <BusinessForm
          business={form === 'new' ? null : form}
          reload={reload}
          onClose={() => setForm(null)}
          onDeleted={() => { setForm(null); setDetail(null); }}
        />
      )}

      {trxForm && (
        <TrxForm
          business={trxForm.business}
          kind={trxForm.kind}
          accounts={life.data.accounts.filter((a) => !a.archived)}
          reloadAll={async () => { await Promise.all([reload(), life.reload()]); }}
          onClose={() => setTrxForm(null)}
        />
      )}

      {detail && (
        <DetailModal
          business={detail}
          trx={trxOf(trx, detail.id)}
          onTrx={(t) => setTrxForm({ business: detail, kind: t.kind, editing: t })}
          onDocs={setDocsFor}
          reload={reload}
          onClose={() => setDetail(null)}
        />
      )}

      {docsFor && (
        <Modal title={`Dokumen · ${kindLabel[docsFor.kind]} ${formatRupiah(Number(docsFor.amount))}`} open onClose={() => setDocsFor(null)}>
          <DocList refType="business_trx" refId={docsFor.id} />
        </Modal>
      )}
    </div>
  );
}

function BusinessForm({ business, reload, onClose, onDeleted }: {
  business: Business | null;
  reload: () => Promise<void>;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [name, setName] = useState(business?.name ?? '');
  const [kind, setKind] = useState<Business['kind']>(business?.kind ?? 'bisnis');
  const [note, setNote] = useState(business?.note ?? '');
  const [status, setStatus] = useState<Business['status']>(business?.status ?? 'aktif');

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = { name: name.trim(), kind, note: note.trim(), status };
    const op = business
      ? supabase.from('businesses').update(payload).eq('id', business.id)
      : supabase.from('businesses').insert(payload);
    if (await run(op, reload)) onClose();
  }

  async function remove() {
    if (!business) return;
    if (!confirm(`Hapus bisnis "${business.name}" beserta seluruh riwayat modal & bagi hasilnya?`)) return;
    if (await run(supabase.from('businesses').delete().eq('id', business.id), reload)) onDeleted();
  }

  return (
    <Modal title={business ? 'Edit bisnis' : 'Bisnis baru'} open onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Nama bisnis / partner">
          <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Kebun Strawberry, KMP, Toko A" />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Jenis">
            <select className="input" value={kind} onChange={(e) => setKind(e.target.value as Business['kind'])}>
              <option value="bisnis">Bisnis saya</option>
              <option value="partner">Partner / titip modal</option>
              <option value="lainnya">Lainnya</option>
            </select>
          </Field>
          <Field label="Status">
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value as Business['status'])}>
              <option value="aktif">Aktif</option>
              <option value="selesai">Selesai</option>
            </select>
          </Field>
        </div>
        <Field label="Catatan">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opsional" />
        </Field>
        <button className="btn-gold w-full" disabled={!name.trim()}>Simpan</button>
        {business && <button type="button" className="btn-ghost w-full text-block-300" onClick={remove}><Trash2 size={15} /> Hapus bisnis</button>}
      </form>
    </Modal>
  );
}

function TrxForm({ business, kind, accounts, reloadAll, onClose }: {
  business: Business;
  kind: TrxKind;
  accounts: { id: string; name: string }[];
  reloadAll: () => Promise<void>;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [accountId, setAccountId] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const value = parseAmount(amount);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!value) return;
    setBusy(true);
    const ok = await run(
      supabase.from('business_trx').insert({ business_id: business.id, kind, amount: value, trx_date: date, account_id: accountId || null, note: note.trim() }),
      async () => {},
    );
    if (!ok) return setBusy(false);
    if (accountId) {
      await run(
        supabase.from('transactions').insert({
          account_id: accountId,
          kind: kind === 'modal_masuk' ? 'keluar' : 'masuk',
          amount: value,
          category: kind === 'bagi_hasil' ? 'Investasi' : 'Lainnya',
          note: `${kindLabel[kind]} ${business.name}`,
          trx_date: date,
        }),
        async () => {},
      );
    }
    await reloadAll();
    setBusy(false);
    onClose();
  }

  return (
    <Modal title={`${kindLabel[kind]} · ${business.name}`} open onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Jumlah"><MoneyInput value={amount} onChange={setAmount} autoFocus /></Field>
        <Field label="Tanggal"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Dompet (opsional)">
          <select className="input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            <option value="">Tidak dicatat ke dompet</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
        <p className="-mt-2 text-xs text-muted">
          {kind === 'bagi_hasil'
            ? 'Kalau dompet dipilih, pemasukan ini ikut tercatat di Dompet & Transaksi (kategori Investasi) dan dihitung untuk zakat 2,5%.'
            : 'Kalau dompet dipilih, perpindahan uang ini ikut tercatat di Dompet & Transaksi.'}
        </p>
        <Field label="Catatan"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opsional" /></Field>
        <button className="btn-gold w-full" disabled={!value || busy}>{busy ? 'Menyimpan...' : 'Simpan'}</button>
      </form>
    </Modal>
  );
}

function DetailModal({ business, trx, onTrx, onDocs, reload, onClose }: {
  business: Business;
  trx: BusinessTrx[];
  onTrx: (t: BusinessTrx) => void;
  onDocs: (t: BusinessTrx) => void;
  reload: () => Promise<void>;
  onClose: () => void;
}) {
  async function remove(t: BusinessTrx) {
    if (!confirm(`Hapus catatan ${kindLabel[t.kind].toLowerCase()} ${formatRupiah(Number(t.amount))}?`)) return;
    if (await run(supabase.from('business_trx').delete().eq('id', t.id), reload)) onClose();
  }

  return (
    <Modal title={`Riwayat · ${business.name}`} open onClose={onClose}>
      <div className="mb-4 grid grid-cols-1 gap-2 text-xs sm:grid-cols-3 sm:text-center">
        <div className="flex items-center justify-between rounded-xl bg-subtle px-3 py-2 sm:block sm:px-2">
          <p className="text-muted">Disetor</p>
          <p className="num font-semibold sm:mt-1">{formatRupiah(modalMasuk(trx, business.id))}</p>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-subtle px-3 py-2 sm:block sm:px-2">
          <p className="text-muted">Ditarik</p>
          <p className="num font-semibold sm:mt-1">{formatRupiah(modalTarik(trx, business.id))}</p>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-subtle px-3 py-2 sm:block sm:px-2">
          <p className="text-muted">Bagi hasil</p>
          <p className="num font-semibold text-pass-300 sm:mt-1">{formatRupiah(bagiHasilTotal(trx, business.id))}</p>
        </div>
      </div>
      {trx.length ? (
        <ul className="divide-y divide-line">
          {trx.map((t) => (
            <li key={t.id} className="py-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] ${t.kind === 'bagi_hasil' ? 'bg-pass-900 text-pass-300' : 'bg-subtle text-muted'}`}>
                  {kindLabel[t.kind]}
                </span>
                <p className="num font-medium">{formatRupiah(Number(t.amount))}</p>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <p className="min-w-0 flex-1 break-words text-xs text-muted">
                  {formatDate(t.trx_date)}
                  {t.note ? ` · ${t.note}` : ''}
                  {t.kind === 'bagi_hasil' ? (t.zakat_paid ? ' · zakat sudah' : ' · zakat belum') : ''}
                </p>
                <div className="flex shrink-0 items-center">
                  <button aria-label="Dokumen" onClick={() => onDocs(t)} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:text-gold-300"><Paperclip size={15} /></button>
                  <button aria-label="Edit" onClick={() => onTrx(t)} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:text-gold-300"><Pencil size={15} /></button>
                  <button aria-label="Hapus" onClick={() => remove(t)} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:text-block-300"><Trash2 size={15} /></button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Belum ada catatan. Pakai tombol Setor / Bagi hasil di daftar bisnis.</Empty>
      )}
      {trx.some((t) => t.kind === 'bagi_hasil') && (
        <p className="mt-4 flex items-center gap-2 text-xs text-muted"><TrendingDown size={13} /> Bagi hasil yang belum dizakati dihitung otomatis di menu Zakat (2,5%).</p>
      )}
    </Modal>
  );
}
