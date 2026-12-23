// render.js — gambar TURBO TAMAN: langit senja, jalan pseudo-3D di belakang kart,
// sprite taman, kart, HUD, minimap, podium. Hanya menggambar; logika ada di physics/items/ai.

import { SEG_LEN, ROAD_W, LAPS } from './track.js';
import { ITEMS } from './items.js';

export const W = 1280, H = 720;
const DRAW = 92;                 // segmen yang digambar ke depan
const CAM_H = 1120, CAM_DEPTH = 0.84;
const HORIZON = 318;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// Partikel asap/percikan/confetti yang hidup di sisi render.
const particles = [];
export function spawnParticles(x, y, n, color, spread = 90, up = -60, life = 0.7, size = 7) {
  for (let i = 0; i < n; i++) {
    particles.push({
      x, y, vx: (Math.random() - 0.5) * spread, vy: up * Math.random(),
      life: life * (0.5 + Math.random()), maxLife: life, color, size: size * (0.5 + Math.random()),
    });
  }
}
function stepParticles(ctx, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1) * 0.85;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------- langit & latar ----------
function drawSky(ctx, state, t) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 60);
  g.addColorStop(0, '#2b1055'); g.addColorStop(0.45, '#7b2d8b');
  g.addColorStop(0.75, '#ff6b35'); g.addColorStop(1, '#ffb347');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HORIZON + 60);
  // Matahari senja besar
  const sunX = W * 0.72, sunY = HORIZON - 78;
  const sg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
  sg.addColorStop(0, 'rgba(255,240,180,0.95)'); sg.addColorStop(0.35, 'rgba(255,190,90,0.75)');
  sg.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunX, sunY, 130, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(sunX, sunY, 46, 0, Math.PI * 2); ctx.fill();
  // Awan tipis
  ctx.fillStyle = 'rgba(255,180,200,0.5)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 263 + t * (4 + i)) % (W + 300)) - 150, cy = 42 + i * 30;
    ctx.beginPath(); ctx.ellipse(cx, cy, 95, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 55, cy + 8, 65, 10, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Balon udara & burung
  const bx = 190 + Math.sin(t * 0.11) * 26, by = 92 + Math.sin(t * 0.4) * 7;
  ctx.fillStyle = '#ff3355'; ctx.beginPath(); ctx.ellipse(bx, by, 25, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd91a'; ctx.beginPath(); ctx.ellipse(bx, by, 11, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3b2314'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(bx - 10, by + 26); ctx.lineTo(bx - 6, by + 42);
  ctx.moveTo(bx + 10, by + 26); ctx.lineTo(bx + 6, by + 42); ctx.stroke();
  ctx.fillStyle = '#7c4a21'; ctx.fillRect(bx - 8, by + 42, 16, 11);
  ctx.strokeStyle = 'rgba(40,16,60,0.85)'; ctx.lineWidth = 2.4;
  for (let i = 0; i < 6; i++) {
    const fx = ((i * 197 + t * 26) % (W + 120)) - 60, fy = 70 + (i % 3) * 34 + Math.sin(t * 3 + i) * 4;
    const flap = Math.sin(t * 9 + i * 2) * 5;
    ctx.beginPath(); ctx.moveTo(fx - 11, fy - flap); ctx.quadraticCurveTo(fx, fy + 4, fx + 11, fy - flap); ctx.stroke();
  }
  // Siluet gedung kota + jendela menyala (parallax mengikuti jarak pemain)
  const off = -((state.karts[0].s * 0.012) % 160);
  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = layer ? '#3d1d63' : '#55277f';
    const base = HORIZON + 6, unit = layer ? 118 : 86;
    for (let i = -2; i < W / unit + 2; i++) {
      const seed = Math.abs(Math.sin(i * 37.7 + layer * 91.3)) ;
      const bw = unit * (0.62 + seed * 0.3), bh = (layer ? 74 : 46) + seed * (layer ? 118 : 74);
      const x = i * unit + off * (layer ? 1 : 0.55);
      ctx.fillRect(x, base - bh, bw, bh);
      if (layer) {
        ctx.fillStyle = 'rgba(255,214,120,0.9)';
        for (let wy = 0; wy < Math.floor(bh / 17); wy++) {
          for (let wx = 0; wx < Math.floor(bw / 15); wx++) {
            if (Math.abs(Math.sin(i * 91 + wy * 17 + wx * 29)) > 0.45) ctx.fillRect(x + 6 + wx * 15, base - bh + 8 + wy * 17, 6, 8);
          }
        }
        ctx.fillStyle = '#3d1d63';
      }
    }
  }
  // Bukit taman & danau berkilau di horizon
  ctx.fillStyle = '#1e7a3c';
  ctx.beginPath(); ctx.moveTo(0, HORIZON + 8);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, HORIZON - 8 - Math.abs(Math.sin(x * 0.011 + 2)) * 30);
  ctx.lineTo(W, HORIZON + 8); ctx.closePath(); ctx.fill();
}

