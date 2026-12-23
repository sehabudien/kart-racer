// selftest.mjs — uji logika TURBO TAMAN di Node tanpa browser.
// Jalankan: node selftest.mjs   (exit non-zero bila ada cek gagal)

import { createRace, stepRace, updatePositions, MAX_SPEED } from './game/src/physics.js';
import { buildTrack, onShortcut, SHORTCUT, SEG_LEN, LAPS } from './game/src/track.js';
import { useItem, applyHit, rollItem } from './game/src/items.js';
import { autopilotInput } from './game/src/ai.js';

let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`PASS  ${name}${detail ? ' — ' + detail : ''}`); }
  else { fail++; console.log(`FAIL  ${name}${detail ? ' — ' + detail : ''}`); }
}

// 1. Trek: shortcut terdaftar, item box ada, panjang masuk akal.
{
  const track = buildTrack(1);
  check('trek punya segmen & panjang', track.segments.length > 200 && track.length > 40000,
    `${track.segments.length} segmen, ${track.length} unit`);
  check('shortcut terdaftar di trek', track.segments.some((s) => s.shortcut)
    && onShortcut(track, (SHORTCUT.fromSeg + 4) * SEG_LEN, 1.45)
    && !onShortcut(track, (SHORTCUT.fromSeg + 4) * SEG_LEN, 0));
  check('item box berderet di trek', track.itemBoxes.length >= 12, `${track.itemBoxes.length} box`);
}

// 2. Item: boost menaikkan kecepatan, pisang spin tepat sekali lalu pulih,
//    roket kena target, perisai memblokir, undian comeback masuk akal.
{
  const st = createRace(3);
  st.phase = 'race';
  const p = st.karts[0];
  p.item = 'boost'; p.speed = 4000;
  const used = useItem(st, p);
  let peak = 0;
  for (let i = 0; i < 240; i++) { stepRace(st, { gas: true, steer: 0 }, 1 / 60); peak = Math.max(peak, p.speed); }
  check('boost terpakai & menaikkan kecepatan di atas puncak normal', used && peak > MAX_SPEED + 400,
    `puncak ${Math.round(peak)} vs normal ${MAX_SPEED}`);

  const st2 = createRace(4); st2.phase = 'race';
  const victim = st2.karts[1];
  victim.s = 5000; victim.x = 0; victim.speed = 5000;
  st2.bananas.push({ s: 5000, x: 0, owner: 0, age: 2 });
  stepRace(st2, { gas: true, steer: 0 }, 1 / 60);
  const spun = victim.spin > 0 && victim.spinCount === 1;
  for (let i = 0; i < 90; i++) stepRace(st2, { gas: true, steer: 0 }, 1 / 60);
  check('pisang membuat spin tepat sekali lalu pulih', spun && victim.spin <= 0 && victim.spinCount === 1);

  const st3 = createRace(5); st3.phase = 'race';
  const shooter = st3.karts[0], target = st3.karts[1];
  shooter.s = 0; target.s = 6000; target.x = 0.2; target.speed = 4000;
  for (let i = 2; i < 8; i++) st3.karts[i].s = -5000 - i * 1000;
  shooter.item = 'rocket';
  useItem(st3, shooter);
  let exploded = false;
  for (let i = 0; i < 300 && !exploded; i++) {
    stepRace(st3, { gas: true, steer: 0 }, 1 / 60);
    exploded = st3.events.some((e) => e.type === 'explosion') || target.spinCount > 0;
  }
  check('roket mengejar & kena kart di depan', exploded && target.spinCount === 1);

  const st4 = createRace(6); st4.phase = 'race';
  const guarded = st4.karts[2];
  guarded.shield = 10; guarded.speed = 5000;
  applyHit(st4, guarded, 'banana');
  check('perisai memblokir satu hit tanpa spin', guarded.spin === 0 && guarded.shield === 0 && guarded.spinCount === 0);

  let rocketsBack = 0, rocketsFront = 0;
  const rngState = createRace(7);
  for (let i = 0; i < 4000; i++) {
    if (rollItem(rngState.rng, 8) === 'rocket') rocketsBack++;
    if (rollItem(rngState.rng, 1) === 'rocket') rocketsFront++;
  }
  check('item comeback: posisi belakang lebih sering dapat roket', rocketsBack > rocketsFront * 3,
    `belakang ${rocketsBack} vs depan ${rocketsFront} dari 4000`);
}

// 3. Drift menghasilkan boost.
{
  const st = createRace(8); st.phase = 'race';
  const p = st.karts[0];
  p.s = 152 * SEG_LEN; p.x = 0.3; p.speed = 5800; // tikungan kiri tajam kebun palem
  let boosted = false;
  for (let i = 0; i < 70; i++) stepRace(st, { gas: true, steer: -1, drift: true }, 1 / 60);
  const charge = p.driftCharge;
  for (let i = 0; i < 30; i++) {
    stepRace(st, { gas: true, steer: 0, drift: false }, 1 / 60);
    if (p.boost > 0) boosted = true;
  }
  check('drift terisi lalu lepas = mini-boost', charge >= 0.55 && boosted, `charge ${charge.toFixed(2)}`);
}

// 4. Balapan penuh autopilot: finis 3 lap, posisi valid, semua AI bergerak,
//    item sempat diambil/dipakai, pemain bisa finis di depan (tidak mustahil).
{
  const st = createRace(1);
  const startS = st.karts.map((k) => k.s);
  let itemsGot = 0, itemsUsed = 0, maxLapSeen = 1;
  const dt = 1 / 60;
  let steps = 0;
  while (st.phase !== 'done' && steps < 60 * 240) {
    const input = st.phase === 'countdown'
      ? { gas: true, steer: 0 }
      : autopilotInput(st, st.karts[0], dt);
    stepRace(st, input, dt);
    for (const ev of st.events) {
      if (ev.type === 'item-get' && ev.kart === 0) itemsGot++;
      if (['boost', 'banana-drop', 'rocket-fire', 'shield-up'].includes(ev.type) && ev.kart === 0) itemsUsed++;
    }
    maxLapSeen = Math.max(maxLapSeen, st.karts[0].lap);
    steps++;
  }
  const p = st.karts[0];
  const place = st.results.indexOf(0) + 1;
  check('autopilot menyelesaikan balapan penuh', st.phase === 'done' && p.finished,
    `waktu ${st.time.toFixed(1)}d, ${steps} langkah`);
  check('lap terhitung sampai 3', maxLapSeen === LAPS && p.lap === LAPS);
  check('posisi akhir valid 1-8', place >= 1 && place <= 8, `finis posisi ${place}`);
  check('semua AI bergerak jauh dari grid', st.karts.slice(1).every((k, i) => k.s - startS[i + 1] > st.track.length));
  check('item sempat diambil & dipakai pemain', itemsGot > 0 && itemsUsed > 0,
    `ambil ${itemsGot}, pakai ${itemsUsed}`);
  check('hasil lengkap 8 pembalap', st.results.length === 8 && new Set(st.results).size === 8,
    `urutan ${st.results.map((id) => st.karts[id].name).join(', ')}`);
  updatePositions(st);
  check('peringkat konsisten setelah finis', st.karts.every((k) => k.position >= 1 && k.position <= 8));
}

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
