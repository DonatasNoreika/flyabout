// 3D pastatai ir medžiai aplink žaidėją (OpenFreeMap / OpenStreetMap duomenys, be jokio rakto).
// Sunkus darbas vyksta atskirose gijose (worker.js), kad žaidimas nestrigtų.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import WORKER_CODE from '../build/worker.txt';
import { TEMPLATES } from './tiles.js';
import { CIRC } from './geo.js';

const Z = 14;
const wrapX = (x) => { const n = 2 ** Z; return ((x % n) + n) % n; };

/** Žemės kreivumas – toks pat kaip reljefo šešėliuoklėje, kad pastatai „nenuplauktų“. */
function curved(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', /* glsl */`
      vec4 cwp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        cwp = instanceMatrix * cwp;
      #endif
      cwp = modelMatrix * cwp;
      vec2 cdd = cwp.xz - cameraPosition.xz;
      cwp.y -= dot(cdd, cdd) / 12742000.0;
      vec4 mvPosition = viewMatrix * cwp;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  return mat;
}

function windowTexture(renderer) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#d9d9d9'; x.fillRect(0, 122, 128, 6);           // tarpaukštis
  x.fillStyle = '#c4c4c4'; x.fillRect(34, 26, 60, 72);            // rėmas
  const g = x.createLinearGradient(0, 30, 0, 94);
  g.addColorStop(0, '#5d7490'); g.addColorStop(1, '#2c3a4c');
  x.fillStyle = g; x.fillRect(38, 30, 52, 64);                    // stiklas
  x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(38, 30, 52, 10);
  x.fillStyle = '#c4c4c4'; x.fillRect(62, 30, 4, 64);             // skersinis
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}

function colored(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}

function treeGeometries() {
  const trunk1 = new THREE.CylinderGeometry(0.18, 0.28, 2.4, 6); trunk1.translate(0, 1.2, 0);
  const cone1 = new THREE.ConeGeometry(2.3, 6.5, 8); cone1.translate(0, 5.2, 0);
  const cone2 = new THREE.ConeGeometry(1.6, 4.5, 8); cone2.translate(0, 8.6, 0);
  const conifer = mergeGeometries([colored(trunk1, 0x5a4330), colored(cone1, 0x2f4a2a), colored(cone2, 0x35532e)]);
  const trunk2 = new THREE.CylinderGeometry(0.22, 0.34, 3.6, 6); trunk2.translate(0, 1.8, 0);
  const crown = new THREE.IcosahedronGeometry(3.1, 1); crown.scale(1, 1.15, 1); crown.translate(0, 6.6, 0);
  const crown2 = new THREE.IcosahedronGeometry(2.1, 0); crown2.translate(1.4, 8.2, 0.6);
  const leafy = mergeGeometries([colored(trunk2, 0x5e4632), colored(crown, 0x4c6b34), colored(crown2, 0x587a3b)]);
  conifer.computeVertexNormals(); leafy.computeVertexNormals();
  return [conifer, leafy];
}

