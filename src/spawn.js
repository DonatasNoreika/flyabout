// Saugi atsiradimo vieta: lėktuvas – ant tiesios gatvės atkarpos, be pastatų ir medžių aplink, su vieta įsibėgėti;
// žmogus – šalia lėktuvo ant to paties kelio.
export class Spawner {
  constructor(buildings, terrain) { this.b = buildings; this.t = terrain; }

  /** Pastatas arba dar nežinomas reljefas? */
  blocked(x, z) {
    const g = this.t.heightAt(x, z);
    if (g == null) return true;
    return this.b.hit(x, z, g + 1.2) != null;
  }

  candidates(cx, cz, R, planeOnly, step) {
    const out = [];
    for (const t of this.b.tiles.values()) {
      if (!t.roads) continue;
      const { off, xy, cls } = t.roads;
      for (let r = 0; r < cls.length; r++) {
        if (planeOnly && cls[r] !== 1) continue;
        for (let i = off[r]; i < off[r + 1] - 1; i++) {
          const ax = t.x0 + xy[i * 2], az = t.z0 + xy[i * 2 + 1], bx = t.x0 + xy[i * 2 + 2], bz = t.z0 + xy[i * 2 + 3];
          if (Math.min(ax, bx) > cx + R || Math.max(ax, bx) < cx - R || Math.min(az, bz) > cz + R || Math.max(az, bz) < cz - R) continue;
          const len = Math.hypot(bx - ax, bz - az);
          if (len < 2) continue;
          const s = { ax, az, len, dx: (bx - ax) / len, dz: (bz - az) / len };
          for (let u = step / 2; u < len; u += step) {
            const x = ax + s.dx * u, z = az + s.dz * u, d = Math.hypot(x - cx, z - cz);
            if (d < R) out.push({ x, z, d, s, u });
          }
        }
      }
    }
    return out.sort((a, b) => a.d - b.d);
  }

  /** Ar lėktuvas tilps čia, nosimi į (fx, fz)? run – kiek metrų priekyje turi būti be pastatų. */
  planeFits(x, z, fx, fz, run) {
    const rx = -fz, rz = fx;
    for (let f = -5; f <= 5; f += 2.5) for (let l = -6; l <= 6; l += 3) if (this.blocked(x + fx * f + rx * l, z + fz * f + rz * l)) return false;
    if (this.b.treeNear(x, z, 7.5) || this.b.treeNear(x + fx * 4, z + fz * 4, 6) || this.b.treeNear(x - fx * 4, z - fz * 4, 6)) return false;
    for (let f = 10; f <= run; f += 6) for (const l of [-6, 0, 6]) if (this.blocked(x + fx * f + rx * l, z + fz * f + rz * l)) return false;
    return true;
  }

  personFits(x, z) {
    if (this.blocked(x, z) || this.b.treeNear(x, z, 1.6)) return false;
    for (let a = 0; a < 6.28; a += 1.05) if (this.blocked(x + Math.cos(a) * 1.2, z + Math.sin(a) * 1.2)) return false;
    return true;
  }

  /** Lėktuvo vieta šalia (cx, cz). Grąžina { x, z, fx, fz, heading } arba null. */
  findPlane(cx, cz, R = 700) {
    const c = this.candidates(cx, cz, R, true, 6);
    for (const run of [110, 50, 0]) {
      for (let i = 0; i < c.length && i < 700; i++) {
        const p = c[i], s = p.s;
        if (p.u < 6 || s.len - p.u < 6) continue;
        for (const sg of [1, -1]) {
          const fx = s.dx * sg, fz = s.dz * sg;
          if (this.planeFits(p.x, p.z, fx, fz, run)) return { x: p.x, z: p.z, fx, fz, heading: Math.atan2(-fx, -fz) };
        }
      }
    }
    return null;
  }

  /** Žmogaus vieta: geriausia – šalia lėktuvo; kitaip – artimiausias laisvas kelio taškas. */
  find(cx, cz, R = 700) {
    const plane = this.findPlane(cx, cz, R);
    if (plane) {
      const rx = -plane.fz, rz = plane.fx;
      const opts = [[-14, 0], [-12, -8], [-12, 8], [0, -10], [0, 10], [8, -9], [8, 9]];
      for (const [f, l] of opts) {
        const x = plane.x + plane.fx * f + rx * l, z = plane.z + plane.fz * f + rz * l;
        if (this.personFits(x, z)) {
          const yaw = Math.atan2(-(plane.x - x), -(plane.z - z));   // žiūri į lėktuvą
          return { plane, person: { x, z, yaw } };
        }
      }
    }
    const c = this.candidates(cx, cz, R, false, 4);
    for (let i = 0; i < c.length && i < 800; i++) {
      const p = c[i];
      if (this.personFits(p.x, p.z)) return { plane, person: { x: p.x, z: p.z, yaw: Math.atan2(-p.s.dx, -p.s.dz) } };
    }
    return plane ? { plane, person: null } : null;
  }
}
