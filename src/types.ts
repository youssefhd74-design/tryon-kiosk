// Shared data model. Firestore layout:
//   config/superadmins                 { emails: string[] }              (create once by hand in the console)
//   stores/{slug}                      Store                             (public, the kiosk reads it)
//   stores/{slug}/private/access       { adminEmails: string[] }         (who can manage this store)
//   stores/{slug}/products/{id}        BeautyProduct | Frame
//   stores/{slug}/stats/{YYYY-MM-DD}   DayStats                          (kiosk adds counts, admins read)

export type StoreType = 'beauty' | 'optics';

export type BeautyCategory = 'lips' | 'eyes' | 'cheeks' | 'nails';
export type Finish = 'matte' | 'satin' | 'gloss' | 'sheer' | 'shimmer' | 'metallic';
export type ToneLevel = 'light' | 'medium' | 'deep';

export interface Store {
  slug: string;                 // also the document id, e.g. "nour-beauty" -> /nour-beauty
  name: string;
  type: StoreType;
  active: boolean;
  modules: {                    // what the kiosk shows
    lips?: boolean; eyes?: boolean; cheeks?: boolean; nails?: boolean;   // beauty
    faceShape?: boolean; frameTryOn?: boolean;                          // optics
  };
  theme: { accent: string; welcome: string };
  settings: { idleResetSeconds: number; showPrices: boolean; currency: string };
  createdAt?: number;
}

export interface BeautyProduct {
  id: string;
  kind: 'beauty';
  category: BeautyCategory;
  code: string;
  name: string;
  hex: string;
  hex2?: string | null;         // second colour = ombre
  finish: Finish;
  suits: ToneLevel[];
  price?: number | null;
  inStock: boolean;
  order: number;
}

export type FrameShape = 'round' | 'square' | 'rectangle' | 'oval' | 'cat-eye' | 'aviator' | 'browline' | 'geometric' | 'oversized' | 'rimless';
export type FaceShape = 'oval' | 'round' | 'square' | 'heart' | 'long' | 'diamond';

export interface Frame {
  id: string;
  kind: 'frame';
  code: string;
  name: string;
  brand?: string;
  shape: FrameShape;
  lensWidth: number;            // mm, first number on the temple: 52-18-140
  bridge: number;               // mm, second number
  temple: number;               // mm, third number
  color?: string;
  gender?: 'women' | 'men' | 'unisex';
  price?: number | null;
  image?: string | null;        // front photo with the background removed (data URL, PNG/WebP)
  lensY?: number;               // 0..1, where the lens centres sit in the photo (default 0.5)
  inStock: boolean;
  order: number;
}

export type Product = BeautyProduct | Frame;

export interface DayStats { counts?: Record<string, number>; sessions?: number; scans?: number }

export const DEFAULT_MODULES: Record<StoreType, Store['modules']> = {
  beauty: { lips: true, eyes: true, cheeks: true, nails: true },
  optics: { faceShape: true, frameTryOn: true },
};

export function frameWidthMM(f: Pick<Frame, 'lensWidth' | 'bridge'>) {
  // total front width ≈ two lenses + bridge + the two end pieces
  return f.lensWidth * 2 + f.bridge + 10;
}
