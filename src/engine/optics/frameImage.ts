// Frame photos: the shop takes a straight front photo of the frame on a plain white/light background.
// We cut the background out in the browser (no paid API), keep lenses slightly visible, crop and shrink it.
import type { FrameShape } from '../../types';

export async function fileToImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try { const img = new Image(); img.src = url; await img.decode(); return img } finally { setTimeout(() => URL.revokeObjectURL(url), 1000) }
}

/** Remove a plain background. Returns a cropped transparent image as a data URL (WebP, falls back to PNG). */
export function cutOutFrame(img: CanvasImageSource & { width: number; height: number }, tolerance = 38): string {
  const maxW = 900, k = Math.min(1, maxW / img.width);
  const W = Math.round(img.width * k), H = Math.round(img.height * k);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, 0, 0, W, H);
  const im = x.getImageData(0, 0, W, H), D = im.data;
  // background colour = average of the border pixels
  let br = 0, bg = 0, bb = 0, n = 0;
  const add = (i: number) => { br += D[i]; bg += D[i + 1]; bb += D[i + 2]; n++ };
  for (let X = 0; X < W; X++) { add(X * 4); add(((H - 1) * W + X) * 4) }
  for (let Y = 0; Y < H; Y++) { add(Y * W * 4); add((Y * W + W - 1) * 4) }
  br /= n; bg /= n; bb /= n;
  const near = (p: number) => Math.hypot(D[p * 4] - br, D[p * 4 + 1] - bg, D[p * 4 + 2] - bb);
  // flood-fill the background from the edges
  const seen = new Uint8Array(W * H), stack: number[] = [];
  for (let X = 0; X < W; X++) stack.push(X, (H - 1) * W + X);
  for (let Y = 0; Y < H; Y++) stack.push(Y * W, Y * W + W - 1);
  while (stack.length) {
    const p = stack.pop()!; if (seen[p]) continue;
    if (near(p) > tolerance) continue; seen[p] = 1;
    const X = p % W, Y = (p / W) | 0;
    if (X > 0) stack.push(p - 1); if (X < W - 1) stack.push(p + 1); if (Y > 0) stack.push(p - W); if (Y < H - 1) stack.push(p + W);
  }
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let p = 0; p < W * H; p++) {
    const dd = near(p);
    if (seen[p]) D[p * 4 + 3] = dd > tolerance * .6 ? Math.round(255 * (dd - tolerance * .6) / (tolerance * .4)) * .4 : 0; // soft edge
    else if (dd < tolerance) D[p * 4 + 3] = 34;             // enclosed light areas = lenses: faint
    if (D[p * 4 + 3] > 60) { const X = p % W, Y = (p / W) | 0; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y }
  }
  x.putImageData(im, 0, 0);
  if (x1 <= x0 || y1 <= y0) throw new Error('Could not find the frame. Use a plain light background and fill the photo with the frame.');
  const pad = 4, cw = x1 - x0 + pad * 2, ch = y1 - y0 + pad * 2;
  const o = document.createElement('canvas'); o.width = cw; o.height = ch;
  o.getContext('2d')!.drawImage(c, x0 - pad, y0 - pad, cw, ch, 0, 0, cw, ch);
  const webp = o.toDataURL('image/webp', .9);
  return webp.startsWith('data:image/webp') ? webp : o.toDataURL('image/png');
}

/** Simple drawn frame for demo/sample products that have no photo yet. */
const sampleCache = new Map<string, string>();
export function drawSampleFrame(shape: FrameShape, color = '#1b1b1b'): string {
  const key = shape + color; const hit = sampleCache.get(key); if (hit) return hit;
  const url = drawSample(shape, color); sampleCache.set(key, url); return url;
}
function drawSample(shape: FrameShape, color: string): string {
  const W = 600, H = 220, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  const lw = shape === 'rimless' ? 3 : shape === 'browline' ? 9 : 12;
  x.lineWidth = lw; x.strokeStyle = color; x.lineJoin = 'round';
  const lens = (cx: number, cy: number, w: number, h: number) => {
    x.beginPath();
    switch (shape) {
      case 'round': x.ellipse(cx, cy, w * .46, w * .46, 0, 0, 6.28); break;
      case 'oval': x.ellipse(cx, cy, w * .5, h * .42, 0, 0, 6.28); break;
      case 'square': x.roundRect(cx - w * .5, cy - h * .5, w, h, 14); break;
      case 'rectangle': x.roundRect(cx - w * .52, cy - h * .38, w * 1.04, h * .76, 12); break;
      case 'geometric': for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + .52; (i ? x.lineTo : x.moveTo).call(x, cx + Math.cos(a) * w * .52, cy + Math.sin(a) * h * .52) } x.closePath(); break;
      case 'cat-eye': x.moveTo(cx - w * .5, cy - h * .2); x.quadraticCurveTo(cx, cy - h * .55, cx + w * .55, cy - h * .45); x.quadraticCurveTo(cx + w * .5, cy + h * .5, cx, cy + h * .42); x.quadraticCurveTo(cx - w * .55, cy + h * .35, cx - w * .5, cy - h * .2); break;
      case 'aviator': x.moveTo(cx - w * .5, cy - h * .38); x.lineTo(cx + w * .5, cy - h * .38); x.quadraticCurveTo(cx + w * .55, cy + h * .6, cx, cy + h * .52); x.quadraticCurveTo(cx - w * .6, cy + h * .45, cx - w * .5, cy - h * .38); break;
      case 'oversized': x.roundRect(cx - w * .58, cy - h * .58, w * 1.16, h * 1.1, 40); break;
      case 'browline': x.roundRect(cx - w * .5, cy - h * .42, w, h * .84, 30); break;
      default: x.roundRect(cx - w * .5, cy - h * .42, w, h * .84, 24);
    }
    x.fillStyle = 'rgba(200,215,230,.13)'; x.fill(); x.stroke();
    if (shape === 'browline') { x.lineWidth = 22; x.beginPath(); x.moveTo(cx - w * .52, cy - h * .38); x.quadraticCurveTo(cx, cy - h * .5, cx + w * .52, cy - h * .38); x.stroke(); x.lineWidth = lw }
  };
  const lensW = 230, lensH = 150;
  lens(150, 110, lensW, lensH); lens(450, 110, lensW, lensH);
  x.beginPath(); x.moveTo(265, 95); x.quadraticCurveTo(300, 70, 335, 95); x.stroke();          // bridge
  x.beginPath(); x.moveTo(20, 80); x.lineTo(4, 78); x.moveTo(580, 80); x.lineTo(596, 78); x.stroke(); // end pieces
  return c.toDataURL('image/png');
}
