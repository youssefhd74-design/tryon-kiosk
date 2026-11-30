import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getStore, watchProducts } from '../data/repo';
import type { BeautyProduct, Frame, Product, Store } from '../types';
import BeautyKiosk from './BeautyKiosk';
import OpticsKiosk from './OpticsKiosk';

export default function KioskPage() {
  const { slug = '' } = useParams();
  const [store, setStore] = useState<Store | null | undefined>(undefined);
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    let off = () => {};
    getStore(slug).then(s => { setStore(s); if (s?.active) off = watchProducts(slug, setProducts) }).catch(() => setStore(null));
    return () => off();
  }, [slug]);

  useEffect(() => { if (store) { document.title = store.name; document.documentElement.style.setProperty('--accent', store.theme.accent) } }, [store]);

  if (store === undefined) return <Center>Loading…</Center>;
  if (!store || !store.active) return <Center>This mirror isn't active. Please ask the staff.</Center>;
  if (store.type === 'beauty') return <BeautyKiosk store={store} products={products.filter((p): p is BeautyProduct => p.kind === 'beauty')} />;
  return <OpticsKiosk store={store} frames={products.filter((p): p is Frame => p.kind === 'frame')} />;
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="grid h-full place-items-center p-6 text-center text-lg text-white/70">{children}</div>;
}
