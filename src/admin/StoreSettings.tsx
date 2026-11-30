import { useState } from 'react';
import type { Store } from '../types';
import { updateStore } from '../data/repo';
import { Toggle } from './Shell';

const MOD_LABELS: Record<string, string> = { lips: 'Lips', eyes: 'Eyes', cheeks: 'Cheeks', nails: 'Nails', faceShape: 'Face-shape scan', frameTryOn: 'Frame try-on' };

export default function StoreSettings({ store, superadmin, onSaved }: { store: Store; superadmin: boolean; onSaved: (s: Store) => void }) {
  const [s, setS] = useState(store);
  const [msg, setMsg] = useState('');
  const mods = Object.keys(s.modules) as (keyof Store['modules'])[];
  async function save() {
    // store admins may change name, theme and settings; modules and status are superadmin-only (see firestore.rules)
    const patch: Partial<Store> = { name: s.name, theme: s.theme, settings: s.settings };
    if (superadmin) Object.assign(patch, { modules: s.modules, active: s.active });
    try { await updateStore(store.slug, patch); onSaved({ ...store, ...patch }); setMsg('Saved.') } catch (e) { setMsg('Could not save: ' + (e as Error).message) }
  }
  return (
    <div className="card grid max-w-2xl gap-4 p-5">
      <label><span>Store name (shown on the kiosk)</span><input value={s.name} onChange={e => setS({ ...s, name: e.target.value })} /></label>
      <label><span>Welcome line on the start screen</span><input maxLength={60} value={s.theme.welcome} onChange={e => setS({ ...s, theme: { ...s.theme, welcome: e.target.value } })} /></label>
      <div className="grid gap-4 sm:grid-cols-3">
        <label><span>Accent colour</span><input type="color" className="!p-1" value={s.theme.accent} onChange={e => setS({ ...s, theme: { ...s.theme, accent: e.target.value } })} /></label>
        <label><span>Currency</span><input maxLength={5} value={s.settings.currency} onChange={e => setS({ ...s, settings: { ...s.settings, currency: e.target.value } })} /></label>
        <label><span>Reset after (seconds idle)</span><input type="number" min={20} max={600} value={s.settings.idleResetSeconds} onChange={e => setS({ ...s, settings: { ...s.settings, idleResetSeconds: +e.target.value || 60 } })} /></label>
      </div>
      <div className="flex items-center gap-3"><Toggle label="Show prices" on={s.settings.showPrices} onChange={v => setS({ ...s, settings: { ...s.settings, showPrices: v } })} /><span>Show prices on the kiosk</span></div>
      {superadmin && <div className="rounded-xl border border-dashed border-[#d9d5dc] p-4">
        <div className="mb-2 text-sm font-bold">Superadmin only</div>
        <div className="flex flex-wrap gap-4">
          {mods.map(m => <label key={m} className="flex items-center gap-2"><Toggle label={MOD_LABELS[m]} on={!!s.modules[m]} onChange={v => setS({ ...s, modules: { ...s.modules, [m]: v } })} /><b className="text-sm">{MOD_LABELS[m]}</b></label>)}
          <label className="flex items-center gap-2"><Toggle label="Active" on={s.active} onChange={v => setS({ ...s, active: v })} /><b className="text-sm">Kiosk active</b></label>
        </div>
      </div>}
      <div className="flex items-center gap-3"><button className="btn btn-dark" onClick={save}>Save settings</button><span className="text-sm text-[#6b6470]">{msg}</span></div>
    </div>
  );
}
