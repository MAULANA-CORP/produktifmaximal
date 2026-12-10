import { useState, type FormEvent } from 'react';
import { HandCoins, Settings2 } from 'lucide-react';
import { run, useLifeData } from '../lib/useLifeData';
import { addMonths, useInvestSub } from '../lib/investSub';
import { useBusinesses } from '../lib/business';
import { useMurabahah } from '../lib/murabahah';
import { useSettings } from '../lib/settings';
import { supabase } from '../lib/supabase';
import { accountBalance, addDays, formatDate, formatRupiah, hijriLabel, hijriToDate, isTransfer, parseAmount, todayISO } from '../lib/format';
import { Empty, Field, Modal, MoneyInput, PageHeader, Section, Stat } from '../components/ui';

const RATE = 0.025;

type IncomeItem = { id: string; table: 'business_trx' | 'murabahah_payments'; date: string; source: string; amount: number };

function PayUsahaModal({ amount, items, accounts, after, onClose }: {
  amount: number;
  items: IncomeItem[];
  accounts: { id: string; name: string }[];
  after: () => Promise<void>;
  onClose: () => void;
}) {
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!accountId || !amount) return;
    setBusy(true);
    const ok = await run(
      supabase.from('transactions').insert({
        kind: 'keluar',
        amount,
        account_id: accountId,
        category: 'Zakat',
        note: note.trim() || `Zakat pendapatan usaha (${items.length} transaksi)`,
        trx_date: todayISO(),
      }),
      async () => {},
    );
    if (!ok) return setBusy(false);
    const bizIds = items.filter((i) => i.table === 'business_trx').map((i) => i.id);
    const murIds = items.filter((i) => i.table === 'murabahah_payments').map((i) => i.id);
    if (bizIds.length) await supabase.from('business_trx').update({ zakat_paid: true }).in('id', bizIds);
    if (murIds.length) await supabase.from('murabahah_payments').update({ zakat_paid: true }).in('id', murIds);
    await after();
    setBusy(false);
    onClose();
  }

  return (
    <Modal title="Bayar zakat pendapatan usaha" open onClose={onClose}>
      {accounts.length === 0 ? (
        <p className="text-sm text-muted">Buat dompet dulu di menu Keuangan.</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-muted">
            {items.length} pendapatan senilai {formatRupiah(items.reduce((s, i) => s + i.amount, 0))} akan ditandai sudah dizakati.
          </p>
          <Field label="Zakat 2,5%"><input className="input num" value={formatRupiah(amount)} readOnly /></Field>
          <Field label="Dari dompet">
            <select className="input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
          <Field label="Disalurkan ke"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="BAZNAS, masjid, mustahik..." /></Field>
          <button className="btn-gold w-full" disabled={busy || !accountId}>{busy ? 'Menyimpan...' : 'Catat pembayaran & tandai lunas'}</button>
        </form>
      )}
    </Modal>
  );
}

