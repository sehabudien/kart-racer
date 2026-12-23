// track.js — definisi trek TURBO TAMAN: segmen jalan pseudo-3D mengelilingi taman kota tropis.
// Logika murni (tanpa DOM) supaya bisa diimpor self-test di Node.

export const SEG_LEN = 200;          // panjang satu segmen (unit dunia)
export const ROAD_W = 2200;          // setengah lebar aspal
export const LAPS = 3;

// RNG deterministik kecil (mulberry32) — seed sama, trek & balapan sama.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Bangun daftar segmen dari rangkaian bagian: [jumlahSegmen, kurva, tanjakan].
// Kurva positif = belok kanan. Shortcut ditandai terpisah di bawah.
const SECTIONS = [
  [52, 0, 0],       // lurus start/finis di depan gerbang taman
  [44, 1.8, 3],     // tikungan kanan naik ke jembatan danau
  [36, 0, -2],      // lurus tepi danau
  [48, -2.8, 0],    // tikungan kiri tajam kebun palem (zona drift)
  [32, 1.1, 4],     // S ringan menanjak
  [40, -1.5, -3],   // turun ke plaza lampu
  [36, 0, 0],       // lurus plaza — deretan item box
  [52, 3.1, 2],     // hairpin kanan bukit bunga
  [40, -2.1, -4],   // kiri menurun, mulut jalan pintas di kanan
  [44, 0.65, 0],    // lurus gang pagar tanaman (shortcut sejajar)
  [36, -2.5, 3],    // kiri terakhir
  [48, 1.3, -2],    // kanan landai menuju finis
];

export const SHORTCUT = { fromSeg: 392, toSeg: 448, laneX: 1.45, label: 'JALAN PINTAS' };
export const ITEM_ROWS = [80, 184, 280, 352, 476]; // indeks segmen barisan item box

// Buat trek lengkap: segmen + dekorasi deterministik + posisi item box.
export function buildTrack(seed = 1) {
  const rng = makeRng(seed * 7919 + 13);
  const segments = [];
  let y = 0;
  for (const [count, curve, hill] of SECTIONS) {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1);
      const ease = Math.sin(t * Math.PI); // kurva masuk-keluar halus
      y += hill * ease;
      segments.push({
        index: segments.length,
        curve: curve * (0.35 + 0.65 * ease),
        y,
        shortcut: false,
        sprites: [],
      });
    }
  }
  const n = segments.length;
  for (let i = SHORTCUT.fromSeg; i <= SHORTCUT.toSeg && i < n; i++) segments[i].shortcut = true;

  // Dekorasi tepi trek: palem, pohon rindang, lampu taman, semak bunga, papan.
  const kinds = ['palm', 'tree', 'lamp', 'bush', 'palm', 'tree', 'flower', 'lamp'];
  for (let i = 0; i < n; i += 2) {
    const seg = segments[i];
    if (i % 16 === 0) seg.sprites.push({ kind: 'lamp', x: -1.35 });
    if (i % 16 === 8) seg.sprites.push({ kind: 'lamp', x: 1.35 });
    const side = rng() < 0.5 ? -1 : 1;
    seg.sprites.push({ kind: kinds[Math.floor(rng() * kinds.length)], x: side * (1.7 + rng() * 2.6) });
    if (rng() < 0.45) seg.sprites.push({ kind: kinds[Math.floor(rng() * kinds.length)], x: -side * (1.8 + rng() * 3.0) });
    if (i === SHORTCUT.fromSeg - 2) seg.sprites.push({ kind: 'sign-shortcut', x: 1.55 });
    if (i === 2) seg.sprites.push({ kind: 'arch', x: 0 });
  }

  const itemBoxes = [];
  for (const segIdx of ITEM_ROWS) {
    for (const x of [-0.62, 0, 0.62]) itemBoxes.push({ s: segIdx * SEG_LEN, x, taken: 0 });
  }
  return { segments, length: n * SEG_LEN, itemBoxes, shortcut: SHORTCUT };
}

// Segmen pada jarak s (membungkus satu lap).
export function segmentAt(track, s) {
  const n = track.segments.length;
  const idx = Math.floor((((s % track.length) + track.length) % track.length) / SEG_LEN) % n;
  return track.segments[idx];
}

// Kurva rata-rata beberapa segmen di depan s — dipakai AI & autopilot memilih racing line.
export function curveAhead(track, s, aheadSegs = 10) {
  let sum = 0;
  for (let i = 0; i < aheadSegs; i++) sum += segmentAt(track, s + i * SEG_LEN).curve;
  return sum / aheadSegs;
}

// Apakah posisi (s,x) sedang berada di lajur jalan pintas berbatu?
export function onShortcut(track, s, x) {
  const seg = segmentAt(track, s);
  return seg.shortcut && x > 1.05 && x < 1.95;
}
