import { useCallback, useEffect, useState } from 'react';
import { supabase, type Account, type Budget, type Debt, type Goal, type Habit, type HabitLog, type Task, type Transaction } from './supabase';
import { todayISO } from './format';

export type LifeData = {
  tasks: Task[];
  habits: Habit[];
  habitLogs: HabitLog[];
  accounts: Account[];
  transactions: Transaction[];
  debts: Debt[];
  budgets: Budget[];
  goals: Goal[];
};

const empty: LifeData = { tasks: [], habits: [], habitLogs: [], accounts: [], transactions: [], debts: [], budgets: [], goals: [] };

export function useLifeData() {
  const [data, setData] = useState<LifeData>(empty);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [tasks, habits, logs, accounts, trx, debts, budgets, goals] = await Promise.all([
      supabase.from('tasks').select('*').order('done').order('priority').order('due_date', { nullsFirst: false }),
      supabase.from('habits').select('*').eq('active', true).order('created_at'),
      supabase.from('habit_logs').select('id, habit_id, log_date').gte('log_date', todayISO(-29)),
      supabase.from('accounts').select('*').order('created_at'),
      supabase.from('transactions').select('*').order('trx_date', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('debts').select('*').order('settled').order('due_date', { nullsFirst: false }),
      supabase.from('budgets').select('*').order('category'),
      supabase.from('goals').select('*').order('done').order('deadline', { nullsFirst: false }),
    ]);
    const failed = [tasks, habits, logs, accounts, trx, debts, budgets, goals].find((r) => r.error);
    if (failed?.error) {
      setError('Data gagal dimuat. Periksa koneksi internet lalu coba lagi.');
    } else {
      setError(null);
      setData({
        tasks: tasks.data ?? [],
        habits: habits.data ?? [],
        habitLogs: logs.data ?? [],
        accounts: accounts.data ?? [],
        transactions: trx.data ?? [],
        debts: debts.data ?? [],
        budgets: budgets.data ?? [],
        goals: goals.data ?? [],
      });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, loading, error, reload };
}

export async function run(op: PromiseLike<{ error: unknown }>, reload: () => Promise<void>) {
  const { error } = await op;
  if (error) {
    alert('Gagal menyimpan. Coba lagi sebentar.');
    return false;
  }
  await reload();
  return true;
}
