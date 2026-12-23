// physics.js — keadaan balapan & fisika kart TURBO TAMAN. Logika murni tanpa DOM:
// createRace(seed) lalu stepRace(state, playerInput, dt) berulang. Dipakai game & self-test.

import { buildTrack, segmentAt, onShortcut, makeRng, SEG_LEN, LAPS } from './track.js';
import { stepItems, useItem } from './items.js';
import { aiInput } from './ai.js';

export const MAX_SPEED = 6400;       // unit/detik (~150 km/jam di HUD)
export const BOOST_SPEED = 8600;
const ACCEL = 3600;
const BRAKE = 7200;

// 8 pembalap: nama original, warna kart + helm mencolok dan saling beda.
export const RACERS = [
  { name: 'KAMU',   kart: '#ff2e2e', accent: '#ffd91a', helm: '#ffd91a', suit: '#2456ff' },
  { name: 'Sinta',  kart: '#ff4fd8', accent: '#ffffff', helm: '#ffffff', suit: '#ff4fd8' },
  { name: 'Bimo',   kart: '#2470ff', accent: '#7df9ff', helm: '#7df9ff', suit: '#102a6e' },
  { name: 'Rara',   kart: '#22c55e', accent: '#fef08a', helm: '#fef08a', suit: '#14532d' },
  { name: 'Dimas',  kart: '#ff8a00', accent: '#1f2937', helm: '#1f2937', suit: '#ff8a00' },
  { name: 'Lala',   kart: '#8b5cf6', accent: '#fbcfe8', helm: '#fbcfe8', suit: '#4c1d95' },
  { name: 'Galih',  kart: '#00c2c7', accent: '#083344', helm: '#083344', suit: '#00c2c7' },
  { name: 'Nadia',  kart: '#f8fafc', accent: '#ff2e2e', helm: '#ff2e2e', suit: '#334155' },
];

// Buat balapan baru: grid 2 kolom x 4 baris, pemain di baris belakang-tengah (bisa menang).
export function createRace(seed = 1) {
  const rng = makeRng(seed * 104729 + 7);
  const track = buildTrack(seed);
  const karts = RACERS.map((r, i) => {
    const row = Math.floor(i / 2), col = i % 2;
    // Urutan grid diacak ringan untuk AI; pemain selalu slot 6 (baris 4, kiri).
    return {
      id: i, name: r.name, colors: r,
      s: -row * 540 - 300, x: col === 0 ? -0.42 : 0.42,
      speed: 0, steerVis: 0, driftCharge: 0, drifting: false, driftDir: 0,
      boost: 0, spin: 0, spinCount: 0, shield: 0, item: null,
      position: i + 1, lap: 1, finished: false, finishTime: 0,
      skill: i === 0 ? 1 : 0.888 + rng() * 0.068,
      lineOffset: (rng() - 0.5) * 0.5,
      brave: rng() < 0.4,
      itemTimer: 2 + rng() * 3,
      targetSpeed: 1, offroad: false, onShortcut: false, wheelSpin: 0,
    };
  });
  // Pemain mulai dari belakang supaya item comeback & menyalip terasa; tukar s dengan slot 6.
  const p = karts[0], q = karts[6];
  [p.s, q.s] = [q.s, p.s]; [p.x, q.x] = [q.x, p.x];
  return {
    track, karts, rng, time: 0, phase: 'countdown', countdown: 3.2,
    bananas: [], rockets: [], events: [], results: [], seed,
  };
}

// Peringkat 1..8 dari jarak total (yang finis menurut waktu finis).
export function updatePositions(state) {
  const sorted = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.s - a.s;
  });
  sorted.forEach((k, i) => { k.position = i + 1; });
  return sorted;
}

