import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FaceShape, Frame, Store } from '../types';
import { FrameRenderer } from '../engine/optics/FrameRenderer';
import { combine, faceShape, idealFrameWidth, isFrontal, sampleFace, sizeLabel, SHAPE_INFO, type FaceSample } from '../engine/optics/measure';
import { recommend, type Scored } from '../engine/optics/recommend';
import { drawSampleFrame } from '../engine/optics/frameImage';
import { closeCamera, loadFace, openCamera } from '../vision/mediapipe';
import { PointFilter, type Pt } from '../vision/oneEuro';
import { track } from '../data/repo';
import { Icon, Pill, Sheet, StartScreen, money } from './parts';

const NEEDED = 36; // frontal frames to collect (~1.5 s)
type Result = { shape: FaceShape; m: FaceSample; ideal: number };
const debug = new URLSearchParams(location.search).has('debug');

export default function OpticsKiosk({ store, frames }: { store: Store; frames: Frame[] }) {
  const video = useRef<HTMLVideoElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<FrameRenderer | null>(null);
  const [phase, setPhase] = useState<'start' | 'scan' | 'result'>('start');
  const [status, setStatus] = useState(''), [error, setError] = useState('');
  const [progress, setProgress] = useState(0), [hint, setHint] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [live, setLive] = useState<FaceSample | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [picks, setPicks] = useState<string[]>([]);
  const [staff, setStaff] = useState(false);
  const samples = useRef<FaceSample[]>([]);
  const phaseRef = useRef(phase); phaseRef.current = phase;

  const ranked: Scored[] = useMemo(() => result ? recommend(frames, result.shape, result.ideal) : frames.filter(f => f.inStock).map(frame => ({ frame, score: 0, shapeFit: 'ok', sizeFit: 'right', widthMM: 0 })), [frames, result]);
  const shown = showAll ? ranked : ranked.filter(r => r.shapeFit !== 'avoid').slice(0, 8);
  const current = shown.find(r => r.frame.id === sel) || null;
  useEffect(() => { if (phase === 'result' && shown.length && !current) setSel(shown[0].frame.id) }, [phase, shown, current]);
  useEffect(() => { if (renderer.current) { renderer.current.frame = phase === 'result' ? current?.frame || null : null; renderer.current.guide = phase === 'scan' ? 'measure' : 'none' } }, [phase, current]);
  useEffect(() => { if (current) { const t = setTimeout(() => track(store.slug, { code: current.frame.code }), 1500); return () => clearTimeout(t) } }, [current, store.slug]);

  const rescan = useCallback(() => { samples.current = []; setProgress(0); setResult(null); setSel(null); setShowAll(false); setPhase('scan') }, []);
  const reset = useCallback(() => { setPicks([]); setStaff(false); rescan() }, [rescan]);

  async function start() {
    setError(''); setStatus('Opening the camera…');
    try {
      renderer.current = new FrameRenderer(canvas.current!);
      await openCamera(video.current!);
      setStatus('Loading face tracking (first time takes a few seconds)…');
      await loadFace();
      track(store.slug, { session: true }); setPhase('scan');
    } catch (e) { setError((e as Error).message || String(e)); setStatus('') }
  }

  useEffect(() => {
    if (phase === 'start') return;
    let raf = 0, lastT = -1, lastSeen = performance.now(), hintNow = '', lastLive = 0;
    const filt = new PointFilter();
    let task: Awaited<ReturnType<typeof loadFace>> | null = null; loadFace().then(f => task = f);
    const say = (h: string) => { if (h !== hintNow) { hintNow = h; setHint(h) } };
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const v = video.current!; if (!task || v.readyState < 2 || v.currentTime === lastT) return;
      lastT = v.currentTime; const t = performance.now();
      const raw = task.detectForVideo(v, t).faceLandmarks?.[0];
      const lm: Pt[] | null = raw ? filt.apply(raw, t) : (filt.reset(), null);
      renderer.current!.render(v, lm, null);
      if (lm) lastSeen = t;
      const s = lm ? sampleFace(lm, v.videoWidth, v.videoHeight) : null;
      if (debug && s && t - lastLive > 250) { lastLive = t; setLive(s) }
      if (phaseRef.current === 'scan') {
        if (!s) say('Sit in front of the mirror');
        else if (!isFrontal(s)) say('Look straight at the mirror');
        else {
          say('Hold still…');
          samples.current.push(s); setProgress(samples.current.length / NEEDED);
          if (samples.current.length >= NEEDED) {
            const m = combine(samples.current)!;
            setResult({ shape: faceShape(m.ratios), m, ideal: idealFrameWidth(m.faceWidthMM) });
            track(store.slug, { scan: true }); say(''); setPhase('result');
          }
        }
      } else say(lm ? '' : 'Look into the mirror to try frames');
      if (t - lastSeen > store.settings.idleResetSeconds * 1000) { lastSeen = t; reset(); track(store.slug, { session: true }) }
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [phase === 'start', store, reset]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => closeCamera(video.current), []);

  const byId = (id: string) => frames.find(f => f.id === id);
  const info = result ? SHAPE_INFO[result.shape] : null;
  const R = 54, C = 2 * Math.PI * R;

  return (
    <div className="fixed inset-0 overflow-hidden">
      <video ref={video} className="pointer-events-none absolute h-px w-px opacity-0" playsInline muted />
      <canvas ref={canvas} className="mirror-canvas" />
      {phase === 'start' && <StartScreen title={store.theme.welcome} line="Sit down, look at the mirror for two seconds, and we'll show the frames in our shop that suit your face." onStart={start} status={status} error={error} />}

      <div className="fixed inset-x-0 top-0 z-[5] flex items-center gap-2.5 bg-gradient-to-b from-black/60 to-transparent px-3.5 pt-[calc(12px+env(safe-area-inset-top))] pb-7">
        <div className="whitespace-nowrap text-[17px] font-extrabold">{store.name}</div>
        <div className="ml-auto flex gap-2">
          {phase === 'result' && <button className="btn glass min-h-11 text-sm" onClick={rescan}>Scan again</button>}
          <Icon label="Full screen" onClick={() => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}) } catch { /* ignore */ } }}><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></Icon>
        </div>
      </div>

      {phase === 'scan' && <div className="pointer-events-none fixed inset-0 z-[4] grid place-items-center">
        <div className="relative grid place-items-center">
          <div className="h-[min(62vh,440px)] w-[min(46vh,330px)] rounded-[50%] border-[3px] border-dashed border-white/70" />
          <svg viewBox="0 0 120 120" className="absolute -bottom-20 h-24 w-24">
            <circle cx="60" cy="60" r={R} fill="rgba(0,0,0,.45)" stroke="rgba(255,255,255,.2)" strokeWidth="8" />
            <circle className="scan-ring" cx="60" cy="60" r={R} fill="none" stroke="var(--accent)" strokeWidth="8" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(1, progress))} transform="rotate(-90 60 60)" />
            <text x="60" y="67" textAnchor="middle" fill="#fff" fontSize="22" fontWeight="800">{Math.round(Math.min(1, progress) * 100)}%</text>
          </svg>
        </div>
      </div>}

      <div className="pointer-events-none fixed inset-x-0 top-[calc(74px+env(safe-area-inset-top))] z-[6] flex flex-col items-center gap-2 px-3.5">
        <Pill>{hint}</Pill>
        {debug && live && <Pill>debug · L/W {live.ratios.length.toFixed(3)} · jaw {live.ratios.jaw.toFixed(3)} · forehead {live.ratios.forehead.toFixed(3)} · yaw {live.yaw.toFixed(2)} → {faceShape(live.ratios)}</Pill>}
      </div>

      {phase === 'result' && result && info && <div className="fixed inset-x-0 bottom-0 z-[5] bg-gradient-to-b from-transparent to-black/85 pt-10 pb-[calc(14px+env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-[980px] flex-wrap items-end gap-x-6 gap-y-2 px-4 pb-3">
          <div className="min-w-[240px] flex-1">
            <div className="text-sm text-white/65">Your face shape</div>
            <div className="text-[clamp(28px,5vw,40px)] font-extrabold leading-none">{info.title}</div>
            <div className="mt-1.5 max-w-md text-[15px] text-white/75">{info.line}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Stat k="Frame size" v={`${sizeLabel(result.ideal)} · ~${result.ideal} mm`} />
            <Stat k="Pupil distance" v={`≈ ${Math.round(result.m.pdMM)} mm`} />
            <Stat k="Face width" v={`≈ ${Math.round(result.m.faceWidthMM)} mm`} />
          </div>
        </div>
        <div className="mx-auto flex max-w-[980px] items-center gap-2 px-4 pb-2 text-sm">
          <span className="text-white/65">{showAll ? 'All frames in stock' : 'Best for you, in stock now'}</span>
          <button className="ml-auto underline underline-offset-4" onClick={() => setShowAll(s => !s)}>{showAll ? 'Show my best matches' : 'See all frames'}</button>
        </div>
        <div className="no-bar flex gap-2.5 overflow-x-auto px-4 pb-2">
          {shown.map(r => { const f = r.frame, on = f.id === current?.frame.id;
            return <button key={f.id} onClick={() => setSel(f.id)} aria-pressed={on}
              className={`w-[168px] flex-none rounded-2xl border p-2.5 text-left ${on ? 'border-[var(--accent)] bg-white/15' : 'glass'}`}>
              <div className="grid h-[64px] place-items-center rounded-xl bg-white/90 p-1.5"><img alt="" src={f.image || drawSampleFrame(f.shape, f.color)} className="max-h-full max-w-full object-contain" /></div>
              <div className="mt-2 truncate font-bold">{f.name}</div>
              <div className="truncate text-xs text-white/65">{f.brand ? f.brand + ' · ' : ''}{f.shape} · {f.lensWidth}-{f.bridge}</div>
              <div className="mt-1.5 flex flex-wrap gap-1 text-[11px] font-bold">
                {r.shapeFit === 'great' && <Tag>Great for {info.title.toLowerCase()} faces</Tag>}
                {r.sizeFit === 'right' && <Tag>Right size</Tag>}
                {r.sizeFit !== 'right' && <span className="text-white/55">{r.sizeFit === 'small' ? 'Runs small' : 'Runs large'}</span>}
              </div>
              {store.settings.showPrices && f.price ? <div className="mt-1 text-sm font-semibold">{money(f.price, store.settings.currency)}</div> : null}
            </button> })}
          {!shown.length && <div className="py-6 text-white/60">No frames in stock yet.</div>}
        </div>
        <div className="mx-auto flex max-w-[980px] items-center gap-2 px-4 pt-1">
          {current && <Icon label={picks.includes(current.frame.id) ? 'Remove from my picks' : 'Add to my picks'} pressed={picks.includes(current.frame.id)}
            onClick={() => setPicks(p => p.includes(current.frame.id) ? p.filter(x => x !== current.frame.id) : [...p, current.frame.id])}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></Icon>}
          <span className="text-xs text-white/55">Measurements are estimates; our optician confirms before your lenses are made.</span>
          <button className="btn btn-white ml-auto min-h-9 px-3.5 py-2 text-sm" onClick={() => setStaff(true)}>My picks ({picks.length})</button>
        </div>
      </div>}

      <Sheet open={staff} onClose={() => setStaff(false)}>
        <h2 className="text-2xl font-bold">Show this to our staff</h2>
        {result && info && <p className="mt-1 mb-3 text-sm text-white/65">{info.title} face · frame size {sizeLabel(result.ideal)} (~{result.ideal} mm) · PD ≈ {Math.round(result.m.pdMM)} mm (estimate)</p>}
        {picks.length ? picks.map(id => { const f = byId(id); return f && <div key={id} className="flex items-center gap-3.5 border-b border-white/10 py-3">
          <div className="grid h-12 w-20 flex-none place-items-center rounded-lg bg-white/90 p-1"><img alt="" src={f.image || drawSampleFrame(f.shape, f.color)} className="max-h-full max-w-full object-contain" /></div>
          <div className="min-w-0"><div className="truncate">{f.name}</div><div className="text-[13px] text-white/60">{f.lensWidth}-{f.bridge}-{f.temple}{store.settings.showPrices && f.price ? ` · ${money(f.price, store.settings.currency)}` : ''}</div></div>
          <b className="ml-auto text-[22px] tabular-nums">{f.code}</b></div> }) : <p className="text-sm text-white/65">Tap the heart on any frame to add it here.</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn btn-white" onClick={reset}>Done, clear for next customer</button>
          <button className="btn border border-white/15" onClick={() => setStaff(false)}>Keep browsing</button>
        </div>
      </Sheet>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return <div className="glass rounded-2xl px-3.5 py-2"><div className="text-[11px] text-white/60">{k}</div><div className="whitespace-nowrap font-bold">{v}</div></div>;
}
function Tag({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[#0b0809]">{children}</span>;
}
