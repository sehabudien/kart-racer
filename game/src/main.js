// main.js — titik masuk TURBO TAMAN: loop permainan, layar judul/balapan/podium,
// mode screenshot deterministik (?shot=grid|race|drift|finish&seed=1) dan autopilot (?auto=1).

import { createRace, stepRace, updatePositions } from './physics.js';
import { SEG_LEN, LAPS } from './track.js';
import { renderRace, renderTitle, renderFinish, spawnParticles, W, H } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { autopilotInput } from './ai.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shot = params.get('shot');
const auto = params.get('auto') === '1';

const input = createInput(canvas);
const audio = createAudio();
let state = createRace(seed);
let screen = 'title'; // title | race | finish
let paused = false;
const ui = { banner: null, bannerT: 0, goFlash: 0, muted: false, touch: null };
let lastLap = 1, wasShortcut = false, lastCount = 4, lastPosition = 8;

// Jaga rasio 16:9 di jendela apa pun.
function fitCanvas() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
  canvas.style.position = 'fixed';
  canvas.style.left = `${Math.floor((innerWidth - W * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((innerHeight - H * scale) / 2)}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

// Mulai balapan baru dari layar judul / podium.
function startRace() {
  state = createRace(seed);
  screen = 'race';
  paused = false;
  lastLap = 1; wasShortcut = false; lastCount = 4;
  ui.banner = null; ui.bannerT = 0; ui.goFlash = 0;
  audio.ensure();
}

// Adegan beku terprogram untuk screenshot (deterministik dengan seed sama).
function setupShot(name) {
  state = createRace(seed);
  const p = state.karts[0];
  const L = state.track.length;
  if (name === 'grid') {
    screen = 'title'; // judul besar di atas grid + lampu hitung mundur (cover)
    ui.compactTitle = true;
    state.phase = 'countdown';
    state.countdown = 1.35; // dua lampu merah menyala
    ui.camOffsetX = -900; // kamera agak kiri: kedua kolom grid terlihat
    updatePositions(state);
  } else if (name === 'race') {
    screen = 'race'; state.phase = 'race'; state.time = 47.3;
    p.s = L + 272 * SEG_LEN; p.x = -0.25; p.speed = 5920; p.item = 'rocket'; p.lap = 2;
    const spots = [[2900, 0.3], [1500, -0.5], [900, 0.45], [-700, -0.6], [-1600, 0.25], [4300, -0.15], [-2800, 0.5]];
    spots.forEach(([ds, x], i) => {
      const k = state.karts[i + 1];
      k.s = p.s + ds; k.x = x; k.speed = 5700; k.lap = 2;
    });
    state.karts[2].shield = 8;
    state.bananas.push({ s: p.s + 3600, x: 0.45, owner: 3, age: 2 });
    updatePositions(state);
  } else if (name === 'drift') {
    screen = 'race'; state.phase = 'race'; state.time = 23.8;
    p.s = 152 * SEG_LEN; p.x = 0.42; p.speed = 5650; p.item = 'shield';
    p.drifting = true; p.driftDir = -1; p.driftCharge = 1.18; p.boost = 0.9; p.steerVis = -0.8;
    const spots = [[2100, -0.4], [3400, 0.3], [-900, 0.65], [5200, -0.65], [-2200, -0.3], [7600, 0.1], [-3800, 0.4]];
    spots.forEach(([ds, x], i) => {
      const k = state.karts[i + 1];
      k.s = p.s + ds; k.x = x; k.speed = 5500;
    });
    state.karts[1].drifting = true; state.karts[1].driftDir = -1; state.karts[1].driftCharge = 0.8;
    updatePositions(state);
    ui.banner = 'DRIFT BOOST! 🔥'; ui.bannerT = 1;
  } else if (name === 'finish') {
    screen = 'finish'; state.phase = 'done'; state.time = 96.4;
    const order = [0, 2, 1, 4, 3, 6, 5, 7];
    state.results = order;
    order.forEach((id, i) => {
      const k = state.karts[id];
      k.finished = true; k.finishTime = 94.2 + i * 1.7; k.lap = LAPS;
      k.s = LAPS * L + (8 - i) * 900; k.x = (i % 3 - 1) * 0.45; k.speed = 4200;
    });
    p.item = null;
    updatePositions(state);
  }
}
if (shot) setupShot(shot);

// Terjemahkan event fisika menjadi suara/banner.
function handleEvents() {
  for (const ev of state.events) {
    if (ev.type === 'go') { ui.goFlash = 1.1; audio.countBeep(true); }
    else if (ev.kart === 0 && ev.type === 'item-get') audio.itemGet();
    else if (ev.kart === 0 && ev.type === 'boost') audio.boost();
    else if (ev.kart === 0 && ev.type === 'drift-boost') { audio.driftBoost(); ui.banner = 'MINI-BOOST! 🔥'; ui.bannerT = 0.9; }
    else if (ev.kart === 0 && ev.type === 'spin') { audio.spin(); ui.banner = '💫 BERPUTAR!'; ui.bannerT = 1; }
    else if (ev.type === 'explosion') audio.explosion();
    else if (ev.kart === 0 && ev.type === 'shield-up') audio.shield();
    else if (ev.kart === 0 && ev.type === 'shield-block') { audio.shield(); ui.banner = '🫧 PERISAI MENAHAN!'; ui.bannerT = 1; }
    else if (ev.kart === 0 && ev.type === 'wall-scrape') audio.scrape();
    else if (ev.kart === 0 && ev.type === 'finish') { audio.fanfare(); }
  }
  const p = state.karts[0];
  if (state.phase === 'race' && p.lap > lastLap) {
    lastLap = p.lap;
    ui.banner = p.lap >= LAPS ? '🏁 LAP TERAKHIR!' : `LAP ${p.lap}!`;
    ui.bannerT = 1.4;
  }
  if (p.onShortcut && !wasShortcut && state.phase === 'race') {
    ui.banner = '🪨 JALAN PINTAS!';
    ui.bannerT = 1.2;
  }
  wasShortcut = p.onShortcut;
  if (state.phase === 'race' && state.time > 4 && p.position < lastPosition && p.position <= 3 && ui.bannerT <= 0) {
    ui.banner = p.position === 1 ? '👑 POSISI 1!' : `⬆ POSISI ${p.position}!`;
    ui.bannerT = 1.1;
  }
  lastPosition = p.position;
  if (state.phase === 'countdown') {
    const c = Math.ceil(state.countdown);
    if (c !== lastCount && c >= 1 && c <= 3) { lastCount = c; audio.countBeep(false); }
  }
}

let lastTs = performance.now();
let statusTimer = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  const t = shot ? 12.34 : ts / 1000;
  const pressed = input.takePressed();
  ui.touch = input.anyTouch() ? input.touch : null;

  if (!shot) {
    if (pressed.mute) ui.muted = audio.toggleMute();
    if (screen === 'title' && pressed.start) startRace();
    else if (screen === 'finish' && pressed.start) startRace();
    else if (screen === 'race' && pressed.pause) paused = !paused;
    else if (screen === 'race' && pressed.restart) startRace();

    if (screen === 'race' && !paused) {
      const steps = 2;
      for (let i = 0; i < steps; i++) {
        const playerInput = auto
          ? autopilotInput(state, state.karts[0], dt / steps)
          : input.read();
        if (auto && state.phase === 'countdown') playerInput.gas = true;
        stepRace(state, playerInput, dt / steps);
        handleEvents();
      }
      if (state.phase === 'done') screen = 'finish';
    }
  }

  if (ui.bannerT > 0) ui.bannerT -= dt;
  if (ui.goFlash > 0) ui.goFlash -= dt;
  const p = state.karts[0];
  audio.engine(p.speed / 8600, p.boost > 0, screen === 'race' && state.phase === 'race' && !paused);

  if (screen === 'title') renderTitle(ctx, state, t, dt, ui);
  else if (screen === 'finish') renderFinish(ctx, state, t, dt, ui);
  else renderRace(ctx, state, t, dt, ui);

  if (paused && screen === 'race') {
    ctx.fillStyle = 'rgba(12,10,36,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff'; ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText('⏸ JEDA', W / 2, H / 2 - 30);
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillText('P lanjut • R ulangi • M suara', W / 2, H / 2 + 34);
  }

  statusTimer -= dt;
  if (statusTimer <= 0) {
    statusTimer = 1;
    statusEl.textContent = screen === 'race'
      ? `Lap ${p.lap} dari ${LAPS}, posisi ${p.position} dari 8`
      : screen === 'finish' ? 'Balapan selesai, podium ditampilkan' : 'Layar judul TURBO TAMAN';
  }
}
requestAnimationFrame(frame);
