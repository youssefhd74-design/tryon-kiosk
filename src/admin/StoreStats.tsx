import { useEffect, useMemo, useState } from 'react';
import type { DayStats, Product, Store } from '../types';
import { flushStats, getStats } from '../data/repo';

export default function StoreStats({ store, products }: { store: Store; products: Product[] }) {
  const [days, setDays] = useState<{ day: string; s: DayStats }[] | null>(null);
  useEffect(() => { flushStats().then(() => getStats(store.slug, 30)).then(setDays).catch(() => setDays([])) }, [store.slug]);
  const sum = useMemo(() => {
    const counts: Record<string, number> = {}; let sessions = 0, scans = 0;
    for (const { s } of days || []) { sessions += s.sessions || 0; scans += s.scans || 0; for (const [k, v] of Object.entries(s.counts || {})) counts[k] = (counts[k] || 0) + v }
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10);
    return { sessions, scans, tries: Object.values(counts).reduce((a, b) => a + b, 0), top };
  }, [days]);
  if (!days) return <p className="text-[#6b6470]">Loading…</p>;
  const name = (code: string) => products.find(p => p.code === code)?.name || code;
  const maxTop = sum.top[0]?.[1] || 1;
  const daily = [...days].reverse(), maxDay = Math.max(1, ...daily.map(d => d.s.sessions || 0));
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label="Customers (30 days)" value={sum.sessions} />
        <Kpi label={store.type === 'optics' ? 'Face scans' : 'Shades tried'} value={store.type === 'optics' ? sum.scans : sum.tries} />
        <Kpi label={store.type === 'optics' ? 'Frames tried on' : 'Different shades tried'} value={store.type === 'optics' ? sum.tries : sum.top.length} />
      </div>
      <div className="card p-5">
        <h3 className="mb-3 font-bold">Most tried {store.type === 'optics' ? 'frames' : 'shades'}</h3>
        {sum.top.length ? sum.top.map(([code, n]) => (
          <div key={code} className="my-1.5 grid grid-cols-[minmax(0,12em)_minmax(0,1fr)_3em] items-center gap-3 text-sm">
            <span className="truncate">{code} · {name(code)}</span>
            <div className="h-2.5 rounded bg-[#17141a]" style={{ width: `${n / maxTop * 100}%` }} />
            <span className="text-right tabular-nums">{n}</span>
          </div>)) : <p className="text-sm text-[#6b6470]">No try-ons recorded yet. Counts update about once a minute.</p>}
      </div>
      <div className="card p-5">
        <h3 className="mb-3 font-bold">Customers per day</h3>
        <div className="flex h-32 items-end gap-1">
          {daily.map(d => <div key={d.day} title={`${d.day}: ${d.s.sessions || 0}`} className="flex-1 rounded-t bg-[#17141a]/80" style={{ height: `${(d.s.sessions || 0) / maxDay * 100}%`, minHeight: 2 }} />)}
        </div>
        <div className="mt-1 flex justify-between text-xs text-[#6b6470]"><span>{daily[0]?.day}</span><span>Today</span></div>
      </div>
    </div>
  );
}
function Kpi({ label, value }: { label: string; value: number }) {
  return <div className="card p-5"><div className="text-sm text-[#6b6470]">{label}</div><div className="text-3xl font-extrabold tabular-nums">{value.toLocaleString()}</div></div>;
}
