import { useState } from 'react';
import type { BeautyCategory, BeautyProduct, Finish, Store, ToneLevel } from '../types';
import { deleteProduct, newId, saveProduct, saveProducts } from '../data/repo';
import { sampleBeauty } from '../data/seed';
import { Modal, Toggle } from './Shell';

const CATS: [BeautyCategory, string][] = [['lips', 'Lips'], ['eyes', 'Eyes'], ['cheeks', 'Cheeks'], ['nails', 'Nails']];
const FINISHES: Finish[] = ['matte', 'satin', 'gloss', 'sheer', 'shimmer', 'metallic'];
const TONES: ToneLevel[] = ['light', 'medium', 'deep'];
const blank = (category: BeautyCategory, order: number): BeautyProduct => ({ id: newId(), kind: 'beauty', category, code: '', name: '', hex: '#b3172b', hex2: null, finish: 'matte', suits: [...TONES], price: null, inStock: true, order });

export default function BeautyProducts({ store, items }: { store: Store; items: BeautyProduct[] }) {
  const [edit, setEdit] = useState<BeautyProduct | null>(null);
  const [cat, setCat] = useState<BeautyCategory>('lips');
  const list = items.filter(p => p.category === cat);
  const dupe = (p: BeautyProduct) => items.some(o => o.id !== p.id && o.code.trim().toUpperCase() === p.code.trim().toUpperCase());

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {CATS.map(([k, l]) => <button key={k} onClick={() => setCat(k)} className={`btn ${k === cat ? 'btn-dark' : 'btn-light'}`}>{l} <span className="opacity-60">{items.filter(p => p.category === k).length}</span></button>)}
        <button className="btn btn-dark ml-auto" onClick={() => setEdit(blank(cat, items.length))}>+ Add shade</button>
      </div>
      {!items.length && <div className="card mb-4 p-5">
        <p className="mb-3">No shades yet. Add the shop's real products, or start from the sample catalogue and edit it.</p>
        <button className="btn btn-light" onClick={() => saveProducts(store.slug, sampleBeauty())}>Load sample shades</button>
      </div>}
      <div className="card divide-y divide-[#eee]">
        {list.map(p => (
          <div key={p.id} className="flex items-center gap-3 px-4 py-3">
            <span className="h-9 w-9 flex-none rounded-full border border-black/10" style={{ background: p.hex2 ? `linear-gradient(135deg, ${p.hex2}, ${p.hex} 70%)` : p.hex }} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{p.name} <span className="font-normal text-[#6b6470]">· {p.code}</span></div>
              <div className="text-[13px] text-[#6b6470]">{p.finish}{p.hex2 ? ' · ombre' : ''}{p.price ? ` · ${p.price} ${store.settings.currency}` : ''}</div>
            </div>
            <span className="hidden text-[13px] text-[#6b6470] sm:inline">{p.inStock ? 'In stock' : 'Hidden'}</span>
            <Toggle label={`${p.name} in stock`} on={p.inStock} onChange={v => saveProduct(store.slug, { ...p, inStock: v })} />
            <button className="btn btn-light" onClick={() => setEdit(p)}>Edit</button>
          </div>
        ))}
        {!list.length && items.length > 0 && <p className="p-5 text-[#6b6470]">No {cat} shades yet.</p>}
      </div>

      <Modal open={!!edit} title={edit && items.some(i => i.id === edit.id) ? 'Edit shade' : 'Add shade'} onClose={() => setEdit(null)}>
        {edit && <form className="grid gap-3 sm:grid-cols-2" onSubmit={async e => { e.preventDefault(); if (dupe(edit)) return alert('That product code is already used.');
          await saveProduct(store.slug, { ...edit, code: edit.code.trim().toUpperCase(), name: edit.name.trim() }); setEdit(null) }}>
          <label><span>Category</span><select value={edit.category} onChange={e => setEdit({ ...edit, category: e.target.value as BeautyCategory })}>{CATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label><span>Finish</span><select value={edit.finish} onChange={e => setEdit({ ...edit, finish: e.target.value as Finish })}>{FINISHES.map(f => <option key={f}>{f}</option>)}</select></label>
          <label><span>Product code (on the shelf label)</span><input required maxLength={16} value={edit.code} onChange={e => setEdit({ ...edit, code: e.target.value })} placeholder="LP-20" /></label>
          <label><span>Shade name</span><input required maxLength={32} value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} placeholder="Nile Rose" /></label>
          <label><span>Colour</span><input type="color" className="!p-1" value={edit.hex} onChange={e => setEdit({ ...edit, hex: e.target.value })} /></label>
          <label><span>Second colour for ombre (optional)</span>
            <div className="flex gap-2"><input type="color" className="!p-1" disabled={!edit.hex2} value={edit.hex2 || '#f07a5a'} onChange={e => setEdit({ ...edit, hex2: e.target.value })} />
              <button type="button" className="btn btn-light" onClick={() => setEdit({ ...edit, hex2: edit.hex2 ? null : '#f07a5a' })}>{edit.hex2 ? 'Remove' : 'Add'}</button></div></label>
          <label><span>Price ({store.settings.currency}, optional)</span><input type="number" min={0} value={edit.price ?? ''} onChange={e => setEdit({ ...edit, price: e.target.value === '' ? null : +e.target.value })} /></label>
          <div><span className="mb-1 block text-[13px] text-[#6b6470]">Suits skin tones</span><div className="flex gap-2">
            {TONES.map(t => <button type="button" key={t} onClick={() => setEdit({ ...edit, suits: edit.suits.includes(t) ? edit.suits.filter(x => x !== t) : [...edit.suits, t] })}
              className={`btn ${edit.suits.includes(t) ? 'btn-dark' : 'btn-light'}`}>{t}</button>)}</div></div>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button className="btn btn-dark" type="submit">Save</button>
            {items.some(i => i.id === edit.id) && <button type="button" className="btn btn-red ml-auto" onClick={async () => { if (confirm(`Delete ${edit.name}?`)) { await deleteProduct(store.slug, edit.id); setEdit(null) } }}>Delete</button>}
          </div>
        </form>}
      </Modal>
    </div>
  );
}
