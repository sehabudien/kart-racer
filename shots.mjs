// shots.mjs — ambil 4 screenshot 1280x720 dari render asli Chrome headless.
// Jalankan: node shots.mjs   (butuh Chrome/Chromium + python3-PIL untuk JPEG)

import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
const chrome = [
  `${process.env.HOME}/.cache/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome`,
  'google-chrome', 'chromium', 'chromium-browser',
]
  .find((c) => c.startsWith('/') ? existsSync(c) : spawnSync('which', [c]).status === 0);
if (!chrome) { console.error('Chrome/Chromium tidak ditemukan'); process.exit(1); }

const port = 8931;
const server = spawn('node', [join(here, 'serve.ts'), '--port', String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 900));
try {
  for (const shot of shots) {
    const png = `/tmp/kart-${shot.name}.png`;
    const url = `http://localhost:${port}/${shot.query}`;
    const res = spawnSync(chrome, [
      '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
      '--window-size=1280,720', '--virtual-time-budget=3500',
      `--screenshot=${png}`, url,
    ], { encoding: 'utf8', timeout: 60000 });
    if (!existsSync(png)) { console.error(shot.name, 'gagal:', res.stderr?.slice(-400)); process.exitCode = 1; continue; }
    const out = join(here, 'screenshots', shot.name);
    const conv = spawnSync('python3', ['-c',
      'import sys; from PIL import Image; im=Image.open(sys.argv[1]).convert("RGB"); im=im.resize((1280,720)); im.save(sys.argv[2],"JPEG",quality=84)',
      png, out], { encoding: 'utf8' });
    if (conv.status !== 0) { console.error(shot.name, 'konversi gagal', conv.stderr); process.exitCode = 1; continue; }
    console.log(shot.name, statSync(out).size, 'bytes');
  }
} finally {
  server.kill();
}
