import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Modal, Shell, Toggle } from '../admin/Shell';
import { createStore, getAccess, listStores, resetDemo, setAccess, slugTaken, updateStore, DEMO } from '../data/repo';
import { sampleStore } from '../data/seed';
import type { Store, StoreType } from '../types';

const RESERVED = ['admin', 'super', 'api', 'login', 'demo', 'assets', 'static'];
const toSlug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

export default function SuperAdmin() {
  return <Shell title="Superadmin" back="/">{s => s.superadmin ? <Stores /> : <div className="card p-6">This account isn't a superadmin.</div>}</Shell>;
}

function Stores() {
  const [stores, setStores] = useState<Store[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [access, setAccessFor] = useState<{ slug: string; emails: string } | null>(null);
  const load = () => listStores().then(s => setStores(s.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))));
  useEffect(() => { load() }, []);
  if (!stores) return <p className="text-[#6b6470]">Loading…</p>;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-[#6b6470]">{stores.length} stores · {stores.filter(s => s.active).length} active</span>
        {DEMO && <button className="btn btn-light" onClick={() => { if (confirm('Reset all demo data?')) { resetDemo(); load() } }}>Reset demo data</button>}
        <button className="btn btn-dark ml-auto" onClick={() => setCreating(true)}>+ New store</button>
      </div>
      <div className="card divide-y divide-[#eee]">
        {stores.map(s => (
          <div key={s.slug} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="h-3 w-3 rounded-full" style={{ background: s.theme.accent }} />
            <div className="min-w-[180px] flex-1"><b>{s.name}</b><div className="text-[13px] text-[#6b6470]">/{s.slug} · {s.type}</div></div>
            <label className="flex items-center gap-2 text-sm"><Toggle label="Active" on={s.active} onChange={async v => { await updateStore(s.slug, { active: v }); load() }} />{s.active ? 'Active' : 'Off'}</label>
            <button className="btn btn-light" onClick={async () => setAccessFor({ slug: s.slug, emails: (await getAccess(s.slug)).join(', ') })}>Admins</button>
            <Link className="btn btn-light" to={`/admin/${s.slug}`}>Manage</Link>
            <Link className="btn btn-light" to={`/${s.slug}`} target="_blank">Kiosk ↗</Link>
          </div>
        ))}
        {!stores.length && <p className="p-5 text-[#6b6470]">No stores yet.</p>}
      </div>
      <Modal open={creating} title="New store" onClose={() => setCreating(false)}><NewStore onDone={() => { setCreating(false); load() }} /></Modal>
      <Modal open={!!access} title="Store admins" onClose={() => setAccessFor(null)}>
        {access && <div className="grid gap-3">
          <label><span>Google account emails, separated by commas</span><textarea rows={3} value={access.emails} onChange={e => setAccessFor({ ...access, emails: e.target.value })} /></label>
          <button className="btn btn-dark" onClick={async () => { await setAccess(access.slug, parseEmails(access.emails)); setAccessFor(null) }}>Save admins</button>
        </div>}
      </Modal>
    </>
  );
}
const parseEmails = (s: string) => s.split(/[,\s]+/).map(x => x.trim().toLowerCase()).filter(x => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));

function NewStore({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState(''), [slug, setSlug] = useState(''), [slugEdited, setSlugEdited] = useState(false);
  const [type, setType] = useState<StoreType>('optics'), [emails, setEmails] = useState(''), [err, setErr] = useState('');
  const s = slugEdited ? slug : toSlug(name);
  return (
    <form className="grid gap-3" onSubmit={async e => {
      e.preventDefault(); setErr('');
      if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(s) || RESERVED.includes(s)) return setErr('Use 2–40 lowercase letters, numbers or dashes. Some words are reserved.');
      if (await slugTaken(s)) return setErr('That link is already used by another store.');
      await createStore({ ...sampleStore(s, type, name.trim()) }, parseEmails(emails)); onDone();
    }}>
      <label><span>Store name</span><input required value={name} onChange={e => setName(e.target.value)} placeholder="Nour Optics" /></label>
      <label><span>Kiosk link (can't be changed later)</span>
        <div className="flex items-center gap-1"><span className="text-sm text-[#6b6470]">{location.host}/</span><input required value={s} onChange={e => { setSlugEdited(true); setSlug(toSlug(e.target.value)) }} /></div></label>
      <label><span>Store type</span><select value={type} onChange={e => setType(e.target.value as StoreType)}><option value="optics">Optics: face-shape scan + frame try-on</option><option value="beauty">Beauty: makeup and nail try-on</option></select></label>
      <label><span>Store admin emails (Google accounts, comma separated)</span><input value={emails} onChange={e => setEmails(e.target.value)} placeholder="owner@gmail.com" /></label>
      {err && <p className="text-sm font-semibold text-red-700">{err}</p>}
      <button className="btn btn-dark" type="submit">Create store</button>
    </form>
  );
}
