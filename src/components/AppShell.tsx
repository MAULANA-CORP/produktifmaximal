import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { BarChart3, BellRing, BookOpen, Building2, CalendarDays, CheckSquare, GraduationCap, HandCoins, Handshake, LineChart, LogOut, Menu, Moon, Send, Sun, Target, Wallet, X, type LucideIcon } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';

type Item = { to: string; label: string; icon: LucideIcon };

const groups: { title: string; items: Item[] }[] = [
  { title: '', items: [{ to: '/', label: 'Hari Ini', icon: Sun }] },
  {
    title: 'Produktivitas',
    items: [
      { to: '/produktivitas', label: 'Tugas & Kebiasaan', icon: CheckSquare },
      { to: '/goals', label: 'Target', icon: Target },
      { to: '/ibadah', label: 'Ibadah', icon: Moon },
      { to: '/hafalan', label: 'Hafalan', icon: GraduationCap },
    ],
  },
  {
    title: 'Keuangan',
    items: [
      { to: '/keuangan', label: 'Dompet & Transaksi', icon: Wallet },
      { to: '/bisnis', label: 'Bisnis & Modal', icon: Building2 },
      { to: '/investasi', label: 'Investasi', icon: LineChart },
      { to: '/langganan', label: 'Langganan', icon: BellRing },
      { to: '/zakat', label: 'Zakat', icon: HandCoins },
      { to: '/murobahah', label: 'Murabahah', icon: Handshake },
    ],
  },
  {
    title: 'Lainnya',
    items: [
      { to: '/laporan', label: 'Laporan', icon: BarChart3 },
      { to: '/kalender', label: 'Kalender', icon: CalendarDays },
      { to: '/telegram', label: 'Pengingat Telegram', icon: Send },
      { to: '/panduan', label: 'Panduan', icon: BookOpen },
    ],
  },
];

const routeItems = groups.flatMap((g) => g.items);

const bottomNav: Item[] = [
  { to: '/', label: 'Hari Ini', icon: Sun },
  { to: '/produktivitas', label: 'Tugas', icon: CheckSquare },
  { to: '/keuangan', label: 'Dompet', icon: Wallet },
  { to: '/ibadah', label: 'Ibadah', icon: Moon },
];

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="space-y-6">
      {groups.map((g) => (
        <div key={g.title || 'home'}>
          {g.title && <p className="mb-2 px-3 text-[11px] font-medium uppercase tracking-widest text-muted">{g.title}</p>}
          <div className="space-y-1">
            {g.items.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                    isActive ? 'bg-gold-300 text-[#0B0B0B]' : 'text-muted hover:bg-subtle hover:text-ink'
                  }`
                }
              >
                <Icon size={18} />
                {label}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

export default function AppShell() {
  const { session } = useAuth();
  const [drawer, setDrawer] = useState(false);
  const { pathname } = useLocation();
  const inBottomNav = bottomNav.some((i) => (i.to === '/' ? pathname === '/' : pathname.startsWith(i.to)));
  const currentRouteLabel = routeItems.find((i) => (i.to === '/' ? pathname === '/' : pathname.startsWith(i.to)))?.label;

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer]);

  return (
    <div className="min-h-dvh lg:flex">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col overflow-y-auto border-r border-line bg-surface p-6 lg:flex">
        <div>
          <div className="h-1 w-10 bg-gold-300" />
          <p className="mt-3 font-display text-lg font-extrabold">Hidup Terpadu</p>
          <p className="text-xs text-muted">Produktif, ibadah & keuangan</p>
        </div>
        <div className="mt-8">
          <NavList />
        </div>
        <div className="mt-auto border-t border-line pt-4">
          <p className="truncate text-xs text-muted">{session?.user.email}</p>
          <button onClick={() => supabase.auth.signOut()} className="mt-2 flex min-h-[44px] items-center gap-2 text-sm text-muted transition-colors hover:text-block-300">
            <LogOut size={16} /> Keluar
          </button>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur lg:hidden">
        <p className="shrink-0 font-display font-extrabold">Hidup Terpadu</p>
        {pathname !== '/' && currentRouteLabel && (
          <span className="truncate text-xs font-medium text-gold-300">{currentRouteLabel}</span>
        )}
      </header>

      <main className="min-w-0 flex-1 px-3.5 pb-28 pt-5 sm:px-8 lg:pb-12 lg:pt-10">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-surface/95 backdrop-blur lg:hidden">
        {bottomNav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => `flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${isActive ? 'text-gold-300' : 'text-muted'}`}
          >
            <Icon size={20} />
            {label}
          </NavLink>
        ))}
        <button onClick={() => setDrawer(true)} className={`flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${!inBottomNav ? 'text-gold-300' : 'text-muted'}`}>
          <Menu size={20} />
          Menu
        </button>
      </nav>

      {drawer && (
        <div className="fixed inset-0 z-40 bg-black/70 lg:hidden" onClick={() => setDrawer(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="absolute inset-y-0 right-0 flex w-[85%] max-w-xs animate-rise flex-col overflow-y-auto border-l border-line bg-surface p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between">
              <p className="font-display text-lg font-extrabold">Menu</p>
              <button onClick={() => setDrawer(false)} aria-label="Tutup menu" className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-subtle hover:text-ink">
                <X size={18} />
              </button>
            </div>
            <NavList onNavigate={() => setDrawer(false)} />
            <div className="mt-auto border-t border-line pt-4">
              <p className="truncate text-xs text-muted">{session?.user.email}</p>
              <button onClick={() => supabase.auth.signOut()} className="mt-2 flex min-h-[44px] items-center gap-2 text-sm text-muted hover:text-block-300">
                <LogOut size={16} /> Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