// Fisika satu kart dari inputnya.
function stepKart(state, kart, input, dt) {
  const seg = segmentAt(state.track, kart.s);
  kart.onShortcut = onShortcut(state.track, kart.s, kart.x);
  kart.offroad = Math.abs(kart.x) > 1.02 && !kart.onShortcut;
  if (kart.boost > 0) kart.boost -= dt;
  if (kart.shield > 0) kart.shield -= dt;

  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.speed = Math.max(0, kart.speed - 5200 * dt);
    kart.s += kart.speed * dt;
    return;
  }
  if (input.useItem) useItem(state, kart);

  const boosting = kart.boost > 0;
  let top = (boosting ? BOOST_SPEED : MAX_SPEED) * (kart.id === 0 ? 1 : kart.targetSpeed);
  if (kart.offroad) top = Math.min(top, 2400);            // rumput memperlambat
  if (kart.onShortcut) top = Math.min(top * 1.06, BOOST_SPEED); // gang sempit tapi memotong

  if (input.gas) kart.speed += ACCEL * (boosting ? 1.5 : 1) * dt;
  else kart.speed -= 1400 * dt;
  if (input.brake) kart.speed -= BRAKE * dt;
  if (kart.speed > top) kart.speed = Math.max(top, kart.speed - 2600 * dt);
  kart.speed = Math.max(0, Math.min(BOOST_SPEED, kart.speed));

  // Belok: makin cepat makin terasa; gaya sentrifugal tikungan mendorong keluar.
  const steer = Math.max(-1, Math.min(1, input.steer || 0));
  kart.steerVis += (steer - kart.steerVis) * Math.min(1, dt * 10);
  const speedRatio = kart.speed / MAX_SPEED;
  const wantDrift = input.drift && Math.abs(steer) > 0.25 && kart.speed > 3400;
  if (wantDrift) {
    if (!kart.drifting) { kart.drifting = true; kart.driftDir = Math.sign(steer); }
    kart.driftCharge = Math.min(1.6, kart.driftCharge + dt * (0.75 + Math.abs(seg.curve) * 0.12));
    kart.x += kart.driftDir * 1.55 * speedRatio * dt;
  } else {
    if (kart.drifting) {
      // Lepas drift: charge cukup = mini-boost (biru kecil, oranye besar).
      if (kart.driftCharge >= 0.55) {
        kart.boost = Math.max(kart.boost, kart.driftCharge >= 1.05 ? 1.5 : 0.8);
        state.events.push({ type: 'drift-boost', kart: kart.id, charge: kart.driftCharge });
      }
      kart.drifting = false; kart.driftCharge = 0;
    }
    kart.x += steer * 2.05 * (0.35 + speedRatio) * dt;
  }
  kart.x -= seg.curve * speedRatio * speedRatio * 0.34 * dt; // terdorong keluar tikungan
  // Tepi trek: pagar tanaman menghentikan & memperlambat dengan percikan (event).
  if (Math.abs(kart.x) > 2.15) {
    kart.x = Math.sign(kart.x) * 2.15;
    if (kart.speed > 2600) state.events.push({ type: 'wall-scrape', kart: kart.id });
    kart.speed = Math.min(kart.speed, 2600);
  }

  // Jalan pintas benar-benar memotong: progres ekstra selama di gang berbatu.
  const shortcutBonus = kart.onShortcut ? 1.38 : 1;
  kart.s += kart.speed * shortcutBonus * dt;
  kart.wheelSpin += kart.speed * dt * 0.02;
  kart.lap = Math.min(LAPS, Math.floor(Math.max(0, kart.s) / state.track.length) + 1);

  if (!kart.finished && kart.s >= LAPS * state.track.length) {
    kart.finished = true;
    kart.finishTime = state.time;
    state.results.push(kart.id);
    state.events.push({ type: 'finish', kart: kart.id, place: state.results.length });
  }
}

// Tabrakan antar kart: saling dorong menyamping, yang belakang kehilangan sedikit kecepatan.
function kartCollisions(state) {
  for (let i = 0; i < state.karts.length; i++) {
    for (let j = i + 1; j < state.karts.length; j++) {
      const a = state.karts[i], b = state.karts[j];
      if (Math.abs(a.s - b.s) < 300 && Math.abs(a.x - b.x) < 0.42) {
        const push = (a.x <= b.x ? -1 : 1) * 0.012;
        a.x += push; b.x -= push;
        const behind = a.s < b.s ? a : b;
        behind.speed *= 0.985;
      }
    }
  }
}

// Satu langkah simulasi penuh. playerInput untuk kart 0; AI mengemudi sendiri.
export function stepRace(state, playerInput, dt) {
  state.events.length = 0;
  if (state.phase === 'countdown') {
    state.countdown -= dt;
    if (state.countdown <= 0) { state.phase = 'race'; state.events.push({ type: 'go' }); }
    return state;
  }
  if (state.phase === 'done') return state;
  state.time += dt;
  updatePositions(state);
  stepKart(state, state.karts[0], playerInput, dt);
  for (let i = 1; i < state.karts.length; i++) {
    const kart = state.karts[i];
    stepKart(state, kart, kart.finished ? { gas: true, steer: 0 } : aiInput(state, kart, dt), dt);
  }
  kartCollisions(state);
  stepItems(state, dt);
  updatePositions(state);
  if (state.karts[0].finished && state.phase === 'race') {
    // Beri AI yang belum finis peringkat dari jaraknya, lalu podium.
    const rest = state.karts.filter((k) => !k.finished).sort((a, b) => b.s - a.s);
    for (const k of rest) { k.finished = true; k.finishTime = state.time + 1; state.results.push(k.id); }
    state.phase = 'done';
  }
  return state;
}

export { SEG_LEN, LAPS };