export class Buildings {
  constructor(scene, frame, renderer) {
    this.frame = frame;
    this.group = new THREE.Group(); scene.add(this.group);
    this.tiles = new Map(); this.jobs = new Map();
    this.gen = 0; this.nextId = 1; this.vecT = null;
    this.radius = 2; this.trees = true; this.status = '';
    this.wallMat = curved(new THREE.MeshLambertMaterial({ vertexColors: true, map: windowTexture(renderer), side: THREE.DoubleSide }));
    this.roofMat = curved(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    this.treeMat = curved(new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.treeGeo = treeGeometries();
    this.workers = [];
    try {
      const url = URL.createObjectURL(new Blob([WORKER_CODE], { type: 'text/javascript' }));
      for (let i = 0; i < 2; i++) {
        const w = new Worker(url); w.busy = false;
        w.onmessage = (e) => { w.busy = false; this.onResult(e.data); };
        w.onerror = () => { w.busy = false; };
        this.workers.push(w);
      }
    } catch (e) { this.status = 'bWorkers'; }
  }

  async init() {
    try {
      const tj = await fetch(TEMPLATES.vector, { mode: 'cors' }).then((r) => r.json());
      this.vecT = tj.tiles[0];
      this.status = '';
    } catch (e) { this.status = 'bNoData'; }
    this.initDone = true;
  }

  setQuality(q) {
    this.radius = q === 'high' ? 2 : 1;
    this.trees = q !== 'low';
  }

  get pending() { return this.jobs.size; }

  update(focus, agl) {
    if (!this.vecT || !this.workers.length) return;
    const S = CIRC / 2 ** Z;
    const [mx, my] = this.frame.toMerc(focus.x, focus.z);
    const tx = Math.floor((mx + CIRC / 2) / S), ty = Math.floor((CIRC / 2 - my) / S);
    const r = this.radius;
    // Toli esančius išmetame
    for (const [k, t] of this.tiles) {
      if (Math.max(Math.abs(t.x - tx), Math.abs(t.y - ty)) > r + 1) { this.disposeTile(t); this.tiles.delete(k); }
    }
    if (agl > 6000) return; // labai aukštai pastatų nesimato
    const want = [];
    const now = performance.now();
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = tx + dx, y = ty + dy, k = x + '/' + y;
      const t = this.tiles.get(k);
      if (t && !(t.err && now - t.err > 30000)) continue;
      const cx = -CIRC / 2 + (x + 0.5) * S, cy = CIRC / 2 - (y + 0.5) * S;
      want.push({ k, x, y, d: Math.hypot(cx - mx, cy - my) });
    }
    want.sort((a, b) => a.d - b.d);
    for (const wj of want) {
      const w = this.workers.find((q) => !q.busy);
      if (!w) break;
      const id = this.nextId++;
      w.busy = true;
      this.tiles.set(wj.k, { x: wj.x, y: wj.y, loading: true });
      this.jobs.set(id, { ...wj, gen: this.gen });
      w.postMessage({ id, z: Z, x: wrapX(wj.x), y: wj.y, vec: this.vecT, elev: TEMPLATES.elev, img: TEMPLATES.img, k: this.frame.k, trees: this.trees });
    }
  }

  onResult(d) {
    const job = this.jobs.get(d.id);
    this.jobs.delete(d.id);
    if (!job || job.gen !== this.gen) return;
    const t = this.tiles.get(job.k);
    if (!t) return; // jau nutolome
    t.loading = false;
    if (d.error) { t.err = performance.now(); return; }
    if (d.empty) return;
    const S = CIRC / 2 ** Z;
    const [x0, z0] = this.frame.toLocal(-CIRC / 2 + job.x * S, CIRC / 2 - job.y * S);
    t.x0 = x0; t.z0 = z0;
    const g = new THREE.Group(); g.position.set(x0, 0, z0);
    for (const [arr, mat] of [[d.walls, this.wallMat], [d.roofs, this.roofMat]]) {
      if (!arr.i.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(arr.p, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(arr.n, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(arr.c, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(arr.uv, 2));
      geo.setIndex(new THREE.BufferAttribute(arr.i, 1));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true; mesh.receiveShadow = true;
      g.add(mesh);
    }
    const T = d.trees, n = T.length / 5;
    if (n) {
      const counts = [0, 0];
      for (let i = 0; i < n; i++) counts[T[i * 5 + 4]]++;
      const meshes = counts.map((c, kind) => new THREE.InstancedMesh(this.treeGeo[kind], this.treeMat, Math.max(1, c)));
      const fill = [0, 0], m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < n; i++) {
        const kind = T[i * 5 + 4], sc = T[i * 5 + 3];
        p.set(T[i * 5], T[i * 5 + 1] - 0.4, T[i * 5 + 2]);
        q.setFromAxisAngle(Y, (i * 2.399) % 6.283);
        s.set(sc, sc * (0.9 + ((i * 7) % 5) * 0.06), sc);
        meshes[kind].setMatrixAt(fill[kind]++, m.compose(p, q, s));
      }
      meshes.forEach((mm, kind) => { mm.count = counts[kind]; mm.castShadow = true; mm.computeBoundingSphere(); if (counts[kind]) g.add(mm); });
    }
    this.group.add(g);
    t.group = g; t.fp = d.fp; t.count = d.count; t.roads = d.roads; t.trees = d.trees;
    // Tinkleliai greitai paieškai: pastatai (32 m langeliai) ir medžiai (16 m)
    t.grid = new Map();
    const box = d.fp.box;
    for (let i = 0; i < box.length / 4; i++) {
      for (let gx = Math.floor(box[i * 4] / 32); gx <= Math.floor(box[i * 4 + 2] / 32); gx++)
        for (let gz = Math.floor(box[i * 4 + 1] / 32); gz <= Math.floor(box[i * 4 + 3] / 32); gz++) {
          const k = gx * 100003 + gz; let a = t.grid.get(k); if (!a) t.grid.set(k, a = []); a.push(i);
        }
    }
    t.tgrid = new Map();
    for (let i = 0; i < T.length / 5; i++) {
      const k = Math.floor(T[i * 5] / 16) * 100003 + Math.floor(T[i * 5 + 2] / 16);
      let a = t.tgrid.get(k); if (!a) t.tgrid.set(k, a = []); a.push(T[i * 5], T[i * 5 + 2]);
    }
  }

  tileAt(x, z) {
    const S = CIRC / 2 ** Z;
    const [mx, my] = this.frame.toMerc(x, z);
    return this.tiles.get(Math.floor((mx + CIRC / 2) / S) + '/' + Math.floor((CIRC / 2 - my) / S));
  }

  /** Ar šios vietos plytelė jau paruošta (arba pastatų duomenų iš viso nėra)? */
  readyAt(x, z) {
    if (!this.initDone && this.workers.length) return false;
    if (!this.vecT || !this.workers.length) return true;
    const t = this.tileAt(x, z);
    return !!t && !t.loading;
  }

  /** Ar arčiau nei r metrų yra medis? */
  treeNear(x, z, r) {
    const t = this.tileAt(x, z);
    if (!t || !t.tgrid) return false;
    const lx = x - t.x0, lz = z - t.z0, r2 = r * r;
    for (let gx = Math.floor((lx - r) / 16); gx <= Math.floor((lx + r) / 16); gx++)
      for (let gz = Math.floor((lz - r) / 16); gz <= Math.floor((lz + r) / 16); gz++) {
        const a = t.tgrid.get(gx * 100003 + gz);
        if (a) for (let i = 0; i < a.length; i += 2) if ((a[i] - lx) ** 2 + (a[i + 1] - lz) ** 2 < r2) return true;
      }
    return false;
  }

  disposeTile(t) {
    if (!t.group) return;
    this.group.remove(t.group);
    t.group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
  }

  shift(dx, dz) {
    for (const t of this.tiles.values()) if (t.group) { t.x0 += dx; t.z0 += dz; t.group.position.x += dx; t.group.position.z += dz; }
  }

  /** Visų pastatų panaikinimas (persikeliant ar pakeitus koordinačių pradžią). */
  reset() {
    this.gen++;
    for (const t of this.tiles.values()) this.disposeTile(t);
    this.tiles.clear();
  }

  /** Ar taškas yra pastato viduje? Grąžina pastato viršaus aukštį arba null. */
  hit(x, z, y) {
    const t = this.tileAt(x, z);
    if (!t || !t.fp) return null;
    const lx = x - t.x0, lz = z - t.z0, { off, xy, top, box } = t.fp;
    const cell = t.grid && t.grid.get(Math.floor(lx / 32) * 100003 + Math.floor(lz / 32));
    if (!cell) return null;
    for (const b of cell) {
      if (lx < box[b * 4] || lz < box[b * 4 + 1] || lx > box[b * 4 + 2] || lz > box[b * 4 + 3]) continue;
      if (y > top[b * 2] || y < top[b * 2 + 1] - 0.5) continue;
      let inside = false;
      for (let i = off[b], j = off[b + 1] - 1; i < off[b + 1]; j = i++) {
        const ax = xy[i * 2], az = xy[i * 2 + 1], bx = xy[j * 2], bz = xy[j * 2 + 1];
        if ((az > lz) !== (bz > lz) && lx < ((bx - ax) * (lz - az)) / (bz - az) + ax) inside = !inside;
      }
      if (inside) return top[b * 2];
    }
    return null;
  }
}
