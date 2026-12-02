// Paprastas lėktuvėlis: modelis ir arkadinis skrydžio modelis.
import * as THREE from 'three';

const GEAR = 1.3; // atstumas nuo lėktuvo ašies iki ratų apačios

function mat(c, r = 0.5, m = 0.1) { return new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }); }

export function makePlaneModel() {
  const g = new THREE.Group();
  const white = mat(0xf2f2ee, 0.35), red = mat(0xc8262b, 0.4), dark = mat(0x22272e, 0.6), glass = mat(0x1d2a38, 0.08, 0.6), metal = mat(0x9aa1a8, 0.3, 0.8);
  const along = (geo) => { geo.rotateX(-Math.PI / 2); return geo; }; // cilindro ašis -> -Z (priekis)
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };

  add(along(new THREE.CylinderGeometry(0.62, 0.64, 2.6, 20)), white, 0, 0, -0.9);       // kabina
  add(along(new THREE.CylinderGeometry(0.6, 0.2, 3.9, 20)), white, 0, 0.05, 2.35);      // uodega
  add(along(new THREE.CylinderGeometry(0.42, 0.62, 0.9, 20, 1, true)), white, 0, -0.02, -2.65);  // variklio gaubtas
  add(along(new THREE.ConeGeometry(0.2, 0.42, 16)), red, 0, -0.02, -3.3);               // propelerio gaubtukas
  add(along(new THREE.CylinderGeometry(0.635, 0.655, 0.25, 20, 1, true)), red, 0, 0, -1.6);      // raudona juosta
  const cab = add(new THREE.BoxGeometry(1.06, 0.5, 1.9), glass, 0, 0.42, -1.0);         // langai
  cab.scale.set(1, 1, 1);
  add(new THREE.BoxGeometry(1.08, 0.12, 1.4), white, 0, 0.62, -0.95);                    // stogelis
  // Sparnai (aukštai, kaip „Cessna“)
  add(new THREE.BoxGeometry(11, 0.14, 1.5), white, 0, 0.72, -0.85);
  add(new THREE.BoxGeometry(1.2, 0.15, 1.52), red, 5.0, 0.72, -0.85);
  add(new THREE.BoxGeometry(1.2, 0.15, 1.52), red, -5.0, 0.72, -0.85);
  for (const sx of [-1, 1]) {
    const strut = add(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 6), metal, sx * 1.4, 0.0, -0.75);
    strut.rotation.z = sx * 0.95;
  }
  // Uodegos plokštumos
  add(new THREE.BoxGeometry(3.6, 0.08, 0.95), white, 0, 0.18, 3.85);
  const fin = add(new THREE.BoxGeometry(0.08, 1.35, 1.15), red, 0, 0.85, 3.95);
  fin.rotation.x = -0.35;
  // Važiuoklė
  for (const sx of [-1, 1]) {
    const leg = add(new THREE.BoxGeometry(0.08, 1.0, 0.12), metal, sx * 0.85, -0.6, -0.4);
    leg.rotation.z = -sx * 0.45;
    const w = add(new THREE.CylinderGeometry(0.3, 0.3, 0.18, 16), dark, sx * 1.1, -1.0, -0.4);
    w.rotation.z = Math.PI / 2;
  }
  add(new THREE.BoxGeometry(0.07, 0.7, 0.07), metal, 0, -0.62, -2.6);
  const nw = add(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14), dark, 0, -1.06, -2.6);
  nw.rotation.z = Math.PI / 2;
  // Propeleris
  const prop = new THREE.Group(); prop.position.set(0, -0.02, -3.45);
  for (const a of [0, Math.PI]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.95, 0.04), dark);
    b.position.y = 0.48; const piv = new THREE.Group(); piv.rotation.z = a; piv.add(b); prop.add(piv);
  }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.98, 32), new THREE.MeshBasicMaterial({ color: 0x333333, transparent: true, opacity: 0, depthWrite: false }));
  prop.add(disc);
  g.add(prop);
  g.userData = { prop, disc };
  return g;
}

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const tq = new THREE.Quaternion(), fwd = new THREE.Vector3(), right = new THREE.Vector3(), vel = new THREE.Vector3();

