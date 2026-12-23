// ai.js — otak 7 pembalap komputer: racing line, rubber-banding halus, drift & item.
// Logika murni: menghasilkan input {gas,brake,steer,drift,useItem} sama seperti pemain.

import { curveAhead, segmentAt } from './track.js';

// Input AI untuk satu kart pada satu langkah simulasi.
export function aiInput(state, kart, dt) {
  const track = state.track;
  const player = state.karts[0];
  const curve = curveAhead(track, kart.s + 600, 12);

  // Racing line: masuk tikungan dari sisi luar, apex di sisi dalam.
  let targetX = Math.max(-0.72, Math.min(0.72, -curve * 0.24)) + kart.lineOffset;

  // Hindari pisang tepat di depan.
  for (const b of state.bananas) {
    const ds = b.s - kart.s;
    if (ds > 0 && ds < 1600 && Math.abs(b.x - kart.x) < 0.45) {
      targetX = b.x + (kart.x >= b.x ? 0.75 : -0.75);
    }
  }
  // Kadang ambil jalan pintas (pembalap berani), tapi tidak selalu.
  const seg = segmentAt(track, kart.s + 2400);
  if (seg.shortcut && kart.brave) targetX = 1.45;

  const steer = Math.max(-1, Math.min(1, (targetX - kart.x) * 2.2));

  // Kecepatan target: skill dasar, rem di tikungan tajam, rubber-band ke pemain.
  let targetSpeed = kart.skill; // 0.90..1.0 dari kecepatan puncak
  const sharp = Math.abs(curve);
  if (sharp > 2.4) targetSpeed *= 0.78;
  else if (sharp > 1.6) targetSpeed *= 0.88;
  const gap = kart.s - player.s; // positif = AI di depan pemain
  if (gap > 7000) targetSpeed *= 0.925;       // yang jauh di depan melambat sedikit
  else if (gap < -9000) targetSpeed *= 1.04;  // yang tertinggal mengejar
  kart.targetSpeed = targetSpeed;

  // Drift di tikungan tajam bila cukup cepat, lepas untuk mini-boost.
  const drift = sharp > 2.0 && kart.speed > 3800 && kart.driftCharge < 1.15;

  // Pakai item dengan jeda berpikir; roket hanya bila ada target di depan.
  kart.itemTimer -= dt;
  let useItem = false;
  if (kart.item && kart.itemTimer <= 0) {
    if (kart.item === 'rocket') {
      useItem = state.karts.some((k) => k !== kart && k.s > kart.s && k.s - kart.s < 26000);
    } else if (kart.item === 'banana') {
      useItem = state.karts.some((k) => k !== kart && kart.s > k.s && kart.s - k.s < 7000);
    } else {
      useItem = true;
    }
    if (useItem) kart.itemTimer = 2.5 + state.rng() * 3;
  }
  return { gas: true, brake: false, steer, drift, useItem };
}

// Input autopilot untuk pemain (mode ?auto=1 dan self-test): AI yang sedikit lebih rapi.
export function autopilotInput(state, kart, dt) {
  const input = aiInput(state, kart, dt);
  kart.targetSpeed = 1.0; // autopilot tidak kena rubber-band
  if (kart.item) input.useItem = true;
  return input;
}
