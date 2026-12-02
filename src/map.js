// Žemėlapiai: mažas kampe (su tavo vieta ir kryptimi) ir didelis (M) – naršymui ir persikėlimui.
// Plytelės – OpenStreetMap (nemokamos, be rakto); piešiama į drobę tik pasikeitus vaizdui.
import { CIRC, mercToLonLat } from './geo.js';
import { t } from './i18n.js';

const TILE = (typeof window !== 'undefined' && window.PASAULIS_SOURCES && window.PASAULIS_SOURCES.map) || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const $ = (id) => document.getElementById(id);

class Tiles {
  constructor() { this.c = new Map(); this.onload = null; }
  get(z, x, y) {
    const n = 2 ** z; x = ((x % n) + n) % n;
    if (y < 0 || y >= n) return null;
    const k = z + '/' + x + '/' + y;
    let e = this.c.get(k);
    if (e) { this.c.delete(k); this.c.set(k, e); return e.ok ? e.img : null; }
    if (this.c.size > 400) this.c.delete(this.c.keys().next().value);
    const img = new Image();
    e = { img, ok: false };
    img.onload = () => { e.ok = true; this.onload && this.onload(); };
    img.src = TILE.replace('{z}', z).replace('{x}', x).replace('{y}', y);
    this.c.set(k, e);
    return null;
  }
  /** Jei plytelės dar nėra – bandome stambesnę (protėvio dalį). */
  best(z, x, y) {
    for (let d = 0; d <= 4 && z - d >= 0; d++) {
      const img = d === 0 ? this.get(z, x, y) : this.peek(z - d, x >> d, y >> d);
      if (img) return { img, d, sx: (((x % 2 ** d) + 2 ** d) % 2 ** d) * 256 / 2 ** d, sy: (y % 2 ** d) * 256 / 2 ** d, s: 256 / 2 ** d };
    }
    return null;
  }
  peek(z, x, y) { const n = 2 ** z; x = ((x % n) + n) % n; const e = this.c.get(z + '/' + x + '/' + y); return e && e.ok ? e.img : null; }
}

/** Piešia žemėlapį: centras (mx, my) Mercator metrais, zoom – trupmeninis priartinimas. */
function draw(ctx, w, h, mx, my, zoom, tiles) {
  const z = Math.max(0, Math.min(19, Math.floor(zoom)));
  const tp = 256 * 2 ** (zoom - z), S = CIRC / 2 ** z;
  const fx = (mx + CIRC / 2) / S, fy = (CIRC / 2 - my) / S;
  ctx.fillStyle = '#dfe6dc'; ctx.fillRect(0, 0, w, h);
  const x0 = Math.floor(fx - w / 2 / tp), x1 = Math.floor(fx + w / 2 / tp);
  const y0 = Math.floor(fy - h / 2 / tp), y1 = Math.floor(fy + h / 2 / tp);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const px = w / 2 + (tx - fx) * tp, py = h / 2 + (ty - fy) * tp;
    const b = tiles.best(z, tx, ty);
    if (b) ctx.drawImage(b.img, b.sx, b.sy, b.s, b.s, Math.floor(px), Math.floor(py), Math.ceil(tp) + 1, Math.ceil(tp) + 1);
  }
}
const pxPerM = (zoom) => (256 * 2 ** zoom) / CIRC;

function arrow(ctx, x, y, ang, size, col) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size * 0.7, size * 0.75); ctx.lineTo(0, size * 0.35); ctx.lineTo(-size * 0.7, size * 0.75); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.restore();
}

function fit(canvas) {
  const r = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return [ctx, r.width, r.height];
}

export class Maps {
  /** opts: { show (mini rodyti), onTravel(lat, lon), onToggle(open) } */
  constructor(opts) {
    this.o = opts;
    this.tiles = new Tiles();
    this.dirty = true;
    this.tiles.onload = () => { this.dirty = true; this.bigDirty = true; };
    this.mini = $('minimap'); this.big = $('bigmap'); this.canvas = $('bigmap-canvas');
    this.last = null;
    this.open = false; this.bz = 14; this.bx = 0; this.by = 0; this.pin = null; this.me = null;
    this.setMini(opts.show);
    this.bindBig();
  }

  setMini(on) { this.o.show = on; this.mini.style.display = on ? '' : 'none'; this.dirty = true; }

  /** Kas kadrą: mažas žemėlapis (perpiešiamas tik pajudėjus). */
  update(mx, my, heading, zoom) {
    this.me = { mx, my, heading };
    if (this.open) { if (this.bigDirty) this.drawBig(); }
    if (!this.o.show) return;
    const L = this.last;
    const moved = !L || Math.abs(L.mx - mx) * pxPerM(zoom) > 0.7 || Math.abs(L.my - my) * pxPerM(zoom) > 0.7 || Math.abs(L.h - heading) > 0.03 || Math.abs(L.z - zoom) > 0.05;
    if (!moved && !this.dirty) return;
    this.last = { mx, my, h: heading, z: zoom }; this.dirty = false;
    const [ctx, w, h] = fit(this.mini);
    draw(ctx, w, h, mx, my, zoom, this.tiles);
    arrow(ctx, w / 2, h / 2, heading, 9, '#e8452c');
  }

