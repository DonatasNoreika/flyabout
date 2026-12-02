// Viso pasaulio reljefas iš žemėlapių plytelių.
// Palydovo nuotraukos: Esri World Imagery. Aukščiai: AWS Terrain Tiles (Terrarium formatas).
// Abu šaltiniai nemokami ir nereikalauja jokio rakto.
import * as THREE from 'three';
import { tileBounds, CIRC } from './geo.js';

// Adresų šablonai ({z}/{x}/{y}); juos naudoja ir pastatų gija.
export const TEMPLATES = Object.assign({
  img: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  elev: 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
  vector: 'https://tiles.openfreemap.org/planet',   // TileJSON su pastatų ir miškų plytelėmis
}, (typeof window !== 'undefined' && window.PASAULIS_SOURCES) || {});
export const fill = (t, z, x, y) => t.replace('{z}', z).replace('{x}', x).replace('{y}', y);
const SOURCES = {
  img: (z, x, y) => fill(TEMPLATES.img, z, x, y),
  elev: (z, x, y) => fill(TEMPLATES.elev, z, x, y),
};

const N = 32;            // tinklelio dalys vienoje plytelėje
const ELEV_MAX = 13;     // didžiausias aukščių plytelių priartinimas (SRTM ~30 m – užtenka)
const ELEV_UP = 2;       // aukščiai imami iš 2 lygiais stambesnės plytelės (16 kartų mažiau užklausų)
const ROOT_Z = 5;        // šakninių plytelių lygis (3×3 aplink kamerą)

const wrapX = (x, z) => { const n = 2 ** z; return ((x % n) + n) % n; };

// ---------- Užklausų eilė: pirmiausia svarbiausios (arčiausios) plytelės ----------
class Loader {
  constructor(max) { this.max = max; this.active = 0; this.pending = new Map(); this.frame = 0; }
  request(key, prio, job) {
    const p = this.pending.get(key);
    if (p) { if (p.frame !== this.frame || prio < p.prio) p.prio = prio; p.frame = this.frame; return; }
    this.pending.set(key, { key, prio, job, frame: this.frame, started: false, ctrl: null });
  }
  tick() {
    this.frame++;
    for (const [k, p] of this.pending) {
      if (this.frame - p.frame > 120) {
        if (p.started) p.ctrl.abort();
        else this.pending.delete(k);
      }
    }
    if (this.active >= this.max) return;
    const q = [];
    for (const p of this.pending.values()) if (!p.started && this.frame - p.frame < 3) q.push(p);
    q.sort((a, b) => a.prio - b.prio);
    for (const p of q) {
      if (this.active >= this.max) break;
      p.started = true; this.active++;
      p.ctrl = new AbortController();
      p.job(p.ctrl.signal).catch(() => {}).finally(() => { this.active--; this.pending.delete(p.key); });
    }
  }
  get count() { return this.pending.size; }
}

async function fetchBitmap(url, signal, raw) {
  const r = await fetch(url, { mode: 'cors', signal });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const blob = await r.blob();
  const opts = raw ? { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } : {};
  return { bmp: await createImageBitmap(blob, opts), bytes: blob.size };
}

let decodeCanvas = null;
function decodeTerrarium(bmp) {
  if (!decodeCanvas) {
    decodeCanvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(256, 256) : Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  }
  const ctx = decodeCanvas.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, 256, 256);
  ctx.drawImage(bmp, 0, 0, 256, 256);
  const px = ctx.getImageData(0, 0, 256, 256).data;
  const out = new Float32Array(256 * 256);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) {
    const h = px[j] * 256 + px[j + 1] + px[j + 2] / 256 - 32768;
    out[i] = h < 0 ? 0 : h; // jūros dugną paverčiame vandens paviršiumi
  }
  return out;
}

