// parts.js — the buildable parts and the undoable edit log.
// Every part the player places is points + links in the World; this file
// owns the factories, the snap grid, and the undo stack.
import { FIELD, GRID, LINK, WHEEL, CRATE } from './config.js';
import { makePoint, makeLink } from './physics.js';

export const TOOLS = ['wood', 'steel', 'rope', 'wheel', 'thruster', 'crate', 'keg', 'erase', 'grab'];

export function snap(v) { return Math.round(v / GRID) * GRID; }

/** Nearest world point within `radius` of (x, y), or null. Fixed (anchor)
 * points are skipped — they cannot be grabbed or erased. */
export function nearestPoint(world, x, y, radius = 16) {
  let best = null, bestD = radius;
  for (const p of world.points) {
    if (p.fixed) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** Nearest point including anchors — beam endpoints must snap onto them. */
export function nearestEndpoint(world, x, y, radius = 16) {
  let best = null, bestD = radius;
  for (const p of world.points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** Nearest link within `radius` of (x, y), or null (for the eraser). */
export function nearestLink(world, x, y, radius = 12) {
  let best = null, bestD = radius;
  for (const l of world.links) {
    const mx = (l.a.x + l.b.x) / 2, my = (l.a.y + l.b.y) / 2;
    const d = Math.hypot(mx - x, my - y);
    if (d < bestD) { bestD = d; best = l; }
  }
  return best;
}

/** Anchor points glued to the terrain (cliff edges, tower pad). */
export function anchor(world, x, y) {
  const p = makePoint(x, y, { fixed: true, kind: 'anchor', r: 4 });
  world.addPoint(p);
  return p;
}

/** A beam / rope between two points (creating endpoints as needed). */
export function addSpan(world, x1, y1, x2, y2, kind) {
  const maxLen = LINK[kind].maxLen;
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 12 || len > maxLen) return null;
  let a = nearestEndpoint(world, x1, y1, 14);
  let b = nearestEndpoint(world, x2, y2, 14);
  const created = [];
  if (!a) { a = makePoint(x1, y1, { kind: 'node' }); world.addPoint(a); created.push(a); }
  if (!b) { b = makePoint(x2, y2, { kind: 'node' }); world.addPoint(b); created.push(b); }
  if (a === b) return null;
  if (world.links.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))) return null;
  const l = makeLink(a, b, kind);
  world.addLink(l);
  return { link: l, created };
}

/** A wheel: a rolling point with a radius. Returns the wheel point. */
export function addWheel(world, x, y) {
  const p = makePoint(x, y, { kind: 'wheel', r: WHEEL.radius, invMass: 0.8 });
  world.addPoint(p);
  world.wheels.push(p);
  return p;
}

/** A thruster: a point that pushes along (dirX, dirY) while firing. */
export function addThruster(world, x, y) {
  const p = makePoint(x, y, { kind: 'thruster', r: 9, invMass: 0.7 });
  world.addPoint(p);
  world.thrusters.push({ point: p, dirX: 0, dirY: -1, firing: false });
  return p;
}

/** A heavy crate: 4 points + 6 links (frame + both diagonals), near-rigid. */
export function addCrate(world, cx, cy) {
  const s = CRATE.size / 2;
  const pts = [
    makePoint(cx - s, cy - s, { kind: 'crate', r: 5, invMass: CRATE.heavy }),
    makePoint(cx + s, cy - s, { kind: 'crate', r: 5, invMass: CRATE.heavy }),
    makePoint(cx + s, cy + s, { kind: 'crate', r: 5, invMass: CRATE.heavy }),
    makePoint(cx - s, cy + s, { kind: 'crate', r: 5, invMass: CRATE.heavy }),
  ];
  for (const p of pts) world.addPoint(p);
  const links = [];
  const pairs = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
  for (const [i, j] of pairs) {
    const l = makeLink(pts[i], pts[j], 'steel');
    l.breakStrain = 0.5; // crates do not fall apart
    world.addLink(l);
    links.push(l);
  }
  return { points: pts, links };
}

/** A blast keg: a point that explodes when triggered (click it while playing). */
export function addKeg(world, x, y) {
  const p = makePoint(x, y, { kind: 'keg', r: 12, invMass: 0.9 });
  world.addPoint(p);
  world.kegs.push({ point: p, armed: true });
  return p;
}

// ---- undo: every edit pushes an inverse op; undo pops and applies it ----
export class UndoStack {
  constructor() { this.stack = []; }
  push(op) { this.stack.push(op); if (this.stack.length > 60) this.stack.shift(); }
  undo(world) {
    const op = this.stack.pop();
    if (!op) return false;
    if (op.type === 'add-link') {
      world.removeLink(op.link);
      for (const p of op.created) world.removePoint(p);
    } else if (op.type === 'add-points') {
      for (const p of op.points) world.removePoint(p);
    } else if (op.type === 'remove-link') {
      world.addLink(op.link);
    } else if (op.type === 'remove-point') {
      world.addPoint(op.point);
      for (const l of op.links) world.addLink(l);
    } else if (op.type === 'clear') {
      for (const p of op.points) world.addPoint(p);
      for (const l of op.links) world.addLink(l);
    }
    return true;
  }
  clear() { this.stack = []; }
}

/** Erase whatever part is nearest (x, y): a keg / wheel / thruster point first, else a link. */
export function eraseAt(world, undo, x, y) {
  for (const p of [...world.points]) {
    if ((p.kind === 'keg' || p.kind === 'wheel' || p.kind === 'thruster') && Math.hypot(p.x - x, p.y - y) < 22) {
      const links = world.links.filter((l) => l.a === p || l.b === p);
      world.removePoint(p);
      undo.push({ type: 'remove-point', point: p, links });
      return true;
    }
  }
  const l = nearestLink(world, x, y, 14);
  if (l) {
    world.removeLink(l);
    undo.push({ type: 'remove-link', link: l });
    return true;
  }
  const p = nearestPoint(world, x, y, 12);
  if (p && !p.fixed && p.kind === 'node') {
    const links = world.links.filter((q) => q.a === p || q.b === p);
    world.removePoint(p);
    undo.push({ type: 'remove-point', point: p, links });
    return true;
  }
  return false;
}