export class Plane {
  constructor(scene) {
    this.model = makePlaneModel();
    scene.add(this.model);
    this.pos = new THREE.Vector3();
    this.q = new THREE.Quaternion();
    this.mode = 'ground';
    this.heading = 0; this.gPitch = 0;
    this.v = 0; this.throttle = 0; this.vs = 0;
    this.propA = 0; this.frozen = false;
    this.events = [];
  }

  get agl() { return this._agl || 0; }

  place(x, z, heading, ground) {
    this.pos.set(x, (ground ?? 0) + GEAR, z);
    this.heading = heading; this.gPitch = 0; this.v = 0; this.throttle = 0; this.mode = 'ground';
    this.q.setFromEuler(new THREE.Euler(0, heading, 0, 'YXZ'));
    this.sync();
  }

  placeAir(x, y, z, heading, speed) {
    this.pos.set(x, y, z); this.mode = 'air'; this.v = speed; this.throttle = 0.7;
    this.q.setFromEuler(new THREE.Euler(0, heading, 0, 'YXZ'));
    this.sync();
  }

  forward(out) { return out.set(0, 0, -1).applyQuaternion(this.q); }

  /** ctl: { thr, pitch, roll, yaw (-1..1), brake } arba null, kai lėktuvo niekas nevaldo. */
  update(dt, ctl, terrain, warp, blocked) {
    if (this.frozen) { this.sync(); return; }
    const g = terrain.heightAt(this.pos.x, this.pos.z);
    const c = ctl || { thr: 0, pitch: 0, roll: 0, yaw: 0, brake: false };
    this.throttle = Math.max(0, Math.min(1, this.throttle + c.thr * dt * 0.55));
    const pitchIn = c.pitch, rollIn = c.roll, yawIn = c.yaw;
    const brake = c.brake;

    if (this.mode === 'ground') {
      const thrust = this.throttle * 12;
      const fric = this.v > 0.01 ? (brake ? 7 : 0.5) : 0;
      this.v = Math.max(0, this.v + (thrust - fric - 0.0026 * this.v * this.v) * dt);
      if (!this.throttle && !brake && this.v < 0.3) this.v = 0;
      const steer = Math.max(-1, Math.min(1, yawIn + rollIn)) * Math.min(1, 0.25 + this.v / 5) / (1 + this.v / 22);
      this.heading -= steer * 0.7 * dt;
      const wantPitch = pitchIn > 0.2 && this.v > 18 ? 0.16 * pitchIn : 0;
      this.gPitch += (wantPitch - this.gPitch) * Math.min(1, dt * 3);
      const step = this.v * dt * warp;
      const nx = this.pos.x - Math.sin(this.heading) * step, nz = this.pos.z - Math.cos(this.heading) * step;
      if (blocked && !blocked(this.pos.x, this.pos.z, this.pos.y) && blocked(nx, nz, this.pos.y)) { if (this.v > 8) this.events.push('bump'); this.v = 0; }
      else { this.pos.x = nx; this.pos.z = nz; }
      const gh = (terrain.heightAt(this.pos.x, this.pos.z) ?? (g ?? this.pos.y - GEAR)) + GEAR;
      this.q.setFromEuler(new THREE.Euler(this.gPitch, this.heading, 0, 'YXZ'));
      if (pitchIn > 0.3 && this.v > 27) {           // kilimas
        this.mode = 'air'; this.pos.y = gh + 0.3;
        this.q.setFromEuler(new THREE.Euler(0.14, this.heading, 0, 'YXZ'));
        this.events.push('takeoff');
      } else if (this.pos.y - gh > 3 && this.v > 15) { // nuvažiavome nuo skardžio
        this.mode = 'air';
      } else this.pos.y = gh;
      this.vs = 0;
    } else {
      this.forward(fwd);
      right.set(1, 0, 0).applyQuaternion(this.q);
      const bank = Math.asin(Math.max(-1, Math.min(1, -right.y)));
      const alt = this.pos.y;
      const thrust = this.throttle * 15 * Math.max(0.15, 1 - alt / 14000);
      this.v += (thrust - 0.002667 * this.v * this.v - 9.81 * fwd.y) * dt; // maks. ~270 km/h horizontaliai
      this.v = Math.max(0, Math.min(this.v, 160));
      const eff = Math.max(0.25, Math.min(1.3, this.v / 35));
      // Posūkiai: aukštis ir posvyris; atleidus klavišus lėktuvas pats išsilygina
      const pitchRate = pitchIn * 0.85 * eff;
      const ar = Math.min(1, Math.abs(rollIn));
      const rollRate = rollIn * 1.7 * eff + (1 - ar) * (-bank * 0.9);   // atleidus – išsilygina
      this.q.multiply(tq.setFromAxisAngle(X, pitchRate * dt));
      this.q.multiply(tq.setFromAxisAngle(Z, -rollRate * dt));
      this.q.multiply(tq.setFromAxisAngle(Y, -yawIn * 0.4 * eff * dt)); // vairas (A/D, LB/RB)
      const b = Math.max(-1.3, Math.min(1.3, bank));
      const yawRate = (-9.81 * Math.tan(b)) / Math.max(this.v, 18) * Math.sqrt(Math.max(0, 1 - fwd.y * fwd.y));
      this.q.premultiply(tq.setFromAxisAngle(Y, yawRate * dt));
      // Smukimas (per mažas greitis)
      const vStall = 24;
      let sink = (1 - Math.cos(b)) * 2.5;
      if (this.v < vStall) {
        const k = 1 - this.v / vStall;
        sink += k * 14;
        if (fwd.y > -0.6) this.q.multiply(tq.setFromAxisAngle(X, -0.9 * k * dt));
      }
      this.q.normalize();
      this.forward(fwd);
      vel.copy(fwd).multiplyScalar(this.v); vel.y -= sink;
      this.vs = vel.y;
      this.pos.addScaledVector(vel, dt * warp);
      if (blocked && blocked(this.pos.x, this.pos.z, this.pos.y - 0.5)) {   // atsitrenkėme į pastatą
        this.pos.addScaledVector(fwd, -60);
        const g2 = terrain.heightAt(this.pos.x, this.pos.z);
        this.crash(g2 ?? this.pos.y);
        this.sync(); return;
      }
      const gh = terrain.heightAt(this.pos.x, this.pos.z);
      if (gh != null && this.pos.y < gh + GEAR) {
        const pitch = Math.asin(fwd.y);
        if (vel.y < -7.5 || Math.abs(b) > 0.45 || pitch < -0.28 || pitch > 0.5) {
          this.crash(gh);
        } else {                                        // tūpimas
          this.mode = 'ground';
          this.heading = Math.atan2(-fwd.x, -fwd.z);
          this.gPitch = Math.max(0, pitch); this.pos.y = gh + GEAR;
          this.v *= Math.cos(pitch);
          this.events.push('landed');
        }
      }
    }
    const gg = terrain.heightAt(this.pos.x, this.pos.z);
    this._agl = gg == null ? 0 : this.pos.y - GEAR - gg;
    this.propA += dt * (this.throttle > 0 || this.mode === 'air' ? 25 + this.throttle * 70 : 0);
    this.sync();
  }

  crash(gh) {
    this.forward(fwd);
    this.heading = Math.atan2(-fwd.x, -fwd.z);
    this.place(this.pos.x, this.pos.z, this.heading, gh);
    this.events.push('crash');
  }

  sync() {
    this.model.position.copy(this.pos);
    this.model.quaternion.copy(this.q);
    const u = this.model.userData;
    u.prop.rotation.z = this.propA;
    u.disc.material.opacity = Math.min(0.22, this.throttle * 0.3 + (this.mode === 'air' ? 0.1 : 0));
  }
}
export { GEAR };
