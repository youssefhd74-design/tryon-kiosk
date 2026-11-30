// Sample data for demo mode and for "fill with sample products" in the admin.
import type { BeautyProduct, Frame, FrameShape, Store, ToneLevel, Finish, BeautyCategory } from '../types';
import { DEFAULT_MODULES } from '../types';

const ALL: ToneLevel[] = ['light', 'medium', 'deep'];
type Row = [string, string, string, Finish, ToneLevel[], string?];
const B: Record<BeautyCategory, Row[]> = {
  lips: [
    ['LP-01', 'Rose Quartz', '#c66b7a', 'satin', ['light', 'medium']], ['LP-02', 'Desert Nude', '#b07a64', 'matte', ['light', 'medium']],
    ['LP-03', 'Cairo Red', '#b3172b', 'matte', ALL], ['LP-04', 'Fig Berry', '#7a1f3d', 'satin', ['medium', 'deep']],
    ['LP-05', 'Coral Sunset', '#e0584a', 'gloss', ['light', 'medium']], ['LP-06', 'Cocoa Velvet', '#6b3a2e', 'matte', ['medium', 'deep']],
    ['LP-07', 'Mauve Silk', '#9a5a6e', 'satin', ALL], ['LP-08', 'Plum Night', '#4e1a3a', 'matte', ['deep']],
    ['LP-09', 'Candy Gloss', '#e87fa0', 'gloss', ['light']], ['LP-10', 'Sheer Cherry', '#c0283a', 'sheer', ALL],
    ['LP-11', 'Bronze Foil', '#8a4b3a', 'metallic', ['medium', 'deep']], ['LP-12', 'Sunset Ombre', '#a3122a', 'satin', ALL, '#f07a5a'],
    ['LP-13', 'Berry Ombre', '#5e1236', 'satin', ['medium', 'deep'], '#d0567e'], ['LP-14', 'Rose Glitter', '#b8506a', 'shimmer', ALL],
  ],
  eyes: [
    ['EY-01', 'Champagne', '#d9b48a', 'shimmer', ALL], ['EY-02', 'Bronze', '#9a5b2e', 'shimmer', ['medium', 'deep']],
    ['EY-03', 'Smoky Taupe', '#6e5a52', 'matte', ALL], ['EY-04', 'Plum Haze', '#6a3a5c', 'matte', ['medium', 'deep']],
    ['EY-05', 'Olive Gold', '#7c7a3a', 'shimmer', ['medium']], ['EY-06', 'Midnight', '#1f2f5a', 'shimmer', ALL],
    ['EY-07', 'Rose Gold', '#c08070', 'shimmer', ['light', 'medium']], ['EY-08', 'Copper Foil', '#b0603a', 'metallic', ALL],
    ['EY-09', 'Soft Mocha', '#8a6656', 'sheer', ALL],
  ],
  cheeks: [
    ['BL-01', 'Peach', '#f08c6c', 'matte', ['light', 'medium']], ['BL-02', 'Soft Pink', '#e8879a', 'matte', ['light']],
    ['BL-03', 'Terracotta', '#b8533a', 'matte', ['medium', 'deep']], ['BL-04', 'Berry Flush', '#a83a5a', 'satin', ['deep']],
    ['BL-05', 'Apricot Glow', '#e6905a', 'shimmer', ALL], ['BL-06', 'Sheer Rose', '#d4687a', 'sheer', ALL],
  ],
  nails: [
    ['NL-01', 'Classic Red', '#b0141f', 'gloss', ALL], ['NL-02', 'Ballet Pink', '#e9b7bd', 'gloss', ['light', 'medium']],
    ['NL-03', 'Nude Latte', '#c9a088', 'gloss', ['light', 'medium']], ['NL-04', 'Navy', '#1d2650', 'gloss', ALL],
    ['NL-05', 'Emerald', '#0d6b4f', 'gloss', ALL], ['NL-06', 'Lilac', '#b49ad6', 'gloss', ['light', 'medium']],
    ['NL-07', 'Onyx', '#141414', 'gloss', ALL], ['NL-08', 'Coral', '#f2604c', 'gloss', ['medium', 'deep']],
    ['NL-09', 'Gold Glitter', '#c9a24a', 'shimmer', ['medium', 'deep']], ['NL-10', 'Milk', '#f2efe9', 'gloss', ['medium', 'deep']],
    ['NL-11', 'Chrome Silver', '#b8bcc4', 'metallic', ALL], ['NL-12', 'Sheer Blush', '#f0a8b8', 'sheer', ALL],
    ['NL-13', 'Velvet Wine', '#5a1424', 'matte', ALL],
  ],
};

export function sampleBeauty(): BeautyProduct[] {
  const out: BeautyProduct[] = [];
  let order = 0;
  (Object.keys(B) as BeautyCategory[]).forEach(category => B[category].forEach(([code, name, hex, finish, suits, hex2]) => {
    out.push({ id: code, kind: 'beauty', category, code, name, hex, hex2: hex2 || null, finish, suits, price: null, inStock: true, order: order++ });
  }));
  return out;
}

const F: [string, string, string, FrameShape, number, number, number, string, Frame['gender'], number][] = [
  ['FR-101', 'Milano', 'Studio', 'rectangle', 54, 17, 145, '#1b1b1b', 'unisex', 2400],
  ['FR-102', 'Luna', 'Studio', 'round', 49, 21, 145, '#7a4a2a', 'unisex', 2100],
  ['FR-103', 'Cleo', 'Atelier', 'cat-eye', 53, 17, 140, '#5a1424', 'women', 2800],
  ['FR-104', 'Pilot', 'Atelier', 'aviator', 57, 15, 140, '#b8a067', 'unisex', 3200],
  ['FR-105', 'Nile', 'Studio', 'square', 52, 19, 145, '#2a2f3a', 'men', 2300],
  ['FR-106', 'Zamalek', 'Atelier', 'browline', 51, 20, 145, '#3a2418', 'unisex', 2600],
  ['FR-107', 'Siwa', 'Studio', 'oval', 50, 19, 140, '#c49a6c', 'women', 1900],
  ['FR-108', 'Hex', 'Atelier', 'geometric', 52, 18, 145, '#8a8f99', 'unisex', 2700],
  ['FR-109', 'Gezira', 'Studio', 'oversized', 58, 16, 145, '#111111', 'women', 3000],
  ['FR-110', 'Air', 'Atelier', 'rimless', 52, 18, 140, '#c0c4cc', 'unisex', 3500],
];

export function sampleFrames(): Frame[] {
  return F.map(([code, name, brand, shape, lensWidth, bridge, temple, color, gender, price], i) => ({
    id: code, kind: 'frame', code, name, brand, shape, lensWidth, bridge, temple, color, gender, price,
    image: null, lensY: 0.5, inStock: true, order: i,
  }));
}

export function sampleStore(slug: string, type: Store['type'], name: string): Store {
  return {
    slug, name, type, active: true, modules: { ...DEFAULT_MODULES[type] },
    theme: { accent: type === 'beauty' ? '#ff6b8b' : '#3ec7b6', welcome: type === 'beauty' ? 'Try every shade. Touch nothing.' : 'Find frames made for your face.' },
    settings: { idleResetSeconds: 60, showPrices: type === 'optics', currency: 'EGP' },
    createdAt: Date.now(),
  };
}
