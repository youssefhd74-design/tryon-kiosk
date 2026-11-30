// One data layer for the whole app. Uses Firestore when configured, otherwise a local demo store in localStorage,
// so every screen (kiosk, admin, superadmin) works before Firebase is set up.
import {
  arrayRemove, arrayUnion, collection, deleteDoc, doc, documentId, getDoc, getDocs, increment, onSnapshot, query, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { db, firebaseReady } from '../firebase';
import type { DayStats, Product, Store } from '../types';
import { sampleBeauty, sampleFrames, sampleStore } from './seed';

export const DEMO = !firebaseReady;
const today = () => new Date().toISOString().slice(0, 10);
const clean = <T extends object>(o: T) => JSON.parse(JSON.stringify(o)) as T; // Firestore rejects undefined

/* ---------------- demo (local) storage ---------------- */
interface DemoDB { stores: Record<string, Store>; access: Record<string, string[]>; products: Record<string, Record<string, Product>>; stats: Record<string, Record<string, DayStats>> }
const KEY = 'kiosk_demo_v1';
const listeners = new Set<() => void>();
function load(): DemoDB {
  try { const v = localStorage.getItem(KEY); if (v) return JSON.parse(v) } catch { /* ignore */ }
  const d: DemoDB = { stores: {}, access: {}, products: {}, stats: {} };
  for (const [slug, type, name] of [['demo-beauty', 'beauty', 'Demo Beauty'], ['demo-optics', 'optics', 'Demo Optics']] as const) {
    d.stores[slug] = sampleStore(slug, type, name);
    d.access[slug] = ['demo@local'];
    d.products[slug] = Object.fromEntries((type === 'beauty' ? sampleBeauty() : sampleFrames()).map(p => [p.id, p]));
    d.stats[slug] = {};
  }
  return d;
}
let mem = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)) } catch { /* storage full or blocked */ } listeners.forEach(f => f()) }

/* ---------------- stores ---------------- */
export async function getStore(slug: string): Promise<Store | null> {
  if (DEMO) return mem.stores[slug] || null;
  const s = await getDoc(doc(db!, 'stores', slug));
  return s.exists() ? (s.data() as Store) : null;
}
export async function listStores(): Promise<Store[]> {
  if (DEMO) return Object.values(mem.stores);
  const s = await getDocs(collection(db!, 'stores'));
  return s.docs.map(d => d.data() as Store);
}
export async function slugTaken(slug: string) { return !!(await getStore(slug)) }
export async function createStore(store: Store, adminEmails: string[]) {
  if (DEMO) { mem.stores[store.slug] = store; mem.access[store.slug] = adminEmails; mem.products[store.slug] = {}; mem.stats[store.slug] = {}; save(); return }
  await setDoc(doc(db!, 'stores', store.slug), clean(store));
  await setAccess(store.slug, adminEmails);
}
export async function updateStore(slug: string, patch: Partial<Store>) {
  if (DEMO) { mem.stores[slug] = { ...mem.stores[slug], ...patch }; save(); return }
  await updateDoc(doc(db!, 'stores', slug), clean(patch) as Record<string, unknown>);
}
export async function getAccess(slug: string): Promise<string[]> {
  if (DEMO) return mem.access[slug] || [];
  const s = await getDoc(doc(db!, 'stores', slug, 'private', 'access'));
  return (s.data()?.adminEmails as string[]) || [];
}
export async function setAccess(slug: string, adminEmails: string[]) {
  if (DEMO) { mem.access[slug] = adminEmails; save(); return }
  const before = await getAccess(slug).catch(() => [] as string[]);
  await setDoc(doc(db!, 'stores', slug, 'private', 'access'), { adminEmails });
  // keep each admin's "my stores" list in sync
  for (const e of adminEmails) if (!before.includes(e)) await setDoc(doc(db!, 'admins', e), { stores: arrayUnion(slug) }, { merge: true });
  for (const e of before) if (!adminEmails.includes(e)) await setDoc(doc(db!, 'admins', e), { stores: arrayRemove(slug) }, { merge: true });
}
/** Stores this email can manage (as a store admin). */
export async function myStores(email: string): Promise<Store[]> {
  if (DEMO) return Object.values(mem.stores).filter(s => (mem.access[s.slug] || []).includes(email.toLowerCase()));
  const a = await getDoc(doc(db!, 'admins', email.toLowerCase()));
  const slugs = (a.data()?.stores as string[]) || [];
  return (await Promise.all(slugs.map(getStore))).filter(Boolean) as Store[];
}
export async function isSuperadmin(email: string): Promise<boolean> {
  if (DEMO) return email === 'demo@local';
  try { const s = await getDoc(doc(db!, 'config', 'superadmins')); return ((s.data()?.emails as string[]) || []).map(x => x.toLowerCase()).includes(email.toLowerCase()) }
  catch { return false } // the rules only let superadmins read this document
}

