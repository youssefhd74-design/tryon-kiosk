/* =====================================================================================
 *  PROTECTED ENGINE FILE: do not rewrite or "simplify".
 *  Realistic makeup rendering. Camera frame + a soft region mask go to the GPU (WebGL2).
 *  Each pixel keeps its own light and texture, and its colour decides whether it really is
 *  lip / nail / skin, so the product follows the real edge, not the tracking outline.
 *  Tuning lives in FIN (finishes) and the thresholds in scene(). Change values, not structure.
 * ===================================================================================== */
import type { BeautyCategory, BeautyProduct, ToneLevel } from '../../types';
import type { Pt } from '../../vision/oneEuro';

export interface HandPts { right: boolean; pts: Pt[] }
export interface Tone { l: ToneLevel; u: 'warm' | 'neutral' | 'cool' }

const VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv=p*.5+.5; gl_Position=vec4(p,0,1); }`;
const FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D vidT, maskT;
uniform vec3 col, col2, tgtF, skinF;
uniform float ombre, strength, flatv, gloss, shimmer, metal, avgL, peakL, sep, skinSig, mode, splitOn, split, isOn, time;
float lum(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
vec3 feat(vec3 c){ return vec3(-.1687*c.r-.3313*c.g+.5*c.b, .5*c.r-.4187*c.g-.0813*c.b, lum(c)*.25); }
float hash(vec2 q){ return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec3 base = texture(vidT,uv).rgb;
  vec4 mk = texture(maskT,uv);
  if(isOn<.5 || (splitOn>.5 && gl_FragCoord.x>split) || mk.r<.004){ o=vec4(base,1.); return; }
  float L = lum(base); vec3 f = feat(base); float m = mk.r;
  if(mode>.5 && mode<1.5){
    float dT = distance(f,tgtF), dS = distance(f,skinF);
    float q = .5+(dS-dT)*sep;
    float p = mix(smoothstep(.25,.8,q), smoothstep(.0,.45,q), mk.g);
    m = mk.r*p;
  } else if(mode>1.5){
    m *= 1. - smoothstep(2., 4., distance(f,skinF)/skinSig);
  }
  m = clamp(m*strength,0.,1.);
  float s = L/avgL; s = max(0., 1. + (s-1.)*(1.-flatv));
  vec3 tc = ombre>.5 ? mix(col,col2,smoothstep(0.,1.,mk.b)) : col;
  vec3 R = tc*s;
  float h = clamp((L-avgL*1.06)/max(peakL-avgL*1.06,.035),0.,1.);
  R += vec3(pow(h,2.5)*gloss*.6);
  R = mix(R, R*(.55+1.1*h) + tc*h*.8 + vec3(h*h*h*.45), metal);
  if(shimmer>0. && mk.r>.35){
    vec2 cell = floor(gl_FragCoord.xy/2.);
    float n = hash(cell + floor(time*7.)*.37);
    R += vec3(smoothstep(1.-.02*shimmer, 1., n)*(.6+.4*h)*shimmer);
  }
  o = vec4(mix(base, clamp(R,0.,1.), m), 1.);
}`;

// [flat, gloss, shimmer, metal, strength]
const FIN: Record<BeautyCategory, Record<string, number[]>> = {
  lips: { matte: [.55, 0, 0, 0, .92], satin: [.4, .4, 0, 0, .9], gloss: [.3, 1, 0, 0, .88], sheer: [.2, .6, 0, 0, .5], shimmer: [.4, .4, 1, 0, .9], metallic: [.25, .3, .6, .9, .9] },
  eyes: { matte: [.3, 0, 0, 0, .55], satin: [.3, .2, 0, 0, .55], gloss: [.3, .5, 0, 0, .55], sheer: [.3, .1, 0, 0, .35], shimmer: [.3, .3, 1, 0, .6], metallic: [.2, .2, .4, .85, .6] },
  cheeks: { matte: [.6, 0, 0, 0, .32], satin: [.6, .15, 0, 0, .32], gloss: [.6, .25, 0, 0, .32], sheer: [.6, 0, 0, 0, .2], shimmer: [.6, .35, .3, 0, .32], metallic: [.6, .3, .2, .3, .3] },
  nails: { matte: [.6, 0, 0, 0, .96], satin: [.55, .5, 0, 0, .96], gloss: [.5, 1, 0, 0, .96], sheer: [.35, .8, 0, 0, .55], shimmer: [.5, .6, 1, 0, .96], metallic: [.3, .4, .3, 1, .96] },
};

