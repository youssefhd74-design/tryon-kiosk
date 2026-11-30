/* =====================================================================================
 *  PROTECTED ENGINE FILE: tune the constants in SHAPE_RULES, don't restructure.
 *  Face measurements from the face tracker (478 points incl. irises), on-device.
 *  Scale: the human iris is ~11.7 mm wide on almost everyone, so it works as a ruler.
 *  All mm values are ESTIMATES (roughly ±2 mm). The optician confirms before cutting lenses.
 * ===================================================================================== */
import type { FaceShape } from '../../types';
import type { Pt } from '../../vision/oneEuro';

const IRIS_MM = 11.7;
const d = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

export interface FaceSample {
  pxPerMm: number; pdMM: number; faceWidthMM: number;
  ratios: { length: number; jaw: number; forehead: number }; // length/width, jaw/width, forehead/width
  yaw: number; roll: number;                                 // head pose, 0 = straight
}

/** One measurement from one frame. `lm` in normalised coords; W/H = frame size in px. */
export function sampleFace(lm: Pt[], W: number, H: number): FaceSample | null {
  if (lm.length < 478) return null;
  const P = (i: number) => ({ x: lm[i].x * W, y: lm[i].y * H });
  const irisPx = (d(P(469), P(471)) + d(P(474), P(476))) / 2;
  if (irisPx < 4) return null;
  const pxPerMm = irisPx / IRIS_MM;
  const width = d(P(234), P(454));                 // cheekbone to cheekbone
  const length = d(P(10), P(152));                 // top of forehead to chin
  const jaw = d(P(172), P(397));                   // jaw angles
  const forehead = d(P(54), P(284));               // temples
  const nose = P(1), l = P(234), r = P(454);
  const yaw = (d(nose, l) - d(nose, r)) / (d(nose, l) + d(nose, r));
  const eL = P(468), eR = P(473);
  const roll = Math.atan2(eR.y - eL.y, eR.x - eL.x);
  return {
    pxPerMm, pdMM: d(eL, eR) / pxPerMm, faceWidthMM: width / pxPerMm,
    ratios: { length: length / width, jaw: jaw / width, forehead: forehead / width }, yaw, roll,
  };
}

/** Accept only near-frontal frames for measuring. */
export const isFrontal = (s: FaceSample) => Math.abs(s.yaw) < .07 && Math.abs(s.roll) < .08;

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0 };
export function combine(samples: FaceSample[]): FaceSample | null {
  if (!samples.length) return null;
  return {
    pxPerMm: median(samples.map(s => s.pxPerMm)), pdMM: median(samples.map(s => s.pdMM)), faceWidthMM: median(samples.map(s => s.faceWidthMM)),
    ratios: { length: median(samples.map(s => s.ratios.length)), jaw: median(samples.map(s => s.ratios.jaw)), forehead: median(samples.map(s => s.ratios.forehead)) },
    yaw: 0, roll: 0,
  };
}

/* Face-shape rules. These are STYLING conventions, not science, and the thresholds are first
 * guesses for MediaPipe's points: calibrate them on 15-20 real faces using the debug read-out
 * (open the kiosk with ?debug=1 to see the three ratios live). */
export const SHAPE_RULES = {
  longAt: 1.30,         // length/width at or above this -> long
  shortBelow: 1.14,     // below this the face is "short": round or square
  squareJawAt: 0.84,    // jaw/width at or above this -> square (else round)
  heartGap: 0.08,       // forehead much wider than jaw -> heart
  diamondForeheadBelow: 0.72, diamondJawBelow: 0.78,
};

export function faceShape(r: FaceSample['ratios']): FaceShape {
  const R = SHAPE_RULES;
  if (r.length >= R.longAt) return 'long';
  if (r.length < R.shortBelow) return r.jaw >= R.squareJawAt ? 'square' : 'round';
  if (r.forehead < R.diamondForeheadBelow && r.jaw < R.diamondJawBelow) return 'diamond';
  if (r.forehead - r.jaw > R.heartGap) return 'heart';
  return 'oval';
}

export const SHAPE_INFO: Record<FaceShape, { title: string; line: string }> = {
  oval: { title: 'Oval', line: 'Balanced proportions. Most frame shapes work for you.' },
  round: { title: 'Round', line: 'Soft curves and equal width and length. Angular frames add definition.' },
  square: { title: 'Square', line: 'A strong jaw and broad forehead. Rounded frames soften the angles.' },
  heart: { title: 'Heart', line: 'A wider forehead and a narrow chin. Light, bottom-heavy frames balance it.' },
  long: { title: 'Long', line: 'Longer than wide. Deep, wide frames shorten the face visually.' },
  diamond: { title: 'Diamond', line: 'Wide cheekbones with a narrow forehead and jaw. Frames with a strong top line suit you.' },
};

/** Ideal total frame-front width: close to the face width at the cheekbones. */
export function idealFrameWidth(faceWidthMM: number) { return Math.round(faceWidthMM * .97) }
export function sizeLabel(frameW: number) { return frameW < 128 ? 'Small' : frameW <= 138 ? 'Medium' : 'Large' }
