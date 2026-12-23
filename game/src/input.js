// input.js — keyboard + tombol sentuh layar. Menghasilkan input yang sama untuk fisika.

export function createInput(canvas) {
  const keys = {};
  const touch = { left: false, right: false, gas: false, brake: false, drift: false, item: false };
  const pressed = { start: false, pause: false, mute: false, restart: false, item: false };

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!e.repeat) {
      if (k === 'enter') pressed.start = true;
      if (k === 'p') pressed.pause = true;
      if (k === 'm') pressed.mute = true;
      if (k === 'r') pressed.restart = true;
      if (k === 'e' || k === 'control') pressed.item = true;
    }
    keys[k] = true;
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

  // Zona sentuh: kiri bawah belok, kanan bawah gas/rem, kanan atas drift/item.
  function zone(x, y, w, h) {
    if (y > h * 0.55 && x < w * 0.16) return 'left';
    if (y > h * 0.55 && x < w * 0.32) return 'right';
    if (y > h * 0.55 && x > w * 0.84) return 'gas';
    if (y > h * 0.55 && x > w * 0.68) return 'brake';
    if (y <= h * 0.55 && x > w * 0.84) return 'drift';
    if (y <= h * 0.55 && x > w * 0.68) return 'item';
    return null;
  }
  function syncTouch(e) {
    for (const k in touch) touch[k] = false;
    const rect = canvas.getBoundingClientRect();
    for (const t of e.touches) {
      const z = zone(t.clientX - rect.left, t.clientY - rect.top, rect.width, rect.height);
      if (z) touch[z] = true;
    }
    if (e.touches.length) pressed.start = true;
  }
  canvas.addEventListener('touchstart', (e) => { e.preventDefault(); syncTouch(e); }, { passive: false });
  canvas.addEventListener('touchmove', (e) => { e.preventDefault(); syncTouch(e); }, { passive: false });
  canvas.addEventListener('touchend', (e) => { e.preventDefault(); syncTouch(e); }, { passive: false });
  canvas.addEventListener('mousedown', () => { pressed.start = true; });

  return {
    // Baca input pemain frame ini (item bersifat sekali tekan).
    read() {
      const steer = ((keys['arrowright'] || keys['d'] || touch.right) ? 1 : 0)
                  - ((keys['arrowleft'] || keys['a'] || touch.left) ? 1 : 0);
      const input = {
        gas: !!(keys['arrowup'] || keys['w'] || touch.gas),
        brake: !!(keys['arrowdown'] || keys['s'] || touch.brake),
        steer,
        drift: !!(keys['shift'] || keys[' '] || touch.drift),
        useItem: pressed.item || touch.item,
      };
      pressed.item = false;
      return input;
    },
    // Ambil event sekali-tekan (start/pause/mute/restart) lalu bersihkan.
    takePressed() {
      const out = { ...pressed };
      pressed.start = pressed.pause = pressed.mute = pressed.restart = false;
      return out;
    },
    touch,
    anyTouch: () => Object.values(touch).some(Boolean),
  };
}
