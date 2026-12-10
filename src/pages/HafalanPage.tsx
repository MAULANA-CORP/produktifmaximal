import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Brain, Pencil, Plus, Trash2 } from 'lucide-react';
import { supabase, type HafalanItem } from '../lib/supabase';
import { run } from '../lib/useLifeData';
import { formatDate, todayISO } from '../lib/format';
import { Empty, Field, Modal, PageHeader, Section, Stat } from '../components/ui';

const statusMeta = {
  baru: { label: 'Menghafal', chip: 'bg-gold-300/15 text-gold-300' },
  murojaah: { label: 'Murojaah', chip: 'bg-warn-900 text-warn-300' },
  kuat: { label: 'Kuat', chip: 'bg-pass-900 text-pass-300' },
} as const;

type StatusKey = keyof typeof statusMeta;

export default function HafalanPage() {
  const [items, setItems] = useState<HafalanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<HafalanItem | null>(null);
  const [groupFilter, setGroupFilter] = useState('semua');

  const reload = useCallback(async () => {
    const { data } = await supabase.from('hafalan_items').select('*').order('group_name').order('created_at');
    if (data) setItems(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const groups = Array.from(new Set(items.map((i) => i.group_name).filter(Boolean)));
  const list = groupFilter === 'semua' ? items : items.filter((i) => i.group_name === groupFilter);

  const count = (s: StatusKey) => items.filter((i) => i.status === s).length;
  const dueReview = items.filter((i) => i.status !== 'kuat' && (!i.last_review || i.last_review <= todayISO(-7))).length;

  async function setStatus(item: HafalanItem, s: StatusKey) {
    await run(
      supabase
        .from('hafalan_items')
        .update({ status: s, review_count: item.review_count + 1, last_review: todayISO() })
        .eq('id', item.id),
      reload,
    );
  }
  async function review(item: HafalanItem) {
    await run(
      supabase.from('hafalan_items').update({ review_count: item.review_count + 1, last_review: todayISO() }).eq('id', item.id),
      reload,
    );
  }
  async function remove(item: HafalanItem) {
    if (!confirm(`Hapus hafalan ${item.surah}?`)) return;
    await run(supabase.from('hafalan_items').delete().eq('id', item.id), reload);
  }

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="Produktivitas"
        title="Hafalan"
        subtitle="Kelola setoran hafalan: per ayat, per grup/halaqah, dengan jadwal murojaah."
        action={<button className="btn-gold inline-flex items-center gap-2" onClick={() => setFormOpen(true)}><Plus size={16} /> Tambah hafalan</button>}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total setoran" value={String(items.length)} tone="gold" />
        <Stat label="Sedang dihafal" value={String(count('baru'))} hint="status baru" />
        <Stat label="Perlu murojaah" value={String(count('murojaah'))} tone="block" />
        <Stat label="Hafalan kuat" value={String(count('kuat'))} tone="pass" />
      </div>

      {dueReview > 0 && (
        <div className="card mb-6 border-warn-300/40 bg-warn-900/40 p-4 text-sm text-warn-300">
          Ada {dueReview} hafalan yang belum di-review lebih dari 7 hari. Murojaah dulu sebelum tambah setoran baru, biar tidak runtuh.
        </div>
      )}

      {groups.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {['semua', ...groups].map((g) => (
            <button
              key={g}
              onClick={() => setGroupFilter(g)}
              className={`min-h-[38px] rounded-full border px-4 text-sm transition-colors ${groupFilter === g ? 'border-gold-300 bg-gold-300 text-[#0B0B0B]' : 'border-line text-muted hover:border-gold-300 hover:text-gold-300'}`}
            >
              {g === 'semua' ? 'Semua grup' : g}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-muted">Memuat...</p>
      ) : list.length === 0 ? (
        <Empty>
          Belum ada hafalan {groupFilter !== 'semua' ? `di grup ${groupFilter}` : ''}. Tekan "Tambah hafalan" untuk setoran pertama, misal: Al-Baqarah, ayat 1-20, grup "Halaqah Masjid".
        </Empty>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {list.map((i) => {
            const stale = i.status !== 'kuat' && (!i.last_review || i.last_review <= todayISO(-7));
            return (
              <div key={i.id} className="card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-2"><Brain size={16} className="shrink-0 text-gold-300" /><p className="min-w-0 break-words font-semibold leading-snug">{i.surah}</p></div>
                    <p className="text-xs text-muted">Ayat {i.ayat_from}{i.ayat_to !== i.ayat_from ? `-${i.ayat_to}` : ''}{i.group_name ? ` · ${i.group_name}` : ''}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs ${statusMeta[i.status].chip}`}>{statusMeta[i.status].label}</span>
                </div>
                <p className="num mt-3 text-xs text-muted">
                  {i.review_count}x review · {i.last_review ? `terakhir ${formatDate(i.last_review)}` : 'belum pernah review'}
                  {i.target_date ? ` · target tuntas ${formatDate(i.target_date)}` : ''}
                </p>
                {i.note && <p className="mt-1 break-words text-xs text-muted line-clamp-2">{i.note}</p>}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button className="btn-gold !min-h-[40px] !px-3.5 !py-2 text-xs" onClick={() => review(i)}>Review sekarang</button>
                  {(['baru', 'murojaah', 'kuat'] as StatusKey[]).filter((s) => s !== i.status).map((s) => (
                    <button key={s} onClick={() => setStatus(i, s)} className="min-h-[40px] rounded-lg border border-line px-3 text-xs text-muted transition-colors hover:border-gold-300 hover:text-gold-300">
                      Jadikan {statusMeta[s].label.toLowerCase()}
                    </button>
                  ))}
                  <button onClick={() => setEditing(i)} aria-label="Edit hafalan" className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:text-gold-300"><Pencil size={14} /></button>
                  <button onClick={() => remove(i)} aria-label="Hapus hafalan" className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:text-block-300"><Trash2 size={14} /></button>
                  {stale && <span className="text-xs text-warn-300">lewat 7 hari</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Section title="Cara pakai" className="mt-6">
        <ul className="list-inside list-disc space-y-2 text-sm text-muted">
          <li>Setiap kali hafal baru (setoran), tambahkan di sini dengan status "Menghafal".</li>
          <li>Setelah hafal, review rutin. Tekan "Review sekarang" setiap kali selesai mengulang — tanggal terakhir otomatis tercatat.</li>
          <li>Kalau hafalan mulai goyah, ubah status ke "Murojaah" supaya masuk peringatan.</li>
          <li>Kalau sudah stabil (tidak pernah salah walau jarang diulang), ubah ke "Kuat".</li>
          <li>Punya halaqah atau grup setoran? Isi nama grup, misal "Halaqah Masjid" atau "Group Online 1", lalu filter dengan tombol grup di atas.</li>
        </ul>
      </Section>

      {(formOpen || editing) && <ItemModal key={editing?.id ?? 'new'} item={editing} onClose={() => { setFormOpen(false); setEditing(null); }} reload={reload} />}
    </div>
  );
}

function ItemModal({ item, onClose, reload }: { item: HafalanItem | null; onClose: () => void; reload: () => Promise<void> }) {
  const [surah, setSurah] = useState(item?.surah ?? '');
  const [from, setFrom] = useState(item ? String(item.ayat_from) : '1');
  const [to, setTo] = useState(item ? String(item.ayat_to) : '1');
  const [group, setGroup] = useState(item?.group_name ?? '');
  const [status, setStatus] = useState<StatusKey>(item?.status ?? 'baru');
  const [target, setTarget] = useState(item?.target_date ?? '');
  const [note, setNote] = useState(item?.note ?? '');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!surah.trim()) return;
    setBusy(true);
    const payload = {
      surah: surah.trim(),
      ayat_from: Number(from) || 1,
      ayat_to: Number(to) || Number(from) || 1,
      group_name: group.trim(),
      status,
      target_date: target || null,
      note: note.trim(),
    };
    const ok = await run(item ? supabase.from('hafalan_items').update(payload).eq('id', item.id) : supabase.from('hafalan_items').insert(payload), reload);
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <Modal title={item ? 'Edit hafalan' : 'Tambah hafalan'} open onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Surah">
          <input className="input" value={surah} onChange={(e) => setSurah(e.target.value)} placeholder="Misal: Al-Mulk" autoFocus required />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ayat dari"><input className="input num" inputMode="numeric" value={from} onChange={(e) => setFrom(e.target.value.replace(/\D/g, ''))} /></Field>
          <Field label="Ayat sampai"><input className="input num" inputMode="numeric" value={to} onChange={(e) => setTo(e.target.value.replace(/\D/g, ''))} /></Field>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Grup / halaqah">
            <input className="input" value={group} onChange={(e) => setGroup(e.target.value)} placeholder="Misal: Halaqah Masjid" />
          </Field>
          <Field label="Status">
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value as StatusKey)}>
              {(['baru', 'murojaah', 'kuat'] as StatusKey[]).map((s) => (
                <option key={s} value={s}>{statusMeta[s].label}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Target tuntas">
            <input className="input" type="date" value={target} onChange={(e) => setTarget(e.target.value)} />
          </Field>
          <Field label="Catatan">
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opsional" />
          </Field>
        </div>
        <button className="btn-gold w-full" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan'}</button>
      </form>
    </Modal>
  );
}
