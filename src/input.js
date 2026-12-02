// Klaviatūra ir pelė.
export class Input {
  constructor(el) {
    this.keys = new Set(); this.hits = new Set();
    this.mx = 0; this.my = 0; this.wheel = 0; this.drag = false;
    // Virtualus pultelis (jutiklinio ekrano mygtukai ir vairalazdė)
    this.virt = { axes: [0, 0, 0, 0], buttons: new Array(17).fill(0) };
    this.virtPrev = new Array(17).fill(0);
    this.virtTaps = new Set();   // greiti bakstelėjimai (paspausta ir atleista tarp dviejų kadrų)
    const typing = (e) => e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA');
    addEventListener('keydown', (e) => {
      if (typing(e)) return;
      if (!this.keys.has(e.code)) this.hits.add(e.code);
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    el.addEventListener('mousedown', (e) => { if (e.button === 0 || e.button === 2) this.drag = true; });
    addEventListener('mouseup', () => { this.drag = false; });
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === el || this.drag) { this.mx += e.movementX; this.my += e.movementY; }
    });
    el.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  /** Kartą per kadrą: nuskaito pultelį (Xbox ir kt. „standard“ išdėstymas). */
  poll(dt) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let p = null;
    for (const g of pads) if (g && g.connected) { p = g; break; }
    if (p && !this.pad && this.onPad) this.onPad(p.id);
    this.pad = p;
    this.padHits = new Set();
    this.virt.buttons.forEach((v, i) => { if (v > 0.5 && !(this.virtPrev[i] > 0.5)) this.padHits.add(i); this.virtPrev[i] = v; });
    for (const i of this.virtTaps) this.padHits.add(i);
    this.virtTaps.clear();
    if (!p) return;
    const b = p.buttons.map((x) => x.value);
    b.forEach((v, i) => { if (v > 0.5 && !((this.padPrev || [])[i] > 0.5)) this.padHits.add(i); });
    this.padPrev = b;
    this.mx += this.padAx(2) * 900 * dt;   // dešinė lazdelė – kamera
    this.my += this.padAx(3) * 600 * dt;
  }
  /** Lazdelės ašis su „negyvąja zona“: 0 – kairė X, 1 – kairė Y, 2 – dešinė X, 3 – dešinė Y. */
  padAx(i) {
    if (!this.pad) return 0;
    const v = this.pad.axes[i] || 0, dz = 0.14;
    return Math.abs(v) < dz ? 0 : (v - Math.sign(v) * dz) / (1 - dz);
  }
  ax(i) { return Math.max(-1, Math.min(1, this.padAx(i) + (this.virt.axes[i] || 0))); }
  /** Mygtuko reikšmė 0..1 (gaidukai – tolygiai). 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 View, 9 Menu, 12–15 kryžmė. */
  btn(i) { return Math.max(this.pad && this.pad.buttons[i] ? this.pad.buttons[i].value : 0, this.virt.buttons[i] || 0); }
  padHit(i) { return !!(this.padHits && this.padHits.has(i)); }
  down(c) { return this.keys.has(c); }
  hit(c) { return this.hits.has(c); }
  endFrame() { this.hits.clear(); this.mx = 0; this.my = 0; this.wheel = 0; }
}
