// main.js — boot, the game loop, toolbar actions, challenge switching,
// and the tiny procedural WebAudio synth (no audio files).
import { FIELD, STEP, BEST_KEY } from './config.js';
import { mulberry32 } from './random.js';
import { World, terrainTopAt } from './physics.js';
import { UndoStack, anchor } from './parts.js';
import { Goals } from './goals.js';
import { render, challengeButtonRects } from './render.js';
import { attachInput, press, move, release } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// ---- procedural audio: clicks, snaps, booms, win chimes. No files. ----
const audio = {
  ctx: null,
  unlocked: false,
  unlock() {
    if (this.unlocked) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.unlocked = true;
    } catch { /* audio is optional */ }
  },
  blip(freq, dur, type = 'square', gain = 0.05) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(); o.stop(this.ctx.currentTime + dur);
  },
  click() { this.blip(660, 0.06, 'square', 0.04); },
  snap() { this.blip(180, 0.12, 'sawtooth', 0.06); this.blip(90, 0.18, 'triangle', 0.07); },
  boom() { this.blip(70, 0.4, 'sawtooth', 0.12); this.blip(45, 0.5, 'triangle', 0.1); },
  win() { this.blip(523, 0.12); setTimeout(() => this.blip(784, 0.2), 110); },
};

// ---- game state ----
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');

const game = {
  world: new World(mulberry32(seed)),
  goals: new Goals(),
  undo: new UndoStack(),
  tool: 'wood',
  playing: false,
  mode: shotName ? 'shot' : 'play',
  mouse: { x: 0, y: 0 },
  drag: null,
  ghost: null,
  grabbed: null,
  audio,
  challengeButtons: challengeButtonRects(),
  onToolbar(b) { toolbarAction(b); },
  onPress(x, y) { press(game, x, y); },
  onMove(x, y) { move(game, x, y); },
  onRelease(x, y) { release(game, x, y); },
  togglePlay() { setPlaying(!game.playing); },
  doUndo() { if (game.undo.undo(game.world)) audio.click(); },
  cancelDrag() { game.drag = null; game.ghost = null; },
  setThrusters(on) { for (const t of game.world.thrusters) t.firing = on; },
  setChallenge(name) { setChallenge(name); },
};

function setPlaying(on) {
  game.playing = on;
  if (on) {
    game.drag = null; game.ghost = null;
    game.goals.resetTest();
  }
}

function setChallenge(name) {
  if (game.goals.challenge === name && game.world.points.length > 0) return;
  game.goals.setChallenge(name);
  resetWorld();
}

function resetWorld() {
  const broken = game.world.broken;
  game.world = new World(mulberry32(seed));
  game.world.broken = 0;
  game.undo.clear();
  game.drag = null; game.ghost = null; game.grabbed = null;
  game.goals.resetTest();
  game.goals.score = 0;
  // Starter anchors so the first beam has something to hold onto.
  if (game.goals.challenge === 'bridge') {
    anchor(game.world, 420, 430);
    anchor(game.world, 860, 430);
  } else if (game.goals.challenge === 'tower') {
    anchor(game.world, 580, 600);
    anchor(game.world, 700, 600);
  } else {
    anchor(game.world, 120, 430);
  }
  void broken;
}

function toolbarAction(b) {
  if (b.kind === 'tool') {
    game.tool = b.id;
    audio.click();
    return;
  }
  if (b.id === 'undo') game.doUndo();
  else if (b.id === 'play') setPlaying(!game.playing);
  else if (b.id === 'test') {
    if (!game.playing) setPlaying(true);
    game.goals.startTest(game.world);
    audio.click();
  } else if (b.id === 'reset') {
    setPlaying(false);
    resetWorld();
    audio.click();
  }
}

attachInput(canvas, game);
resetWorld();

// ---- shot mode: stage the scene, render, signal readiness ----
if (shotName) {
  game.world = new World(mulberry32(seed));
  game.goals = new Goals();
  stageShot(shotName, game);
  draw();
  requestAnimationFrame(() => {
    draw();
    window.__shotReady = true;
    window.__game = game;
  });
} else {
  // ---- live loop: fixed-step simulation, scaled rendering ----
  let acc = 0, last = performance.now(), snapSoundAt = -1;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (game.playing) {
      acc += dt;
      const drive = game.goals.challenge === 'rover' ? 260 : 0;
      while (acc >= STEP) {
        const before = game.world.broken;
        game.world.step(STEP, drive);
        game.goals.update(game.world, STEP);
        if (game.world.broken > before && snapSoundAt !== game.world.broken) {
          snapSoundAt = game.world.broken;
          audio.snap();
        }
        if (game.goals.won) audio.win();
        acc -= STEP;
      }
    }
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function draw() {
  const sx = canvas.width / FIELD.width;
  const sy = canvas.height / FIELD.height;
  const s = Math.min(sx, sy);
  const ox = (canvas.width - FIELD.width * s) / 2;
  const oy = (canvas.height - FIELD.height * s) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#141a26';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(s, 0, 0, s, ox, oy);
  render(ctx, game);
}

// Exposed for headless playtests and debugging.
window.__game = game;
window.__terrainTopAt = terrainTopAt;
window.__bestKey = BEST_KEY;