export default function ZakatPage() {
  const life = useLifeData();
  const inv = useInvestSub();
  const biz = useBusinesses();
  const mur = useMurabahah();
  const { settings, loading: settingsLoading, save } = useSettings();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [payAmount, setPayAmount] = useState<number | null>(null);
  const [payUsaha, setPayUsaha] = useState(false);

  if (life.loading || inv.loading || settingsLoading) return <p className="text-sm text-muted">Memuat...</p>;
  if (life.error || inv.error) return <p className="rounded-xl bg-block-900 px-4 py-3 text-block-300">{life.error ?? inv.error}</p>;

  const { data } = life;
  const today = todayISO();
  const year = today.slice(0, 4);
  const month = today.slice(0, 7);

  const cash = data.accounts.filter((a) => !a.archived).reduce((s, a) => s + Math.max(0, accountBalance(a.opening_balance, data.transactions, a.id)), 0);
  const investments = inv.data.investments.reduce((s, i) => s + Number(i.units) * Number(i.current_price), 0);
  const receivables = data.debts.filter((d) => !d.settled && d.direction === 'piutang').reduce((s, d) => s + Number(d.amount), 0);
  const debtsDue = data.debts.filter((d) => !d.settled && d.direction === 'utang' && (!d.due_date || d.due_date <= addMonths(today, 1))).reduce((s, d) => s + Number(d.amount), 0);
  const wealth = Math.max(0, cash + investments + receivables - debtsDue);
  const nisabGrams = Number(settings.nisab_grams) || 85;
  const nisab = nisabGrams * Number(settings.gold_price_per_gram);
  const reached = wealth >= nisab;
  const haulDue = settings.zakat_haul_start ? addDays(settings.zakat_haul_start, 354) : null;
  const haulHijri = settings.zakat_haul_hijri ?? '';
  const haulDone = haulDue ? haulDue <= today : false;
  const zakatMaal = reached ? wealth * RATE : 0;

  const monthIncome = data.transactions.filter((t) => t.kind === 'masuk' && !isTransfer(t) && t.trx_date.startsWith(month)).reduce((s, t) => s + Number(t.amount), 0);
  const incomeNisab = nisab / 12;
  const zakatIncome = monthIncome >= incomeNisab ? monthIncome * RATE : 0;

  const paidList = data.transactions.filter((t) => t.kind === 'keluar' && t.category === 'Zakat' && t.trx_date.startsWith(year));
  const paidYear = paidList.reduce((s, t) => s + Number(t.amount), 0);

  const bizName = new Map(biz.businesses.map((b) => [b.id, b.name]));
  const murName = new Map(mur.contracts.map((c) => [c.id, c.counterparty]));
  const incomeItems = [
    ...biz.trx
      .filter((t) => t.kind === 'bagi_hasil' && !t.zakat_paid)
      .map((t) => ({ id: t.id, table: 'business_trx' as const, date: t.trx_date, source: bizName.get(t.business_id) ?? 'Bisnis', amount: Number(t.amount) })),
    ...mur.payments
      .filter((p) => !p.zakat_paid && Number(p.profit) > 0)
      .map((p) => ({ id: p.id, table: 'murabahah_payments' as const, date: p.pay_date, source: `Imbal hasil ${murName.get(p.contract_id) ?? 'murabahah'}`, amount: Number(p.profit) })),
  ].sort((a, b) => (a.date < b.date ? 1 : -1));
  const incomeBase = incomeItems.reduce((s, i) => s + i.amount, 0);
  const zakatUsaha = Math.round(incomeBase * RATE);

  const rows: [string, number, string?][] = [
    ['Saldo semua dompet', cash],
    ['Nilai investasi', investments],
    ['Piutang yang bisa ditagih', receivables],
    ['Dikurangi utang jatuh tempo', -debtsDue, 'text-block-300'],
  ];

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="Keuangan"
        title="Zakat"
        subtitle="Dihitung otomatis dari dompet, investasi, dan utang-piutang kamu."
        action={<button className="btn-ghost" onClick={() => setSettingsOpen(true)}><Settings2 size={16} /> Harga emas & haul</button>}
      />

      <div className="mb-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4">
        <Stat label="Harta kena zakat" value={formatRupiah(wealth)} tone="gold" />
        <Stat label={`Nisab (${nisabGrams} gr emas)`} value={formatRupiah(nisab)} hint={`${formatRupiah(Number(settings.gold_price_per_gram))} / gram`} />
        <Stat label="Zakat maal (2,5%)" value={formatRupiah(zakatMaal)} tone={reached ? 'pass' : 'ink'} hint={reached ? 'sudah capai nisab' : 'belum capai nisab'} />
        <Stat label="Dibayar tahun ini" value={formatRupiah(paidYear)} hint={`${paidList.length} kali`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Zakat maal">
          <ul className="space-y-2 text-sm">
            {rows.map(([label, value, color]) => (
              <li key={label} className="flex justify-between gap-3">
                <span className="min-w-0 text-muted">{label}</span>
                <span className={`num shrink-0 text-right ${color ?? ''}`}>{formatRupiah(value)}</span>
              </li>
            ))}
            <li className="flex justify-between gap-3 border-t border-line pt-2 font-semibold">
              <span className="min-w-0">Total harta</span>
              <span className="num shrink-0 text-right">{formatRupiah(wealth)}</span>
            </li>
          </ul>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-subtle">
            <div className={`h-full rounded-full ${reached ? 'bg-pass-300' : 'bg-gold-300'}`} style={{ width: `${Math.min(100, (wealth / nisab) * 100)}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted">{reached ? 'Harta sudah melewati nisab.' : `Kurang ${formatRupiah(nisab - wealth)} lagi untuk capai nisab.`}</p>
          <p className="mt-3 text-sm">
            {!haulHijri
              ? 'Atur tanggal mulai haul di kalender hijriah (misal 1 Ramadan 1447 H) agar tahu kapan wajib bayar.'
              : haulDone
                ? <span className="text-pass-300">Haul sudah 1 tahun hijriah sejak {hijriLabel(haulHijri)}. Saatnya bayar.</span>
                : <span className="text-muted">Haul jatuh pada {hijriLabel(haulHijri)} + 1 tahun, sekitar {haulDue ? formatDate(haulDue) : '-'} (masehi).</span>}
          </p>
          <button className="btn-gold mt-4 w-full" disabled={!zakatMaal} onClick={() => setPayAmount(Math.round(zakatMaal))}>
            <HandCoins size={18} /> Bayar zakat maal {zakatMaal ? formatRupiah(zakatMaal) : ''}
          </button>
        </Section>

        <Section title="Zakat penghasilan bulan ini">
          <ul className="space-y-2 text-sm">
            <li className="flex justify-between gap-3"><span className="min-w-0 text-muted">Pemasukan bulan ini</span><span className="num shrink-0 text-right">{formatRupiah(monthIncome)}</span></li>
            <li className="flex justify-between gap-3"><span className="min-w-0 text-muted">Nisab bulanan</span><span className="num shrink-0 text-right">{formatRupiah(incomeNisab)}</span></li>
            <li className="flex justify-between gap-3 border-t border-line pt-2 font-semibold"><span className="min-w-0">Zakat 2,5%</span><span className="num shrink-0 text-right">{formatRupiah(zakatIncome)}</span></li>
          </ul>
          <p className="mt-3 text-xs text-muted">Banyak ulama membolehkan zakat penghasilan dibayar tiap gajian bila sudah capai nisab bulanan. Pilih salah satu cara (maal tahunan atau penghasilan bulanan) agar tidak dobel.</p>
          <button className="btn-ghost mt-4 w-full" disabled={!zakatIncome} onClick={() => setPayAmount(Math.round(zakatIncome))}>
            <HandCoins size={18} /> Bayar zakat penghasilan
          </button>
        </Section>
      </div>

      <Section title="Zakat pendapatan usaha (2,5%)" className="mt-6">
        <p className="mb-3 text-sm text-muted">
          Bagi hasil bisnis dan imbal hasil murabahah/mudharabah yang belum dizakati. Zakatnya 2,5% dari pendapatan yang diterima.
        </p>
        {incomeItems.length ? (
          <>
            <ul className="divide-y divide-line">
              {incomeItems.map((i) => (
                <li key={i.id} className="py-3 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0 flex-1 break-words font-medium leading-snug">{i.source}</span>
                    <span className="num shrink-0">{formatRupiah(i.amount)}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-3 text-xs">
                    <span className="num text-muted">{formatDate(i.date)}</span>
                    <span className="num shrink-0 text-gold-300">Zakat 2,5%: {formatRupiah(Math.round(i.amount * RATE))}</span>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3 text-sm">
              <span className="min-w-0 text-muted">Pendapatan belum dizakati</span>
              <span className="num shrink-0 text-right font-semibold">{formatRupiah(incomeBase)}</span>
            </div>
            <button className="btn-gold mt-3 w-full" disabled={!zakatUsaha} onClick={() => setPayUsaha(true)}>
              <HandCoins size={18} /> Bayar zakat pendapatan usaha {formatRupiah(zakatUsaha)}
            </button>
          </>
        ) : (
          <Empty>Belum ada bagi hasil atau imbal yang belum dizakati. Catat di menu Bisnis & Modal / Murabahah.</Empty>
        )}
      </Section>

      <Section title="Riwayat bayar zakat tahun ini" className="mt-6">
        {paidList.length ? (
          <ul className="divide-y divide-line">
            {paidList.map((t) => (
              <li key={t.id} className="flex justify-between gap-3 py-3 text-sm">
                <span className="min-w-0 flex-1 break-words">{formatDate(t.trx_date)} · {t.note || 'Zakat'}</span>
                <span className="num shrink-0">{formatRupiah(Number(t.amount))}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Belum ada pembayaran zakat tercatat tahun ini.</Empty>
        )}
      </Section>

      <p className="mt-6 text-xs text-muted">Dari mana angkanya: zakat maal 2,5% dari harta yang sudah mencapai nisab dan haul 1 tahun. Nisab = {nisabGrams} gram emas (timbangan zakat yang dipakai mayoritas ulama), dikali harga emas hari ini yang kamu isi di pengaturan. Tanggal haul diambil dari "tanggal mulai haul" yang kamu atur sendiri (misal 1 Ramadan). Zakat penghasilan 2,5% dari pemasukan bulanan bila sudah capai nisab / 12. Perhitungan ini panduan praktis; untuk kasus khusus (usaha, pertanian, emas fisik) konsultasikan dengan amil zakat atau ustadz terpercaya.</p>

      {settingsOpen && <SettingsModal initialPrice={Number(settings.gold_price_per_gram)} haulHijri={haulHijri} initialGrams={nisabGrams} save={save} onClose={() => setSettingsOpen(false)} />}
      {payAmount !== null && <PayZakatModal amount={payAmount} accounts={data.accounts.filter((a) => !a.archived)} reload={life.reload} onClose={() => setPayAmount(null)} />}
      {payUsaha && (
        <PayUsahaModal
          amount={zakatUsaha}
          items={incomeItems}
          accounts={data.accounts.filter((a) => !a.archived)}
          after={async () => { await Promise.all([life.reload(), biz.reload(), mur.reload()]); }}
          onClose={() => setPayUsaha(false)}
        />
      )}
    </div>
  );
}

function SettingsModal({ initialPrice, haulHijri, initialGrams, save, onClose }: { initialPrice: number; haulHijri: string; initialGrams: number; save: (p: { gold_price_per_gram: number; zakat_haul_hijri: string | null; zakat_haul_start: string | null; nisab_grams: number }) => Promise<boolean>; onClose: () => void }) {
  const [price, setPrice] = useState(String(Math.round(initialPrice)));
  const [h, setH] = useState(haulHijri || '1447-09-01');
  const [grams, setGrams] = useState(String(initialGrams));

  const converted = hijriToDate(h);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (parseAmount(price) && (await save({ gold_price_per_gram: parseAmount(price), zakat_haul_hijri: h || null, zakat_haul_start: converted || null, nisab_grams: Number(grams) || 85 }))) onClose();
  }

  const [hy, hm, hd] = h.split('-').map(Number);
  const daysInHijriMonth = [30, 29, 30, 29, 30, 29, 30, 29, 30, 29, 30, 29][Math.max(0, Math.min(11, (hm || 1) - 1))];

  return (
    <Modal title="Harga emas & haul" open onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Harga emas per gram"><MoneyInput value={price} onChange={setPrice} /></Field>
        <p className="-mt-2 text-xs text-muted">Cek harga emas Antam hari ini lalu perbarui sebulan sekali.</p>
        <Field label="Nisab (gram emas)"><input className="input num" inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value.replace(/[^\d.]/g, ''))} placeholder="85" /></Field>
        <p className="-mt-2 text-xs text-muted">Standar 85 gram (20 dinar). Kalau pendapat madzhab lain memakai 96 atau 126,25 gram, ganti di sini.</p>
        <Field label="Tanggal mulai haul (kalender hijriah)">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[80px_1fr_96px]">
            <select className="input" value={hd || 1} onChange={(e) => setH(`${hy || 1447}-${String(hm || 9).padStart(2, '0')}-${String(e.target.value).padStart(2, '0')}`)} aria-label="Tanggal hijriah">
              {Array.from({ length: daysInHijriMonth }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
            </select>
            <select className="input col-span-2 order-first sm:order-none sm:col-span-1" value={hm || 9} onChange={(e) => setH(`${hy || 1447}-${String(e.target.value).padStart(2, '0')}-${String(hd || 1).padStart(2, '0')}`)} aria-label="Bulan hijriah">
              {['Muharam', 'Safar', 'Rabiul Awal', 'Rabiul Akhir', 'Jumadil Awal', 'Jumadil Akhir', 'Rajab', 'Syaaban', 'Ramadan', 'Syawal', 'Dzulqaidah', 'Dzulhijjah'].map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
            <select className="input" value={hy || 1447} onChange={(e) => setH(`${e.target.value}-${String(hm || 9).padStart(2, '0')}-${String(hd || 1).padStart(2, '0')}`)} aria-label="Tahun hijriah">
              {Array.from({ length: 10 }, (_, i) => <option key={i} value={1440 + i}>{1440 + i}</option>)}
            </select>
          </div>
        </Field>
        <p className="-mt-2 text-xs text-muted">Haul dihitung dengan kalender hijriah sesuai syariat, 1 tahun = ±354 hari. Contoh: 1 Ramadan 1447 H ≈ 26 Februari 2026 M. Zakat wajib saat 1 Ramadan 1448 H tiba.</p>
        {converted && <p className="rounded-xl bg-subtle px-4 py-3 text-sm">Setara masehi: <span className="num font-semibold text-gold-300">{formatDate(converted)}</span></p>}
        <button className="btn-gold w-full" disabled={!parseAmount(price)}>Simpan</button>
      </form>
    </Modal>
  );
}

function PayZakatModal({ amount: initial, accounts, reload, onClose }: { amount: number; accounts: { id: string; name: string }[]; reload: () => Promise<void>; onClose: () => void }) {
  const [amount, setAmount] = useState(String(initial));
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [note, setNote] = useState('');
  const value = parseAmount(amount);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!value || !accountId) return;
    const ok = await run(supabase.from('transactions').insert({ kind: 'keluar', amount: value, account_id: accountId, category: 'Zakat', note: note.trim() || 'Bayar zakat', trx_date: todayISO() }), reload);
    if (ok) onClose();
  }

  return (
    <Modal title="Bayar zakat" open onClose={onClose}>
      {accounts.length === 0 ? (
        <p className="text-sm text-muted">Buat dompet dulu di menu Keuangan.</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Jumlah"><MoneyInput value={amount} onChange={setAmount} /></Field>
          <Field label="Dari dompet">
            <select className="input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
          <Field label="Disalurkan ke"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="BAZNAS, masjid, mustahik..." /></Field>
          <button className="btn-gold w-full" disabled={!value}>Catat pembayaran</button>
        </form>
      )}
    </Modal>
  );
}
