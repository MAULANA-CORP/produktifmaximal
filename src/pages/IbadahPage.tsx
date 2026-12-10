import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BookOpen, CalendarClock, MapPin, Moon, Plus, RotateCcw, Target, Trash2 } from 'lucide-react';
import { supabase, type QuranLog } from '../lib/supabase';
import { useSettings } from '../lib/settings';
import { run } from '../lib/useLifeData';
import { fetchPrayerTimes } from '../lib/prayer';
import { formatDate, todayISO } from '../lib/format';
import { Empty, Field, Modal, PageHeader, Section, Stat } from '../components/ui';

const QURAN_PAGES = 604;
type Timings = Record<string, string>;

function toMinutes(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export default function IbadahPage() {
  const { settings, loading: settingsLoading, save } = useSettings();
  const [timings, setTimings] = useState<Timings | null>(null);
  const [hijri, setHijri] = useState('');
  const [prayerError, setPrayerError] = useState<string | null>(null);
  const [cityOpen, setCityOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const [logs, setLogs] = useState<QuranLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [pages, setPages] = useState('');
  const [note, setNote] = useState('');
  const [khatamOpen, setKhatamOpen] = useState(false);

  async function khatamLagi() {
    if (!confirm('Mulai siklus khatam baru dari halaman 1? Riwayat tilawah kamu tetap tersimpan, hitungan mundur berjalan mulai sekarang.')) return;
    const base = (Number(settings.tilawah_base_pages) || 0) + (startPage - 1) + cyclePages;
    await save({ tilawah_base_pages: base, tilawah_start_page: 1 });
  }

  const reloadLogs = useCallback(async () => {
    const { data, error } = await supabase.from('quran_logs').select('id, log_date, pages, note').gte('log_date', `${Number(todayISO().slice(0, 4)) - 1}-01-01`).order('log_date', { ascending: false }).order('created_at', { ascending: false });
    if (error) setLogsError('Catatan Quran gagal dimuat.');
    else {
      setLogsError(null);
      setLogs(data ?? []);
    }
    setLogsLoading(false);
  }, []);

  useEffect(() => {
    reloadLogs();
  }, [reloadLogs]);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (settingsLoading) return;
    setTimings(null);
    setPrayerError(null);
    (async () => {
      const res = await fetchPrayerTimes(settings.city, settings.country, todayISO());
      if ('error' in res) setPrayerError(res.error);
      else {
        setTimings(res.timings);
        setHijri(res.hijri);
      }
    })();
  }, [settings.city, settings.country, settingsLoading]);

  async function addLog(e: FormEvent) {
    e.preventDefault();
    const n = Number(pages);
    if (!n || n < 1) return;
    if (await run(supabase.from('quran_logs').insert({ pages: Math.round(n), note: note.trim(), log_date: todayISO() }), reloadLogs)) {
      setPages('');
      setNote('');
    }
  }

  const today = todayISO();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const prayers = timings ? Object.entries(timings).filter(([k]) => k !== 'Terbit') : [];
  const next = prayers.find(([, t]) => toMinutes(t) > nowMin) ?? prayers[0];
  const minsToNext = next ? (toMinutes(next[1]) - nowMin + 1440) % 1440 : 0;

  const todayPages = logs.filter((l) => l.log_date === today).reduce((s, l) => s + l.pages, 0);
  const monthPages = logs.filter((l) => l.log_date.startsWith(today.slice(0, 7))).reduce((s, l) => s + l.pages, 0);
  const yearPages = logs.filter((l) => l.log_date.startsWith(today.slice(0, 4))).reduce((s, l) => s + l.pages, 0);
  const startPage = Math.max(1, Number(settings.tilawah_start_page) || 1);
  const startBase = (Number(settings.tilawah_base_pages) || 0) + (startPage - 1);
  const cyclePages = Math.max(0, yearPages - startBase);
  const khatam = Math.floor(startBase / QURAN_PAGES) + Math.floor(yearPages / QURAN_PAGES);
  const cycleTotal = QURAN_PAGES - startPage + 1;
  const progress = Math.min(100, (cyclePages / cycleTotal) * 100);
  const targetDays = settings.tilawah_target_days ?? null;
  const perDay = targetDays ? Math.ceil((cycleTotal - (cyclePages % cycleTotal)) / Math.max(1, targetDays)) : 0;
  const days = new Set(logs.map((l) => l.log_date));
  let streak = 0;
  for (let i = days.has(today) ? 0 : -1; days.has(todayISO(i)); i--) streak++;

  return (
    <div className="animate-rise">
      <PageHeader eyebrow="Produktivitas" title="Ibadah" subtitle="Jadwal sholat jadi jangkar hari, tilawah jadi kebiasaan." />

      <div className="grid gap-6 lg:grid-cols-5">
        <Section
          title="Jadwal sholat hari ini"
          className="lg:col-span-3"
          action={
            <button className="btn-ghost" onClick={() => setCityOpen(true)}>
              <MapPin size={16} /> {settings.city}
            </button>
          }
        >
          {prayerError && <p className="rounded-xl bg-block-900 px-4 py-3 text-sm text-block-300">{prayerError}</p>}
          {!timings && !prayerError && <p className="text-sm text-muted">Memuat jadwal...</p>}
          {timings && next && (
            <>
              <div className="mb-5 flex items-center gap-4 rounded-2xl border border-gold-300/40 bg-subtle p-5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold-300 text-[#0B0B0B]"><Moon size={20} /></span>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-gold-300">Berikutnya</p>
                  <p className="text-2xl font-bold">{next[0]} <span className="num font-medium">{next[1]}</span></p>
                  <p className="text-sm text-muted">{minsToNext >= 60 ? `${Math.floor(minsToNext / 60)} jam ${minsToNext % 60} menit lagi` : `${minsToNext} menit lagi`}</p>
                </div>
              </div>
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {Object.entries(timings).map(([name, time]) => (
                  <li key={name} className={`rounded-xl border p-3 text-center transition-colors ${next[0] === name ? 'border-gold-300 bg-gold-300/10' : 'border-line'}`}>
                    <p className="text-xs text-muted">{name}</p>
                    <p className="num mt-1 font-medium">{time}</p>
                  </li>
                ))}
              </ul>
              {hijri && <p className="mt-4 text-xs text-muted">{hijri} H · Metode Kemenag RI</p>}
            </>
          )}
        </Section>

        <div className="grid grid-cols-2 gap-3 lg:col-span-2 lg:grid-cols-1">
          <Stat label="Tilawah hari ini" value={`${todayPages} hal`} tone={todayPages ? 'pass' : 'ink'} hint={streak ? `${streak} hari beruntun` : 'mulai 1 halaman'} />
          <Stat label="Bulan ini" value={`${monthPages} hal`} tone="gold" hint={`${(monthPages / 20).toFixed(1)} juz`} />
          <div className="card col-span-2 p-5 lg:col-span-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-wider text-muted">Menuju khatam {khatam ? `ke-${khatam + 1}` : ''}</p>
              <button onClick={() => setKhatamOpen(true)} aria-label="Pengaturan khatam" className="flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:text-gold-300"><Target size={15} /></button>
            </div>
            <p className="num mt-2 text-xl">{startPage + (cyclePages % cycleTotal) > QURAN_PAGES ? QURAN_PAGES : startPage + (cyclePages % cycleTotal)} / {QURAN_PAGES}</p>
            <p className="text-xs text-muted">siklus ini mulai dari halaman {startPage}</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-subtle">
              <div className="h-full rounded-full bg-gold-300 transition-all duration-500" style={{ width: `${progress}%` }} />
            </div>
            {targetDays && perDay > 0 ? (
              <p className="mt-2 text-xs text-gold-300 inline-flex items-center gap-1"><CalendarClock size={13} /> Target {targetDays} hari: {perDay} hal/hari</p>
            ) : (
              <button className="mt-2 inline-flex items-center gap-1 text-xs text-gold-300 hover:underline" onClick={() => setKhatamOpen(true)}><CalendarClock size={13} /> Pasang target khatam</button>
            )}
            {khatam > 0 && <p className="mt-2 text-xs text-pass-300">Alhamdulillah, sudah {khatam}x khatam.</p>}
            {cyclePages >= cycleTotal ? (
              <button className="btn-gold mt-3 w-full inline-flex items-center justify-center gap-2 !py-2 text-sm" onClick={khatamLagi}>
                <RotateCcw size={15} /> Khatam lagi, mulai dari awal
              </button>
            ) : (
              <button className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-line px-3 py-2 text-center text-xs leading-snug text-muted transition-colors hover:border-gold-300 hover:text-gold-300" onClick={() => setKhatamOpen(true)}>
                <RotateCcw size={13} className="shrink-0" /> Atur posisi mulai siklus (misal: mulai halaman 250)
              </button>
            )}
          </div>
        </div>
      </div>

      <Section title="Catat tilawah" className="mt-6">
        <form onSubmit={addLog} className="grid gap-3 sm:grid-cols-[140px_1fr_auto]">
          <input className="input num" inputMode="numeric" value={pages} onChange={(e) => setPages(e.target.value.replace(/\D/g, ''))} placeholder="Halaman" aria-label="Jumlah halaman" />
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Surah / juz (opsional), misal: Al-Kahfi" />
          <button className="btn-gold" disabled={!Number(pages)}><Plus size={18} /> Catat</button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {[1, 2, 4, 10, 20].map((n) => (
            <button key={n} type="button" onClick={() => setPages(String(n))} className="min-h-[40px] rounded-lg border border-line px-3.5 text-xs text-muted transition-colors hover:border-gold-300 hover:text-gold-300">
              {n === 20 ? '1 juz' : `${n} hal`}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {logsLoading && <p className="text-sm text-muted">Memuat...</p>}
          {logsError && <p className="rounded-xl bg-block-900 px-4 py-3 text-sm text-block-300">{logsError}</p>}
          {!logsLoading && !logsError && (logs.length ? (
            <ul className="divide-y divide-line">
              {logs.slice(0, 30).map((l) => (
                <li key={l.id} className="group flex items-center gap-3 py-3">
                  <BookOpen size={16} className="shrink-0 text-gold-300" />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm leading-snug line-clamp-2">{l.pages} halaman{l.note ? ` · ${l.note}` : ''}</p>
                    <p className="num text-xs text-muted">{l.log_date === today ? 'Hari ini' : formatDate(l.log_date)}</p>
                  </div>
                  <button onClick={() => confirm('Hapus catatan ini?') && run(supabase.from('quran_logs').delete().eq('id', l.id), reloadLogs)} aria-label="Hapus" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted hover:text-block-300 sm:opacity-0 sm:group-hover:opacity-100">
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Belum ada catatan. Target ringan: 4 halaman sehari = khatam tiap 5 bulan.</Empty>
          ))}
        </div>
      </Section>

      {cityOpen && <CityModal city={settings.city} country={settings.country} save={save} onClose={() => setCityOpen(false)} />}
      {khatamOpen && <KhatamModal startPage={startPage} targetDays={settings.tilawah_target_days} save={save} onClose={() => setKhatamOpen(false)} />}
    </div>
  );
}

function CityModal({ city: c0, country: n0, save, onClose }: { city: string; country: string; save: (p: { city: string; country: string }) => Promise<boolean>; onClose: () => void }) {
  const [city, setCity] = useState(c0);
  const [country, setCountry] = useState(n0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (city.trim() && (await save({ city: city.trim(), country: country.trim() || 'Indonesia' }))) onClose();
  }

  return (
    <Modal title="Lokasi jadwal sholat" open onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Kota"><input className="input" autoFocus value={city} onChange={(e) => setCity(e.target.value)} placeholder="Jakarta, Bandung, Surabaya..." /></Field>
        <Field label="Negara"><input className="input" value={country} onChange={(e) => setCountry(e.target.value)} /></Field>
        <button className="btn-gold w-full" disabled={!city.trim()}>Simpan lokasi</button>
      </form>
    </Modal>
  );
}

function KhatamModal({ startPage, targetDays, save, onClose }: { startPage: number; targetDays: number | null; save: (p: { tilawah_target_days: number | null; tilawah_start_page: number }) => Promise<boolean>; onClose: () => void }) {
  const [days, setDays] = useState(targetDays ? String(targetDays) : '');
  const [page, setPage] = useState(String(startPage));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const p = Math.max(1, Math.min(604, Number(page) || 1));
    if (await save({ tilawah_target_days: days ? Number(days) : null, tilawah_start_page: p })) onClose();
  }

  return (
    <Modal title="Posisi mulai & target khatam" open onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Siklus ini mulai dari halaman berapa?">
          <input className="input num" inputMode="numeric" value={page} onChange={(e) => setPage(e.target.value.replace(/\D/g, ''))} placeholder="1" />
        </Field>
        <p className="-mt-2 text-xs text-muted">Sudah terlanjur baca? Isi halaman mushaf tempat kamu berada sekarang, misal 250. Hitungan siklus dihitung dari sana sampai 604. Target tanggal per surah belum bisa dihitung otomatis — yang dipakai halaman mushaf.</p>
        <Field label="Target khatam dalam berapa hari?">
          <input className="input num" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ''))} placeholder="Misal: 180 (6 bulan)" />
        </Field>
        <p className="-mt-2 text-xs text-muted">
          {days && Number(days) > 0
            ? `Artinya sekitar ${Math.ceil((605 - (Number(page) || 1)) / Number(days))} halaman sehari.`
            : 'Kosongkan kalau tidak mau pakai target. Contoh: 180 hari dari halaman 1 = 4 halaman sehari.'}
        </p>
        <button className="btn-gold w-full">Simpan</button>
      </form>
    </Modal>
  );
}
