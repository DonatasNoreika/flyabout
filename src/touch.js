// Valdymas jutikliniu ekranu: kairėje – vairalazdė, dešinėje – apsidairymas tempiant, mygtukai – kaip pultelio.
// Mygtukai „spaudžia“ virtualaus pultelio mygtukus (A, B, X, Y, LT, RT, View), todėl visas žaidimas juos supranta.

const $ = (id) => document.getElementById(id);

/** Ar įrenginys turi tik jutiklinį ekraną (be pelės)? */
export const touchOnly = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

export class Touch {
  /** mode: 'auto' | 'on' | 'off' */
  constructor(input, canvas, mode) {
    this.input = input; this.canvas = canvas; this.on = false;
    this.joy = null; this.look = null;
    this.base = $('joy'); this.knob = $('joy-knob');
    this.setMode(mode);
    // Automatiškai: įjungiame vos tik paliečiamas ekranas
    addEventListener('pointerdown', (e) => { if (this.mode === 'auto' && !this.on && e.pointerType === 'touch') this.enable(true); }, true);

    canvas.addEventListener('pointerdown', (e) => this.down(e));
    addEventListener('pointermove', (e) => this.move(e));
    addEventListener('pointerup', (e) => this.up(e));
    addEventListener('pointercancel', (e) => this.up(e));

    for (const b of document.querySelectorAll('#touchui [data-b]')) {
      const i = +b.dataset.b;
      const press = (v) => (e) => {
        e.preventDefault();
        if (v && !this.input.virt.buttons[i]) this.input.virtTaps.add(i);
        this.input.virt.buttons[i] = v; b.classList.toggle('down', !!v);
      };
      b.addEventListener('pointerdown', press(1));
      b.addEventListener('pointerup', press(0));
      b.addEventListener('pointercancel', press(0));
      b.addEventListener('pointerleave', press(0));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  setMode(mode) { this.mode = mode; this.enable(mode === 'on' || (mode === 'auto' && touchOnly())); }

  enable(on) {
    this.on = on;
    document.body.classList.toggle('touch', on);
    if (!on) { this.input.virt.axes.fill(0); this.input.virt.buttons.fill(0); this.joy = this.look = null; this.base.classList.remove('on'); }
  }

  down(e) {
    if (!this.on || e.pointerType === 'mouse') return;
    if (e.clientX < innerWidth * 0.45 && !this.joy) {
      this.joy = { id: e.pointerId, x: e.clientX, y: e.clientY };
      Object.assign(this.base.style, { left: e.clientX + 'px', top: e.clientY + 'px' });
      this.base.classList.add('on'); this.knob.style.transform = 'translate(-50%, -50%)';
    } else if (!this.look) {
      this.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
      this.input.drag = true;
    }
  }

  move(e) {
    if (this.joy && e.pointerId === this.joy.id) {
      const R = 58;
      let dx = (e.clientX - this.joy.x) / R, dy = (e.clientY - this.joy.y) / R;
      const m = Math.hypot(dx, dy);
      if (m > 1) { dx /= m; dy /= m; }
      this.input.virt.axes[0] = dx; this.input.virt.axes[1] = dy;
      this.knob.style.transform = `translate(calc(-50% + ${dx * R}px), calc(-50% + ${dy * R}px))`;
    } else if (this.look && e.pointerId === this.look.id) {
      this.input.mx += (e.clientX - this.look.x) * 1.5;
      this.input.my += (e.clientY - this.look.y) * 1.5;
      this.look.x = e.clientX; this.look.y = e.clientY;
    }
  }

  up(e) {
    if (this.joy && e.pointerId === this.joy.id) {
      this.joy = null; this.input.virt.axes[0] = 0; this.input.virt.axes[1] = 0; this.base.classList.remove('on');
    }
    if (this.look && e.pointerId === this.look.id) { this.look = null; this.input.drag = false; }
  }
}