const LIP_OUT = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
const LIP_IN = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95];
const EYES = [[[33, 246, 161, 160, 159, 158, 157, 173, 133], [46, 53, 52, 65, 55]], [[263, 466, 388, 387, 386, 385, 384, 398, 362], [276, 283, 282, 295, 285]]];
const FINGERS = [[4, 3, 2], [8, 7, 6], [12, 11, 10], [16, 15, 14], [20, 19, 18]];
const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const hexRGB = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255] };
const featOf = ([r, g, b]: number[]) => { const L = .299 * r + .587 * g + .114 * b; return [-.1687 * r - .3313 * g + .5 * b, .5 * r - .4187 * g - .0813 * b, L * .25, L] };
const fdist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Is the back of this hand facing the camera? (nails are only drawn on the back) */
export function handBackFacing(h: HandPts, W: number, H: number, flip = false) {
  const P = (i: number) => ({ x: h.pts[i].x * W, y: h.pts[i].y * H });
  const w = P(0), a = P(5), b = P(17);
  const c = (a.x - w.x) * (b.y - w.y) - (a.y - w.y) * (b.x - w.x);
  const back = h.right ? c > 0 : c < 0;
  return flip ? !back : back;
}

export class BeautyEngine {
  private gl: WebGL2RenderingContext;
  private U: Record<string, WebGLUniformLocation | null> = {};
  private vidTex!: WebGLTexture; private maskTex!: WebGLTexture;
  private mask = document.createElement('canvas'); private mc = this.mask.getContext('2d')!;
  private samp = document.createElement('canvas'); private sc = this.samp.getContext('2d', { willReadFrequently: true })!;
  private SD: Uint8ClampedArray | null = null;
  private W = 0; private H = 0;
  shade: BeautyProduct | null = null;
  category: BeautyCategory = 'lips';
  intensity = .8;
  split = { on: false, x: .5 };
  flipHands = false;

