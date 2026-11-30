import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Shell } from './Shell';
import { listStores, myStores } from '../data/repo';
import type { Store } from '../types';
import type { Session } from '../data/auth';

export default function AdminHome() {
  return <Shell title="My stores">{s => <List session={s} />}</Shell>;
}

function List({ session }: { session: Session }) {
  const [stores, setStores] = useState<Store[] | null>(null);
  useEffect(() => { (session.superadmin ? listStores() : myStores(session.email)).then(setStores).catch(() => setStores([])) }, [session]);
  if (!stores) return <p className="text-[#6b6470]">Loading…</p>;
  if (!stores.length) return <div className="card p-6"><p>This account doesn't manage any store yet. Ask us to add <b>{session.email}</b> to your store.</p></div>;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {stores.map(s => (
        <Link key={s.slug} to={`/admin/${s.slug}`} className="card block p-5 hover:shadow-md">
          <div className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: s.theme.accent }} /><b className="text-lg">{s.name}</b></div>
          <div className="mt-1 text-sm text-[#6b6470]">{s.type === 'beauty' ? 'Beauty mirror' : 'Optics mirror'} · /{s.slug}{s.active ? '' : ' · inactive'}</div>
        </Link>
      ))}
    </div>
  );
}
