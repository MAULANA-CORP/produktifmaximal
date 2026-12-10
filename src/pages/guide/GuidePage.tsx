import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { PageHeader, Section, Tabs } from '../../components/ui';
import { todayISO } from '../../lib/format';
import { guideTabs, type GuideBlock } from './guideContent';

function periodKey(id: string) {
  const today = todayISO();
  if (id === 'monthly') return today.slice(0, 7);
  if (id === 'weekly') {
    const d = new Date();
    d.setDate(d.getDate() - d.getDay());
    return `w-${d.toISOString().slice(0, 10)}`;
  }
  return today;
}

function Checklist({ block }: { block: Extract<GuideBlock, { type: 'checklist' }> }) {
  const storageKey = `panduan:${block.id}:${periodKey(block.id)}`;
  const [checked, setChecked] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(checked));
  }, [checked, storageKey]);

  const toggle = (i: number) => setChecked((c) => (c.includes(i) ? c.filter((x) => x !== i) : [...c, i]));
  const pct = Math.round((checked.length / block.items.length) * 100);

  return (
    <Section title={block.title} action={<span className="num text-sm text-gold-300">{pct}%</span>}>
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-subtle">
        <div className="h-full rounded-full bg-gold-300 transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
      <ul className="space-y-2">
        {block.items.map((item, i) => {
          const done = checked.includes(i);
          return (
            <li key={item}>
              <button onClick={() => toggle(i)} className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm leading-snug transition-colors ${done ? 'border-pass-300/40 bg-pass-900' : 'border-line hover:border-gold-300'}`}>
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${done ? 'bg-pass-300 text-[#0B0B0B]' : 'border border-[#686868]'}`}>
                  {done && <Check size={14} />}
                </span>
                <span className={done ? 'text-pass-300' : ''}>{item}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-xs text-muted">{block.note}</p>
    </Section>
  );
}

function Block({ block }: { block: GuideBlock }) {
  if (block.type === 'checklist') return <Checklist block={block} />;

  if (block.type === 'steps') {
    return (
      <Section title={block.title}>
        <ol className="space-y-5">
          {block.items.map((s, i) => (
            <li key={s.title} className="flex gap-4">
              <span className="num flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gold-300 text-sm text-[#0B0B0B]">{i + 1}</span>
              <div>
                <p className="font-semibold">{s.title}</p>
                <p className="mt-1 text-sm text-muted">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>
    );
  }

  if (block.type === 'timeline') {
    return (
      <Section title={block.title}>
        <ol className="relative space-y-6 border-l border-line pl-6">
          {block.items.map((t) => (
            <li key={t.time} className="relative">
              <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-gold-300 bg-canvas" />
              <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-gold-300"><Clock size={12} /> {t.time}</p>
              <p className="mt-1 font-semibold">{t.title}</p>
              <p className="mt-1 text-sm text-muted">{t.body}</p>
            </li>
          ))}
        </ol>
      </Section>
    );
  }

  return (
    <Section title={block.title}>
      <div className="grid gap-3 sm:grid-cols-2">
        {block.items.map((tip) => (
          <div key={tip.title} className="rounded-xl border border-line bg-subtle p-4">
            <p className="flex items-center gap-2 font-semibold">
              {tip.tone === 'do' && <CheckCircle2 size={16} className="shrink-0 text-pass-300" />}
              {tip.tone === 'dont' && <XCircle size={16} className="shrink-0 text-block-300" />}
              {tip.title}
            </p>
            <p className="mt-2 text-sm text-muted">{tip.body}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

export default function GuidePage() {
  const [params, setParams] = useSearchParams();
  const active = guideTabs.find((t) => t.id === params.get('tab')) ?? guideTabs[0];

  return (
    <div className="animate-rise">
      <PageHeader eyebrow="Panduan" title="Hidup terpadu, langkah demi langkah" subtitle="Cara menerapkan aplikasi ini dalam keseharianmu supaya benar-benar terasa manfaatnya." />
      <Tabs tabs={guideTabs.map((t) => ({ id: t.id, label: t.label }))} value={active.id} onChange={(id) => setParams({ tab: id })} />
      <div key={active.id} className="animate-rise">
        <div className="mb-6 max-w-3xl">
          <h2 className="text-2xl font-bold">{active.heading}</h2>
          <p className="mt-2 text-muted">{active.intro}</p>
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          {active.blocks.map((b) => (
            <div key={b.title} className={b.type === 'tips' && b.items.length > 3 ? 'lg:col-span-2' : ''}>
              <Block block={b} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