/* ---------------- products ---------------- */
export function watchProducts(slug: string, cb: (p: Product[]) => void): () => void {
  const sort = (a: Product[]) => a.sort((x, y) => (x.order ?? 0) - (y.order ?? 0));
  if (DEMO) { const f = () => cb(sort(Object.values(mem.products[slug] || {}))); f(); listeners.add(f); return () => { listeners.delete(f) } }
  // one listener per kiosk session: the shop's catalog stays live (new stock appears without a reload)
  return onSnapshot(collection(db!, 'stores', slug, 'products'), s => cb(sort(s.docs.map(d => ({ ...(d.data() as Product), id: d.id })))));
}
export async function saveProduct(slug: string, p: Product) {
  if (DEMO) { (mem.products[slug] ||= {})[p.id] = p; save(); return }
  await setDoc(doc(db!, 'stores', slug, 'products', p.id), clean(p));
}
export async function saveProducts(slug: string, list: Product[]) {
  if (DEMO) { for (const p of list) (mem.products[slug] ||= {})[p.id] = p; save(); return }
  for (let i = 0; i < list.length; i += 400) {
    const b = writeBatch(db!);
    list.slice(i, i + 400).forEach(p => b.set(doc(db!, 'stores', slug, 'products', p.id), clean(p)));
    await b.commit();
  }
}
export async function deleteProduct(slug: string, id: string) {
  if (DEMO) { delete mem.products[slug]?.[id]; save(); return }
  await deleteDoc(doc(db!, 'stores', slug, 'products', id));
}
export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/* ---------------- stats (buffered: one write per minute, not one per tap) ---------------- */
const pending: Record<string, { counts: Record<string, number>; sessions: number; scans: number }> = {};
export function track(slug: string, what: { code?: string; session?: boolean; scan?: boolean }) {
  const p = (pending[slug] ||= { counts: {}, sessions: 0, scans: 0 });
  if (what.code) p.counts[what.code] = (p.counts[what.code] || 0) + 1;
  if (what.session) p.sessions++;
  if (what.scan) p.scans++;
}
export async function flushStats() {
  for (const slug of Object.keys(pending)) {
    const p = pending[slug]; delete pending[slug];
    if (!Object.keys(p.counts).length && !p.sessions && !p.scans) continue;
    if (DEMO) {
      const d = ((mem.stats[slug] ||= {})[today()] ||= { counts: {}, sessions: 0, scans: 0 });
      for (const [k, v] of Object.entries(p.counts)) d.counts![k] = (d.counts![k] || 0) + v;
      d.sessions = (d.sessions || 0) + p.sessions; d.scans = (d.scans || 0) + p.scans; save(); continue;
    }
    const data: Record<string, unknown> = { sessions: increment(p.sessions), scans: increment(p.scans) };
    const counts: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(p.counts)) counts[k] = increment(v);
    data.counts = counts;
    try { await setDoc(doc(db!, 'stores', slug, 'stats', today()), data, { merge: true }) } catch { /* offline: drop */ }
  }
}
setInterval(flushStats, 60_000);
addEventListener('pagehide', () => { flushStats() });

export async function getStats(slug: string, days = 30): Promise<{ day: string; s: DayStats }[]> {
  const list: string[] = [];
  for (let i = 0; i < days; i++) list.push(new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
  if (DEMO) return list.map(day => ({ day, s: mem.stats[slug]?.[day] || {} }));
  const res = await getDocs(query(collection(db!, 'stores', slug, 'stats'), where(documentId(), '>=', list[list.length - 1])));
  const map = Object.fromEntries(res.docs.map(d => [d.id, d.data() as DayStats]));
  return list.map(day => ({ day, s: map[day] || {} }));
}

export function resetDemo() { localStorage.removeItem(KEY); mem = load(); save() }
