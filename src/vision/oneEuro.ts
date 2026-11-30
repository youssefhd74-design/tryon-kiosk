// One Euro filter: steady when still, no lag when moving. Used on every tracking point.
export class OneEuro {
  private x: number | null = null; private dx = 0; private t = 0;
  constructor(private minC = 1.2, private beta = 40, private dC = 1) {}
  f(v: number, t: number) {
    if (this.x === null) { this.x = v; this.t = t; return v }
    const dt = Math.max(0.001, (t - this.t) / 1000); this.t = t;
    const a = (c: number) => { const r = 2 * Math.PI * c * dt; return r / (r + 1) };
    this.dx += a(this.dC) * ((v - this.x) / dt - this.dx);
    this.x += a(this.minC + this.beta * Math.abs(this.dx)) * (v - this.x);
    return this.x;
  }
}
export type Pt = { x: number; y: number; z?: number };
export class PointFilter {
  private fs: [OneEuro, OneEuro][] = [];
  apply(pts: Pt[], t: number): Pt[] {
    if (this.fs.length !== pts.length) this.fs = pts.map(() => [new OneEuro(), new OneEuro()]);
    return pts.map((p, i) => ({ x: this.fs[i][0].f(p.x, t), y: this.fs[i][1].f(p.y, t), z: p.z }));
  }
  reset() { this.fs = [] }
}
