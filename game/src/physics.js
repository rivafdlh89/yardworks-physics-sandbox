// physics.js — the simulation. Hand-written verlet particle + constraint
// solver, no vendored engine. Points carry position and previous position;
// links (beams / ropes) pull points back to their rest length, measure
// strain for the stress colour, and snap when overloaded.
import { FIELD, GRAVITY, LINK } from './config.js';

let nextId = 1;

/** A simulation point: verlet position, inverse mass, optional radius. */
export function makePoint(x, y, opts = {}) {
  return {
    id: nextId++,
    x, y, ox: x, oy: y,
    invMass: opts.fixed ? 0 : (opts.invMass ?? 1),
    r: opts.r ?? 3,
    kind: opts.kind ?? 'node',
    fixed: !!opts.fixed,
    ground: false, // touching a surface this step (wheels drive off this)
  };
}

/** A link between two points. kind: 'wood' | 'steel' | 'rope'. */
export function makeLink(a, b, kind) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const rest = Math.hypot(dx, dy);
  return {
    id: nextId++,
    a, b, kind, rest,
    stiff: LINK[kind].stiff,
    breakStrain: LINK[kind].breakStrain,
    stress: 0, // 0..1, strain / breakStrain — drives the stress colour
    dead: false,
  };
}

export class World {
  constructor(rng) {
    this.rng = rng;
    this.points = [];
    this.links = [];
    this.particles = []; // dust + debris, visual only
    this.kegs = []; // { point, armed }
    this.thrusters = []; // { point, dirX, dirY, firing }
    this.wheels = []; // points flagged as wheels
    this.broken = 0; // links snapped this run
    this.time = 0;
    this.shake = 0; // seconds of shake test remaining
    this.shakeT = 0;
  }

  addPoint(p) { this.points.push(p); return p; }
  addLink(l) { this.links.push(l); return l; }

  removePoint(p) {
    this.links = this.links.filter((l) => l.a !== p && l.b !== p);
    this.points = this.points.filter((q) => q !== p);
    this.wheels = this.wheels.filter((q) => q !== p);
    this.thrusters = this.thrusters.filter((t) => t.point !== p);
    this.kegs = this.kegs.filter((k) => k.point !== p);
  }

  removeLink(l) { l.dead = true; this.links = this.links.filter((q) => q !== l); }

