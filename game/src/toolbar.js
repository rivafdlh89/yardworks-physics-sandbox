// toolbar.js — the docked build toolbar: big icon + text label per tool,
// high contrast against the playfield, plus the action buttons.
// Layout is data, so the renderer and the input handler share one source.
import { FIELD, PALETTE } from './config.js';

export const TOOL_DEFS = [
  { id: 'wood', label: 'WOOD', sub: 'beam', color: '#c98f2e' },
  { id: 'steel', label: 'STEEL', sub: 'beam', color: '#7d94a8' },
  { id: 'rope', label: 'ROPE', sub: 'line', color: '#e8dcc0' },
  { id: 'wheel', label: 'WHEEL', sub: 'roll', color: '#3a3f4a' },
  { id: 'thruster', label: 'THRUST', sub: 'boost', color: '#ff8c2e' },
  { id: 'crate', label: 'CRATE', sub: 'load', color: '#a4712c' },
  { id: 'keg', label: 'BLAST', sub: 'keg', color: '#e5484d' },
  { id: 'erase', label: 'ERASE', sub: 'remove', color: '#ff5a4e' },
  { id: 'grab', label: 'GRAB', sub: 'drag', color: '#7ee081' },
];

export const ACTION_DEFS = [
  { id: 'undo', label: 'UNDO', sub: 'Ctrl+Z' },
  { id: 'play', label: 'PLAY', sub: 'Space' },
  { id: 'test', label: 'TEST', sub: 'challenge' },
  { id: 'reset', label: 'RESET', sub: 'clear' },
];

const BTN_W = 90, BTN_H = 84, GAP = 4;
const Y = FIELD.toolbarY + 6;

export function toolbarButtons() {
  const buttons = [];
  let x = 8;
  for (const t of TOOL_DEFS) {
    buttons.push({ ...t, kind: 'tool', x, y: Y, w: BTN_W, h: BTN_H });
    x += BTN_W + GAP;
  }
  x += 8; // divider before the actions
  for (const a of ACTION_DEFS) {
    buttons.push({ ...a, kind: 'action', x, y: Y, w: BTN_W, h: BTN_H });
    x += BTN_W + GAP;
  }
  return buttons;
}

export function buttonAt(x, y) {
  for (const b of toolbarButtons()) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}

