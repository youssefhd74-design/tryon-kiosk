import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { signIn, signOut, useSession, type Session } from '../data/auth';
import { DEMO } from '../data/repo';

/** Admin page frame with sign-in gate. */
export function Shell({ title, back, actions, children }: { title: string; back?: string; actions?: ReactNode; children: (s: Session) => ReactNode }) {
  const { loading, session } = useSession();
  return (
    <div className="admin">
      <header className="sticky top-0 z-10 border-b border-[#e7e3ea] bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          {back && <Link to={back} className="text-sm text-[#6b6470]">← Back</Link>}
          <h1 className="text-xl font-extrabold">{title}</h1>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {actions}
            {session && <><span className="hidden text-sm text-[#6b6470] sm:inline">{session.email}{session.superadmin ? ' · superadmin' : ''}</span>
              <button className="btn btn-light" onClick={() => signOut()}>Sign out</button></>}
          </div>
        </div>
        {DEMO && <div className="bg-amber-50 px-4 py-1.5 text-center text-[13px] text-amber-900">Demo mode: Firebase isn't connected, so changes are saved on this device only.</div>}
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        {loading ? <p className="text-[#6b6470]">Loading…</p>
          : !session ? <div className="card mx-auto mt-10 max-w-sm p-6 text-center">
              <h2 className="text-lg font-bold">Sign in to manage your store</h2>
              <p className="mt-1 mb-4 text-sm text-[#6b6470]">Use the Google account your store was set up with.</p>
              <button className="btn btn-dark w-full" onClick={() => signIn().catch(e => alert((e as Error).message))}>{DEMO ? 'Continue (demo)' : 'Sign in with Google'}</button>
            </div>
          : children(session)}
      </main>
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative h-7 w-12 flex-none rounded-full transition-colors ${on ? 'bg-emerald-600' : 'bg-[#d9d5dc]'}`}>
      <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  );
}

export function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-4" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="card max-h-[92vh] w-full max-w-2xl overflow-auto p-5">
        <div className="mb-4 flex items-center"><h2 className="text-lg font-bold">{title}</h2><button className="ml-auto text-2xl leading-none text-[#6b6470]" aria-label="Close" onClick={onClose}>×</button></div>
        {children}
      </div>
    </div>
  );
}
