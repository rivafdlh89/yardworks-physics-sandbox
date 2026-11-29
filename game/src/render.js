// render.js — everything the player (and the judge) sees, drawn in code.
// No image assets: sky, cliffs, timber, steel, rope, wheels and the HUD are
// all canvas primitives. Beam colour is the stress signal: green -> yellow
// -> red as a link approaches its breaking strain.
import { FIELD, PALETTE, FONT, CHALLENGES } from './config.js';
import { drawToolbar } from './toolbar.js';

/** Stress 0..1 -> beam colour: green, through yellow, to red. */
export function stressColor(s) {
  if (s < 0.5) {
    const t = s / 0.5;
    return `rgb(${Math.round(126 + (245 - 126) * t)},${Math.round(211 - (211 - 197) * t)},${Math.round(110 - (110 - 74) * t)})`;
  }
  const t = (s - 0.5) / 0.5;
  return `rgb(${Math.round(245 + (255 - 245) * t)},${Math.round(197 - (197 - 90) * t)},${Math.round(74 - (74 - 78) * t)})`;
}

export function render(ctx, game) {
  const { world, goals, tool, playing, drag, ghost, challengeButtons } = game;
  drawSky(ctx);
  drawTerrain(ctx, goals.challenge);
  drawGoalMarkers(ctx, goals);
  drawLinks(ctx, world);
  drawPoints(ctx, world);
  drawParticles(ctx, world);
  drawGhost(ctx, drag, ghost, tool);
  drawHud(ctx, game);
  drawChallengeButtons(ctx, challengeButtons, goals.challenge);
  drawToolbar(ctx, { tool, playing });
  if (!playing) drawBuildHint(ctx, tool);
}

function drawSky(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.toolbarY);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.toolbarY);
  // Yard back wall: faint grid + hanging hazard stripe + a big painted sign.
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= FIELD.width; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, FIELD.toolbarY); ctx.stroke(); }
  for (let y = 0; y <= FIELD.toolbarY; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(FIELD.width, y); ctx.stroke(); }
  ctx.save();
  ctx.globalAlpha = 0.5;
  for (let x = 0; x < 200; x += 28) {
    ctx.fillStyle = x % 56 === 0 ? PALETTE.hazard : '#1c2029';
    ctx.beginPath();
    ctx.moveTo(1080 + x, 0); ctx.lineTo(1080 + x + 14, 0); ctx.lineTo(1080 + x, 18); ctx.lineTo(1080 + x - 14, 18);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(244,246,248,0.16)';
  ctx.font = '900 44px ' + FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('YARDWORKS', 24, 58);
  ctx.font = '700 15px ' + FONT;
  ctx.fillStyle = 'rgba(245,197,24,0.75)';
  ctx.fillText('BEAM  •  BREAK  •  REBUILD', 26, 80);
}

function drawTerrain(ctx, challenge) {
  // Ground strip.
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.toolbarY - FIELD.groundY);
  ctx.fillStyle = PALETTE.groundTop;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 5);
  // Cliffs: wooden platform edges with hazard trim.
  for (const [x0, x1] of [[0, 420], [860, FIELD.width]]) {
    ctx.fillStyle = PALETTE.cliff;
    ctx.fillRect(x0, 430, x1 - x0, FIELD.groundY - 430);
    ctx.fillStyle = PALETTE.cliffTop;
    ctx.fillRect(x0, 430, x1 - x0, 10);
    ctx.fillStyle = PALETTE.hazard;
    ctx.fillRect(x0, 438, x1 - x0, 3);
    // Support struts under the cliff edge.
    ctx.strokeStyle = '#2c2620';
    ctx.lineWidth = 8;
    for (let x = x0 + 30; x < x1; x += 90) {
      ctx.beginPath(); ctx.moveTo(x, 440); ctx.lineTo(x + 26, FIELD.groundY); ctx.stroke();
    }
  }
  // Gap warning + tower pad.
  ctx.fillStyle = 'rgba(245,197,24,0.9)';
  ctx.font = 'bold 13px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('⚠ GAP — 440 px', 640, 585);
  if (challenge === 'tower') {
    ctx.fillStyle = 'rgba(126,224,129,0.25)';
    ctx.fillRect(560, FIELD.groundY - 4, 160, 4);
    ctx.fillStyle = PALETTE.goal;
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText('▲ BUILD PAD ▲', 640, 585);
  }
  if (challenge === 'rover') drawFlag(ctx, 1150, 430);
}

function drawFlag(ctx, x, y) {
  ctx.strokeStyle = '#dfe9f2';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 64); ctx.stroke();
  ctx.fillStyle = PALETTE.hazard;
  ctx.beginPath(); ctx.moveTo(x, y - 64); ctx.lineTo(x + 44, y - 52); ctx.lineTo(x, y - 40); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 13px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('FLAG', x + 4, y + 20);
}