export function drawToolbar(ctx, state) {
  const { tool, playing } = state;
  ctx.fillStyle = PALETTE.toolbar;
  ctx.fillRect(0, FIELD.toolbarY, FIELD.width, FIELD.height - FIELD.toolbarY);
  ctx.fillStyle = PALETTE.toolbarEdge;
  ctx.fillRect(0, FIELD.toolbarY, FIELD.width, 4);
  for (const b of toolbarButtons()) {
    const active = (b.kind === 'tool' && b.id === tool)
      || (b.kind === 'action' && b.id === 'play' && playing);
    ctx.fillStyle = active ? '#3d4a2a' : '#2b303c';
    ctx.strokeStyle = active ? PALETTE.hazard : '#4a5262';
    ctx.lineWidth = active ? 3 : 2;
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.stroke();
    drawToolIcon(ctx, b, b.x + b.w / 2, b.y + 30);
    ctx.fillStyle = active ? PALETTE.hazard : PALETTE.text;
    ctx.font = 'bold 15px ' + 'system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(b.id === 'play' && playing ? 'PAUSE' : b.label, b.x + b.w / 2, b.y + 62);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(b.sub, b.x + b.w / 2, b.y + 78);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** One big, readable glyph per tool, drawn in code — no image assets. */
export function drawToolIcon(ctx, b, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  switch (b.id) {
    case 'wood':
      ctx.strokeStyle = '#c98f2e';
      ctx.beginPath(); ctx.moveTo(-22, 10); ctx.lineTo(22, -10); ctx.stroke();
      ctx.strokeStyle = '#8a5f16';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-14, 12); ctx.lineTo(14, -2); ctx.stroke();
      break;
    case 'steel':
      ctx.strokeStyle = '#9db4c6';
      ctx.beginPath(); ctx.moveTo(-22, 10); ctx.lineTo(22, -10); ctx.stroke();
      ctx.fillStyle = '#dfe9f2';
      for (const [x, y] of [[-18, 8], [0, -1], [18, -8]]) { ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill(); }
      break;
    case 'rope':
      ctx.strokeStyle = '#e8dcc0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = -22; x <= 22; x += 4) ctx.lineTo(x, Math.sin(x / 7) * 8);
      ctx.stroke();
      break;
    case 'wheel':
      ctx.strokeStyle = '#22262e';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.stroke();
      ctx.strokeStyle = '#8b93a3';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14); ctx.stroke();
      }
      break;
    case 'thruster':
      ctx.fillStyle = '#ff8c2e';
      ctx.beginPath(); ctx.moveTo(-10, -12); ctx.lineTo(10, -12); ctx.lineTo(6, 8); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd94a';
      ctx.beginPath(); ctx.moveTo(-5, 8); ctx.lineTo(5, 8); ctx.lineTo(0, 20); ctx.closePath(); ctx.fill();
      break;
    case 'crate':
      ctx.fillStyle = '#a4712c';
      ctx.fillRect(-14, -14, 28, 28);
      ctx.strokeStyle = '#5b3d16';
      ctx.lineWidth = 2;
      ctx.strokeRect(-14, -14, 28, 28);
      ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(14, 14); ctx.moveTo(14, -14); ctx.lineTo(-14, 14); ctx.stroke();
      break;
    case 'keg':
      ctx.fillStyle = '#e5484d';
      ctx.beginPath(); ctx.arc(0, 2, 14, 0, 7); ctx.fill();
      ctx.strokeStyle = '#7d1a1d';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-13, -4); ctx.lineTo(13, -4); ctx.moveTo(-13, 8); ctx.lineTo(13, 8); ctx.stroke();
      ctx.fillStyle = '#ffd94a';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, 7);
      break;
    case 'erase':
      ctx.strokeStyle = '#ff5a4e';
      ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(14, 14); ctx.moveTo(14, -14); ctx.lineTo(-14, 14); ctx.stroke();
      break;
    case 'grab':
      ctx.strokeStyle = '#7ee081';
      ctx.beginPath(); ctx.arc(0, -4, 9, Math.PI * 0.15, Math.PI * 1.15); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-8, 2); ctx.lineTo(-14, 14); ctx.moveTo(8, 2); ctx.lineTo(14, 14); ctx.stroke();
      break;
    case 'undo':
      ctx.strokeStyle = '#e8eef4';
      ctx.beginPath(); ctx.arc(2, 0, 12, Math.PI * 0.2, Math.PI * 1.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-12, -8); ctx.lineTo(-12, 6); ctx.lineTo(-2, 0); ctx.closePath();
      ctx.fillStyle = '#e8eef4'; ctx.fill();
      break;
    case 'play':
      ctx.fillStyle = '#7ee081';
      ctx.beginPath(); ctx.moveTo(-6, -13); ctx.lineTo(14, 0); ctx.lineTo(-6, 13); ctx.closePath(); ctx.fill();
      break;
    case 'test':
      ctx.fillStyle = '#ffd94a';
      ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(4, -4); ctx.lineTo(15, -4); ctx.lineTo(7, 4); ctx.lineTo(10, 15); ctx.lineTo(0, 8); ctx.lineTo(-10, 15); ctx.lineTo(-7, 4); ctx.lineTo(-15, -4); ctx.lineTo(-4, -4); ctx.closePath(); ctx.fill();
      break;
    case 'reset':
      ctx.strokeStyle = '#e8eef4';
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12, -12); ctx.lineTo(12, 0); ctx.lineTo(2, -2); ctx.closePath();
      ctx.fillStyle = '#e8eef4'; ctx.fill();
      break;
    default:
      break;
  }
  ctx.restore();
}
