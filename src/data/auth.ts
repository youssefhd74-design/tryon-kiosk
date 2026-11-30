import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as fbSignOut } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { DEMO, isSuperadmin } from './repo';

export interface Session { email: string; superadmin: boolean }

const DEMO_KEY = 'kiosk_demo_session';
const subs = new Set<() => void>();

export function useSession() {
  const [state, setState] = useState<{ loading: boolean; session: Session | null }>({ loading: true, session: null });
  useEffect(() => {
    if (DEMO) {
      const f = () => { let on = false; try { on = localStorage.getItem(DEMO_KEY) === '1' } catch { /* ignore */ }
        setState({ loading: false, session: on ? { email: 'demo@local', superadmin: true } : null }) };
      f(); subs.add(f); return () => { subs.delete(f) };
    }
    return onAuthStateChanged(auth!, async u => {
      if (!u?.email) { setState({ loading: false, session: null }); return }
      setState({ loading: false, session: { email: u.email, superadmin: await isSuperadmin(u.email) } });
    });
  }, []);
  return state;
}

export async function signIn() {
  if (DEMO) { try { localStorage.setItem(DEMO_KEY, '1') } catch { /* ignore */ } subs.forEach(f => f()); return }
  await signInWithPopup(auth!, googleProvider);
}
export async function signOut() {
  if (DEMO) { try { localStorage.removeItem(DEMO_KEY) } catch { /* ignore */ } subs.forEach(f => f()); return }
  await fbSignOut(auth!);
}
