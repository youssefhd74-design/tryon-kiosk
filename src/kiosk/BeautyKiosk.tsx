import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BeautyCategory, BeautyProduct, Store } from '../types';
import { BeautyEngine, handBackFacing, type HandPts, type Tone } from '../engine/beauty/BeautyEngine';
import { closeCamera, loadFace, loadHand, openCamera } from '../vision/mediapipe';
import { PointFilter, type Pt } from '../vision/oneEuro';
import { track } from '../data/repo';
import { Icon, Pill, Sheet, SplitHandle, StartScreen, money } from './parts';

const CATS: [BeautyCategory, string][] = [['lips', 'Lips'], ['eyes', 'Eyes'], ['cheeks', 'Cheeks'], ['nails', 'Nails']];
const FILTERS: [string, string][] = [['all', 'All'], ['matte', 'Matte'], ['satin', 'Satin'], ['gloss', 'Gloss'], ['sheer', 'Sheer'], ['shimmer', 'Shimmer'], ['metallic', 'Metallic'], ['ombre', 'Ombre']];
const matches = (s: BeautyProduct, f: string) => f === 'all' || (f === 'ombre' ? !!s.hex2 : s.finish === f);
const dotBg = (s: BeautyProduct) => s.hex2 ? `linear-gradient(135deg, ${s.hex2}, ${s.hex} 70%)` : s.hex;

