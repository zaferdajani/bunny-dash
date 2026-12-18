// One Euro filter (Casiez et al. 2012), exactly as tuned in Bunny Dash. Times in milliseconds.
function alpha(dt, cutoff) { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / Math.max(dt, 1e-3)); }

export class OneEuro {
  constructor(minCutoff = 1.4, beta = 0.4, dCutoff = 1.0) {
    this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff;
    this.x = null; this.dx = 0; this.t0 = null; this.primed = false;
  }
  reset(x, t) { this.x = x; this.dx = 0; this.t0 = t; this.primed = x != null; }
  filter(x, t) {
    if (x == null || Number.isNaN(x)) return this.x;
    if (!this.primed || this.t0 == null) { this.x = x; this.dx = 0; this.t0 = t; this.primed = true; return x; }
    const gap = (t - this.t0) / 1000;
    if (gap > 0.15) { this.x = x; this.dx = 0; this.t0 = t; return x; }   // long gap: snap, don't spike
    const dt = Math.max(1 / 120, Math.min(0.12, gap));
    this.t0 = t;
    const rawDx = (x - this.x) / dt;
    this.dx += alpha(dt, this.dCutoff) * (rawDx - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += alpha(dt, cutoff) * (x - this.x);
    return this.x;
  }
  vel() { return this.dx; }   // units per second (image y grows DOWN, so + = moving down)
}
