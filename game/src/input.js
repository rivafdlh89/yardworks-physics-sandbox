// input.js — mouse + keyboard. Maps window pixels to the 1280x720 logical
// field, routes toolbar clicks, challenge tabs, and build/play gestures.
import { FIELD, GRID } from './config.js';
import { snap, nearestPoint, nearestEndpoint, nearestLink, addSpan, addWheel, addThruster, addCrate, addKeg, eraseAt } from './parts.js';
import { buttonAt } from './toolbar.js';
import { challengeButtonRects } from './render.js';

export function attachInput(canvas, game) {
  const toLogical = (e) => {
    const r = canvas.getBoundingClientRect();
    // E6: invert draw()'s letterbox transform (main.js): the field is
    // scaled by s = min(w/1280, h/720) and centred with offsets ox/oy.
    // Without them a click lands shifted on any non-16:9 window.
    const s = Math.min(r.width / FIELD.width, r.height / FIELD.height);
    const ox = (r.width - FIELD.width * s) / 2;
    const oy = (r.height - FIELD.height * s) / 2;
    return {
      x: ((e.clientX - r.left) - ox) / s,
      y: ((e.clientY - r.top) - oy) / s,
    };
  };

  canvas.addEventListener('mousedown', (e) => {
    const { x, y } = toLogical(e);
    game.audio?.unlock();
    // Toolbar first.
    if (y >= FIELD.toolbarY) {
      const b = buttonAt(x, y);
      if (b) game.onToolbar(b);
      return;
    }
    // Challenge tabs.
    for (const r of challengeButtonRects()) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        game.setChallenge(r.id);
        return;
      }
    }
    game.onPress(x, y);
  });

  canvas.addEventListener('mousemove', (e) => {
    const { x, y } = toLogical(e);
    game.onMove(x, y);
  });

  canvas.addEventListener('mouseup', (e) => {
    const { x, y } = toLogical(e);
    game.onRelease(x, y);
  });

  canvas.addEventListener('mouseleave', () => game.onRelease(game.mouse.x, game.mouse.y));

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); game.togglePlay(); }
    else if (k === 'z' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); game.doUndo(); }
    else if (k === 't') game.setThrusters(true);
    else if (k === '1') game.setChallenge('bridge');
    else if (k === '2') game.setChallenge('tower');
    else if (k === '3') game.setChallenge('rover');
    else if (k === 'escape') game.cancelDrag();
  });
  window.addEventListener('keyup', (e) => {
    if (e.key.toLowerCase() === 't') game.setThrusters(false);
  });
}

/** Press handling shared by live play and the shot autopilot. */
export function press(game, x, y) {
  const { world, tool, undo } = game;
  game.mouse = { x, y };
  if (game.playing && tool === 'grab') {
    const p = nearestPoint(world, x, y, 26);
    if (p && !p.fixed) { game.grabbed = p; }
    return;
  }
  if (game.playing) {
    // While running, a click on a keg detonates it.
    for (const k of [...world.kegs]) {
      if (Math.hypot(k.point.x - x, k.point.y - y) < 24) {
        world.blast(k.point);
        game.audio?.boom();
        return;
      }
    }
    return;
  }
  const sx = snap(x), sy = snap(y);
  if (tool === 'erase') {
    if (eraseAt(world, undo, x, y)) game.audio?.click();
    return;
  }
  if (tool === 'wheel') {
    const p = addWheel(world, sx, sy);
    undo.push({ type: 'add-points', points: [p] });
    game.audio?.click();
    return;
  }
  if (tool === 'thruster') {
    const p = addThruster(world, sx, sy);
    undo.push({ type: 'add-points', points: [p] });
    game.audio?.click();
    return;
  }
  if (tool === 'crate') {
    const c = addCrate(world, sx, sy);
    undo.push({ type: 'add-points', points: c.points });
    game.audio?.click();
    return;
  }
  if (tool === 'keg') {
    const p = addKeg(world, sx, sy);
    undo.push({ type: 'add-points', points: [p] });
    game.audio?.click();
    return;
  }
  // Beam / rope: start a drag from the snapped point (or nearest joint).
  const start = nearestEndpoint(world, sx, sy, 16) || { x: sx, y: sy };
  game.drag = { x1: start.x, y1: start.y, x2: sx, y2: sy, kind: tool };
}

export function move(game, x, y) {
  game.mouse = { x, y };
  if (game.grabbed) {
    game.grabbed.x = x;
    game.grabbed.y = y;
    game.grabbed.ox = x;
    game.grabbed.oy = y;
    return;
  }
  if (game.drag) {
    game.drag.x2 = snap(x);
    game.drag.y2 = snap(y);
    game.ghost = { ...game.drag };
  }
}

export function release(game, x, y) {
  if (game.grabbed) { game.grabbed = null; return; }
  if (!game.drag) return;
  const d = game.drag;
  game.drag = null;
  game.ghost = null;
  if (game.playing) return;
  const res = addSpan(game.world, snap(d.x1), snap(d.y1), snap(x), snap(y), d.kind);
  if (res) {
    game.undo.push({ type: 'add-link', link: res.link, created: res.created });
    game.audio?.click();
  }
}
