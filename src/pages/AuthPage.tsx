import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';

export default function AuthPage() {
  const [mode, setMode] = useState<'masuk' | 'daftar'>('masuk');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } =
      mode === 'masuk'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });
    if (err) {
      const msg = err.message.toLowerCase();
      if (msg.includes('invalid login')) setError('Email atau kata sandi salah.');
      else if (msg.includes('already registered')) setError('Email ini sudah terdaftar. Silakan masuk.');
      else if (msg.includes('password')) setError('Kata sandi minimal 6 karakter.');
      else setError('Terjadi kendala. Periksa koneksi lalu coba lagi.');
    }
    setBusy(false);
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden border-r border-line bg-surface p-12 lg:flex lg:flex-col lg:justify-between">
        <img
          src="https://images.pexels.com/photos/14807516/pexels-photo-14807516.jpeg?auto=compress&cs=tinysrgb&h=650&w=940"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-25"
        />
        <div className="relative">
          <div className="h-1 w-12 bg-gold-300" />
          <p className="mt-4 text-sm font-medium uppercase tracking-widest text-gold-300">Hidup Terpadu</p>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-4xl font-extrabold">Satu tempat untuk waktu, kebiasaan, dan uangmu.</h1>
          <p className="mt-4 text-muted">
            Tugas hari ini, habit, saldo, dan tagihan jatuh tempo, semuanya terlihat dalam satu layar.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm animate-rise">
          <h2 className="text-2xl font-bold">{mode === 'masuk' ? 'Masuk ke akunmu' : 'Buat akun baru'}</h2>
          <p className="mt-2 text-sm text-muted">
            {mode === 'masuk' ? 'Lanjutkan hari produktifmu.' : 'Gratis, data hanya bisa dilihat olehmu.'}
          </p>
          <div className="mt-8 space-y-4">
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Email</span>
              <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Kata sandi</span>
              <input className="input" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimal 6 karakter" />
            </label>
          </div>
          {error && <p className="mt-4 rounded-xl bg-block-900 px-4 py-3 text-sm text-block-300">{error}</p>}
          <button className="btn-gold mt-6 w-full" disabled={busy}>
            {busy ? 'Memproses...' : mode === 'masuk' ? 'Masuk' : 'Daftar'}
          </button>
          <button
            type="button"
            className="mt-4 w-full text-sm text-muted transition-colors hover:text-gold-300"
            onClick={() => {
              setMode(mode === 'masuk' ? 'daftar' : 'masuk');
              setError(null);
            }}
          >
            {mode === 'masuk' ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Masuk'}
          </button>
        </form>
      </div>
    </div>
  );
}
