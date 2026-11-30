import { useMemo, useRef, useState } from 'react';
import type { Frame, FrameShape, Store } from '../types';
import { frameWidthMM } from '../types';
import { deleteProduct, newId, saveProduct, saveProducts } from '../data/repo';
import { sampleFrames } from '../data/seed';
import { cutOutFrame, drawSampleFrame, fileToImage } from '../engine/optics/frameImage';
import { Modal, Toggle } from './Shell';

const SHAPES: FrameShape[] = ['rectangle', 'square', 'round', 'oval', 'cat-eye', 'aviator', 'browline', 'geometric', 'oversized', 'rimless'];
const blank = (order: number): Frame => ({ id: newId(), kind: 'frame', code: '', name: '', brand: '', shape: 'rectangle', lensWidth: 52, bridge: 18, temple: 140, color: '#1b1b1b', gender: 'unisex', price: null, image: null, lensY: .5, inStock: true, order });
const checker = 'repeating-conic-gradient(#eee 0 25%, #fff 0 50%) 0 0 / 16px 16px';

export default function FrameProducts({ store, items }: { store: Store; items: Frame[] }) {
  const [edit, setEdit] = useState<Frame | null>(null);
  const [q, setQ] = useState(''), [shape, setShape] = useState<string>('all');
  const list = useMemo(() => items.filter(f => (shape === 'all' || f.shape === shape) && (`${f.code} ${f.name} ${f.brand}`.toLowerCase().includes(q.toLowerCase()))), [items, q, shape]);
  const inStock = items.filter(f => f.inStock).length;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input className="!w-56" placeholder="Search code, name, brand" value={q} onChange={e => setQ(e.target.value)} />
        <select className="!w-44" value={shape} onChange={e => setShape(e.target.value)}><option value="all">All shapes</option>{SHAPES.map(s => <option key={s}>{s}</option>)}</select>
        <span className="text-sm text-[#6b6470]">{inStock} of {items.length} in stock</span>
        <button className="btn btn-dark ml-auto" onClick={() => setEdit(blank(items.length))}>+ Add frame</button>
      </div>
      {!items.length && <div className="card mb-4 p-5">
        <p className="mb-3">No frames yet. Add the shop's frames with a front photo, or load samples to try the kiosk first.</p>
        <button className="btn btn-light" onClick={() => saveProducts(store.slug, sampleFrames())}>Load sample frames</button>
      </div>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {list.map(f => (
          <div key={f.id} className={`card p-3 ${f.inStock ? '' : 'opacity-60'}`}>
            <div className="grid h-24 place-items-center rounded-xl p-2" style={{ background: checker }}><img alt="" src={f.image || drawSampleFrame(f.shape, f.color)} className="max-h-full max-w-full object-contain" /></div>
            <div className="mt-2 flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{f.name} <span className="font-normal text-[#6b6470]">· {f.code}</span></div>
                <div className="text-[13px] text-[#6b6470]">{f.shape} · {f.lensWidth}-{f.bridge}-{f.temple} · ~{frameWidthMM(f)} mm{f.price ? ` · ${f.price} ${store.settings.currency}` : ''}</div>
                {!f.image && <div className="mt-1 text-[12px] font-semibold text-amber-700">No photo yet (showing a drawing)</div>}
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <Toggle label={`${f.name} in stock`} on={f.inStock} onChange={v => saveProduct(store.slug, { ...f, inStock: v })} />
              <span className="text-[13px] text-[#6b6470]">{f.inStock ? 'In stock' : 'Out of stock'}</span>
              <button className="btn btn-light ml-auto" onClick={() => setEdit(f)}>Edit</button>
            </div>
          </div>
        ))}
      </div>
      <Modal open={!!edit} title={edit && items.some(i => i.id === edit.id) ? 'Edit frame' : 'Add frame'} onClose={() => setEdit(null)}>
        {edit && <FrameForm store={store} frame={edit} isNew={!items.some(i => i.id === edit.id)} taken={c => items.some(o => o.id !== edit.id && o.code.toUpperCase() === c.toUpperCase())} onDone={() => setEdit(null)} />}
      </Modal>
    </div>
  );
}

function FrameForm({ store, frame, isNew, taken, onDone }: { store: Store; frame: Frame; isNew: boolean; taken: (c: string) => boolean; onDone: () => void }) {
  const [f, setF] = useState(frame);
  const [size, setSize] = useState(`${frame.lensWidth}-${frame.bridge}-${frame.temple}`);
  const [tol, setTol] = useState(38), [busy, setBusy] = useState(''), [err, setErr] = useState('');
  const src = useRef<HTMLImageElement | null>(null);
  const parsed = size.match(/^\s*(\d{2})\s*[-x□ ]\s*(\d{2})\s*[-x ]\s*(\d{3})\s*$/);

  async function onFile(file?: File) {
    if (!file) return; setErr(''); setBusy('Removing the background…');
    try { src.current = await fileToImage(file); setF(x => ({ ...x, image: cutOutFrame(src.current!, tol) })) }
    catch (e) { setErr((e as Error).message) } finally { setBusy('') }
  }
  function recut(t: number) { setTol(t); if (src.current) try { setF(x => ({ ...x, image: cutOutFrame(src.current!, t) })) } catch (e) { setErr((e as Error).message) } }

  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={async e => {
      e.preventDefault(); if (!parsed) return setErr('Enter the size as printed on the temple, e.g. 52-18-140.');
      if (taken(f.code.trim())) return setErr('That product code is already used.');
      if (f.image && f.image.length > 900_000) return setErr('The photo is too large. Crop it closer to the frame and try again.');
      await saveProduct(store.slug, { ...f, code: f.code.trim().toUpperCase(), name: f.name.trim(), lensWidth: +parsed[1], bridge: +parsed[2], temple: +parsed[3] }); onDone();
    }}>
      <div className="sm:col-span-2">
        <span className="mb-1 block text-[13px] text-[#6b6470]">Front photo: frame flat, facing the camera, on a plain white or light background</span>
        <div className="relative grid h-44 place-items-center overflow-hidden rounded-xl border border-[#e7e3ea] p-3" style={{ background: checker }}>
          <img alt="" src={f.image || drawSampleFrame(f.shape, f.color)} className="max-h-full max-w-full object-contain" />
          <div className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-sky-500" style={{ top: `calc(12px + (100% - 24px) * ${f.lensY ?? .5})` }} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <label className="btn btn-dark !w-auto">{f.image ? 'Replace photo' : 'Take / upload photo'}<input type="file" accept="image/*" capture="environment" className="hidden" onChange={e => onFile(e.target.files?.[0])} /></label>
          {f.image && <button type="button" className="btn btn-light" onClick={() => setF({ ...f, image: null })}>Remove photo</button>}
          <span className="text-sm text-[#6b6470]">{busy}</span>
        </div>
        {src.current && <label className="mt-2 block"><span>Background removal strength</span><input type="range" min={15} max={80} value={tol} onChange={e => recut(+e.target.value)} className="!min-h-0 !border-0 !p-0" /></label>}
        <label className="mt-2 block"><span>Line up the blue line with the middle of the lenses</span><input type="range" min={20} max={80} value={Math.round((f.lensY ?? .5) * 100)} onChange={e => setF({ ...f, lensY: +e.target.value / 100 })} className="!min-h-0 !border-0 !p-0" /></label>
      </div>
      <label><span>Product code</span><input required maxLength={16} value={f.code} onChange={e => setF({ ...f, code: e.target.value })} placeholder="FR-120" /></label>
      <label><span>Model name</span><input required maxLength={40} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
      <label><span>Brand</span><input maxLength={40} value={f.brand || ''} onChange={e => setF({ ...f, brand: e.target.value })} /></label>
      <label><span>Shape</span><select value={f.shape} onChange={e => setF({ ...f, shape: e.target.value as FrameShape })}>{SHAPES.map(s => <option key={s}>{s}</option>)}</select></label>
      <label><span>Size on the temple (lens-bridge-temple)</span><input required value={size} onChange={e => setSize(e.target.value)} placeholder="52-18-140" className={parsed ? '' : '!border-red-400'} /></label>
      <label><span>Price ({store.settings.currency})</span><input type="number" min={0} value={f.price ?? ''} onChange={e => setF({ ...f, price: e.target.value === '' ? null : +e.target.value })} /></label>
      <label><span>For</span><select value={f.gender || 'unisex'} onChange={e => setF({ ...f, gender: e.target.value as Frame['gender'] })}><option value="unisex">Everyone</option><option value="women">Women</option><option value="men">Men</option></select></label>
      <label><span>Main colour (used when there's no photo)</span><input type="color" className="!p-1" value={f.color || '#1b1b1b'} onChange={e => setF({ ...f, color: e.target.value })} /></label>
      {err && <p className="text-sm font-semibold text-red-700 sm:col-span-2">{err}</p>}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button className="btn btn-dark" type="submit">Save</button>
        {!isNew && <button type="button" className="btn btn-red ml-auto" onClick={async () => { if (confirm(`Delete ${f.name}?`)) { await deleteProduct(store.slug, f.id); onDone() } }}>Delete</button>}
      </div>
    </form>
  );
}
