import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { parseAmount, shortAmount } from '../lib/format';

export function MoneyInput({ value, onChange, autoFocus, placeholder = '0' }: { value: string; onChange: (v: string) => void; autoFocus?: boolean; placeholder?: string }) {
  const n = parseAmount(value);
  return (
    <div>
      <div className="relative">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted">Rp</span>
        <input
          className="input num pl-11"
          inputMode="numeric"
          autoFocus={autoFocus}
          value={n ? n.toLocaleString('id-ID') : ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
        />
      </div>
      {n >= 1000 && <p className="mt-1 text-xs text-gold-300">{shortAmount(n)}</p>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, action }: { eyebrow?: string; title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="text-xs font-medium uppercase tracking-widest text-gold-300">{eyebrow}</p>}
        <h1 className="mt-1.5 text-2xl font-extrabold sm:mt-2 sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-muted sm:mt-2 sm:text-base">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Section({ title, action, children, className = '' }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card p-4 sm:p-6 ${className}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className="min-w-0 text-base font-bold sm:text-lg">{title}</h2>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">{children}</p>;
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="relative mb-6">
      <div className="no-scrollbar flex gap-1 overflow-x-auto scroll-px-1 rounded-2xl border border-line bg-surface p-1" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={value === t.id}
            onClick={() => onChange(t.id)}
            className={`min-h-[44px] shrink-0 rounded-xl px-4 text-sm font-medium transition-colors ${
              value === t.id ? 'bg-gold-300 text-[#0B0B0B]' : 'text-muted hover:bg-subtle hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-px right-px w-6 rounded-r-2xl bg-gradient-to-l from-surface to-transparent sm:hidden" />
    </div>
  );
}

export function Modal({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[90dvh] w-full max-w-md animate-rise overflow-y-auto rounded-t-3xl border border-line bg-surface p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:rounded-3xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between gap-2 sm:mb-6">
          <h2 className="min-w-0 text-lg font-bold sm:text-xl">{title}</h2>
          <button onClick={onClose} aria-label="Tutup" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-subtle hover:text-ink">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

export function Stat({ label, value, hint, tone = 'ink', className = '' }: { label: string; value: string; hint?: string; tone?: 'ink' | 'gold' | 'pass' | 'block'; className?: string }) {
  const color = { ink: 'text-ink', gold: 'text-gold-300', pass: 'text-pass-300', block: 'text-block-300' }[tone];
  const len = value.length;
  const valSize =
    len >= 16
      ? 'text-sm sm:text-base lg:text-lg'
      : len >= 12
        ? 'text-base sm:text-lg lg:text-xl'
        : 'text-lg sm:text-xl lg:text-2xl';
  return (
    <div className={`card min-w-0 p-3.5 sm:p-5 ${className}`}>
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted sm:text-xs">{label}</p>
      <p className={`num mt-1.5 break-words font-medium leading-snug sm:mt-2 ${valSize} ${color}`}>{value}</p>
      {hint && <p className="mt-1 break-words text-[11px] leading-snug text-muted sm:text-xs">{hint}</p>}
    </div>
  );
}
