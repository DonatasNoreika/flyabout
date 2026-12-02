// Žmogus: paprastas modelis su ėjimo animacija ir valdymas pėsčiomis.
import * as THREE from 'three';

function mat(c, r = 0.8) { return new THREE.MeshStandardMaterial({ color: c, roughness: r }); }

export function makePersonModel() {
  const g = new THREE.Group();
  const skin = mat(0xe2b48f, 0.6), jacket = mat(0x2f6fb2), pants = mat(0x2b3140), shoe = mat(0x1b1b1b), hair = mat(0x4a3322);
  const limb = (w, h, d, m, y) => {
    const pivot = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.y = -h / 2; mesh.castShadow = true;
    pivot.add(mesh); pivot.position.y = y;
    return pivot;
  };
  const legL = limb(0.17, 0.86, 0.2, pants, 0.92), legR = limb(0.17, 0.86, 0.2, pants, 0.92);
  legL.position.x = -0.11; legR.position.x = 0.11;
  for (const l of [legL, legR]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.3), shoe);
    s.position.set(0, -0.86, -0.05); l.add(s);
  }
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.26), jacket);
  torso.position.y = 1.22;
  const armL = limb(0.12, 0.66, 0.14, jacket, 1.5), armR = limb(0.12, 0.66, 0.14, jacket, 1.5);
  armL.position.x = -0.3; armR.position.x = 0.3;
  for (const a of [armL, armR]) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.11), skin); h.position.y = -0.71; a.add(h); }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), skin); neck.position.y = 1.57;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), skin); head.position.y = 1.72; head.scale.set(1, 1.12, 1.05);
  const hairM = new THREE.Mesh(new THREE.SphereGeometry(0.137, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
  hairM.position.y = 1.745; hairM.rotation.x = 0.25; hairM.scale.set(1, 1.08, 1.08);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.14), mat(0x8a3b2e)); pack.position.set(0, 1.25, 0.2);
  g.add(legL, legR, torso, armL, armR, neck, head, hairM, pack);
  for (const o of g.children) if (o.isMesh) o.castShadow = true;
  g.userData = { legL, legR, armL, armR };
  return g;
}

export class Person {
  constructor(scene) {
    this.model = makePersonModel();
    scene.add(this.model);
    this.pos = new THREE.Vector3();
    this.vy = 0; this.yaw = 0; this.onGround = false;
    this.phase = 0; this.speed = 0;
  }

  /** dir – ėjimo kryptis kameros atžvilgiu; camYaw – kameros posūkis. */
  update(dt, input, camYaw, terrain, warp, blocked) {
    let f = 0, s = 0;
    if (input.down('KeyW') || input.down('ArrowUp')) f += 1;
    if (input.down('KeyS') || input.down('ArrowDown')) f -= 1;
    if (input.down('KeyD') || input.down('ArrowRight')) s += 1;
    if (input.down('KeyA') || input.down('ArrowLeft')) s -= 1;
    if (input.ax) { f -= input.ax(1); s += input.ax(0); }           // kairė lazdelė
    const mag = Math.min(1, Math.hypot(f, s));
    if (mag < 0.05) { f = 0; s = 0; }
    const run = input.down('ShiftLeft') || input.down('ShiftRight') || (input.ax && Math.hypot(input.ax(0), input.ax(1)) > 0.93);
    const target = f || s ? (run ? 7 : 2.2 * Math.min(1, mag * 1.15)) : 0;
    this.speed += (target - this.speed) * Math.min(1, dt * 8);
    if (f || s) {
      const want = camYaw + Math.atan2(-s, f);
      let d = want - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 10);
    }
    const step = this.speed * dt * warp;
    const nx = this.pos.x - Math.sin(this.yaw) * step, nz = this.pos.z - Math.cos(this.yaw) * step;
    const y = this.pos.y + 0.4;
    if (blocked && blocked(this.pos.x, this.pos.z, y)) blocked = null; // atsidūrėme viduje – leidžiame išeiti
    if (!blocked || !blocked(nx, nz, y)) { this.pos.x = nx; this.pos.z = nz; }
    else if (!blocked(nx, this.pos.z, y)) this.pos.x = nx;      // slystame palei sieną
    else if (!blocked(this.pos.x, nz, y)) this.pos.z = nz;

    const g = terrain.heightAt(this.pos.x, this.pos.z);
    if (g == null) { this.vy = 0; } // reljefas dar kraunamas – laukiame
    else {
      if (this.onGround && (input.hit('Space') || (input.padHit && input.padHit(0)))) { this.vy = 4.6; this.onGround = false; }
      this.vy -= 9.81 * dt;
      this.pos.y += this.vy * dt;
      const stick = this.onGround && this.vy <= 0 && this.pos.y - g < 40; // einant visada liečiame žemę
      if (this.pos.y <= g || stick || this.pos.y > g + 500) { this.pos.y = g; this.vy = 0; this.onGround = true; }
      else this.onGround = false;
    }

    // Animacija
    const moving = this.speed > 0.2 && this.onGround;
    this.phase += dt * (this.speed * 3.2 + 0.5) * (moving ? 1 : 0);
    const amp = moving ? Math.min(0.8, 0.25 + this.speed * 0.08) : 0;
    const u = this.model.userData, sw = Math.sin(this.phase) * amp;
    const k = Math.min(1, dt * 12);
    u.legL.rotation.x += (sw - u.legL.rotation.x) * k;
    u.legR.rotation.x += (-sw - u.legR.rotation.x) * k;
    u.armL.rotation.x += (-sw * 0.9 - u.armL.rotation.x) * k;
    u.armR.rotation.x += (sw * 0.9 - u.armR.rotation.x) * k;
    const bob = moving ? Math.abs(Math.cos(this.phase)) * 0.04 * amp : 0;
    this.model.position.set(this.pos.x, this.pos.y + bob, this.pos.z);
    this.model.rotation.y = this.yaw;
  }
}