export default function BeautyKiosk({ store, products }: { store: Store; products: BeautyProduct[] }) {
  const video = useRef<HTMLVideoElement>(null), canvas = useRef<HTMLCanvasElement>(null), row = useRef<HTMLDivElement>(null);
  const engine = useRef<BeautyEngine | null>(null);
  const [started, setStarted] = useState(false), [status, setStatus] = useState(''), [error, setError] = useState('');
  const inStock = useMemo(() => products.filter(p => p.inStock), [products]);
  const cats = useMemo(() => CATS.filter(([k]) => store.modules[k] && inStock.some(p => p.category === k)), [store, inStock]);
  const [cat, setCat] = useState<BeautyCategory>('lips');
  const [filter, setFilter] = useState('all');
  const [code, setCode] = useState<string | null>(null);
  const [intensity, setIntensity] = useState(80);
  const [split, setSplit] = useState({ on: false, x: .5 });
  const [picks, setPicks] = useState<string[]>([]);
  const [staff, setStaff] = useState(false);
  const [hint, setHint] = useState('');
  const [tone, setTone] = useState<Tone | null>(null);

  useEffect(() => { if (cats.length && !cats.some(([k]) => k === cat)) setCat(cats[0][0]) }, [cats, cat]);
  const list = useMemo(() => inStock.filter(p => p.category === cat && matches(p, filter)), [inStock, cat, filter]);
  const filters = useMemo(() => FILTERS.filter(([f]) => f === 'all' || inStock.some(p => p.category === cat && matches(p, f))), [inStock, cat]);
  const pos = Math.max(0, list.findIndex(p => p.code === code));
  const shade = list[pos] || null;
  useEffect(() => { if (list.length && !list.some(p => p.code === code)) setCode(list[0].code) }, [list, code]);

  // keep the engine in sync
  useEffect(() => { const e = engine.current; if (!e) return; e.shade = shade; e.category = cat; e.intensity = intensity / 100; e.split = split }, [shade, cat, intensity, split, started]);

  // count a "try-on" when a shopper stays on a shade for 1.5 s
  const seen = useRef(false);
  useEffect(() => { if (!shade) return; const t = setTimeout(() => { if (seen.current) track(store.slug, { code: shade.code }) }, 1500); return () => clearTimeout(t) }, [shade, store.slug]);

  const reset = useCallback(() => { setPicks([]); setFilter('all'); setSplit({ on: false, x: .5 }); setStaff(false); if (cats[0]) setCat(cats[0][0]) }, [cats]);

  async function start() {
    setError(''); setStatus('Opening the camera…');
    try {
      engine.current = new BeautyEngine(canvas.current!);
      await openCamera(video.current!);
      setStatus('Loading face tracking (first time takes a few seconds)…');
      await loadFace(); loadHand();
      setStarted(true); track(store.slug, { session: true });
    } catch (e) { setError((e as Error).message || String(e)); setStatus('') }
  }

  // main loop
  useEffect(() => {
    if (!started) return;
    let raf = 0, lastT = -1, lastTone = 0, lastSeen = performance.now(), hintNow = '';
    const fF = new PointFilter(), hF = [new PointFilter(), new PointFilter()];
    let faceTask: Awaited<ReturnType<typeof loadFace>> | null = null, handTask: Awaited<ReturnType<typeof loadHand>> | null = null;
    loadFace().then(f => faceTask = f); loadHand().then(h => handTask = h);
    const say = (h: string) => { if (h !== hintNow) { hintNow = h; setHint(h) } };
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const v = video.current!, e = engine.current!; if (v.readyState < 2 || v.currentTime === lastT) return;
      lastT = v.currentTime; const t = performance.now();
      let face: Pt[] | null = null, hands: HandPts[] = [];
      if (e.category === 'nails') {
        if (handTask) {
          const r = handTask.detectForVideo(v, t);
          hands = (r.landmarks || []).map((lm, i) => ({ right: r.handedness?.[i]?.[0]?.categoryName === 'Right', pts: hF[i % 2].apply(lm, t) }));
          const back = hands.some(h => handBackFacing(h, v.videoWidth, v.videoHeight, e.flipHands));
          say(back ? '' : hands.length ? 'Turn your hand so the back faces the mirror' : 'Hold up the back of your hand');
        } else say('Loading hand tracking…');
      } else if (faceTask) {
        const lm = faceTask.detectForVideo(v, t).faceLandmarks?.[0];
        face = lm ? fF.apply(lm, t) : (fF.reset(), null);
        say(lm ? '' : 'Look into the mirror');
      }
      e.render(v, t, face, hands);
      const present = !!face || hands.length > 0; seen.current = present;
      if (present) lastSeen = t;
      if (face && t - lastTone > 1500) { lastTone = t; const tn = e.tone(face); if (tn) setTone(o => o && o.l === tn.l && o.u === tn.u ? o : tn) }
      if (t - lastSeen > store.settings.idleResetSeconds * 1000) { lastSeen = t; reset(); track(store.slug, { session: true }) }
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [started, store, reset]);
  useEffect(() => () => closeCamera(video.current), []);

  // swatch row: scroll to centre on the selected shade; picking by scroll
  useEffect(() => { const b = row.current?.children[pos] as HTMLElement | undefined; b?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }) }, [pos, cat, filter]);
  const scrollT = useRef(0);
  const onScroll = () => { clearTimeout(scrollT.current); scrollT.current = window.setTimeout(() => {
    const r = row.current!; const mid = r.scrollLeft + r.clientWidth / 2; let best = 0, bd = 1e9;
    [...r.children].forEach((b, i) => { const el = b as HTMLElement; const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = i } });
    if (list[best] && list[best].code !== code) setCode(list[best].code);
  }, 90) };
  const step = (dir: number) => { const n = list[Math.max(0, Math.min(list.length - 1, pos + dir))]; if (n) setCode(n.code) };
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1) }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) });
  const sx = useRef<number | null>(null);

  const picked = (c: string) => picks.includes(c);
  const byCode = (c: string) => inStock.find(p => p.code === c);
  const suits = shade && tone && shade.suits.includes(tone.l);

  return (
    <div className="fixed inset-0 overflow-hidden">
      <div className="absolute inset-0 touch-pan-y" onPointerDown={e => sx.current = e.clientX} onPointerUp={e => { if (sx.current == null) return; const dx = e.clientX - sx.current; sx.current = null; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1) }}>
        <video ref={video} className="pointer-events-none absolute h-px w-px opacity-0" playsInline muted />
        <canvas ref={canvas} className="mirror-canvas" />
      </div>
      {!started && <StartScreen title={store.theme.welcome} line="Stand in front of the mirror and swipe through shades. For nail polish, hold up the back of your hand." onStart={start} status={status} error={error} />}
      {split.on && <SplitHandle x={split.x} onMove={x => setSplit({ on: true, x })} />}

      <div className="fixed inset-x-0 top-0 z-[5] flex items-center gap-2.5 bg-gradient-to-b from-black/55 to-transparent px-3.5 pt-[calc(12px+env(safe-area-inset-top))] pb-7">
        <div className="hidden whitespace-nowrap text-[17px] font-extrabold sm:block">{store.name}</div>
        <div role="tablist" className="glass no-bar mx-auto flex gap-1 overflow-x-auto rounded-full p-1">
          {cats.map(([k, l]) => <button key={k} role="tab" aria-selected={k === cat} onClick={() => { setCat(k); setFilter('all') }}
            className={`min-h-10 whitespace-nowrap rounded-full px-4 py-2 text-[15px] font-semibold ${k === cat ? 'bg-white text-[#111]' : 'text-white/65'}`}>{l}</button>)}
        </div>
        <Icon label="Full screen" onClick={() => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}) } catch { /* ignore */ } }}><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></Icon>
      </div>
      <div className="pointer-events-none fixed inset-x-0 top-[calc(74px+env(safe-area-inset-top))] z-[4] flex flex-wrap justify-center gap-2 px-3.5">
        <Pill>{hint}</Pill>
        <Pill>{tone && <>Your tone: <b className="text-[var(--accent)]">{tone.l}</b> · {tone.u}</>}</Pill>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-[5] bg-gradient-to-b from-transparent to-black/80 pt-10 pb-[calc(14px+env(safe-area-inset-bottom))]">
        {shade && <div className="mx-auto flex max-w-[900px] items-end gap-3 px-4 pb-2.5">
          <div>
            <div className="text-[clamp(22px,4vw,30px)] font-extrabold leading-[1.05]">{shade.name}</div>
            <div className="mt-1 text-sm text-white/65"><b className="font-semibold text-white">{shade.code}</b> · {shade.finish}{shade.hex2 ? ' · ombre' : ''}
              {store.settings.showPrices && shade.price ? ` · ${money(shade.price, store.settings.currency)}` : ''}
              {suits && <span className="ml-1.5 font-bold text-[var(--accent)]">★ suits your tone</span>}</div>
          </div>
          <div className="ml-auto flex flex-none gap-2">
            <Icon label="Before and after" pressed={split.on} onClick={() => setSplit(s => ({ on: !s.on, x: .5 }))}><path d="M12 3v18" /><rect x="3" y="5" width="18" height="14" rx="3" /></Icon>
            <Icon label={picked(shade.code) ? 'Remove from my picks' : 'Add to my picks'} pressed={picked(shade.code)} onClick={() => setPicks(p => p.includes(shade.code) ? p.filter(x => x !== shade.code) : [...p, shade.code])}>
              <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></Icon>
          </div>
        </div>}
        {filters.length > 2 && <div className="no-bar mx-auto flex max-w-[900px] gap-1.5 overflow-x-auto px-4 pb-1">
          {filters.map(([f, l]) => <button key={f} aria-pressed={f === filter} onClick={() => setFilter(f)}
            className={`min-h-[34px] flex-none rounded-full border px-3 py-1.5 text-[13px] ${f === filter ? 'border-white bg-white font-bold text-[#111]' : 'glass text-white/65'}`}>{l}</button>)}
        </div>}
        <div ref={row} onScroll={onScroll} role="listbox" aria-label="Shades" className="snap-row no-bar">
          {list.map(s => <button key={s.id} role="option" aria-selected={s.code === shade?.code} onClick={() => setCode(s.code)}
            className={`grid w-20 justify-items-center gap-1.5 py-1 text-center text-xs leading-tight ${s.code === shade?.code ? 'font-semibold text-white' : 'text-white/65'}`}>
            <span className={`dot ${s.finish}`} style={{ background: dotBg(s) }} />
            <span className="h-3 text-[11px] text-[var(--accent)]">{tone && s.suits.includes(tone.l) ? '★ suits you' : ''}</span>{s.name}</button>)}
          {!list.length && <div className="w-full py-6 text-center text-white/60">No shades in stock here yet.</div>}
        </div>
        <div className="mx-auto flex max-w-[900px] flex-wrap items-center gap-3 px-4 pt-2 sm:flex-nowrap">
          <label htmlFor="amt" className="whitespace-nowrap text-[13px] text-white/65">Intensity</label>
          <input id="amt" type="range" min={10} max={100} value={intensity} onChange={e => setIntensity(+e.target.value)} className="h-8 flex-1 accent-[var(--accent)]" />
          <div className="no-bar order-3 flex basis-full gap-1.5 overflow-x-auto sm:order-none sm:basis-auto sm:flex-[2]">
            {picks.map(c => { const p = byCode(c); return p && <button key={c} onClick={() => { setCat(p.category); setFilter('all'); setCode(c) }}
              className="glass flex min-h-[34px] flex-none items-center gap-1.5 whitespace-nowrap rounded-full py-1 pr-2.5 pl-1 text-[13px]"><i className="block h-[22px] w-[22px] rounded-full" style={{ background: dotBg(p) }} />{p.name}</button> })}
          </div>
          <button className="btn btn-white min-h-9 px-3.5 py-2 text-sm" onClick={() => setStaff(true)}>My picks ({picks.length})</button>
        </div>
      </div>

      <Sheet open={staff} onClose={() => setStaff(false)}>
        <h2 className="text-2xl font-bold">Show this to our staff</h2>
        <p className="mt-1 mb-3 text-sm text-white/65">Your picked shades and their product codes.</p>
        {picks.length ? picks.map(c => { const p = byCode(c); return p && <div key={c} className="flex items-center gap-3.5 border-b border-white/10 py-3">
          <i className="block h-10 w-10 flex-none rounded-full" style={{ background: dotBg(p) }} />
          <div><div>{p.name}</div><div className="text-[13px] text-white/60">{p.finish}{store.settings.showPrices && p.price ? ` · ${money(p.price, store.settings.currency)}` : ''}</div></div>
          <b className="ml-auto text-[22px] tabular-nums">{p.code}</b></div> }) : <p className="text-sm text-white/65">Tap the heart on any shade to add it here.</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn btn-white" onClick={reset}>Done, clear for next customer</button>
          <button className="btn border border-white/15" onClick={() => setStaff(false)}>Keep browsing</button>
        </div>
      </Sheet>
    </div>
  );
}