  constructor(private cv: HTMLCanvasElement) {
    const gl = cv.getContext('webgl2', { premultipliedAlpha: false, antialias: false });
    if (!gl) throw new Error('This device does not support WebGL2, which the mirror needs.');
    this.gl = gl;
    const sh = (t: number, src: string) => { const s = gl.createShader(t)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s };
    const prog = gl.createProgram()!; gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'link');
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['vidT', 'maskT', 'col', 'col2', 'tgtF', 'skinF', 'ombre', 'strength', 'flatv', 'gloss', 'shimmer', 'metal', 'avgL', 'peakL', 'sep', 'skinSig', 'mode', 'splitOn', 'split', 'isOn', 'time']) this.U[n] = gl.getUniformLocation(prog, n);
    const tex = (unit: number) => { const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t };
    this.vidTex = tex(0); this.maskTex = tex(1);
    gl.uniform1i(this.U.vidT, 0); gl.uniform1i(this.U.maskT, 1);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  }

  private resize(w: number, h: number) {
    if (this.W === w && this.H === h) return;
    this.W = this.cv.width = w; this.H = this.cv.height = h;
    this.mask.width = this.samp.width = Math.round(w / 2); this.mask.height = this.samp.height = Math.round(h / 2);
  }
  private P = (lm: Pt[], i: number): Pt => ({ x: lm[i].x * this.W, y: lm[i].y * this.H });
  private px(p: Pt) {
    const sw = this.samp.width, x = Math.max(0, Math.min(sw - 2, Math.round(p.x * .5))), y = Math.max(0, Math.min(this.samp.height - 2, Math.round(p.y * .5)));
    let r = 0, g = 0, b = 0; const D = this.SD!;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const i = ((y + dy) * sw + x + dx) * 4; r += D[i]; g += D[i + 1]; b += D[i + 2] }
    return [r / 1020, g / 1020, b / 1020];
  }
  private statsOf(points: Pt[]) {
    const F = points.map(p => featOf(this.px(p))); const n = F.length || 1;
    const mean = [0, 1, 2].map(k => F.reduce((a, f) => a + f[k], 0) / n);
    const sig = Math.sqrt(F.reduce((a, f) => a + (f[0] - mean[0]) ** 2 + (f[1] - mean[1]) ** 2 + (f[2] - mean[2]) ** 2, 0) / n);
    const Ls = F.map(f => f[3]).sort((a, b) => a - b);
    return { mean, sig: Math.max(.008, sig), avgL: Math.max(.05, Ls.reduce((a, b) => a + b, 0) / n), peakL: Ls[Math.floor(n * .95)] || 1 };
  }
  private smoothPath(c: CanvasRenderingContext2D, pts: Pt[], k = .5) {
    const n = pts.length, S = (v: Pt) => ({ x: v.x * k, y: v.y * k }); const m = S(lerp(pts[n - 1], pts[0], .5)); c.moveTo(m.x, m.y);
    for (let i = 0; i < n; i++) { const p = S(pts[i]), q = S(lerp(pts[i], pts[(i + 1) % n], .5)); c.quadraticCurveTo(p.x, p.y, q.x, q.y) }
    c.closePath();
  }
  private paint(rgb: string, blur: number, fn: (c: CanvasRenderingContext2D) => void) {
    const mc = this.mc; mc.filter = blur > 0 ? `blur(${(blur * .5).toFixed(1)}px)` : 'none'; mc.fillStyle = rgb; mc.beginPath(); fn(mc); mc.filter = 'none';
  }

  /** Rough skin tone from cheeks + forehead, for "suits you" hints. Call after render(). */
  tone(lm: Pt[] | null): Tone | null {
    if (!lm || !this.SD) return null;
    const st = this.statsOf([50, 280, 10, 205, 425].map(i => this.P(lm, i)));
    const c = [50, 280, 10].map(i => this.px(this.P(lm, i))).reduce((a, x) => [a[0] + x[0] / 3, a[1] + x[1] / 3, a[2] + x[2] / 3], [0, 0, 0]);
    const warm = (c[0] - c[2]) / (c[0] + c[1] + c[2] + .001);
    return { l: st.avgL > .6 ? 'light' : st.avgL > .38 ? 'medium' : 'deep', u: warm > .2 ? 'warm' : warm > .12 ? 'neutral' : 'cool' };
  }

  private scene(face: Pt[] | null, hands: HandPts[]) {
    const mc = this.mc, s = this.shade!, cat = this.category, P = this.P;
    mc.globalCompositeOperation = 'source-over'; mc.fillStyle = '#000'; mc.fillRect(0, 0, this.mask.width, this.mask.height); mc.globalCompositeOperation = 'lighter';
    const u = { active: 0, mode: 0, avgL: .5, peakL: .8, tgt: [0, 0, 0], skin: [0, 0, 0], sep: 0, skinSig: .05 };
    if (cat !== 'nails' && face) {
      const lm = face, fw = dist(P(lm, 234), P(lm, 454));
      if (cat === 'lips') {
        const o = LIP_OUT.map(i => P(lm, i)), n = LIP_IN.map(i => P(lm, i));
        const lipPts: Pt[] = [], skinPts: Pt[] = [];
        o.forEach((p, i) => { if (i === 0 || i === 10) return; for (const t of [.3, .5, .7]) lipPts.push(lerp(p, n[i], t)); skinPts.push(lerp(n[i], p, 1.9)) });
        const st = this.statsOf(lipPts), sk = this.statsOf(skinPts), D = fdist(st.mean, sk.mean), refine = D > .018;
        const ctr = o.reduce((a, p) => ({ x: a.x + p.x / 20, y: a.y + p.y / 20 }), { x: 0, y: 0 }), ictr = n.reduce((a, p) => ({ x: a.x + p.x / 20, y: a.y + p.y / 20 }), { x: 0, y: 0 });
        const outer = refine ? o.map((p, i) => { const e = lerp(n[i], p, 1.25); return { x: e.x + (p.x - ctr.x) * .1, y: e.y + (p.y - ctr.y) * .1 } }) : o;
        const hole = refine ? n.map(p => lerp(p, ictr, .35)) : n;
        this.paint('#f00', fw * .01, c => { this.smoothPath(c, outer); this.smoothPath(c, hole); c.fill('evenodd') });
        if (refine) this.paint('#0f0', fw * .006, c => { this.smoothPath(c, o.map((p, i) => lerp(p, n[i], .22))); this.smoothPath(c, o.map((p, i) => lerp(p, n[i], .8))); c.fill('evenodd') });
        if (s.hex2) this.paint('#00f', fw * .06, c => { this.smoothPath(c, o.map((p, i) => lerp(p, n[i], .55))); c.fill() });
        Object.assign(u, { active: 1, mode: refine ? 1 : 0, avgL: st.avgL, peakL: st.peakL, tgt: st.mean, skin: sk.mean, sep: .5 / Math.max(D, .01) });
      }
      if (cat === 'eyes') {
        const lidPts: Pt[] = [];
        for (const [lid, brow] of EYES) {
          const L = lid.map(i => P(lm, i)), B = brow.map(i => P(lm, i));
          const up = L.map((p, i) => { const t2 = i / (L.length - 1), f = t2 * (B.length - 1), k = Math.min(B.length - 2, Math.floor(f));
            return lerp(p, lerp(B[k], B[k + 1], f - k), .18 + .42 * Math.sin(Math.PI * t2)) });
          this.paint('#f00', fw * .022, c => { this.smoothPath(c, [...L, ...up.slice().reverse()]); c.fill() });
          L.forEach((p, i) => { if (i > 1 && i < L.length - 2) lidPts.push(lerp(p, up[i], .45)) });
        }
        const st = this.statsOf(lidPts);
        Object.assign(u, { active: 1, mode: 0, avgL: st.avgL, peakL: st.peakL });
      }
      if (cat === 'cheeks') {
        const ang = Math.atan2(P(lm, 454).y - P(lm, 234).y, P(lm, 454).x - P(lm, 234).x), rx = fw * .15, ry = fw * .1, pts: Pt[] = [];
        for (const p of [lerp(P(lm, 50), P(lm, 234), .12), lerp(P(lm, 280), P(lm, 454), .12)]) {
          this.paint('#f00', 0, c => { c.save(); c.scale(.5, .5); c.translate(p.x, p.y); c.rotate(ang); c.scale(rx, ry);
            const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(255,0,0,1)'); g.addColorStop(.5, 'rgba(255,0,0,.75)'); g.addColorStop(1, 'rgba(255,0,0,0)');
            c.fillStyle = g; c.arc(0, 0, 1, 0, 6.28); c.fill(); c.restore() });
          for (const [dx, dy] of [[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3], [.2, .2], [-.2, -.2]]) pts.push({ x: p.x + dx * rx, y: p.y + dy * ry });
        }
        const st = this.statsOf(pts);
        Object.assign(u, { active: 1, mode: 2, avgL: st.avgL, peakL: st.peakL, skin: st.mean, skinSig: st.sig });
      }
    }
    if (cat === 'nails' && hands.length) {
      const nails: { c: Pt; L: number; W: number; ang: number }[] = [], nailPts: Pt[] = [], skinPts: Pt[] = [];
      for (const h of hands) {
        if (!handBackFacing(h, this.W, this.H, this.flipHands)) continue;
        const lm = h.pts;
        FINGERS.forEach(([ti, di, pi], k) => { const T = P(lm, ti), D = P(lm, di), Pp = P(lm, pi), d = dist(T, D), sc2 = k === 0 ? 1.12 : 1;
          const n = { c: lerp(T, D, .34), L: d * .64 * sc2, W: d * .52 * sc2, ang: Math.atan2(D.y - T.y, D.x - T.x) }; nails.push(n);
          nailPts.push(n.c, lerp(n.c, D, .15), lerp(n.c, T, .15)); skinPts.push(lerp(D, Pp, .5), lerp(D, Pp, .3)) });
      }
      if (nails.length) {
        const st = this.statsOf(nailPts), sk = this.statsOf(skinPts), D = fdist(st.mean, sk.mean), refine = D > .014;
        const rr = (c: CanvasRenderingContext2D, n: typeof nails[0], k: number) => { c.save(); c.scale(.5, .5); c.translate(n.c.x, n.c.y); c.rotate(n.ang); const L = n.L * k, Wd = n.W * k;
          if (c.roundRect) c.roundRect(-L / 2, -Wd / 2, L, Wd, [Wd / 2, Wd * .38, Wd * .38, Wd / 2]); else c.ellipse(0, 0, L / 2, Wd / 2, 0, 0, 6.28); c.restore() };
        const avgW = nails.reduce((t, n) => t + n.W, 0) / nails.length;
        this.paint('#f00', avgW * .12, c => { for (const n of nails) rr(c, n, refine ? 1.3 : 1); c.fill() });
        if (refine) this.paint('#0f0', avgW * .08, c => { for (const n of nails) rr(c, n, .6); c.fill() });
        Object.assign(u, { active: 1, mode: refine ? 1 : 0, avgL: st.avgL, peakL: st.peakL, tgt: st.mean, skin: sk.mean, sep: .5 / Math.max(D, .01) });
      }
    }
    const [fl, gl2, shm, mt, str] = FIN[cat][s.finish] || FIN[cat].matte;
    return { ...u, fl, gl: gl2, shm, mt, str };
  }

  /** Screen position (0..1) of the split line -> canvas pixel x. The canvas is mirrored and cropped to cover the screen. */
  private splitCanvasX() {
    const r = this.cv.getBoundingClientRect(), k = Math.max(r.width / this.cv.width, r.height / this.cv.height), off = (this.cv.width * k - r.width) / 2;
    return this.cv.width - (this.split.x * r.width + off) / k;
  }

  /** Draw one frame. `src` is the video (or any image source the same size). */
  render(src: TexImageSource & { videoWidth?: number; videoHeight?: number; width?: number; height?: number }, t: number, face: Pt[] | null, hands: HandPts[]) {
    const w = src.videoWidth || src.width || 0, h = src.videoHeight || src.height || 0; if (!w || !h) return;
    this.resize(w, h);
    this.sc.drawImage(src as CanvasImageSource, 0, 0, this.samp.width, this.samp.height);
    this.SD = this.sc.getImageData(0, 0, this.samp.width, this.samp.height).data;
    const gl = this.gl, U = this.U;
    const on = !!this.shade && this.shade.category === this.category;
    const u = on ? this.scene(face, hands) : null;
    gl.viewport(0, 0, this.W, this.H);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.vidTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.maskTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.mask);
    gl.uniform1f(U.isOn, u && u.active ? 1 : 0); gl.uniform1f(U.time, t / 1000);
    gl.uniform1f(U.splitOn, this.split.on ? 1 : 0); gl.uniform1f(U.split, this.splitCanvasX());
    if (u && u.active) {
      const s = this.shade!;
      gl.uniform3fv(U.col, hexRGB(s.hex)); gl.uniform3fv(U.col2, hexRGB(s.hex2 || s.hex)); gl.uniform1f(U.ombre, s.hex2 ? 1 : 0);
      gl.uniform3fv(U.tgtF, u.tgt); gl.uniform3fv(U.skinF, u.skin);
      gl.uniform1f(U.mode, u.mode); gl.uniform1f(U.sep, u.sep); gl.uniform1f(U.skinSig, u.skinSig);
      gl.uniform1f(U.avgL, u.avgL); gl.uniform1f(U.peakL, Math.max(u.peakL, u.avgL + .05));
      gl.uniform1f(U.strength, u.str * this.intensity); gl.uniform1f(U.flatv, u.fl); gl.uniform1f(U.gloss, u.gl); gl.uniform1f(U.shimmer, u.shm); gl.uniform1f(U.metal, u.mt);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
