import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Flame, Plus, Trash2 } from 'lucide-react';
import { run, useLifeData } from '../lib/useLifeData';
import { supabase } from '../lib/supabase';
import { todayISO } from '../lib/format';
import { Empty, PageHeader, Section, Tabs } from '../components/ui';
import TaskItem from '../components/TaskItem';
import QuickAddTask from '../components/QuickAddTask';
import { habitStreak, toggleHabit } from '../components/HabitToday';

type Tab = 'tugas' | 'habit';

export default function ProductivityPage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'habit' ? 'habit' : 'tugas';
  const { data, loading, error, reload } = useLifeData();

  return (
    <div className="animate-rise">
      <PageHeader eyebrow="Produktivitas" title="Tugas & Habit" subtitle="Rencanakan, kerjakan, dan jaga konsistensi." />
      <Tabs
        tabs={[{ id: 'tugas', label: 'Tugas' }, { id: 'habit', label: 'Habit' }]}
        value={tab}
        onChange={(v) => setParams(v === 'habit' ? { tab: 'habit' } : {})}
      />
      {loading && <p className="text-sm text-muted">Memuat...</p>}
      {error && <p className="rounded-xl bg-block-900 px-4 py-3 text-block-300">{error}</p>}
      {!loading && !error && (tab === 'tugas' ? <TasksTab data={data} reload={reload} /> : <HabitsTab data={data} reload={reload} />)}
    </div>
  );
}

type TabProps = { data: ReturnType<typeof useLifeData>['data']; reload: () => Promise<void> };

function TasksTab({ data, reload }: TabProps) {
  const today = todayISO();
  const active = data.tasks.filter((t) => !t.done);
  const groups = [
    { title: 'Terlambat & hari ini', items: active.filter((t) => t.due_date && t.due_date <= today) },
    { title: 'Minggu ini', items: active.filter((t) => t.due_date && t.due_date > today && t.due_date <= todayISO(7)) },
    { title: 'Nanti', items: active.filter((t) => t.due_date && t.due_date > todayISO(7)) },
    { title: 'Inbox (tanpa tanggal)', items: active.filter((t) => !t.due_date) },
  ];
  const done = data.tasks.filter((t) => t.done).slice(0, 20);

  return (
    <div className="space-y-6">
      <Section title="Tugas baru">
        <QuickAddTask reload={reload} withOptions />
      </Section>
      <div className="grid gap-6 lg:grid-cols-2">
        {groups.map((g) => (
          <Section key={g.title} title={`${g.title} (${g.items.length})`}>
            {g.items.length ? (
              <ul className="space-y-1">
                {g.items.map((t) => <TaskItem key={t.id} task={t} reload={reload} showDelete />)}
              </ul>
            ) : (
              <Empty>Kosong.</Empty>
            )}
          </Section>
        ))}
      </div>
      {done.length > 0 && (
        <Section title="Baru diselesaikan">
          <ul className="space-y-1">
            {done.map((t) => <TaskItem key={t.id} task={t} reload={reload} showDelete />)}
          </ul>
        </Section>
      )}
    </div>
  );
}

function HabitsTab({ data, reload }: TabProps) {
  const [name, setName] = useState('');
  const days = Array.from({ length: 7 }, (_, i) => todayISO(i - 6));

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    if (await run(supabase.from('habits').insert({ name: name.trim() }), reload)) setName('');
  }

  const suggestions = ['Sholat 5 waktu tepat waktu', 'Baca Quran 1 halaman', 'Olahraga 20 menit', 'Catat semua pengeluaran', 'Tidur sebelum jam 23'];
  const missing = suggestions.filter((s) => !data.habits.some((h) => h.name === s));

  return (
    <div className="space-y-6">
      <Section title="Habit baru">
        <form onSubmit={add} className="flex flex-col gap-2 sm:flex-row">
          <input className="input flex-1" value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Jalan kaki 15 menit" />
          <button className="btn-gold" disabled={!name.trim()}>
            <Plus size={18} /> Tambah
          </button>
        </form>
        {missing.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {missing.map((s) => (
              <button key={s} onClick={() => run(supabase.from('habits').insert({ name: s }), reload)} className="min-h-[40px] rounded-full border border-line px-3 py-1.5 text-left text-xs text-muted transition-colors hover:border-gold-300 hover:text-gold-300">
                + {s}
              </button>
            ))}
          </div>
        )}
      </Section>

      <Section title="7 hari terakhir">
        {data.habits.length === 0 ? (
          <Empty>Mulai dari satu habit kecil. Konsisten lebih penting dari banyak.</Empty>
        ) : (
          <>
            <div className="space-y-3 sm:hidden">
              {data.habits.map((h) => (
                <div key={h.id} className="rounded-xl border border-line bg-subtle p-3.5">
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 break-words font-medium leading-snug">{h.name}</p>
                    <span className="num inline-flex shrink-0 items-center gap-1 text-xs text-gold-300">
                      <Flame size={14} />{habitStreak(h.id, data.habitLogs)}
                    </span>
                    <button
                      onClick={() => confirm(`Hapus habit "${h.name}"?`) && run(supabase.from('habits').delete().eq('id', h.id), reload)}
                      aria-label="Hapus habit"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:text-block-300"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-7 gap-1">
                    {days.map((d) => {
                      const done = data.habitLogs.some((l) => l.habit_id === h.id && l.log_date === d);
                      const label = new Date(`${d}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'short' });
                      return (
                        <div key={d} className="flex flex-col items-center gap-1">
                          <span className="num text-[10px] text-muted">{label}</span>
                          <button
                            onClick={() => toggleHabit(h, d, data.habitLogs, reload)}
                            aria-label={`${h.name} ${d}`}
                            className={`flex h-9 w-full items-center justify-center rounded-lg border transition-colors ${
                              done ? 'border-pass-300 bg-pass-900 text-pass-300' : 'border-line bg-surface text-transparent hover:border-gold-300'
                            }`}
                          >
                            <Check size={16} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="text-xs text-muted">
                    <th className="sticky left-0 bg-surface pb-3 pr-3 text-left font-medium">Habit</th>
                    {days.map((d) => (
                      <th key={d} className="num pb-3 font-medium">
                        {new Date(`${d}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'short' })}
                      </th>
                    ))}
                    <th className="pb-3 font-medium">Streak</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.habits.map((h) => (
                    <tr key={h.id} className="border-t border-line">
                      <td className="sticky left-0 max-w-[200px] truncate bg-surface py-2 pr-3">{h.name}</td>
                      {days.map((d) => {
                        const done = data.habitLogs.some((l) => l.habit_id === h.id && l.log_date === d);
                        return (
                          <td key={d} className="py-2 text-center">
                            <button
                              onClick={() => toggleHabit(h, d, data.habitLogs, reload)}
                              aria-label={`${h.name} ${d}`}
                              className={`mx-auto flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
                                done ? 'border-pass-300 bg-pass-900 text-pass-300' : 'border-line text-transparent hover:border-gold-300'
                              }`}
                            >
                              <Check size={16} />
                            </button>
                          </td>
                        );
                      })}
                      <td className="num py-2 text-center text-gold-300">
                        <span className="inline-flex items-center gap-1"><Flame size={14} />{habitStreak(h.id, data.habitLogs)}</span>
                      </td>
                      <td className="py-2 text-right">
                        <button
                          onClick={() => confirm(`Hapus habit "${h.name}"?`) && run(supabase.from('habits').delete().eq('id', h.id), reload)}
                          aria-label="Hapus habit"
                          className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:text-block-300"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Section>
    </div>
  );
}