// ---------- sprite tepi trek ----------
function drawTree(ctx, x, y, h, palm) {
  const w = h * 0.62;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(x, y, w * 0.42, h * 0.045, 0, 0, Math.PI * 2); ctx.fill();
  if (palm) {
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = Math.max(2, h * 0.045);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + w * 0.1, y - h * 0.55, x + w * 0.22, y - h * 0.92); ctx.stroke();
    const tx = x + w * 0.22, ty = y - h * 0.92;
    ctx.strokeStyle = '#159947'; ctx.lineWidth = Math.max(2, h * 0.035);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.05 + i * 0.15);
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a) * w * 0.42, ty - Math.sin(a) * h * 0.3,
        tx + Math.cos(a) * w * 0.62, ty - Math.sin(a) * h * 0.22 + h * 0.14);
      ctx.stroke();
    }
    ctx.fillStyle = '#6b4423';
    ctx.beginPath(); ctx.arc(tx - w * 0.05, ty + h * 0.03, h * 0.035, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(tx + w * 0.05, ty + h * 0.03, h * 0.035, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#7c4a21';
    ctx.fillRect(x - h * 0.035, y - h * 0.52, h * 0.07, h * 0.52);
    const greens = ['#0f7a33', '#17a047', '#25c05a'];
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = greens[i % 3];
      const a = i * 1.26, r = h * 0.21;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * w * 0.2, y - h * 0.72 + Math.sin(a) * h * 0.13, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#2fd35f';
    ctx.beginPath(); ctx.arc(x, y - h * 0.86, h * 0.2, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSprite(ctx, kind, x, y, scale, t) {
  const h = scale * 520000;
  if (h < 4) return;
  if (kind === 'palm') drawTree(ctx, x, y, h * 1.12, true);
  else if (kind === 'tree') drawTree(ctx, x, y, h, false);
  else if (kind === 'lamp') {
    const lh = h * 0.78;
    ctx.strokeStyle = '#263238'; ctx.lineWidth = Math.max(1.6, h * 0.022);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - lh); ctx.stroke();
    const glow = ctx.createRadialGradient(x, y - lh, 1, x, y - lh, lh * 0.3);
    glow.addColorStop(0, 'rgba(255,230,150,0.95)'); glow.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - lh, lh * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(x, y - lh, Math.max(2, h * 0.035), 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'bush' || kind === 'flower') {
    ctx.fillStyle = '#128a3e';
    ctx.beginPath(); ctx.ellipse(x, y - h * 0.1, h * 0.3, h * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1db954';
    ctx.beginPath(); ctx.ellipse(x - h * 0.13, y - h * 0.17, h * 0.18, h * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    if (kind === 'flower') {
      const cols = ['#ff4fd8', '#ffd91a', '#ff6b35', '#ffffff'];
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = cols[i % 4];
        ctx.beginPath(); ctx.arc(x + Math.sin(i * 2.4) * h * 0.22, y - h * (0.12 + (i % 3) * 0.07), Math.max(1.5, h * 0.028), 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (kind === 'sign-shortcut') {
    const sw = h * 0.72, sh = h * 0.3;
    ctx.fillStyle = '#7c4a21'; ctx.fillRect(x - h * 0.03, y - h * 0.62, h * 0.06, h * 0.62);
    ctx.fillStyle = '#ffb703'; ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = Math.max(2, h * 0.016);
    roundRect(ctx, x - sw / 2, y - h * 0.98, sw, sh, h * 0.04); ctx.fill(); ctx.stroke();
    if (sw > 54) {
      ctx.fillStyle = '#431407'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.round(sh * 0.34)}px system-ui, sans-serif`;
      ctx.fillText('JALAN', x, y - h * 0.98 + sh * 0.3);
      ctx.fillText('PINTAS ➜', x, y - h * 0.98 + sh * 0.72);
    }
  } else if (kind === 'arch') {
    // Gerbang start/finis melintang trek (digambar terpisah dengan lebar jalan)
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// ---------- kart ----------
export function drawKart(ctx, kart, cx, baseY, w, t, opts = {}) {
  const h = w * 0.78;
  ctx.save();
  ctx.translate(cx, baseY);
  if (kart.spin > 0) ctx.rotate((1 - kart.spin) * Math.PI * 2); // berputar tepat sekali
  else if (kart.drifting) ctx.rotate(kart.driftDir * 0.13);
  else ctx.rotate((kart.steerVis || 0) * 0.05);
  const c = kart.colors;
  // Bayangan
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.02, w * 0.52, h * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  // Api knalpot saat boost
  if (kart.boost > 0) {
    for (const sx of [-0.2, 0.2]) {
      const fl = h * (0.34 + Math.random() * 0.22);
      const fg = ctx.createLinearGradient(0, -h * 0.16, 0, -h * 0.16 + fl);
      fg.addColorStop(0, '#fff7ae'); fg.addColorStop(0.4, '#ffb703'); fg.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(w * sx - w * 0.07, -h * 0.16); ctx.lineTo(w * sx, -h * 0.16 + fl); ctx.lineTo(w * sx + w * 0.07, -h * 0.16);
      ctx.closePath(); ctx.fill();
    }
  }
  // Roda belakang besar + roda depan
  for (const [sx, rw, rh, ry] of [[-0.42, 0.2, 0.34, 0], [0.42, 0.2, 0.34, 0], [-0.4, 0.15, 0.24, -0.3], [0.4, 0.15, 0.24, -0.3]]) {
    ctx.fillStyle = '#14181f';
    roundRect(ctx, w * sx - w * rw / 2, -h * (0.02 + rh) + h * ry * 0.4, w * rw, h * rh, w * 0.05); ctx.fill();
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath(); ctx.arc(w * sx, -h * (0.02 + rh / 2) + h * ry * 0.4, w * rw * 0.26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#374151'; ctx.lineWidth = Math.max(1, w * 0.012);
    const a = kart.wheelSpin || 0;
    ctx.beginPath();
    ctx.moveTo(w * sx + Math.cos(a) * w * rw * 0.24, -h * (0.02 + rh / 2) + h * ry * 0.4 + Math.sin(a) * w * rw * 0.24);
    ctx.lineTo(w * sx - Math.cos(a) * w * rw * 0.24, -h * (0.02 + rh / 2) + h * ry * 0.4 - Math.sin(a) * w * rw * 0.24);
    ctx.stroke();
  }
  // Bodi kart
  ctx.fillStyle = c.kart;
  ctx.beginPath();
  ctx.moveTo(-w * 0.4, -h * 0.1); ctx.lineTo(-w * 0.34, -h * 0.42); ctx.lineTo(-w * 0.16, -h * 0.5);
  ctx.lineTo(w * 0.16, -h * 0.5); ctx.lineTo(w * 0.34, -h * 0.42); ctx.lineTo(w * 0.4, -h * 0.1);
  ctx.quadraticCurveTo(0, h * 0.02, -w * 0.4, -h * 0.1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.moveTo(-w * 0.4, -h * 0.22); ctx.lineTo(w * 0.4, -h * 0.22); ctx.lineTo(w * 0.38, -h * 0.12);
  ctx.lineTo(-w * 0.38, -h * 0.12); ctx.closePath(); ctx.fill();
  // Spoiler
  ctx.fillStyle = c.accent;
  roundRect(ctx, -w * 0.44, -h * 0.62, w * 0.88, h * 0.09, w * 0.03); ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(-w * 0.3, -h * 0.54, w * 0.06, h * 0.14);
  ctx.fillRect(w * 0.24, -h * 0.54, w * 0.06, h * 0.14);
  // Punggung pembalap + lengan
  ctx.fillStyle = c.suit;
  roundRect(ctx, -w * 0.145, -h * 0.76, w * 0.29, h * 0.34, w * 0.09); ctx.fill();
  ctx.strokeStyle = c.suit; ctx.lineWidth = w * 0.09; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-w * 0.15, -h * 0.66); ctx.lineTo(-w * 0.3, -h * 0.46); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.15, -h * 0.66); ctx.lineTo(w * 0.3, -h * 0.46); ctx.stroke();
  // Helm
  ctx.fillStyle = c.helm;
  ctx.beginPath(); ctx.arc(0, -h * 0.9, w * 0.155, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.kart;
  ctx.beginPath(); ctx.arc(0, -h * 0.9, w * 0.155, Math.PI * 1.08, Math.PI * 1.92); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.ellipse(-w * 0.055, -h * 0.97, w * 0.045, h * 0.04, -0.6, 0, Math.PI * 2); ctx.fill();
  // Plat nomor
  if (w > 56) {
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, -w * 0.13, -h * 0.34, w * 0.26, h * 0.17, w * 0.03); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(h * 0.15)}px system-ui, sans-serif`;
    ctx.fillText(String(kart.id + 1), 0, -h * 0.255);
  }
  if (kart.boost > 0) {
    for (const sx of [-0.27, 0.27]) {
      const fl = h * (0.3 + Math.random() * 0.2);
      const fg2 = ctx.createLinearGradient(0, -h * 0.1, 0, -h * 0.1 + fl);
      fg2.addColorStop(0, '#fff7ae'); fg2.addColorStop(0.45, '#ffb703'); fg2.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = fg2;
      ctx.beginPath();
      ctx.moveTo(w * sx - w * 0.075, -h * 0.1); ctx.lineTo(w * sx, -h * 0.1 + fl); ctx.lineTo(w * sx + w * 0.075, -h * 0.1);
      ctx.closePath(); ctx.fill();
    }
  }
  // Gelembung perisai
  if (kart.shield > 0) {
    ctx.strokeStyle = 'rgba(90,210,255,0.95)'; ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.fillStyle = 'rgba(90,210,255,0.16)';
    ctx.beginPath(); ctx.arc(0, -h * 0.55, w * 0.58, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-w * 0.3, -h * 0.92, w * 0.1, h * 0.06, -0.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (opts.label && w > 70) {
    ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    const tw = ctx.measureText(kart.name).width + 16;
    ctx.fillStyle = 'rgba(10,8,30,0.72)';
    roundRect(ctx, cx - tw / 2, baseY - h * 1.28 - 22, tw, 22, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
    ctx.fillText(kart.name, cx, baseY - h * 1.28 - 10);
  }
}

// Item box melayang berputar — terbaca jauh sebelum kena.
function drawItemBox(ctx, x, y, size, t) {
  const bob = Math.sin(t * 3.2 + x * 0.01) * size * 0.08;
  const squash = 0.72 + Math.abs(Math.sin(t * 2.6 + x * 0.01)) * 0.28;
  ctx.save(); ctx.translate(x, y - size * 0.62 + bob); ctx.scale(squash, 1);
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 0.95);
  g.addColorStop(0, 'rgba(255,240,160,0.85)'); g.addColorStop(1, 'rgba(255,190,60,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, size * 0.95, 0, Math.PI * 2); ctx.fill();
  const cols = ['#ff3355', '#ffb703', '#22c55e', '#2470ff'];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = cols[i];
    ctx.save(); ctx.rotate(i * Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(size * 0.5, -size * 0.5); ctx.lineTo(size * 0.5, size * 0.5);
    ctx.closePath(); ctx.globalAlpha = 0.92; ctx.fill(); ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, size * 0.05);
  ctx.strokeRect(-size * 0.5, -size * 0.5, size, size);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(size * 0.72)}px system-ui, sans-serif`;
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 4;
  ctx.fillText('?', 0, size * 0.03);
  ctx.restore();
}

function drawBanana(ctx, x, y, size) {
  ctx.save(); ctx.translate(x, y - size * 0.3);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, size * 0.3, size * 0.55, size * 0.14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd91a'; ctx.lineWidth = size * 0.3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, -size * 0.25, size * 0.5, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  ctx.strokeStyle = '#eab308'; ctx.lineWidth = size * 0.12;
  ctx.beginPath(); ctx.arc(0, -size * 0.25, size * 0.5, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
  ctx.restore();
}

function drawRocket(ctx, x, y, size, t) {
  ctx.save(); ctx.translate(x, y - size * 0.55 + Math.sin(t * 18) * size * 0.05);
  const fl = size * (0.7 + Math.random() * 0.4);
  const fg = ctx.createLinearGradient(0, 0, 0, fl);
  fg.addColorStop(0, '#fff7ae'); fg.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = fg;
  ctx.beginPath(); ctx.moveTo(-size * 0.22, size * 0.3); ctx.lineTo(0, size * 0.3 + fl); ctx.lineTo(size * 0.22, size * 0.3);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath(); ctx.ellipse(0, 0, size * 0.34, size * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff3355';
  ctx.beginPath(); ctx.ellipse(0, -size * 0.42, size * 0.24, size * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-size * 0.3, size * 0.05); ctx.lineTo(-size * 0.62, size * 0.48); ctx.lineTo(-size * 0.18, size * 0.42); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(size * 0.3, size * 0.05); ctx.lineTo(size * 0.62, size * 0.48); ctx.lineTo(size * 0.18, size * 0.42); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#35c8ff';
  ctx.beginPath(); ctx.arc(0, -size * 0.08, size * 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------- minimap ----------
// Bentuk loop taman yang digambar tangan (tertutup & terbaca); titik kart mengikuti
// fraksi jaraknya mengelilingi trek, garis putus-putus kuning = jalan pintas.
const MINIMAP_LOOP = [
  [0.18, 0.82], [0.16, 0.45], [0.3, 0.2], [0.55, 0.14], [0.8, 0.22], [0.88, 0.45],
  [0.72, 0.58], [0.86, 0.78], [0.62, 0.9], [0.38, 0.86],
];
function minimapPoint(frac, mx, my, mw, mh) {
  const pts = MINIMAP_LOOP;
  const total = pts.length;
  const pos = (((frac % 1) + 1) % 1) * total;
  const i = Math.floor(pos) % total, f = pos - Math.floor(pos);
  const a = pts[i], b = pts[(i + 1) % total];
  // Haluskan dengan kurva kuadratik lewat titik tengah antar simpul.
  const px = a[0] + (b[0] - a[0]) * f, py = a[1] + (b[1] - a[1]) * f;
  return [mx + px * mw, my + py * mh];
}
function drawMinimap(ctx, state, mx, my, mw, mh) {
  ctx.fillStyle = 'rgba(12,10,36,0.66)';
  roundRect(ctx, mx, my, mw, mh, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.save();
  roundRect(ctx, mx, my, mw, mh, 14); ctx.clip();
  // Danau kecil di tengah peta
  ctx.fillStyle = 'rgba(56,170,230,0.55)';
  ctx.beginPath(); ctx.ellipse(mx + mw * 0.46, my + mh * 0.52, mw * 0.17, mh * 0.15, -0.4, 0, Math.PI * 2); ctx.fill();
  const trace = () => {
    ctx.beginPath();
    for (let i = 0; i <= 90; i++) {
      const [x, y] = minimapPoint(i / 90, mx, my, mw, mh);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };
  ctx.lineJoin = 'round';
  trace(); ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 7; ctx.stroke();
  trace(); ctx.strokeStyle = '#475569'; ctx.lineWidth = 4; ctx.stroke();
  // Jalan pintas (fraksi trek ~0.78-0.88)
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const [x, y] = minimapPoint(0.78 + (i / 12) * 0.1, mx, my, mw, mh);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.setLineDash([4, 3]); ctx.stroke();
  ctx.setLineDash([]);
  const [sx, sy] = minimapPoint(0, mx, my, mw, mh);
  ctx.fillStyle = '#ffd91a'; ctx.fillRect(sx - 4, sy - 4, 8, 8);
  for (let i = state.karts.length - 1; i >= 0; i--) {
    const kart = state.karts[i];
    const frac = (((kart.s % state.track.length) + state.track.length) % state.track.length) / state.track.length;
    const [x, y] = minimapPoint(frac, mx, my, mw, mh);
    ctx.fillStyle = kart.colors.kart;
    ctx.strokeStyle = i === 0 ? '#ffffff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = i === 0 ? 2.4 : 1.2;
    ctx.beginPath(); ctx.arc(x, y, i === 0 ? 6 : 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// ---------- HUD ----------
function hudPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,10,36,0.62)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.4; ctx.stroke();
}
function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawHud(ctx, state, t, ui) {
  const player = state.karts[0];
  ctx.textBaseline = 'middle';
  // Kiri atas: lap + posisi
  hudPanel(ctx, 18, 16, 218, 96);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd91a'; ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(`LAP ${player.lap}/${LAPS}`, 34, 44);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`POS ${player.position}/8`, 34, 84);
  // Tengah atas: timer
  hudPanel(ctx, W / 2 - 86, 16, 172, 52);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(fmtTime(state.time), W / 2, 43);
  // Minimap kanan atas
  drawMinimap(ctx, state, W - 206, 16, 188, 150);
  // Slot item kiri bawah
  hudPanel(ctx, 18, H - 128, 150, 110);
  ctx.textAlign = 'center';
  if (player.item) {
    const it = ITEMS[player.item];
    ctx.font = '54px system-ui, sans-serif';
    ctx.fillText(it.icon, 93, H - 92);
    ctx.fillStyle = it.color; ctx.font = '900 21px system-ui, sans-serif';
    ctx.fillText(it.name, 93, H - 48);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('tekan E', 93, H - 28);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = '900 40px system-ui, sans-serif';
    ctx.fillText('?', 93, H - 86);
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText('ambil item box', 93, H - 44);
  }
  if (player.shield > 0) {
    ctx.fillStyle = '#7dd3fc'; ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText('🫧 PERISAI AKTIF', 93, H - 142);
  }
  // Speedometer kanan bawah
  const kmh = Math.round(player.speed / 6400 * 152);
  hudPanel(ctx, W - 216, H - 128, 198, 110);
  ctx.textAlign = 'right';
  ctx.fillStyle = player.boost > 0 ? '#ffb703' : '#ffffff';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText(String(kmh), W - 112, H - 88);
  ctx.font = '800 19px system-ui, sans-serif'; ctx.fillStyle = '#cbd5e1';
  ctx.fillText('km/jam', W - 34, H - 66);
  // Bar kecepatan
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, W - 198, H - 48, 162, 13, 6); ctx.fill();
  ctx.fillStyle = player.boost > 0 ? '#ff7a1a' : '#22c55e';
  roundRect(ctx, W - 198, H - 48, 162 * clamp(player.speed / 8600, 0, 1), 13, 6); ctx.fill();
  // Meter drift tengah bawah
  if (player.drifting || player.driftCharge > 0 || player.boost > 0) {
    const mw = 330, mx = W / 2 - mw / 2, my = H - 34;
    ctx.fillStyle = 'rgba(12,10,36,0.62)';
    roundRect(ctx, mx - 12, my - 30, mw + 24, 58, 14); ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = player.boost > 0 ? '#ffb703' : '#fff';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(player.boost > 0 ? '🔥 BOOST!' : 'DRIFT… lepas untuk boost!', W / 2, my - 14);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, mx, my + 2, mw, 15, 7); ctx.fill();
    const charge = player.boost > 0 ? 1 : clamp(player.driftCharge / 1.05, 0, 1);
    ctx.fillStyle = charge >= 1 ? '#ff7a1a' : '#35c8ff';
    roundRect(ctx, mx, my + 2, mw * charge, 15, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(mx + mw * 0.52, my, 3, 19);
  }
  // Banner tengah (LAP 2!, JALAN PINTAS, dll)
  if (ui.banner && ui.bannerT > 0) {
    ctx.globalAlpha = clamp(ui.bannerT, 0, 1);
    ctx.textAlign = 'center';
    ctx.font = '900 58px system-ui, sans-serif';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(30,10,60,0.85)';
    ctx.strokeText(ui.banner, W / 2, 168);
    ctx.fillStyle = '#ffd91a'; ctx.fillText(ui.banner, W / 2, 168);
    ctx.globalAlpha = 1;
  }
  if (ui.muted) {
    ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText('🔇 M', W - 226, 36);
  }
}

// Tombol sentuh (hanya bila layar sentuh dipakai).
function drawTouch(ctx, touch) {
  const btn = (x, y, r, label, active) => {
    ctx.fillStyle = active ? 'rgba(255,183,3,0.75)' : 'rgba(12,10,36,0.45)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(r * 0.52)}px system-ui, sans-serif`;
    ctx.fillText(label, x, y);
  };
  btn(74, H - 190, 52, '◀', touch.left);
  btn(196, H - 190, 52, '▶', touch.right);
  btn(W - 74, H - 190, 56, 'GAS', touch.gas);
  btn(W - 196, H - 190, 48, 'REM', touch.brake);
  btn(W - 74, H - 330, 48, 'DRIFT', touch.drift);
  btn(W - 196, H - 330, 48, 'ITEM', touch.item);
}

// ---------- jalan pseudo-3D ----------
export function renderRace(ctx, state, t, dt, ui) {
  const player = state.karts[0];
  drawSky(ctx, state, t);
  ctx.fillStyle = '#1c8f3d'; ctx.fillRect(0, HORIZON + 6, W, H - HORIZON);
  const track = state.track, n = track.segments.length;
  const camS = player.s - 1150;
  const baseIdx = Math.floor((((camS % track.length) + track.length) % track.length) / SEG_LEN) % n;
  const percent = (((camS % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
  const playerSeg = track.segments[Math.floor((((player.s % track.length) + track.length) % track.length) / SEG_LEN) % n];
  const camY = CAM_H + playerSeg.y * 16;
  const camX = player.x * ROAD_W + (ui.camOffsetX || 0);

  const proj = [];
  let x = 0, dx = -(track.segments[baseIdx].curve * percent);
  let maxY = H;
  const drawables = [];
  for (let i = 0; i < DRAW; i++) {
    const seg = track.segments[(baseIdx + i) % n];
    const z1 = Math.max(60, i * SEG_LEN - percent * SEG_LEN);
    const z2 = z1 + SEG_LEN;
    const scale1 = CAM_DEPTH / z1, scale2 = CAM_DEPTH / z2;
    const x1 = W / 2 + scale1 * (x - camX) * W / 2;
    const y1 = HORIZON + 40 - scale1 * (seg.y * 16 - camY) * H / 2;
    const w1 = scale1 * ROAD_W * W / 2;
    const xNext = x + dx;
    const segNext = track.segments[(baseIdx + i + 1) % n];
    const x2 = W / 2 + scale2 * (xNext - camX) * W / 2;
    const y2 = HORIZON + 40 - scale2 * (segNext.y * 16 - camY) * H / 2;
    const w2 = scale2 * ROAD_W * W / 2;
    proj.push({ seg, x: x1, y: y1, w: w1, scale: scale1, z: z1 });
    x = xNext; dx += seg.curve;
    if (y1 <= maxY && y2 < y1) {
      const alt = Math.floor(seg.index / 6) % 2 === 0;
      // Rumput taman bergaris
      ctx.fillStyle = alt ? '#21a145' : '#1e9640';
      ctx.fillRect(0, y2, W, y1 - y2 + 1);
      // Danau berkilau di sisi kiri sebagian trek
      if (seg.index > 88 && seg.index < 192) {
        ctx.fillStyle = alt ? '#1e9bd7' : '#25aee8';
        ctx.fillRect(0, y2, Math.max(0, x1 - w1 * 1.7), y1 - y2 + 1);
      }
      const poly = (ax1, ax2, bx2, bx1, color) => {
        ctx.fillStyle = color; ctx.beginPath();
        ctx.moveTo(ax1, y1); ctx.lineTo(ax2, y1); ctx.lineTo(bx2, y2); ctx.lineTo(bx1, y2);
        ctx.closePath(); ctx.fill();
      };
      // Tepi merah-putih jelas
      poly(x1 - w1 * 1.14, x1 + w1 * 1.14, x2 + w2 * 1.14, x2 - w2 * 1.14, alt ? '#f8fafc' : '#e11d48');
      // Aspal
      poly(x1 - w1, x1 + w1, x2 + w2, x2 - w2, alt ? '#4b5563' : '#454e5c');
      // Lajur jalan pintas berbatu di kanan
      if (seg.shortcut) {
        poly(x1 + w1 * 1.06, x1 + w1 * 1.92, x2 + w2 * 1.92, x2 + w2 * 1.06, alt ? '#a8a29e' : '#96908a');
        poly(x1 + w1 * 1.44, x1 + w1 * 1.52, x2 + w2 * 1.52, x2 + w2 * 1.44, '#fbbf24');
      }
      // Garis lajur
      if (alt) {
        for (const lx of [-0.34, 0.34]) {
          poly(x1 + w1 * lx - w1 * 0.018, x1 + w1 * lx + w1 * 0.018,
               x2 + w2 * lx + w2 * 0.018, x2 + w2 * lx - w2 * 0.018, 'rgba(255,255,255,0.9)');
        }
      }
      // Garis start/finis kotak-kotak
      if (seg.index === 0 || seg.index === 1) {
        const cols = 10;
        for (let cIdx = 0; cIdx < cols; cIdx++) {
          const a = -1 + cIdx * 0.2, b = a + 0.2;
          poly(x1 + w1 * a, x1 + w1 * b, x2 + w2 * b, x2 + w2 * a,
               (cIdx + seg.index) % 2 ? '#111827' : '#f8fafc');
        }
      }
      maxY = y2;
    }
    for (const spr of seg.sprites) {
      if (spr.kind === 'arch') continue;
      drawables.push({
        z: z1, kind: 'sprite', spr,
        x: x1 + spr.x * w1, y: y1, scale: scale1,
      });
    }
    if (seg.index === 2) drawables.push({ z: z1, kind: 'arch', x: x1, y: y1, w: w1, scale: scale1 });
  }

  // Entitas: kart lain, item box, pisang, roket — diproyeksikan dari jaraknya.
  const place = (s, ex) => {
    const dz = s - camS;
    if (dz < 160 || dz > DRAW * SEG_LEN) return null;
    const i = clamp(Math.floor(dz / SEG_LEN), 0, proj.length - 1);
    const p = proj[i];
    const scale = CAM_DEPTH / dz;
    // Interpolasi posisi jalan antar segmen agar mulus.
    const p2 = proj[Math.min(i + 1, proj.length - 1)];
    const f = clamp((dz - i * SEG_LEN) / SEG_LEN, 0, 1);
    return {
      x: lerp(p.x, p2.x, f) + ex * lerp(p.w, p2.w, f),
      y: lerp(p.y, p2.y, f), scale, z: dz,
    };
  };
  for (const box of track.itemBoxes) {
    if (box.taken > 0) continue;
    // Box muncul di setiap lap: cari kemunculan terdekat di depan kamera.
    let s = box.s + Math.floor(Math.max(0, camS) / track.length) * track.length;
    if (s < camS - 400) s += track.length;
    const at = place(s, box.x);
    if (at) drawables.push({ ...at, kind: 'box' });
  }
  for (const b of state.bananas) {
    const at = place(b.s, b.x);
    if (at) drawables.push({ ...at, kind: 'banana' });
  }
  for (const r of state.rockets) {
    const at = place(r.s, r.x);
    if (at) drawables.push({ ...at, kind: 'rocket' });
  }
  for (let i = 1; i < state.karts.length; i++) {
    const kart = state.karts[i];
    const at = place(kart.s, kart.x);
    if (at) drawables.push({ ...at, kind: 'kart', kart });
  }

  drawables.sort((a, b) => b.z - a.z);
  for (const d of drawables) {
    if (d.kind === 'sprite') drawSprite(ctx, d.spr.kind, d.x, d.y, d.scale, t);
    else if (d.kind === 'arch') {
      const ah = d.scale * 760000, aw = d.w * 1.22;
      if (ah > 24) {
        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(d.x - aw - ah * 0.05, d.y - ah, ah * 0.1, ah);
        ctx.fillRect(d.x + aw - ah * 0.05, d.y - ah, ah * 0.1, ah);
        ctx.fillStyle = '#ff2e2e';
        roundRect(ctx, d.x - aw - ah * 0.08, d.y - ah * 1.14, aw * 2 + ah * 0.16, ah * 0.24, ah * 0.05); ctx.fill();
        if (aw > 90) {
          ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = `900 ${Math.round(ah * 0.16)}px system-ui, sans-serif`;
          ctx.fillText('🏁 TURBO TAMAN 🏁', d.x, d.y - ah * 1.02);
        }
      }
    }
    else if (d.kind === 'box') drawItemBox(ctx, d.x, d.y, clamp(d.scale * 215000, 8, 94), t);
    else if (d.kind === 'banana') drawBanana(ctx, d.x, d.y, clamp(d.scale * 190000, 6, 80));
    else if (d.kind === 'rocket') drawRocket(ctx, d.x, d.y, clamp(d.scale * 260000, 8, 110), t);
    else if (d.kind === 'kart') {
      const kw = clamp(d.scale * 365000, 10, 300);
      drawKart(ctx, d.kart, d.x, d.y, kw, t, { label: d.z < 9000 });
      if (d.kart.drifting && d.z < 7000) spawnParticles(d.x, d.y - 6, 1, 'rgba(240,240,240,0.8)', 60, -30, 0.5, 8);
    }
  }

  // Garis kecepatan saat boost
  if (player.boost > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + t * 2;
      const r1 = 300 + ((t * 900 + i * 137) % 260);
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1 * 0.62);
      ctx.lineTo(W / 2 + Math.cos(a) * (r1 + 74), H / 2 + Math.sin(a) * (r1 + 74) * 0.62);
      ctx.stroke();
    }
  }

  // Kart pemain besar di bawah tengah
  const px = W / 2 + player.steerVis * 46 + (player.drifting ? player.driftDir * 26 : 0) - (ui.camOffsetX || 0) / ROAD_W * 430;
  const py = H - 80 + Math.sin(t * 22) * (player.speed > 300 ? 2.2 : 0);
  if (player.drifting) {
    spawnParticles(px - 120, py - 8, 2, 'rgba(245,245,245,0.9)', 130, -46, 0.65, 13);
    spawnParticles(px + 120, py - 8, 2, 'rgba(245,245,245,0.9)', 130, -46, 0.65, 13);
    if (player.driftCharge >= 0.55) {
      spawnParticles(px - 120, py - 14, 1, player.driftCharge >= 1.05 ? '#ff7a1a' : '#35c8ff', 90, -70, 0.4, 9);
      spawnParticles(px + 120, py - 14, 1, player.driftCharge >= 1.05 ? '#ff7a1a' : '#35c8ff', 90, -70, 0.4, 9);
    }
  }
  if (player.offroad && player.speed > 1500) spawnParticles(px, py - 4, 2, '#7ac74f', 180, -90, 0.5, 8);
  if (!ui.hidePlayer) drawKart(ctx, player, px, py, 302, t);
  stepParticles(ctx, dt);

  if (!ui.hideHud) drawHud(ctx, state, t, ui);
  if (ui.touch && !ui.hideHud) drawTouch(ctx, ui.touch);

  // Lampu start + hitung mundur
  if (state.phase === 'countdown') {
    const remain = Math.ceil(state.countdown);
    const ly = ui.compactTitle ? 150 : 0;
    ctx.fillStyle = 'rgba(12,10,36,0.78)';
    roundRect(ctx, W / 2 - 128, 108 + ly, 256, 104, 20); ctx.fill();
    for (let i = 0; i < 3; i++) {
      const on = remain <= 3 - i;
      ctx.fillStyle = on ? '#ff2e2e' : '#3f3f46';
      ctx.beginPath(); ctx.arc(W / 2 - 72 + i * 72, 148 + ly, 27, 0, Math.PI * 2); ctx.fill();
      if (on) {
        ctx.fillStyle = 'rgba(255,80,80,0.35)';
        ctx.beginPath(); ctx.arc(W / 2 - 72 + i * 72, 148 + ly, 40, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.fillText(remain > 0 ? String(remain) : 'GO!', W / 2, 192 + ly);
  }
  if (ui.goFlash > 0) {
    ctx.globalAlpha = clamp(ui.goFlash, 0, 1);
    ctx.textAlign = 'center'; ctx.font = '900 92px system-ui, sans-serif';
    ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(20,60,20,0.9)';
    ctx.strokeText('GO! 🏁', W / 2, 210);
    ctx.fillStyle = '#4ade80'; ctx.fillText('GO! 🏁', W / 2, 210);
    ctx.globalAlpha = 1;
  }
}

// ---------- layar judul ----------
export function renderTitle(ctx, state, t, dt, ui) {
  renderRace(ctx, state, t, dt, { ...ui, banner: null, bannerT: 0 });
  ctx.fillStyle = 'rgba(24,8,52,0.34)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 104px system-ui, sans-serif';
  ctx.lineWidth = 16; ctx.strokeStyle = '#2b1055';
  ctx.strokeText('TURBO TAMAN', W / 2, 128);
  const g = ctx.createLinearGradient(0, 70, 0, 185);
  g.addColorStop(0, '#ffe45e'); g.addColorStop(0.55, '#ffb703'); g.addColorStop(1, '#ff6b35');
  ctx.fillStyle = g; ctx.fillText('TURBO TAMAN', W / 2, 128);
  ctx.font = '800 27px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 8;
  ctx.fillText('🏎️ Balapan kart 8 pembalap • 3 lap • taman kota tropis senja 🌴', W / 2, 198);
  ctx.shadowBlur = 0;
  if (ui.compactTitle) return; // cover grid: judul + lampu start + grid kart tetap terlihat
  // Kotak cara main
  ctx.fillStyle = 'rgba(12,10,36,0.78)';
  roundRect(ctx, W / 2 - 400, 238, 800, 172, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,90,0.75)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#f8fafc'; ctx.font = '700 23px system-ui, sans-serif';
  const lines = [
    '⬆ / W gas    ⬇ / S rem    ⬅➡ / A D belok',
    'SHIFT / SPASI drift → lepas untuk mini-boost 🔥',
    'E pakai item: 🚀 boost • 🍌 pisang • 🎯 roket • 🫧 perisai',
    'Ambil item box ?, potong lewat JALAN PINTAS, finis pertama!',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 272 + i * 38));
  if (Math.sin(t * 4) > -0.25) {
    ctx.font = '900 36px system-ui, sans-serif'; ctx.fillStyle = '#4ade80';
    ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(10,40,20,0.9)';
    ctx.strokeText('▶  ENTER / KLIK UNTUK BALAPAN  ◀', W / 2, 462);
    ctx.fillText('▶  ENTER / KLIK UNTUK BALAPAN  ◀', W / 2, 462);
  }
}

// ---------- podium finis ----------
export function renderFinish(ctx, state, t, dt, ui) {
  renderRace(ctx, state, t, dt, { ...ui, banner: null, bannerT: 0, hidePlayer: true, hideHud: true });
  ctx.fillStyle = 'rgba(24,8,52,0.55)'; ctx.fillRect(0, 0, W, H);
  // Confetti
  if (Math.random() < 0.7) {
    spawnParticles(Math.random() * W, -10, 3, ['#ff3355', '#ffd91a', '#22c55e', '#35c8ff', '#ff4fd8'][Math.floor(Math.random() * 5)], 60, 30, 2.2, 7);
  }
  stepParticles(ctx, dt);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.lineWidth = 13; ctx.strokeStyle = '#2b1055';
  ctx.strokeText('🏁 FINISH! 🏁', W / 2, 84);
  ctx.fillStyle = '#ffd91a'; ctx.fillText('🏁 FINISH! 🏁', W / 2, 84);

  const order = state.results.length ? state.results : state.karts.map((k) => k.id);
  const podium = [order[1], order[0], order[2]]; // 2 - 1 - 3
  const heights = [118, 168, 88], medals = ['🥈', '🥇', '🥉'];
  const baseY = 560;
  podium.forEach((kartId, i) => {
    if (kartId === undefined) return;
    const kart = state.karts[kartId];
    const cx = 300 + i * 240, top = baseY - heights[i];
    ctx.fillStyle = ['#94a3b8', '#f59e0b', '#b45309'][i];
    roundRect(ctx, cx - 104, top, 208, heights[i], 10); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(cx - 104, top, 208, 14);
    ctx.fillStyle = '#1e293b'; ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillText(String([2, 1, 3][i]), cx, top + heights[i] / 2 + 8);
    drawKart(ctx, kart, cx, top - 6, i === 1 ? 218 : 188, t);
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20,8,50,0.9)';
    const label = `${medals[i]} ${kart.name}`;
    ctx.strokeText(label, cx, top - 196);
    ctx.fillStyle = '#ffffff'; ctx.fillText(label, cx, top - 196);
  });

  // Tabel hasil 8 posisi
  const tx = 900, ty = 168;
  ctx.fillStyle = 'rgba(12,10,36,0.85)';
  roundRect(ctx, tx, ty, 330, 392, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,90,0.8)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffd91a'; ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText('HASIL BALAPAN', tx + 165, ty + 34);
  order.forEach((kartId, i) => {
    const kart = state.karts[kartId];
    const y = ty + 78 + i * 39;
    if (kartId === 0) {
      ctx.fillStyle = 'rgba(255,183,3,0.32)';
      roundRect(ctx, tx + 12, y - 17, 306, 34, 9); ctx.fill();
    }
    ctx.fillStyle = kart.colors.kart;
    ctx.beginPath(); ctx.arc(tx + 42, y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff'; ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${kart.name}`, tx + 66, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#cbd5e1'; ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText(i === 0 ? fmtTime(kart.finishTime) : `+${(kart.finishTime - state.karts[order[0]].finishTime).toFixed(1)}d`, tx + 312, y);
    ctx.textAlign = 'center';
  });
  const playerPlace = order.indexOf(0) + 1;
  ctx.font = '900 31px system-ui, sans-serif';
  ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(20,8,50,0.9)';
  const msg = playerPlace === 1 ? '🏆 KAMU JUARA TAMAN!' : `Kamu finis posisi ${playerPlace} dari 8`;
  ctx.strokeText(msg, 540, 624);
  ctx.fillStyle = playerPlace === 1 ? '#4ade80' : '#ffffff';
  ctx.fillText(msg, 540, 624);
  if (Math.sin(t * 4) > -0.25) {
    ctx.font = '900 27px system-ui, sans-serif'; ctx.fillStyle = '#ffd91a';
    ctx.fillText('ENTER / KLIK — BALAP LAGI', 540, 668);
  }
}