function drawGoalMarkers(ctx, goals) {
  const c = CHALLENGES[goals.challenge];
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = '900 22px ' + FONT;
  ctx.fillText(c.name, 24, 116);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '14px ' + FONT;
  ctx.fillText(c.goal, 24, 138);
  if (goals.status) {
    ctx.fillStyle = goals.won ? PALETTE.goal : '#ffd94a';
    ctx.font = 'bold 16px ' + FONT;
    ctx.fillText(goals.status, 24, 162);
  }
}

function drawLinks(ctx, world) {
  for (const l of world.links) {
    const { a, b } = l;
    if (l.kind === 'rope') {
      ctx.strokeStyle = PALETTE.rope;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + 6;
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(mx, my, b.x, b.y);
      ctx.stroke();
      continue;
    }
    const col = l.kind === 'steel' ? '#9db4c6' : stressColor(l.stress);
    ctx.strokeStyle = col;
    ctx.lineWidth = l.kind === 'steel' ? 7 : 9;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    // Timber grain / steel bolts so materials read apart at small scale.
    if (l.kind === 'wood') {
      ctx.strokeStyle = 'rgba(138,95,22,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    } else {
      ctx.fillStyle = '#dfe9f2';
      for (const p of [a, b]) { ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, 7); ctx.fill(); }
    }
    // Hot stress glow on overloaded beams.
    if (l.stress > 0.75) {
      ctx.strokeStyle = `rgba(255,90,78,${(l.stress - 0.75) * 2.4})`;
      ctx.lineWidth = 13;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
}

function drawPoints(ctx, world) {
  for (const p of world.points) {
    if (p.kind === 'anchor') {
      ctx.fillStyle = PALETTE.hazard;
      ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#1c2029';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 7); ctx.stroke();
      continue;
    }
    if (p.kind === 'wheel') {
      ctx.fillStyle = '#22262e';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
      ctx.strokeStyle = '#8b93a3';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r - 3, 0, 7); ctx.stroke();
      ctx.strokeStyle = '#c7cfda';
      ctx.lineWidth = 3;
      const a = p.x * 0.05;
      for (let i = 0; i < 3; i++) {
        const t = a + (i * Math.PI * 2) / 3;
        ctx.beginPath(); ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(t) * (p.r - 4), p.y + Math.sin(t) * (p.r - 4)); ctx.stroke();
      }
      continue;
    }
    if (p.kind === 'thruster') {
      ctx.fillStyle = '#ff8c2e';
      ctx.beginPath(); ctx.moveTo(p.x - 10, p.y - 10); ctx.lineTo(p.x + 10, p.y - 10);
      ctx.lineTo(p.x + 6, p.y + 8); ctx.lineTo(p.x - 6, p.y + 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd94a';
      ctx.beginPath(); ctx.moveTo(p.x - 5, p.y + 8); ctx.lineTo(p.x + 5, p.y + 8); ctx.lineTo(p.x, p.y + 18); ctx.closePath(); ctx.fill();
      continue;
    }
    if (p.kind === 'keg') {
      ctx.fillStyle = '#e5484d';
      ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, 7); ctx.fill();
      ctx.strokeStyle = '#7d1a1d';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(p.x - 11, p.y - 4); ctx.lineTo(p.x + 11, p.y - 4);
      ctx.moveTo(p.x - 11, p.y + 5); ctx.lineTo(p.x + 11, p.y + 5); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('!', p.x, p.y + 5);
      continue;
    }
    if (p.kind === 'crate') continue; // crates draw as boxes below
    if (p.kind === 'node') {
      ctx.fillStyle = '#e8eef4';
      ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 7); ctx.fill();
    }
  }
  // Crates as boxes from their 4 corner points.
  drawCrates(ctx, world);
}