// ---------- Šešėliuoklis: palydovo nuotrauka, Žemės kreivumas ir oro miglа ----------
const VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
uniform vec4 uvT;
varying vec2 vUv;
varying float vDist;
void main() {
  vUv = uvT.xy + uv * uvT.z;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec4 worldPosition = wp;                     // šešėliams (be kreivumo – arti kameros jis nereikšmingas)
  vec3 transformedNormal = normalMatrix * vec3(0.0, 1.0, 0.0);
  #include <shadowmap_vertex>
  vec2 d = wp.xz - cameraPosition.xz;
  wp.y -= dot(d, d) / 12742000.0;           // Žemės kreivumas (2R)
  vDist = length(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}`;
const FRAG = /* glsl */`
#include <common>
#include <packing>
#include <logdepthbuf_pars_fragment>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
uniform sampler2D map;
uniform vec3 fogColor;
uniform float fogDist;
uniform float boost;
varying vec2 vUv;
varying float vDist;
void main() {
  #include <logdepthbuf_fragment>
  vec3 c = texture2D(map, vUv).rgb * boost;
  c *= getShadowMask();                        // tik 3D objektų (pastatų, medžių, lėktuvo) šešėliai
  float f = 1.0 - exp(-pow(vDist / fogDist, 2.0));
  c = mix(c, fogColor, clamp(f, 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

export class Terrain {
  constructor(scene, renderer, frame) {
    this.scene = scene; this.frame = frame;
    this.group = new THREE.Group(); scene.add(this.group);
    this.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.elev = new Map();     // aukščių duomenys
    this.img = new Map();      // palydovo tekstūros
    this.imgSeen = new Set();  // plytelės, kurių nuotrauka jau buvo įkelta (net jei vėliau išmesta iš atminties)
    this.nodes = new Map();    // sukurti tinkleliai
    this.shown = new Map();    // šiuo metu rodomi
    this.loader = new Loader(10);
    this.maxZ = 18; this.splitK = 1.9;
    this.camGround = 0; this.frameNo = 0;
    this.uFog = { value: new THREE.Color(0xcfe2f3) };
    this.uFogDist = { value: 60000 };
    this.uBoost = { value: 1.08 };
    this.blank = new THREE.DataTexture(new Uint8Array([120, 128, 104, 255]), 1, 1);
    this.blank.needsUpdate = true;
    this.frustum = new THREE.Frustum(); this.box = new THREE.Box3();
    this.projScreen = new THREE.Matrix4();
  }

  setQuality(q) {
    this.maxZ = q === 'high' ? 18 : q === 'low' ? 16 : 17;
    this.splitK = q === 'high' ? 2.2 : q === 'low' ? 1.5 : 1.85;
    this.loader.max = q === 'low' ? 8 : 14;
  }

  // ----- aukščių duomenys -----
  /** Grąžina aukščių šaltinį plytelei (galbūt protėvio dalį) arba null (tada užsako). */
  elevFor(z, x, y, prio) {
    const ez = Math.max(0, Math.min(z - ELEV_UP, ELEV_MAX)), dz = z - ez;
    const ax = x >> dz, ay = y >> dz;
    const key = ez + '/' + wrapX(ax, ez) + '/' + ay;
    const e = this.elev.get(key);
    if (e) {
      e.used = this.frameNo;
      const s = 1 / 2 ** dz;
      return { data: e.data, ox: (x - ax * 2 ** dz) * s, oy: (y - ay * 2 ** dz) * s, s };
    }
    this.loader.request('e' + key, prio, async (signal) => {
      try {
        const { bmp } = await fetchBitmap(SOURCES.elev(ez, wrapX(ax, ez), ay), signal, true);
        this.elev.set(key, { data: decodeTerrarium(bmp), used: this.frameNo, z: ez });
        bmp.close && bmp.close();
      } catch (err) {
        if (err.name !== 'AbortError') this.elev.set(key, { data: null, used: this.frameNo, z: ez }); // nėra duomenų – lyguma
      }
    });
    return null;
  }

  // ----- tekstūros -----
  texFor(z, x, y, prio) {
    const own = z + '/' + wrapX(x, z) + '/' + y;
    const e = this.img.get(own);
    if (!e) this.requestImg(z, x, y, own, prio);
    for (let d = 0; d <= z; d++) {
      const zz = z - d, key = zz + '/' + wrapX(x >> d, zz) + '/' + (y >> d);
      const t = this.img.get(key);
      if (t && t.tex) {
        t.used = this.frameNo;
        const s = 1 / 2 ** d;
        return { tex: t.tex, ox: (x - (x >> d) * 2 ** d) * s, oy: (y - (y >> d) * 2 ** d) * s, s, d };
      }
    }
    return { tex: this.blank, ox: 0, oy: 0, s: 1, d: 99 };
  }

  requestImg(z, x, y, key, prio) {
    this.loader.request('i' + key, prio, async (signal) => {
      try {
        const { bmp, bytes } = await fetchBitmap(SOURCES.img(z, wrapX(x, z), y), signal, false);
        // Esri ten, kur nėra detalių nuotraukų, grąžina mažą „Map data not yet available“ plytelę
        this.imgSeen.add(key);
        if (z >= 10 && bytes < 2500) { this.img.set(key, { tex: null }); bmp.close && bmp.close(); return; }
        const tex = new THREE.Texture(bmp);
        tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = this.aniso; tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.needsUpdate = true;
        this.img.set(key, { tex, bmp, used: this.frameNo });
      } catch (err) {
        if (err.name !== 'AbortError') { this.img.set(key, { tex: null }); this.imgSeen.add(key); }
      }
    });
  }

  // ----- tinklelio kūrimas -----
  build(nk, z, x, y) {
    const src = this.elevFor(z, x, y, 0);
    if (!src) return null;
    const b = tileBounds(z, x, y);
    const [x0, z0] = this.frame.toLocal(b.minx, b.maxy);
    const size = b.size * this.frame.k;
    const N1 = N + 1, H = new Float32Array(N1 * N1);
    let hmin = 1e9, hmax = -1e9;
    for (let j = 0; j <= N; j++) {
      for (let i = 0; i <= N; i++) {
        let h = 0;
        if (src.data) {
          const px = Math.min(255, Math.max(0, (src.ox + (i / N) * src.s) * 256 - 0.5));
          const py = Math.min(255, Math.max(0, (src.oy + (j / N) * src.s) * 256 - 0.5));
          const ix = Math.min(254, px | 0), iy = Math.min(254, py | 0), fx = px - ix, fy = py - iy;
          const d = src.data, o = iy * 256 + ix;
          h = (d[o] * (1 - fx) + d[o + 1] * fx) * (1 - fy) + (d[o + 256] * (1 - fx) + d[o + 257] * fx) * fy;
        }
        H[j * N1 + i] = h;
        if (h < hmin) hmin = h; if (h > hmax) hmax = h;
      }
    }
    // Viršūnės + „sijonėliai“ (paslepia plyšius tarp skirtingo detalumo plytelių)
    const skirt = Math.min(400, size * 0.04 + 3);
    const nv = N1 * N1 + 4 * N1;
    const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    let v = 0;
    const put = (i, j, h) => { pos[v * 3] = (i / N) * size; pos[v * 3 + 1] = h; pos[v * 3 + 2] = (j / N) * size; uv[v * 2] = i / N; uv[v * 2 + 1] = j / N; return v++; };
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) put(i, j, H[j * N1 + i]);
    const idx = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * N1 + i, bb = a + 1, c = a + N1, d = c + 1;
      idx.push(a, c, bb, bb, c, d);
    }
    const edges = [
      (k) => [k, 0], (k) => [N, k], (k) => [N - k, N], (k) => [0, N - k],
    ];
    for (const e of edges) {
      const top = [], bot = [];
      for (let k = 0; k <= N; k++) { const [i, j] = e(k); top.push(j * N1 + i); bot.push(put(i, j, H[j * N1 + i] - skirt)); }
      for (let k = 0; k < N; k++) idx.push(top[k], bot[k], top[k + 1], top[k + 1], bot[k], bot[k + 1]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    const mat = new THREE.ShaderMaterial({
      uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.lights), {
        map: { value: this.blank }, uvT: { value: new THREE.Vector4(0, 0, 1, 0) }, fogColor: this.uFog, fogDist: this.uFogDist, boost: this.uBoost,
      }),
      vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, lights: true,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(x0, 0, z0);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    this.group.add(mesh);
    const node = { key: nk, z, x, y, mesh, H, x0, z0, size, hmin, hmax, texD: -1, used: 0 };
    this.nodes.set(nk, node);
    return node;
  }

  dispose(node) {
    this.group.remove(node.mesh);
    node.mesh.geometry.dispose(); node.mesh.material.dispose();
    this.nodes.delete(node.key);
  }

  /** Koordinačių pradžios poslinkis be perkrovimo: tiesiog pastumiame visus tinklelius. */
  shift(dx, dz) {
    for (const n of this.nodes.values()) {
      n.x0 += dx; n.z0 += dz;
      n.mesh.position.x += dx; n.mesh.position.z += dz; n.mesh.updateMatrix();
    }
  }

  /** Persikėlus pradžios tašką visus tinklelius reikia perskaičiuoti (duomenys lieka talpykloje). */
  reset() { for (const n of [...this.nodes.values()]) this.dispose(n); this.shown.clear(); }

  // ----- aukštis bet kuriame taške (pagal tai, kas nupiešta) -----
  heightAt(x, z) {
    const [mx, my] = this.frame.toMerc(x, z);
    for (let zz = this.maxZ; zz >= 0; zz--) {
      const s = CIRC / 2 ** zz;
      const tx = Math.floor((mx + CIRC / 2) / s), ty = Math.floor((CIRC / 2 - my) / s);
      const n = this.shown.get(zz + '/' + tx + '/' + ty);
      if (!n) continue;
      this.hz = zz;
      let fx = ((x - n.x0) / n.size) * N, fy = ((z - n.z0) / n.size) * N;
      fx = Math.min(N - 1e-6, Math.max(0, fx)); fy = Math.min(N - 1e-6, Math.max(0, fy));
      const i = fx | 0, j = fy | 0, u = fx - i, w = fy - j, N1 = N + 1, H = n.H;
      const a = H[j * N1 + i], b = H[j * N1 + i + 1], c = H[(j + 1) * N1 + i], d = H[(j + 1) * N1 + i + 1];
      return u + w <= 1 ? a + (b - a) * u + (c - a) * w : d + (c - d) * (1 - u) + (b - d) * (1 - w);
    }
    this.hz = -1;
    return null;
  }

  /** Kokio detalumo plytelė dabar rodoma šiame taške (-1 – jokios). */
  zoomAt(x, z) { this.heightAt(x, z); return this.hz; }

  // ----- kas kadrą: kurias plyteles rodyti -----
  update(camera) {
    this.frameNo++;
    this.loader.tick();
    const cam = camera.position;
    const g = this.heightAt(cam.x, cam.z);
    if (g != null) this.camGround = g;
    this.projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreen);

    const [cmx, cmy] = this.frame.toMerc(cam.x, cam.z);
    const s0 = CIRC / 2 ** ROOT_Z;
    const rx = Math.floor((cmx + CIRC / 2) / s0), ry = Math.floor((CIRC / 2 - cmy) / s0);
    const out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const y = ry + dy;
      if (y < 0 || y >= 2 ** ROOT_Z) continue;
      if (this.elevFor(ROOT_Z, rx + dx, y, -10)) this.select(ROOT_Z, rx + dx, y, cam, out);
    }

    const shown = new Map();
    for (const t of out) {
      const [z, x, y, prio] = t;
      const nk = z + '/' + x + '/' + y;
      let node = this.nodes.get(nk) || this.build(nk, z, x, y);
      if (!node) continue;
      node.used = this.frameNo;
      node.mesh.visible = true;
      const tx = this.texFor(z, x, y, prio);
      const m = node.mesh.material.uniforms;
      if (m.map.value !== tx.tex) { m.map.value = tx.tex; m.uvT.value.set(tx.ox, tx.oy, tx.s, 0); }
      shown.set(nk, node);
    }
    for (const n of this.shown.values()) if (!shown.has(n.key)) n.mesh.visible = false;
    this.shown = shown;

    // Senų tinklelių ir tekstūrų valymas
    if (this.nodes.size > 600) {
      const old = [...this.nodes.values()].filter((n) => !shown.has(n.key)).sort((a, b) => a.used - b.used);
      for (let i = 0; i < old.length && this.nodes.size > 450; i++) this.dispose(old[i]);
    }
    if (this.img.size > 900) {
      const old = [...this.img.entries()].filter(([, t]) => t.tex && this.frameNo - t.used > 30).sort((a, b) => a[1].used - b[1].used);
      for (let i = 0; i < old.length && this.img.size > 650; i++) {
        const [k, t] = old[i];
        t.tex.dispose(); t.bmp && t.bmp.close && t.bmp.close();
        this.img.delete(k);
      }
      for (const n of this.nodes.values()) if (!shown.has(n.key)) n.mesh.material.uniforms.map.value = this.blank;
    }
    // Aukščių talpykla: išmetame tik seniai nenaudotus ir niekada – stambiausių lygių
    if (this.elev.size > 1500) {
      const old = [...this.elev.entries()].filter(([, e]) => e.z > 7 && this.frameNo - e.used > 600).sort((a, b) => a[1].used - b[1].used);
      for (let i = 0; i < old.length && this.elev.size > 1100; i++) this.elev.delete(old[i][0]);
    }
  }

  select(z, x, y, cam, out) {
    const b = tileBounds(z, x, y);
    const [x0, z0] = this.frame.toLocal(b.minx, b.maxy);
    const size = b.size * this.frame.k;
    const dx = Math.max(x0 - cam.x, 0, cam.x - (x0 + size));
    const dz = Math.max(z0 - cam.z, 0, cam.z - (z0 + size));
    const d = Math.hypot(dx, dz, Math.max(0, cam.y - this.camGround));
    const prio = d / size + (z < 9 ? -2 : 0);
    let split = z < this.maxZ && d < size * this.splitK;
    if (split && d > size * 0.25) {
      const n = this.nodes.get(z + '/' + x + '/' + y);
      const lo = n ? n.hmin - 30 : -100, hi = n ? n.hmax + 30 : 9000;
      this.box.min.set(x0, lo - (d * d) / 12742000, z0); this.box.max.set(x0 + size, hi, z0 + size);
      if (!this.frustum.intersectsBox(this.box)) split = d < size * 0.8;
    }
    if (split) {
      // Detalizuojame tik kai šios plytelės nuotrauka jau yra – vaizdas ryškėja nuo bendro prie detalaus
      let ok = z < 3 || this.imgSeen.has(z + '/' + wrapX(x, z) + '/' + y);
      for (let k = 0; k < 4; k++) if (!this.elevFor(z + 1, 2 * x + (k & 1), 2 * y + (k >> 1), prio - 1)) ok = false;
      if (ok) {
        for (let k = 0; k < 4; k++) this.select(z + 1, 2 * x + (k & 1), 2 * y + (k >> 1), cam, out);
        return;
      }
    }
    out.push([z, x, y, prio]);
  }

  setFog(alt) {
    this.uFogDist.value = Math.min(260000, 45000 + Math.max(0, alt) * 14);
  }
}
