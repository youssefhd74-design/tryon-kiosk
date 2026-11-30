// Small shared kiosk pieces.
import { useRef } from 'react';
import type { ReactNode } from 'react';

export function StartScreen({ title, line, onStart, status, error }: { title: string; line: string; onStart: () => void; status?: string; error?: string }) {
  return (
    <div className="fixed inset-0 z-20 grid place-items-center p-6" style={{ background: 'radial-gradient(120% 80% at 50% 30%, color-mix(in srgb, var(--accent) 28%, #0b0809), #0b0809 70%)' }}>
      <div className="max-w-[460px] text-center">
        <div className="relative mx-auto mb-7 h-[200px] w-[150px] rounded-t-[75px] rounded-b-[18px] border-[3px] border-white/85"
          style={{ boxShadow: '0 0 60px color-mix(in srgb, var(--accent) 45%, transparent), inset 0 0 40px color-mix(in srgb, var(--accent) 22%, transparent)', background: 'linear-gradient(160deg, rgba(255,255,255,.18), transparent 45%)' }}>
          {[40, 95, 150].flatMap(t => [<span key={'l' + t} className="absolute -left-[7px] h-2.5 w-2.5 rounded-full bg-[#ffe7c2] shadow-[0_0_12px_#ffd38a]" style={{ top: t }} />,
            <span key={'r' + t} className="absolute -right-[7px] h-2.5 w-2.5 rounded-full bg-[#ffe7c2] shadow-[0_0_12px_#ffd38a]" style={{ top: t }} />])}
        </div>
        <h1 className="text-[clamp(32px,7vw,46px)] font-extrabold leading-[1.05] [text-wrap:balance]">{title}</h1>
        <p className="mx-auto mt-3 mb-6 max-w-sm text-white/70">{line}</p>
        <button className="btn btn-white text-base" onClick={onStart}>Start the mirror</button>
        <div className={`mt-4 min-h-5 text-sm ${error ? 'text-[#ffb3c1]' : 'text-white/65'}`}>{error || status}</div>
      </div>
    </div>
  );
}

export function Pill({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <div className="glass rounded-full px-3.5 py-1.5 text-sm">{children}</div>;
}

export function Icon({ label, pressed, onClick, children }: { label: string; pressed?: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <button aria-label={label} aria-pressed={pressed} onClick={onClick}
      className={`glass grid h-11 w-11 flex-none place-items-center rounded-full ${pressed ? '!bg-[var(--accent)] !border-[var(--accent)]' : ''}`}>
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill={pressed ? '#fff' : 'none'} stroke="#fff" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">{children}</svg>
    </button>
  );
}

export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/55" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="max-h-[86vh] w-full max-w-[620px] overflow-auto rounded-t-[22px] border border-white/10 bg-[#17111a] p-5 pb-[calc(22px+env(safe-area-inset-bottom))]">{children}</div>
    </div>
  );
}

/** Before/after divider the customer drags across the mirror. */
export function SplitHandle({ x, onMove }: { x: number; onMove: (x: number) => void }) {
  const drag = useRef(false);
  return (
    <div className="pointer-events-none fixed inset-y-0 z-[3] w-0" style={{ left: `${x * 100}%` }}>
      <div className="absolute inset-y-0 -left-px w-0.5 bg-white/90 shadow-[0_0_8px_rgba(0,0,0,.4)]" />
      <span className="glass absolute right-2.5 top-[calc(50%+34px)] rounded-full px-2 py-0.5 text-xs font-bold">Before</span>
      <span className="glass absolute left-2.5 top-[calc(50%+34px)] rounded-full px-2 py-0.5 text-xs font-bold">After</span>
      <button aria-label="Drag to compare" className="pointer-events-auto absolute -left-6 top-1/2 -mt-6 grid h-12 w-12 touch-none place-items-center rounded-full bg-white font-extrabold text-[#111] shadow-lg"
        onPointerDown={e => { drag.current = true; (e.target as Element).setPointerCapture(e.pointerId); e.stopPropagation() }}
        onPointerMove={e => { if (drag.current) onMove(Math.min(.97, Math.max(.03, e.clientX / innerWidth))) }}
        onPointerUp={e => { drag.current = false; e.stopPropagation() }}>↔</button>
    </div>
  );
}

export const money = (n: number | null | undefined, cur: string) => n == null ? '' : `${Math.round(n).toLocaleString()} ${cur}`;