  /** Dust puff at (x, y); count and spread from the seeded RNG. */
  dust(x, y, count, spread = 90) {
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const s = (0.3 + this.rng() * 0.7) * spread;
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
        life: 0.5 + this.rng() * 0.7, maxLife: 1.2,
        size: 2 + this.rng() * 4, color: '#b8a88a', kind: 'dust',
      });
    }
    if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
  }

  /** Debris shards when a link snaps. */
  debris(x, y, color, count = 6) {
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const s = 60 + this.rng() * 260;
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120,
        life: 0.6 + this.rng() * 0.8, maxLife: 1.4,
        size: 2 + this.rng() * 3, color, kind: 'shard',
        rot: this.rng() * Math.PI, vr: (this.rng() - 0.5) * 12,
      });
    }
  }

  /** One fixed step. `drive` = rover wheel drive (px/s^2) toward +x. */
  step(dt, drive = 0) {
    this.time += dt;
    const g = GRAVITY * dt * dt;
    for (const p of this.points) {
      if (p.invMass === 0) { p.ox = p.x; p.oy = p.y; continue; }
      const vx = (p.x - p.ox) * 0.995;
      const vy = (p.y - p.oy) * 0.995;
      p.ox = p.x; p.oy = p.y;
      let ax = 0, ay = g;
      if (this.shake > 0) ax = Math.sin(this.shakeT * 22) * 0.0016;
      if (p.kind === 'wheel' && p.ground && drive !== 0) ax += drive * dt * dt;
      p.x += vx + ax;
      p.y += vy + ay;
    }
    if (this.shake > 0) { this.shake -= dt; this.shakeT += dt; }
    for (const t of this.thrusters) {
      if (!t.firing) continue;
      const p = t.point;
      if (p.invMass === 0) continue;
      p.x += t.dirX * 2600 * dt * dt;
      p.y += t.dirY * 2600 * dt * dt;
      if (this.rng() < 0.7) {
        this.particles.push({
          x: p.x - t.dirX * 14, y: p.y - t.dirY * 14,
          vx: -t.dirX * (60 + this.rng() * 120), vy: -t.dirY * (60 + this.rng() * 120),
          life: 0.25 + this.rng() * 0.25, maxLife: 0.5,
          size: 3 + this.rng() * 4, color: this.rng() < 0.5 ? '#ffb02e' : '#ff6a2e', kind: 'flame',
        });
      }
    }
    // Constraint iterations: stiff links converge, ropes only pull (no push).
    for (let it = 0; it < 12; it++) {
      for (const l of this.links) {
        const a = l.a, b = l.b;
        let dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const diff = (d - l.rest) / d;
        if (l.kind === 'rope' && diff < 0) continue; // rope goes slack, never pushes
        const w = a.invMass + b.invMass;
        if (w === 0) continue;
        const k = l.stiff * (it < 4 ? 1 : 0.5);
        const off = diff * k;
        a.x += dx * off * (a.invMass / w);
        a.y += dy * off * (a.invMass / w);
        b.x -= dx * off * (b.invMass / w);
        b.y -= dy * off * (b.invMass / w);
      }
    }
    // Strain, stress colour input, and snapping — measured AFTER solving.
    for (const l of this.links) {
      const d = Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y);
      const strain = Math.abs(d - l.rest) / l.rest;
      l.stress = Math.min(1, strain / l.breakStrain);
      if (strain > l.breakStrain) this.snap(l);
    }
    this.collide();
    // Particles: gravity for shards, drag for dust, fade out.
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.vy += (pt.kind === 'shard' ? 900 : -30) * dt;
      pt.vx *= 0.985; pt.vy *= 0.985;
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      if (pt.rot !== undefined) pt.rot += pt.vr * dt;
      if (pt.y > FIELD.groundY - 2 && pt.kind === 'shard') { pt.y = FIELD.groundY - 2; pt.vy *= -0.3; pt.vx *= 0.7; }
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
  }

  snap(l) {
    if (l.dead) return;
    l.dead = true;
    this.links = this.links.filter((q) => q !== l);
    this.broken++;
    const mx = (l.a.x + l.b.x) / 2, my = (l.a.y + l.b.y) / 2;
    const color = l.kind === 'steel' ? '#7d94a8' : l.kind === 'rope' ? '#e8dcc0' : '#c98f2e';
    this.debris(mx, my, color, 7);
    this.dust(mx, my, 8, 70);
  }

  /** Keg blast: radial impulse + snap every link with an end inside the radius. */
  blast(kegPoint) {
    const { radius, impulse } = { radius: 170, impulse: 1150 };
    const kx = kegPoint.x, ky = kegPoint.y;
    for (const p of this.points) {
      if (p.invMass === 0) continue;
      const dx = p.x - kx, dy = p.y - ky;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 1) {
        const f = (1 - d / radius) * impulse * 0.016;
        p.x += (dx / d) * f * 14;
        p.y += (dy / d) * f * 14 - f * 4;
      }
    }
    for (const l of [...this.links]) {
      const nearA = Math.hypot(l.a.x - kx, l.a.y - ky) < radius;
      const nearB = Math.hypot(l.b.x - kx, l.b.y - ky) < radius;
      if (nearA || nearB) this.snap(l);
    }
    this.debris(kx, ky, '#ff6a2e', 16);
    this.dust(kx, ky, 26, 190);
    this.kegs = this.kegs.filter((k) => k.point !== kegPoint);
    this.points = this.points.filter((p) => p !== kegPoint);
  }

  collide() {
    for (const p of this.points) {
      p.ground = false;
      const r = p.r;
      if (p.x < r) { p.x = r; }
      if (p.x > FIELD.width - r) { p.x = FIELD.width - r; }
      // Cliff tops and the ground: walking surfaces per challenge terrain.
      const top = terrainTopAt(p.x);
      if (p.y > top - r) {
        p.y = top - r;
        p.ground = true;
        // Bounce a little on hard impact, then settle.
        const vy = p.y - p.oy;
        if (vy > 260) { p.oy = p.y - vy * 0.25; if (p.kind === 'crate') this.dust(p.x, p.y + r, 3, 40); }
        else p.oy = p.y;
      }
      if (p.y < r) { p.y = r; p.oy = p.y; }
    }
  }
}

// ---- terrain: two cliffs with a gap, shared by physics and renderer ----
// Left cliff x 0..420, right cliff x 860..1280, both top y=430; the gap floor
// is the yard ground at y=600. Tower pad sits on the ground at x 560..720.
export function terrainTopAt(x) {
  if (x < 420 || x > 860) return 430;
  return FIELD.groundY;
}
export function terrainKindAt(x) {
  return (x < 420 || x > 860) ? 'cliff' : 'ground';
}