  // ---------- Didelis žemėlapis ----------
  toggle() { if (this.open) this.close(); else this.show(); }
  show() {
    if (!this.me) return;
    this.open = true; this.big.classList.add('on');
    this.bx = this.me.mx; this.by = this.me.my; this.pin = null;
    this.bz = this.last ? Math.min(16, this.last.z + 1) : 14;
    this.renderPin(); this.bigDirty = true; this.drawBig();
    this.o.onToggle && this.o.onToggle(true);
  }
  close() { this.open = false; this.big.classList.remove('on'); this.o.onToggle && this.o.onToggle(false); }

  zoomAt(dz, sx, sy) {
    const [, w, h] = [null, this.canvas.clientWidth, this.canvas.clientHeight];
    const nz = Math.max(2, Math.min(19, this.bz + dz));
    // Taškas po pele lieka vietoje
    const k0 = pxPerM(this.bz), k1 = pxPerM(nz);
    const ox = sx - w / 2, oy = sy - h / 2;
    this.bx += ox / k0 - ox / k1; this.by -= oy / k0 - oy / k1;
    this.bz = nz; this.bigDirty = true;
  }

  screenToMerc(sx, sy) {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, k = pxPerM(this.bz);
    return [this.bx + (sx - w / 2) / k, this.by - (sy - h / 2) / k];
  }

  /** Pultelis didžiajame žemėlapyje: kairė lazdelė – stumdyti, RT/LT – artinti, A – keliauti į centrą. */
  pad(input, dt) {
    if (!this.open || !input.pad) return;
    const k = pxPerM(this.bz), sp = 600 * dt / k;
    const ax = input.ax(0), ay = input.ax(1);
    if (ax || ay) { this.bx += ax * sp; this.by -= ay * sp; this.bigDirty = true; }
    const zz = input.btn(7) - input.btn(6);
    if (zz) this.zoomAt(zz * dt * 2.5, this.canvas.clientWidth / 2, this.canvas.clientHeight / 2);
    if (input.padHit(0)) { this.pin = [this.bx, this.by]; this.travel(); }
    if (input.padHit(1)) this.close();
  }

  travel() {
    if (!this.pin) return;
    const [lon, lat] = mercToLonLat(this.pin[0], this.pin[1]);
    this.close();
    this.o.onTravel(lat, lon);
  }

  renderPin() {
    const p = $('bigmap-pin');
    if (!this.pin) { p.classList.remove('on'); return; }
    const [lon, lat] = mercToLonLat(this.pin[0], this.pin[1]);
    $('bigmap-coords').textContent = Math.abs(lat).toFixed(4) + '° ' + t(lat >= 0 ? 'N' : 'S') + ', ' + Math.abs(lon).toFixed(4) + '° ' + t(lon >= 0 ? 'E' : 'W');
    p.classList.add('on');
  }

  drawBig() {
    this.bigDirty = false;
    const [ctx, w, h] = fit(this.canvas);
    draw(ctx, w, h, this.bx, this.by, this.bz, this.tiles);
    const k = pxPerM(this.bz);
    const sx = (m) => w / 2 + (m[0] - this.bx) * k, sy = (m) => h / 2 - (m[1] - this.by) * k;
    // Centro kryželis (pulteliui)
    ctx.strokeStyle = 'rgba(20,30,40,.45)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(w / 2 - 8, h / 2); ctx.lineTo(w / 2 + 8, h / 2); ctx.moveTo(w / 2, h / 2 - 8); ctx.lineTo(w / 2, h / 2 + 8); ctx.stroke();
    if (this.me) arrow(ctx, sx([this.me.mx, this.me.my]), sy([this.me.mx, this.me.my]), this.me.heading, 11, '#e8452c');
    if (this.pin) {
      const x = sx(this.pin), y = sy(this.pin);
      ctx.fillStyle = '#ffb547'; ctx.strokeStyle = '#1b1305'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y - 18, 9, Math.PI * 0.85, Math.PI * 0.15, false); ctx.lineTo(x, y); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y - 18, 3.2, 0, 6.3); ctx.fillStyle = '#1b1305'; ctx.fill();
    }
  }

  bindBig() {
    const c = this.canvas;
    let down = null, moved = false;
    c.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY, this.bx, this.by]; moved = false; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - down[0], dy = e.clientY - down[1];
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      const k = pxPerM(this.bz);
      this.bx = down[2] - dx / k; this.by = down[3] + dy / k; this.bigDirty = true;
    });
    c.addEventListener('pointerup', (e) => {
      if (down && !moved) {
        const r = c.getBoundingClientRect();
        this.pin = this.screenToMerc(e.clientX - r.left, e.clientY - r.top);
        this.renderPin(); this.bigDirty = true;
      }
      down = null;
    });
    c.addEventListener('dblclick', (e) => {
      const r = c.getBoundingClientRect();
      this.pin = this.screenToMerc(e.clientX - r.left, e.clientY - r.top);
      this.travel();
    });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = c.getBoundingClientRect();
      this.zoomAt(-Math.sign(e.deltaY) * 0.5, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    $('bigmap-in').onclick = () => this.zoomAt(1, c.clientWidth / 2, c.clientHeight / 2);
    $('bigmap-out').onclick = () => this.zoomAt(-1, c.clientWidth / 2, c.clientHeight / 2);
    $('bigmap-me').onclick = () => { if (this.me) { this.bx = this.me.mx; this.by = this.me.my; this.bigDirty = true; } };
    $('bigmap-close').onclick = () => this.close();
    $('bigmap-go').onclick = () => this.travel();
    addEventListener('resize', () => { this.dirty = true; this.bigDirty = true; });
  }
}
