import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Send } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Field, PageHeader, Section } from '../components/ui';

type TgSettings = { bot_token: string; chat_id: string; enabled: boolean; reminder_hour: number };

const steps = [
  'Buka Telegram, cari @BotFather, kirim /newbot, kasih nama bebas (misal "Hidup Terpadu Rizky").',
  'BotFather kasih token panjang seperti 123456:ABC-xyz. Salin ke kolom Token bot di bawah.',
  'Buka bot baru kamu, tekan Start (wajib, kalau tidak bot tidak boleh kirim pesan ke kamu).',
  'Cari @userinfobot, tekan Start, dia balas angka "Id". Salin ke kolom Chat ID.',
  'Pilih jam pengingat, aktifkan, simpan, lalu tekan "Kirim tes sekarang".',
];

export default function TelegramPage() {
  const [form, setForm] = useState<TgSettings>({ bot_token: '', chat_id: '', enabled: false, reminder_hour: 6 });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'pass' | 'block'; text: string } | null>(null);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from('telegram_settings').select('bot_token, chat_id, enabled, reminder_hour').maybeSingle();
      if (error) setNotice({ tone: 'block', text: 'Gagal memuat pengaturan. Coba muat ulang halaman.' });
      if (data) setForm(data);
      setLoading(false);
    })();
  }, []);

  const set = <K extends keyof TgSettings>(k: K, v: TgSettings[K]) => setForm((f) => ({ ...f, [k]: v }));
  const ready = /^\d+:[\w-]{20,}$/.test(form.bot_token.trim()) && /^-?\d+$/.test(form.chat_id.trim());

  async function save(e?: FormEvent) {
    e?.preventDefault();
    setBusy(true);
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await supabase.from('telegram_settings').upsert({
      user_id: auth.user?.id,
      bot_token: form.bot_token.trim(),
      chat_id: form.chat_id.trim(),
      enabled: form.enabled && ready,
      reminder_hour: form.reminder_hour,
      updated_at: new Date().toISOString(),
    });
    setBusy(false);
    setNotice(error ? { tone: 'block', text: 'Gagal menyimpan. Coba lagi.' } : { tone: 'pass', text: form.enabled && ready ? `Tersimpan. Ringkasan akan dikirim tiap hari jam ${String(form.reminder_hour).padStart(2, '0')}.00 WIB.` : 'Tersimpan. Pengingat belum aktif.' });
    return !error;
  }

  async function test() {
    if (!(await save())) return;
    const { data, error } = await supabase.rpc('send_telegram_now');
    setNotice(
      error || !data
        ? { tone: 'block', text: 'Gagal mengirim. Pastikan token dan chat ID sudah benar.' }
        : { tone: 'pass', text: 'Terkirim. Cek Telegram kamu dalam beberapa detik. Kalau tidak masuk, pastikan kamu sudah tekan Start di bot kamu, lalu cek lagi token dan chat ID.' },
    );
  }

  return (
    <div className="animate-rise">
      <PageHeader eyebrow="Pengaturan" title="Pengingat Telegram" subtitle="Tiap pagi dapat ringkasan: tugas, tagihan, tagih klien, utang/piutang jatuh tempo, dan budget yang jebol." />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Section title="Cara pasang (sekali saja)">
          <ol className="space-y-3">
            {steps.map((s, i) => (
              <li key={s} className="flex gap-3 text-sm leading-relaxed">
                <span className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-subtle text-xs text-gold-300">{i + 1}</span>
                <span className="text-muted">{s}</span>
              </li>
            ))}
          </ol>
        </Section>

        <Section title="Hubungkan bot">
          {loading ? (
            <p className="text-sm text-muted">Memuat...</p>
          ) : (
            <form onSubmit={save} className="space-y-4">
              <Field label="Token bot">
                <div className="relative">
                  <input className="input pr-12 font-mono" type={showToken ? 'text' : 'password'} value={form.bot_token} onChange={(e) => set('bot_token', e.target.value)} placeholder="123456789:ABCdef..." autoComplete="off" />
                  <button type="button" onClick={() => setShowToken((v) => !v)} aria-label={showToken ? 'Sembunyikan token' : 'Tampilkan token'} className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:text-ink">
                    {showToken ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </Field>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Chat ID">
                  <input className="input num" inputMode="numeric" value={form.chat_id} onChange={(e) => set('chat_id', e.target.value)} placeholder="123456789" />
                </Field>
                <Field label="Jam kirim (WIB)">
                  <select className="input" value={form.reminder_hour} onChange={(e) => set('reminder_hour', Number(e.target.value))}>
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h}>{String(h).padStart(2, '0')}.00</option>
                    ))}
                  </select>
                </Field>
              </div>
              <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4 rounded-xl bg-subtle px-4">
                <span className="text-sm">Kirim ringkasan harian</span>
                <input type="checkbox" className="h-5 w-5 accent-[#D7AF7C]" checked={form.enabled} onChange={(e) => set('enabled', e.target.checked)} />
              </label>
              {!ready && (form.bot_token || form.chat_id) && <p className="text-xs text-warn-300">Format token atau chat ID belum benar. Token mengandung titik dua, chat ID berupa angka.</p>}
              {notice && <p className={`rounded-xl px-4 py-3 text-sm ${notice.tone === 'pass' ? 'bg-pass-900 text-pass-300' : 'bg-block-900 text-block-300'}`}>{notice.text}</p>}
              <div className="grid gap-2 sm:grid-cols-2">
                <button className="btn-gold" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan'}</button>
                <button type="button" className="btn-ghost inline-flex items-center justify-center gap-2" disabled={busy || !ready} onClick={test}>
                  <Send size={15} /> Kirim tes sekarang
                </button>
              </div>
            </form>
          )}
        </Section>
      </div>
    </div>
  );
}
