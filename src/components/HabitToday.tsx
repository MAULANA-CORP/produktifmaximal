import { Check, Flame } from 'lucide-react';
import { supabase, type Habit, type HabitLog } from '../lib/supabase';
import { todayISO } from '../lib/format';
import { run } from '../lib/useLifeData';

export function habitStreak(habitId: string, logs: HabitLog[]) {
  const dates = new Set(logs.filter((l) => l.habit_id === habitId).map((l) => l.log_date));
  let streak = 0;
  let offset = dates.has(todayISO()) ? 0 : -1;
  while (dates.has(todayISO(offset))) {
    streak++;
    offset--;
  }
  return streak;
}

export async function toggleHabit(habit: Habit, date: string, logs: HabitLog[], reload: () => Promise<void>) {
  const existing = logs.find((l) => l.habit_id === habit.id && l.log_date === date);
  if (existing) await run(supabase.from('habit_logs').delete().eq('id', existing.id), reload);
  else await run(supabase.from('habit_logs').insert({ habit_id: habit.id, log_date: date }), reload);
}

export default function HabitToday({ habits, logs, reload }: { habits: Habit[]; logs: HabitLog[]; reload: () => Promise<void> }) {
  const today = todayISO();
  return (
    <ul className="space-y-2">
      {habits.map((h) => {
        const done = logs.some((l) => l.habit_id === h.id && l.log_date === today);
        const streak = habitStreak(h.id, logs);
        return (
          <li key={h.id}>
            <button
              onClick={() => toggleHabit(h, today, logs, reload)}
              className={`flex min-h-[52px] w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                done ? 'border-pass-300/40 bg-pass-900' : 'border-line hover:border-gold-300'
              }`}
            >
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${done ? 'bg-pass-300 text-[#0B0B0B]' : 'border border-[#686868]'}`}>
                {done && <Check size={16} />}
              </span>
              <span className={`min-w-0 flex-1 break-words leading-snug line-clamp-2 ${done ? 'text-pass-300' : ''}`}>{h.name}</span>
              {streak > 0 && (
                <span className="num flex shrink-0 items-center gap-1 text-xs text-gold-300">
                  <Flame size={14} /> {streak}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
