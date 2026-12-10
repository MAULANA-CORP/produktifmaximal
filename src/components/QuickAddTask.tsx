import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { todayISO } from '../lib/format';
import { run } from '../lib/useLifeData';

export default function QuickAddTask({ reload, withOptions = false }: { reload: () => Promise<void>; withOptions?: boolean }) {
  const [title, setTitle] = useState('');
  const [due, setDue] = useState(todayISO());
  const [priority, setPriority] = useState(2);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    const ok = await run(supabase.from('tasks').insert({ title: title.trim(), due_date: due || null, priority }), reload);
    if (ok) setTitle('');
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
      <input className="input flex-1" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Tambah tugas, lalu tekan Enter" />
      {withOptions && (
        <div className="grid grid-cols-1 gap-2 sm:flex">
          <input className="input min-w-0 sm:w-40" type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Tanggal" />
          <select className="input min-w-0 sm:w-32" value={priority} onChange={(e) => setPriority(Number(e.target.value))} aria-label="Prioritas">
            <option value={1}>Penting</option>
            <option value={2}>Sedang</option>
            <option value={3}>Santai</option>
          </select>
        </div>
      )}
      <button className="btn-gold" disabled={busy || !title.trim()}>
        <Plus size={18} /> Tambah
      </button>
    </form>
  );
}
