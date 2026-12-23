// items.js — item box & empat item TURBO TAMAN. Logika murni, tanpa DOM.
// BOOST: api + kecepatan puncak naik. PISANG: dijatuhkan, kena = berputar tepat sekali.
// ROKET: mengejar kart tepat di depan. PERISAI: gelembung menahan satu hit.

export const ITEMS = {
  boost:  { name: 'BOOST',   icon: '🚀', color: '#ff7a1a' },
  banana: { name: 'PISANG',  icon: '🍌', color: '#ffd91a' },
  rocket: { name: 'ROKET',   icon: '🎯', color: '#ff3355' },
  shield: { name: 'PERISAI', icon: '🫧', color: '#35c8ff' },
};

// Undi item berbobot posisi: makin belakang, makin kuat (comeback).
export function rollItem(rng, position) {
  // position 1..8
  const w = {
    banana: Math.max(1, 10 - position * 1.1),
    shield: 4,
    boost: 2 + position * 1.15,
    rocket: Math.max(0.6, (position - 1) * 1.25),
  };
  let total = 0; for (const k in w) total += w[k];
  let r = rng() * total;
  for (const k of ['banana', 'shield', 'boost', 'rocket']) { r -= w[k]; if (r <= 0) return k; }
  return 'boost';
}

// Beri hit ke kart: perisai menahan sekali, selain itu spin tepat satu putaran (~1 dtk).
export function applyHit(state, kart, cause) {
  if (kart.finished || kart.spin > 0) return false;
  if (kart.shield > 0) {
    kart.shield = 0;
    state.events.push({ type: 'shield-block', kart: kart.id, cause });
    return true;
  }
  kart.spin = 1.0;            // satu putaran penuh, lalu pulih sendiri
  kart.spinCount += 1;
  kart.speed *= 0.25;
  kart.driftCharge = 0;
  state.events.push({ type: 'spin', kart: kart.id, cause });
  return true;
}

// Pakai item di slot kart. Mengembalikan true bila terpakai.
export function useItem(state, kart) {
  const item = kart.item;
  if (!item || kart.finished || kart.spin > 0) return false;
  kart.item = null;
  if (item === 'boost') {
    kart.boost = Math.max(kart.boost, 2.2);
    state.events.push({ type: 'boost', kart: kart.id });
  } else if (item === 'banana') {
    state.bananas.push({ s: kart.s - 260, x: kart.x, owner: kart.id, age: 0 });
    state.events.push({ type: 'banana-drop', kart: kart.id });
  } else if (item === 'shield') {
    kart.shield = 12;
    state.events.push({ type: 'shield-up', kart: kart.id });
  } else if (item === 'rocket') {
    // Target: kart terdekat yang berada di depan penembak.
    let target = null, best = Infinity;
    for (const other of state.karts) {
      if (other === kart || other.finished) continue;
      const d = other.s - kart.s;
      if (d > 0 && d < best) { best = d; target = other; }
    }
    state.rockets.push({ s: kart.s + 300, x: kart.x, owner: kart.id, targetId: target ? target.id : -1, age: 0 });
    state.events.push({ type: 'rocket-fire', kart: kart.id, target: target ? target.id : -1 });
  }
  return true;
}

// Majukan pisang/roket & cek tabrakan item dengan semua kart.
export function stepItems(state, dt) {
  const trackLen = state.track.length;
  for (const b of state.bananas) b.age += dt;
  state.bananas = state.bananas.filter((b) => b.age < 25);
  for (const kart of state.karts) {
    if (kart.finished) continue;
    for (let i = state.bananas.length - 1; i >= 0; i--) {
      const b = state.bananas[i];
      if (b.owner === kart.id && b.age < 1.2) continue; // jangan kena pisang sendiri sesaat
      const ds = kart.s - b.s;
      if (Math.abs(ds) < 190 && Math.abs(kart.x - b.x) < 0.34) {
        state.bananas.splice(i, 1);
        applyHit(state, kart, 'banana');
      }
    }
  }
  for (let i = state.rockets.length - 1; i >= 0; i--) {
    const r = state.rockets[i];
    r.age += dt;
    const target = state.karts.find((k) => k.id === r.targetId);
    r.s += 13500 * dt; // jauh lebih cepat dari kart mana pun
    if (target && !target.finished) r.x += Math.max(-2.4 * dt, Math.min(2.4 * dt, target.x - r.x));
    let dead = r.age > 6;
    if (target && !target.finished && r.s >= target.s - 120) {
      applyHit(state, target, 'rocket');
      state.events.push({ type: 'explosion', kart: target.id, s: target.s, x: target.x });
      dead = true;
    }
    if (dead) state.rockets.splice(i, 1);
  }
  // Item box: kart yang melintas dekat mengambilnya bila slot kosong; box muncul lagi 6 dtk.
  for (const box of state.track.itemBoxes) {
    if (box.taken > 0) { box.taken -= dt; continue; }
    for (const kart of state.karts) {
      if (kart.item || kart.finished) continue;
      const local = ((kart.s % trackLen) + trackLen) % trackLen;
      let ds = local - box.s;
      if (ds > trackLen / 2) ds -= trackLen;
      if (ds < -trackLen / 2) ds += trackLen;
      if (Math.abs(ds) < 210 && Math.abs(kart.x - box.x) < 0.42) {
        kart.item = rollItem(state.rng, kart.position);
        box.taken = 6;
        state.events.push({ type: 'item-get', kart: kart.id, item: kart.item });
        break;
      }
    }
  }
}
