import { useState, type FormEvent } from 'react';
import { HandCoins, Settings2 } from 'lucide-react';
import { run, useLifeData } from '../lib/useLifeData';
import { addMonths, useInvestSub } from '../lib/investSub';
import { useSettings } from '../lib/settings';
import { supabase } from '../lib/supabase';
import { accountBalance, addDays, formatDate, formatRupiah, hijriLabel, hijriToDate, isTransfer, parseAmount, todayISO } from '../lib/format';
import { Empty, Field, Modal, MoneyInput, PageHeader, Section, Stat } from '../components/ui';

const RATE = 0.025;

export default function ZakatPage() {
  const life = useLifeData();
  const inv = useInvestSub();
  const { settings, loading: settingsLoading, save } = useSettings();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [payAmount, setPayAmount] = useState<number | null>(null);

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

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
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
                <span className="text-muted">{label}</span>
                <span className={`num ${color ?? ''}`}>{formatRupiah(value)}</span>
              </li>
            ))}
            <li className="flex justify-between gap-3 border-t border-line pt-2 font-semibold">
              <span>Total harta</span>
              <span className="num">{formatRupiah(wealth)}</span>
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
            <li className="flex justify-between"><span className="text-muted">Pemasukan bulan ini</span><span className="num">{formatRupiah(monthIncome)}</span></li>
            <li className="flex justify-between"><span className="text-muted">Nisab bulanan</span><span className="num">{formatRupiah(incomeNisab)}</span></li>
            <li className="flex justify-between border-t border-line pt-2 font-semibold"><span>Zakat 2,5%</span><span className="num">{formatRupiah(zakatIncome)}</span></li>
          </ul>
          <p className="mt-3 text-xs text-muted">Banyak ulama membolehkan zakat penghasilan dibayar tiap gajian bila sudah capai nisab bulanan. Pilih salah satu cara (maal tahunan atau penghasilan bulanan) agar tidak dobel.</p>
          <button className="btn-ghost mt-4 w-full" disabled={!zakatIncome} onClick={() => setPayAmount(Math.round(zakatIncome))}>
            <HandCoins size={18} /> Bayar zakat penghasilan
          </button>
        </Section>
      </div>

      <Section title="Riwayat bayar zakat tahun ini" className="mt-6">
        {paidList.length ? (
          <ul className="divide-y divide-line">
            {paidList.map((t) => (
              <li key={t.id} className="flex justify-between gap-3 py-3 text-sm">
                <span className="truncate">{formatDate(t.trx_date)} · {t.note || 'Zakat'}</span>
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
          <div className="grid grid-cols-3 gap-2">
            <select className="input" value={hd || 1} onChange={(e) => setH(`${hy || 1447}-${String(hm || 9).padStart(2, '0')}-${String(e.target.value).padStart(2, '0')}`)} aria-label="Tanggal hijriah">
              {Array.from({ length: daysInHijriMonth }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
            </select>
            <select className="input" value={hm || 9} onChange={(e) => setH(`${hy || 1447}-${String(e.target.value).padStart(2, '0')}-${String(hd || 1).padStart(2, '0')}`)} aria-label="Bulan hijriah">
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
