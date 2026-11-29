// shots.js — the four deterministic screenshot scenes behind
// ?shot=cover|action|build|aftermath&seed=<n>.
// Each scene builds its world through the same factories and physics the
// player uses, then steps the simulation forward a fixed number of steps,
// so the frame is a real moment of play and the same seed always gives the
// same frame. No scene edits pixels; the renderer draws them all.
import { STEP } from './config.js';
import { makePoint, makeLink } from './physics.js';
import { addCrate, addKeg, addWheel, addThruster, anchor } from './parts.js';

function node(world, x, y, opts) {
  const p = makePoint(x, y, opts);
  world.addPoint(p);
  return p;
}

function span(world, a, b, kind) {
  const l = makeLink(a, b, kind);
  world.addLink(l);
  return l;
}

/** A truss bridge across the gap: deck at y=430, top chord at y=386. */
export function buildBridge(world) {
  const deck = [];
  for (let x = 420; x <= 860; x += 40) {
    const p = (x === 420 || x === 860) ? anchor(world, x, 430) : node(world, x, 430);
    deck.push(p);
  }
  const top = [];
  for (let x = 460; x <= 820; x += 80) top.push(node(world, x, 386));
  for (let i = 0; i < deck.length - 1; i++) span(world, deck[i], deck[i + 1], 'wood');
  for (let i = 0; i < top.length; i++) {
    span(world, top[i], deck[i + 1], 'wood'); // vertical
    span(world, top[i], deck[i + 2], 'wood'); // diagonal
    if (i > 0) span(world, top[i], deck[i], 'wood'); // back diagonal
  }
  return { deck, top };
}

/** A little rover: triangular chassis, two wheels, one thruster. */
export function buildRover(world, x, y) {
  const a = node(world, x, y);
  const b = node(world, x + 70, y);
  const c = node(world, x + 35, y - 26);
  span(world, a, b, 'steel');
  span(world, a, c, 'steel');
  span(world, b, c, 'steel');
  const w1 = addWheel(world, x + 10, y + 26);
  const w2 = addWheel(world, x + 60, y + 26);
  span(world, a, w1, 'steel');
  span(world, b, w2, 'steel');
  const t = addThruster(world, x + 35, y - 34);
  span(world, c, t, 'steel');
  return { a, b, c, w1, w2, t, points: [a, b, c, w1, w2, t] };
}

/** A cross-braced timber tower on the build pad. Returns every level. */
export function buildTower(world) {
  const levels = 5, baseY = 600, left = 580, right = 700, h = 56;
  const rows = [];
  let prev = null;
  for (let i = 0; i < levels; i++) {
    const y = baseY - i * h;
    const l = (i === 0) ? anchor(world, left, y) : node(world, left, y);
    const r = (i === 0) ? anchor(world, right, y) : node(world, right, y);
    span(world, l, r, 'wood');
    if (prev) {
      span(world, prev.l, l, 'wood');
      span(world, prev.r, r, 'wood');
      span(world, prev.l, r, 'wood');
      span(world, prev.r, l, 'wood');
    }
    rows.push({ l, r });
    prev = { l, r };
  }
  return { levels: rows, top: prev };
}

function setVelocity(points, vx, vy) {
  for (const p of points) {
    p.ox = p.x - vx * STEP;
    p.oy = p.y - vy * STEP;
  }
}

function simulate(game, steps, drive = 0) {
  for (let i = 0; i < steps; i++) {
    game.world.step(STEP, drive);
    game.goals.update(game.world, STEP);
  }
}

/**
 * Stage the named scene on `game` (which already holds a fresh world and
 * goals). Returns nothing; main.js renders one frame and raises
 * window.__shotReady.
 */
export function stageShot(name, game) {
  const { world, goals } = game;
  game.playing = true;
  game.mode = 'shot';
  if (name === 'cover') {
    // (1) COVER — all four criteria-1 elements in one frame: parts in
    // motion (falling crates + flying rover), a structure mid-collapse
    // (one deck link pre-snapped, the truss sagging), the toolbar, and the
    // player's construction (the truss bridge itself).
    goals.setChallenge('bridge');
    const { deck } = buildBridge(world);
    world.removeLink(world.links.find((l) => l.a === deck[5] && l.b === deck[6]));
    world.dust(640, 430, 18, 110);
    const rover = buildRover(world, 560, 290);
    setVelocity(rover.points, 230, -70);
    world.thrusters.find((t) => t.point === rover.t).firing = true;
    world.thrusters.find((t) => t.point === rover.t).dirX = -0.25;
    addCrate(world, 600, 150);
    addCrate(world, 690, 90);
    goals.score = 1240;
    goals.best = 1240; // J2: staged score must update BEST, else HUD contradicts itself
    goals.status = 'LOAD TEST: crates incoming…';
    simulate(game, 150, 0);
  } else if (name === 'action') {
    // (2) ACTION — tower mid-collapse: a blast keg planted at the TOP
    // of the tower blows the upper levels off while the base still
    // stands — caught at 15 steps post-blast the top is just coming
    // apart with debris and dust in the air. (The verlet truss is
    // brittle: at 45+ steps the cascade had already flattened it.)
    goals.setChallenge('tower');
    buildTower(world);
    const keg = addKeg(world, 640, 360);
    goals.score = 860;
    goals.best = 860; // J2: staged score must update BEST
    goals.status = 'BLAST KEG — tower coming down!';
    simulate(game, 25, 0);
    world.blast(keg);
    world.dust(640, 380, 20, 150);
    simulate(game, 15, 0);
  } else if (name === 'build') {
    // (3) BUILD — intact bridge + parked rover + ghost beam preview, paused.
    goals.setChallenge('bridge');
    buildBridge(world);
    const rover = buildRover(world, 250, 404);
    void rover;
    game.playing = false;
    game.tool = 'wood';
    game.ghost = { x1: 620, y1: 430, x2: 700, y2: 386 };
    game.drag = { x1: 620, y1: 430, x2: 700, y2: 386, kind: 'wood' };
    goals.score = 0;
    goals.status = '';
  } else if (name === 'aftermath') {
    // (4) AFTERMATH — collapsed bridge, crates on the gap floor, honest
    // status: the bridge did NOT hold (0/3 held), so the score is 0 and
    // the status says so. (J1 fix: the old hardcode claimed a PASSED load
    // test +1840 that never happened — testPhase was idle, only 2 crates
    // were ever spawned, and both ended on the gap floor, cy>520.)
    goals.setChallenge('bridge');
    const { deck } = buildBridge(world);
    // Snap the middle of the deck, drop the crates through, let it settle.
    for (const l of [...world.links]) {
      if ((l.a === deck[4] || l.a === deck[5] || l.a === deck[6]) && l.kind === 'wood') world.removeLink(l);
    }
    addCrate(world, 600, 150);
    addCrate(world, 680, 100);
    world.dust(640, 500, 24, 160);
    simulate(game, 260, 0);
    goals.score = 0;
    goals.best = 0; // J2: BEST matches the (zero) score — no phantom points
    goals.status = 'BRIDGE COLLAPSED — 0/3 held. Rebuild & retry!';
    goals.won = false;
    goals.testPhase = 'done';
  } else {
    goals.setChallenge('bridge');
    buildBridge(world);
  }
}
