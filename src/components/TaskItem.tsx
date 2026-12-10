import { Check, Trash2 } from 'lucide-react';
import { supabase, type Task } from '../lib/supabase';
import { formatDate, todayISO } from '../lib/format';
import { run } from '../lib/useLifeData';

const priorityStyle = {
  1: 'bg-block-900 text-block-300',
  2: 'bg-warn-900 text-warn-300',
  3: 'bg-subtle text-muted',
} as const;
const priorityLabel = { 1: 'Penting', 2: 'Sedang', 3: 'Santai' } as const;

export default function TaskItem({ task, reload, showDelete = false }: { task: Task; reload: () => Promise<void>; showDelete?: boolean }) {
  const overdue = !task.done && task.due_date && task.due_date < todayISO();

  const toggle = () =>
    run(supabase.from('tasks').update({ done: !task.done, done_at: task.done ? null : new Date().toISOString() }).eq('id', task.id), reload);

  return (
    <li className="group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-subtle">
      <button
        onClick={toggle}
        aria-label={task.done ? 'Tandai belum selesai' : 'Tandai selesai'}
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors ${
          task.done ? 'border-pass-300 bg-pass-900 text-pass-300' : 'border-[#686868] text-transparent hover:border-gold-300 hover:text-gold-300'
        }`}
      >
        <Check size={18} />
      </button>
      <div className="min-w-0 flex-1">
        <p className={`break-words leading-snug line-clamp-2 ${task.done ? 'text-muted line-through' : ''}`}>{task.title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
          <span className={`rounded-md px-2 py-0.5 ${priorityStyle[task.priority]}`}>{priorityLabel[task.priority]}</span>
          {task.due_date && (
            <span className={`num ${overdue ? 'text-block-300' : 'text-muted'}`}>
              {overdue ? 'Terlambat · ' : ''}
              {formatDate(task.due_date)}
            </span>
          )}
        </div>
      </div>
      {showDelete && (
        <button
          onClick={() => confirm('Hapus tugas ini?') && run(supabase.from('tasks').delete().eq('id', task.id), reload)}
          aria-label="Hapus tugas"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted opacity-100 transition-colors hover:text-block-300 sm:opacity-0 sm:group-hover:opacity-100"
        >
          <Trash2 size={16} />
        </button>
      )}
    </li>
  );
}
