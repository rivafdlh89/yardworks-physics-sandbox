// goals.js — the three challenges and the live score.
// A challenge is terrain + a win condition + a test (TEST button) that the
// physics itself grades: crates held, tower height survived, rover distance.
import { FIELD } from './config.js';
import { addCrate } from './parts.js';

export class Goals {
  constructor() {
    this.challenge = 'bridge';
    this.score = 0;
    this.best = 0;
    this.status = ''; // one-line result shown under the score
    this.testPhase = 'idle'; // idle | dropping | judging | done
    this.testT = 0;
    this.dropCount = 0;
    this.held = 0;
    this.maxHeight = 0; // tower: highest player point above ground
    this.maxX = 0; // rover: furthest player point
    this.won = false;
    this.crates = []; // test crates, for judging
    try { this.best = Number(localStorage.getItem('yardworks.best') || 0) || 0; } catch { this.best = 0; }
  }

  setChallenge(name) {
    this.challenge = name;
    this.score = 0;
    this.status = '';
    this.testPhase = 'idle';
    this.won = false;
    this.maxHeight = 0;
    this.maxX = 0;
    this.crates = [];
  }

  addScore(n, note) {
    this.score += n;
    if (note) this.status = note;
    if (this.score > this.best) {
      this.best = this.score;
      try { localStorage.setItem('yardworks.best', String(this.best)); } catch { /* offline-safe */ }
    }
  }

  /** Start the challenge test: crate drops / shake / rover timer. */
  startTest(world) {
    if (this.testPhase !== 'idle') return;
    // E5: clean baseline at test start — records measure only this test.
    this.maxHeight = 0;
    this.maxX = 0;
    if (this.challenge === 'bridge') {
      this.testPhase = 'dropping';
      this.testT = 0;
      this.dropCount = 0;
      this.held = 0;
      this.crates = [];
      this.status = 'LOAD TEST: crates incoming…';
    } else if (this.challenge === 'tower') {
      world.shake = 1.6;
      world.shakeT = 0;
      this.testPhase = 'judging';
      this.testT = 0;
      this.status = 'SHAKE TEST: hold together!';
    } else {
      this.testPhase = 'judging';
      this.testT = 0;
      this.status = 'ROVER RUN: reach the flag!';
    }
  }

  /** Called every step while playing; grades the test and tracks records. */
  update(world, dt) {
    // Live records, all challenges.
    for (const p of world.points) {
      if (p.fixed || p.kind === 'anchor') continue;
      const h = FIELD.groundY - p.y;
      if (h > this.maxHeight) this.maxHeight = h;
      if (p.x > this.maxX) this.maxX = p.x;
    }
    if (this.testPhase === 'dropping') {
      this.testT += dt;
      if (this.dropCount < 3 && this.testT > 0.6 + this.dropCount * 1.1) {
        const c = addCrate(world, 620 + (this.dropCount - 1) * 26, 120);
        this.crates.push(c);
        this.dropCount++;
        world.dust(640, 120, 4, 30);
      }
      if (this.testT > 5.2) { this.testPhase = 'judging'; this.testT = 0; }
    } else if (this.testPhase === 'judging') {
      this.testT += dt;
      if (this.challenge === 'bridge' && this.testT > 2.2) {
        let held = 0;
        for (const c of this.crates) {
          const cy = c.points.reduce((s, p) => s + p.y, 0) / 4;
          if (cy < 520) held++;
        }
        this.held = held;
        this.testPhase = 'done';
        const pts = held * 500 + (world.links.length > 0 ? 120 : 0);
        this.addScore(pts, held >= 2
          ? `LOAD TEST PASSED — ${held}/3 crates held! +${pts}`
          : `LOAD TEST: only ${held}/3 crates held. Rebuild & retry! +${pts}`);
        if (held >= 2) this.won = true;
      } else if (this.challenge === 'tower' && this.testT > 2.0) {
        this.testPhase = 'done';
        // E5: score the height that SURVIVED the shake (live points right
        // now), not the cumulative max — a tower that collapsed instantly
        // scores ~0 instead of its pre-collapse peak.
        let curH = 0;
        for (const p of world.points) {
          if (p.fixed || p.kind === 'anchor') continue;
          const h = FIELD.groundY - p.y;
          if (h > curH) curH = h;
        }
        const pts = Math.round(curH) * 4;
        this.addScore(pts, curH > 240
          ? `SHAKE SURVIVED — tower ${Math.round(curH)}px tall! +${pts}`
          : `SHAKE TEST DONE — tower ${Math.round(curH)}px. Build taller! +${pts}`);
        if (curH > 240) this.won = true;
      } else if (this.challenge === 'rover' && this.testT > 14) {
        this.testPhase = 'done';
        const pts = Math.round(Math.max(0, this.maxX - 420));
        this.addScore(pts, this.maxX >= 1150
          ? `FLAG REACHED! Rover made it across. +${pts + 1000}`
          : `ROVER RUN OVER — furthest ${Math.round(this.maxX)}px. +${pts}`);
        if (this.maxX >= 1150) { this.won = true; this.addScore(1000); }
      } else if (this.challenge === 'rover' && this.maxX >= 1150 && !this.won) {
        this.testPhase = 'done';
        this.won = true;
        this.addScore(2000, 'FLAG REACHED! +2000');
      }
    }
  }

  resetTest() {
    this.testPhase = 'idle';
    this.testT = 0;
    this.status = '';
    this.won = false;
    // E5: records reset with the test — a tower that collapsed in an
    // earlier test must not keep scoring from its old peak height.
    this.maxHeight = 0;
    this.maxX = 0;
  }
}