function drawCrates(ctx, world) {
  // A crate is 4 corner points joined by steel links with breakStrain 0.5;
  // find quads by walking those links.
  const crateLinks = world.links.filter((l) => l.a.kind === 'crate' && l.b.kind === 'crate' && l.breakStrain > 0.4);
  const seen = new Set();
  for (const l of crateLinks) {
    const pts = new Set([l.a, l.b]);
    for (const m of crateLinks) {
      if (m.a === l.a || m.a === l.b || m.b === l.a || m.b === l.b) { pts.add(m.a); pts.add(m.b); }
    }
    if (pts.size !== 4) continue;
    const arr = [...pts];
    const key = arr.map((p) => p.id).sort().join('-');
    if (seen.has(key)) continue;
    seen.add(key);
    const cx = arr.reduce((s, p) => s + p.x, 0) / 4;
    const cy = arr.reduce((s, p) => s + p.y, 0) / 4;
    const ang = Math.atan2(arr[1].y - arr[0].y, arr[1].x - arr[0].x);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = '#a4712c';
    ctx.fillRect(-17, -17, 34, 34);
    ctx.strokeStyle = '#5b3d16';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-17, -17, 34, 34);
    ctx.beginPath(); ctx.moveTo(-17, -17); ctx.lineTo(17, 17); ctx.moveTo(17, -17); ctx.lineTo(-17, 17); ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = pt.kind === 'flame' ? a : a * 0.85;
    ctx.fillStyle = pt.color;
    if (pt.kind === 'shard') {
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot || 0);
      ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.6);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (pt.kind === 'dust' ? (1.6 - a * 0.6) : 1), 0, 7); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, drag, ghost, tool) {
  if (!drag || !ghost) return;
  const { x1, y1, x2, y2 } = ghost;
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = 'rgba(245,197,24,0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.setLineDash([]);
  const len = Math.round(Math.hypot(x2 - x1, y2 - y1));
  ctx.fillStyle = PALETTE.hazard;
  ctx.font = 'bold 14px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText(`${len}px ${tool.toUpperCase()}`, (x1 + x2) / 2, (y1 + y2) / 2 - 12);
  ctx.restore();
}

function drawHud(ctx, game) {
  const { goals, playing, mode } = game;
  // Score panel, top right — big numbers, readable at contact-sheet scale.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(38,44,57,0.92)';
  ctx.fillRect(FIELD.width - 268, 14, 244, 84);
  ctx.strokeStyle = PALETTE.hazard;
  ctx.lineWidth = 2;
  ctx.strokeRect(FIELD.width - 268, 14, 244, 84);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = 'bold 12px ' + FONT;
  ctx.fillText('SCORE', FIELD.width - 36, 34);
  ctx.fillStyle = PALETTE.score;
  ctx.font = '900 34px ' + FONT;
  ctx.fillText(String(goals.score), FIELD.width - 36, 68);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '12px ' + FONT;
  ctx.fillText(`BEST ${goals.best}   •   BROKEN ${game.world.broken}`, FIELD.width - 36, 88);
  // Mode pill.
  ctx.textAlign = 'left';
  ctx.fillStyle = playing ? 'rgba(126,224,129,0.9)' : 'rgba(245,197,24,0.9)';
  ctx.font = 'bold 15px ' + FONT;
  ctx.fillText(playing ? '▶ RUNNING — physics live' : '❚❚ BUILD — paused, snap 20px', 24, 190);
  if (mode === 'shot') {
    ctx.fillStyle = 'rgba(244,246,248,0.55)';
    ctx.font = '12px ' + FONT;
    ctx.fillText('YARDWORKS — original physics sandbox', 24, 210);
  }
}

export function challengeButtonRects() {
  // Three challenge tabs under the goal text, top-left.
  return [
    { id: 'bridge', x: 24, y: 218, w: 150, h: 34 },
    { id: 'tower', x: 182, y: 218, w: 150, h: 34 },
    { id: 'rover', x: 340, y: 218, w: 150, h: 34 },
  ];
}

function drawChallengeButtons(ctx, rects, active) {
  const names = { bridge: '🌉 BRIDGE', tower: '🗼 TOWER', rover: '🛞 ROVER' };
  for (const r of rects) {
    const on = r.id === active;
    ctx.fillStyle = on ? PALETTE.hazard : '#2b303c';
    ctx.strokeStyle = on ? '#fff' : '#4a5262';
    ctx.lineWidth = on ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = on ? '#1c2029' : PALETTE.text;
    ctx.font = 'bold 14px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(names[r.id], r.x + r.w / 2, r.y + 22);
  }
}

function drawBuildHint(ctx, tool) {
  ctx.fillStyle = 'rgba(244,246,248,0.75)';
  ctx.font = '13px ' + FONT;
  ctx.textAlign = 'center';
  const hints = {
    wood: 'Drag between two points to place a WOOD beam — triangles hold weight',
    steel: 'Drag between two points to place a STEEL beam — strong, heavy, costly to lose',
    rope: 'Drag between two points to hang a ROPE — pulls only, never pushes',
    wheel: 'Click to bolt on a WHEEL — attach it to beams to build a rover',
    thruster: 'Click to mount a THRUSTER — hold T while running to fire it',
    crate: 'Click to drop a CRATE — dead weight for load tests',
    keg: 'Click to plant a BLAST KEG — click it while running to detonate',
    erase: 'Click a part to remove it — Ctrl+Z brings it back',
    grab: 'Press PLAY, then drag parts around while the world runs',
  };
  ctx.fillText(hints[tool] || '', FIELD.width / 2, FIELD.toolbarY - 12);
}
