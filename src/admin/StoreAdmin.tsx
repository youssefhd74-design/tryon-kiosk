import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Shell } from './Shell';
import { getAccess, getStore, watchProducts } from '../data/repo';
import type { BeautyProduct, Frame, Product, Store } from '../types';
import type { Session } from '../data/auth';
import BeautyProducts from './BeautyProducts';
import FrameProducts from './FrameProducts';
import StoreSettings from './StoreSettings';
import StoreStats from './StoreStats';

export default function StoreAdmin() {
  const { slug = '' } = useParams();
  return <Shell title="Store admin" back="/admin" actions={<Link className="btn btn-light" to={`/${slug}`} target="_blank">Open kiosk ↗</Link>}>{s => <Inner slug={slug} session={s} />}</Shell>;
}

function Inner({ slug, session }: { slug: string; session: Session }) {
  const [store, setStore] = useState<Store | null | undefined>(undefined);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [tab, setTab] = useState<'products' | 'settings' | 'stats'>('products');

  useEffect(() => {
    getStore(slug).then(setStore).catch(() => setStore(null));
    if (session.superadmin) setAllowed(true);
    else getAccess(slug).then(a => setAllowed(a.includes(session.email.toLowerCase()))).catch(() => setAllowed(false));
  }, [slug, session]);
  useEffect(() => (allowed ? watchProducts(slug, setProducts) : undefined), [slug, allowed]);

  if (store === undefined || allowed === null) return <p className="text-[#6b6470]">Loading…</p>;
  if (!store) return <p>Store not found.</p>;
  if (!allowed) return <div className="card p-6">You don't have access to this store.</div>;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <span className="h-4 w-4 rounded-full" style={{ background: store.theme.accent }} />
        <h2 className="text-2xl font-extrabold">{store.name}</h2>
        <span className="text-sm text-[#6b6470]">{store.type === 'beauty' ? 'Beauty mirror' : 'Optics mirror'} · {location.host}/{store.slug}</span>
        <div className="ml-auto flex gap-1 rounded-full border border-[#e7e3ea] bg-white p-1">
          {(['products', 'settings', 'stats'] as const).map(t => <button key={t} onClick={() => setTab(t)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === t ? 'bg-[#17141a] text-white' : 'text-[#6b6470]'}`}>{t === 'products' ? (store.type === 'optics' ? 'Frames' : 'Shades') : t === 'settings' ? 'Settings' : 'Stats'}</button>)}
        </div>
      </div>
      {tab === 'products' && (store.type === 'beauty'
        ? <BeautyProducts store={store} items={products.filter((p): p is BeautyProduct => p.kind === 'beauty')} />
        : <FrameProducts store={store} items={products.filter((p): p is Frame => p.kind === 'frame')} />)}
      {tab === 'settings' && <StoreSettings store={store} superadmin={session.superadmin} onSaved={setStore} />}
      {tab === 'stats' && <StoreStats store={store} products={products} />}
    </>
  );
}
