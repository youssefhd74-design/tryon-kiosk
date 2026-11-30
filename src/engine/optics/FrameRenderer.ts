/* =====================================================================================
 *  PROTECTED ENGINE FILE: places a frame photo on the live face at real-world size.
 *  Width comes from the frame's own measurements (lens-bridge) x the iris ruler, so a 52 mm
 *  frame looks 52 mm on the customer. Follows head turn (yaw) and tilt (roll).
 * ===================================================================================== */
import type { Frame } from '../../types';
import { frameWidthMM } from '../../types';
import type { Pt } from '../../vision/oneEuro';
import { drawSampleFrame } from './frameImage';

const d = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const cache = new Map<string, HTMLImageElement>();
function imageFor(f: Frame) {
  const key = f.id + ':' + (f.image ? f.image.length : f.shape + f.color);
  let img = cache.get(key);
  if (!img) { img = new Image(); img.src = f.image || drawSampleFrame(f.shape, f.color); cache.set(key, img) }
  return img;
}

export class FrameRenderer {
  private c: CanvasRenderingContext2D;
  frame: Frame | null = null;
  guide: 'none' | 'measure' = 'none';
  constructor(private cv: HTMLCanvasElement) { this.c = cv.getContext('2d')! }

  render(video: HTMLVideoElement, lm: Pt[] | null, pxPerMm: number | null) {
    const W = video.videoWidth, H = video.videoHeight; if (!W) return;
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H }
    const c = this.c; c.drawImage(video, 0, 0, W, H);
    if (!lm || lm.length < 478) return;
    const P = (i: number) => ({ x: lm[i].x * W, y: lm[i].y * H });
    const eL = P(468), eR = P(473), mid = { x: (eL.x + eR.x) / 2, y: (eL.y + eR.y) / 2 };
    const roll = Math.atan2(eR.y - eL.y, eR.x - eL.x);
    const nose = P(1), l = P(234), r = P(454);
    const yaw = (d(nose, l) - d(nose, r)) / (d(nose, l) + d(nose, r));

    if (this.guide === 'measure') this.drawGuides(P, eL, eR);

    if (!this.frame) return;
    const img = imageFor(this.frame); if (!img.complete || !img.naturalWidth) return;
    const scale = pxPerMm || (d(P(469), P(471)) + d(P(474), P(476))) / 2 / 11.7;
    const wPx = frameWidthMM(this.frame) * scale, hPx = wPx * img.naturalHeight / img.naturalWidth;
    const lensY = this.frame.lensY ?? .5;
    c.save();
    c.translate(mid.x - yaw * wPx * .18, mid.y); c.rotate(roll);
    c.scale(1 - Math.min(.35, Math.abs(yaw) * .9), 1);          // turning the head narrows the front
    c.shadowColor = 'rgba(0,0,0,.28)'; c.shadowBlur = wPx * .02; c.shadowOffsetY = wPx * .012;
    c.drawImage(img, -wPx / 2, -hPx * lensY, wPx, hPx);
    c.restore();
  }

  private drawGuides(P: (i: number) => Pt, eL: Pt, eR: Pt) {
    const c = this.c, line = (a: Pt, b: Pt) => { c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke() };
    c.save(); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.85)'; c.setLineDash([6, 6]);
    line(P(234), P(454)); line(P(10), P(152)); line(P(172), P(397)); line(P(54), P(284));
    c.setLineDash([]); c.strokeStyle = '#3ec7b6'; line(eL, eR);
    for (const p of [eL, eR]) { c.beginPath(); c.arc(p.x, p.y, 4, 0, 6.28); c.fillStyle = '#3ec7b6'; c.fill() }
    c.restore();
  }
}
