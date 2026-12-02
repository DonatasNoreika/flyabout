// Atskira gija: iš OpenStreetMap vektorinių plytelių (OpenFreeMap) sukuria 3D pastatus ir miškų medžius.
// Gauna: plytelės z/x/y, adresų šablonus ir koordinačių mastelį k. Grąžina paruoštus geometrijos masyvus.
import { VectorTile } from '@mapbox/vector-tile';
import Pbf from 'pbf';
import earcut from 'earcut';

const CIRC = 2 * Math.PI * 6378137;
const fill = (t, z, x, y) => t.replace('{z}', z).replace('{x}', x).replace('{y}', y);
const WALLS = [[232, 226, 214], [217, 212, 203], [239, 233, 220], [207, 200, 187], [227, 217, 198], [214, 218, 223], [201, 184, 166], [236, 222, 200]];

const NAMED = { white: 'ffffff', lightgrey: 'd3d3d3', lightgray: 'd3d3d3', grey: 'a0a0a0', gray: 'a0a0a0', beige: 'e8dcc0', yellow: 'e8d37a', red: 'b5523b', brown: '8b5a3c', pink: 'e8b8b0', orange: 'd9893f', cream: 'f2ead2', tan: 'd2b48c', silver: 'c0c0c0', green: '7f9c6a', blue: '7a96b8' };
function osmColour(v) { // OSM building:colour -> tiesinė RGB arba null
  if (typeof v !== 'string') return null;
  let h = v.trim().toLowerCase();
  if (NAMED[h]) h = NAMED[h]; else if (h[0] === '#') h = h.slice(1); else return null;
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  if (!/^[0-9a-f]{6}$/.test(h)) return null;
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  if (c[0] + c[1] + c[2] < 120) return null; // per tamsios sienos atrodo kaip skylės
  return c.map((x) => Math.pow(x / 255, 2.2));
}

async function bitmap(url) {
  const r = await fetch(url, { mode: 'cors' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

function pixels(bmps, n) { // n×n plytelių mozaika -> RGBA
  const W = 256 * n, c = new OffscreenCanvas(W, W), ctx = c.getContext('2d', { willReadFrequently: true });
  bmps.forEach((b, i) => { if (b) ctx.drawImage(b, (i % n) * 256, ((i / n) | 0) * 256, 256, 256); });
  return { data: ctx.getImageData(0, 0, W, W).data, W };
}

// Sutherland–Hodgman: žiedo apkarpymas iki plytelės kvadrato
function clip(ring, E) {
  let pts = ring;
  const edges = [[(p) => p[0] >= 0, (a, b) => { const t = -a[0] / (b[0] - a[0]); return [0, a[1] + t * (b[1] - a[1])]; }],
    [(p) => p[0] <= E, (a, b) => { const t = (E - a[0]) / (b[0] - a[0]); return [E, a[1] + t * (b[1] - a[1])]; }],
    [(p) => p[1] >= 0, (a, b) => { const t = -a[1] / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), 0]; }],
    [(p) => p[1] <= E, (a, b) => { const t = (E - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), E]; }]];
  for (const [inside, cut] of edges) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const ia = inside(a), ib = inside(b);
      if (ia) out.push(a);
      if (ia !== ib) out.push(cut(a, b));
    }
    pts = out;
    if (pts.length < 3) return null;
  }
  return pts;
}

const area = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };

function polygons(geom) { // MVT žiedai -> [išorinis, ...skylės]
  const out = [];
  for (const ring of geom) {
    const pts = ring.map((p) => [p.x, p.y]);
    if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
    if (pts.length < 3) continue;
    const a = area(pts);
    if (a > 0) out.push([pts]); else if (out.length) out[out.length - 1].push(pts);
  }
  return out;
}

function pointInPoly(x, y, rings) {
  let inside = false;
  for (const r of rings) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const a = r[i], b = r[j];
      if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
  }
  return inside;
}

class Buf {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.i = []; this.v = 0; }
  vert(x, y, z, nx, ny, nz, r, g, b, u, w) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(r, g, b); this.uv.push(u, w); return this.v++; }
  out() { return { p: new Float32Array(this.p), n: new Float32Array(this.n), c: new Float32Array(this.c), uv: new Float32Array(this.uv), i: this.v > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i) }; }
}

async function build({ z, x, y, vec, elev, img, k, trees }) {
  const S = CIRC / 2 ** z, minx = -CIRC / 2 + x * S, maxy = CIRC / 2 - y * S;
  const size = S * k;
  const [vecRes, elevBmp, imgBmps] = await Promise.all([
    fetch(fill(vec, z, x, y), { mode: 'cors' }).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null),
    bitmap(fill(elev, z - 1, x >> 1, y >> 1)).catch(() => null),
    Promise.all([0, 1, 2, 3].map((i) => bitmap(fill(img, z + 1, 2 * x + (i & 1), 2 * y + (i >> 1))).catch(() => null))),
  ]);
  if (!vecRes) return { empty: true };
  const tile = new VectorTile(new Pbf(vecRes));

  // Aukščiai (Terrarium, z-1 plytelė dengia 4 kartus didesnį plotą)
  let H = null;
  if (elevBmp) {
    const { data } = pixels([elevBmp], 1);
    H = new Float32Array(65536);
    for (let i = 0, j = 0; i < 65536; i++, j += 4) { const h = data[j] * 256 + data[j + 1] + data[j + 2] / 256 - 32768; H[i] = h < 0 ? 0 : h; }
  }
  const ox = (x & 1) * 0.5, oy = (y & 1) * 0.5;
  const ground = (u, v) => { // u,v – 0..1 plytelės viduje
    if (!H) return 0;
    const px = Math.min(255, Math.max(0, (ox + u * 0.5) * 256 - 0.5)), py = Math.min(255, Math.max(0, (oy + v * 0.5) * 256 - 0.5));
    const ix = Math.min(254, px | 0), iy = Math.min(254, py | 0), fx = px - ix, fy = py - iy, o = iy * 256 + ix;
    return (H[o] * (1 - fx) + H[o + 1] * fx) * (1 - fy) + (H[o + 256] * (1 - fx) + H[o + 257] * fx) * fy;
  };
  // Stogų spalvos iš palydovo nuotraukos
  const pic = imgBmps.some(Boolean) ? pixels(imgBmps, 2) : null;
  const roofColor = (u, v, seed) => {
    if (!pic) { const g = 0.38 + (seed % 7) * 0.03; return [g, g * 0.97, g * 0.95]; }
    let r = 0, g = 0, b = 0, n = 0;
    const cx = Math.round(u * 512), cy = Math.round(v * 512);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const px = Math.min(511, Math.max(0, cx + dx)), py = Math.min(511, Math.max(0, cy + dy)), o = (py * 512 + px) * 4;
      r += pic.data[o]; g += pic.data[o + 1]; b += pic.data[o + 2]; n++;
    }
    const f = (c) => Math.pow(Math.min(1, ((c / n / 255) * 1.15 + 0.04)), 2.2); // į tiesinę erdvę
    return [f(r), f(g), f(b)];
  };

  const walls = new Buf(), roofs = new Buf();
  const fpOff = [0], fpXY = [], fpTop = [], fpBox = [];
  let count = 0;
  const L = tile.layers.building;
  if (L) {
    const E = L.extent, sc = size / E;
    for (let fi = 0; fi < L.length; fi++) {
      const f = L.feature(fi), pr = f.properties;
      if (f.type !== 3 || pr.hide_3d) continue;
      let h = +pr.render_height || 6; const mh = +pr.render_min_height || 0;
      if (h - mh < 1) continue;
      for (const poly of polygons(f.loadGeometry())) {
        const rings = poly.map((r) => clip(r, E)).filter(Boolean);
        if (!rings.length || area(rings[0]) <= 0) continue;
        const outer = rings[0];
        let cx = 0, cy = 0, gmin = 1e9;
        for (const p of outer) { cx += p[0]; cy += p[1]; }
        cx /= outer.length; cy /= outer.length;
        for (const p of outer) gmin = Math.min(gmin, ground(p[0] / E, p[1] / E));
        const gc = ground(cx / E, cy / E);
        const seed = (Math.abs(Math.round(cx * 7 + cy * 13 + h * 17)) >>> 0);
        const wc = osmColour(pr.colour) || WALLS[seed % WALLS.length].map((c) => Math.pow(c / 255, 2.2));
        const rc = roofColor(cx / E, cy / E, seed);
        const top = gc + h, bot = mh > 0 ? gc + mh : gmin - 1.5;
        const windows = h >= 4.5;
        // Sienos
        for (const r of rings) {
          let cum = 0;
          for (let i = 0; i < r.length; i++) {
            const a = r[i], b = r[(i + 1) % r.length];
            const onEdge = (a[0] === b[0] && (a[0] <= 0 || a[0] >= E)) || (a[1] === b[1] && (a[1] <= 0 || a[1] >= E));
            const ax = a[0] * sc, az = a[1] * sc, bx = b[0] * sc, bz = b[1] * sc;
            const len = Math.hypot(bx - ax, bz - az);
            if (onEdge || len < 0.05) continue;
            const nx = (bz - az) / len, nz = -(bx - ax) / len;
            const u0 = windows ? cum / 3.4 : 0.02, u1 = windows ? (cum + len) / 3.4 : 0.02;
            const v0 = windows ? (bot - gc) / 3.1 : 0.02, v1 = windows ? (top - gc) / 3.1 : 0.02;
            const s = 0.86 + ((i * 31 + seed) % 5) * 0.03; // šiek tiek skirtingas apšvietimas
            const q = walls.vert(ax, bot, az, nx, 0, nz, wc[0] * s, wc[1] * s, wc[2] * s, u0, v0);
            walls.vert(bx, bot, bz, nx, 0, nz, wc[0] * s, wc[1] * s, wc[2] * s, u1, v0);
            walls.vert(bx, top, bz, nx, 0, nz, wc[0] * s, wc[1] * s, wc[2] * s, u1, v1);
            walls.vert(ax, top, az, nx, 0, nz, wc[0] * s, wc[1] * s, wc[2] * s, u0, v1);
            walls.i.push(q, q + 1, q + 2, q, q + 2, q + 3);
            cum += len;
          }
        }
        // Stogas
        const flat = [], holes = [];
        rings.forEach((r, ri) => { if (ri) holes.push(flat.length / 2); for (const p of r) flat.push(p[0] * sc, p[1] * sc); });
        const tri = earcut(flat, holes, 2);
        const base = roofs.v;
        for (let i = 0; i < flat.length; i += 2) roofs.vert(flat[i], top, flat[i + 1], 0, 1, 0, rc[0], rc[1], rc[2], 0, 0);
        for (let i = 0; i < tri.length; i += 3) roofs.i.push(base + tri[i], base + tri[i + 2], base + tri[i + 1]);
        // Kontūras susidūrimams
        let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
        for (const p of outer) { const px = p[0] * sc, pz = p[1] * sc; fpXY.push(px, pz); x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz); }
        fpOff.push(fpXY.length / 2); fpTop.push(top, bot); fpBox.push(x0, z0, x1, z1);
        count++;
      }
    }
  }

  // Keliai (atsiradimo vietai parinkti): 1 – tinka lėktuvui ir žmogui, 2 – tik žmogui
  const roadOff = [0], roadXY = [], roadCls = [];
  const TR = tile.layers.transportation;
  if (TR) {
    const E = TR.extent, sc = size / E;
    const BIG = new Set(['minor', 'tertiary', 'secondary', 'primary', 'trunk', 'service']);
    const SMALL = new Set(['track', 'path']);
    for (let fi = 0; fi < TR.length; fi++) {
      const f = TR.feature(fi), pr = f.properties;
      if (f.type !== 2 || pr.brunnel === 'bridge' || pr.brunnel === 'tunnel' || pr.ramp) continue;
      const code = BIG.has(pr.class) ? 1 : SMALL.has(pr.class) ? 2 : 0;
      if (!code) continue;
      for (const line of f.loadGeometry()) {
        if (line.length < 2) continue;
        for (const p of line) roadXY.push(p.x * sc, p.y * sc);
        roadOff.push(roadXY.length / 2); roadCls.push(code);
      }
    }
  }

  // Miškai: medžiai pagal tinklelį su atsitiktiniu poslinkiu
  const T = [];
  const LC = trees ? tile.layers.landcover : null;
  if (LC) {
    const E = LC.extent, sc = size / E, step = 11 / sc, MAX = 4500;
    let rnd = (x * 73856093) ^ (y * 19349663);
    const rand = () => { rnd = (rnd * 1103515245 + 12345) & 0x7fffffff; return rnd / 0x7fffffff; };
    for (let fi = 0; fi < LC.length && T.length < MAX * 5; fi++) {
      const f = LC.feature(fi), cl = f.properties.class;
      if (f.type !== 3 || (cl !== 'wood' && cl !== 'forest')) continue;
      for (const poly of polygons(f.loadGeometry())) {
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const p of poly[0]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
        x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(E, x1); y1 = Math.min(E, y1);
        for (let gy = y0; gy < y1 && T.length < MAX * 5; gy += step) for (let gx = x0; gx < x1; gx += step) {
          const px = gx + (rand() - 0.5) * step * 0.9, py = gy + (rand() - 0.5) * step * 0.9;
          if (px < 0 || py < 0 || px > E || py > E || !pointInPoly(px, py, poly)) continue;
          T.push(px * sc, ground(px / E, py / E), py * sc, 0.75 + rand() * 0.6, rand() < 0.6 ? 0 : 1);
          if (T.length >= MAX * 5) break;
        }
      }
    }
  }

  return {
    size, count, walls: walls.out(), roofs: roofs.out(), trees: new Float32Array(T),
    fp: { off: new Uint32Array(fpOff), xy: new Float32Array(fpXY), top: new Float32Array(fpTop), box: new Float32Array(fpBox) },
    roads: { off: new Uint32Array(roadOff), xy: new Float32Array(roadXY), cls: new Uint8Array(roadCls) },
  };
}

self.onmessage = async (e) => {
  const job = e.data;
  try {
    const r = await build(job);
    const tr = [];
    if (!r.empty) {
      for (const g of [r.walls, r.roofs]) tr.push(g.p.buffer, g.n.buffer, g.c.buffer, g.uv.buffer, g.i.buffer);
      tr.push(r.trees.buffer, r.fp.off.buffer, r.fp.xy.buffer, r.fp.top.buffer, r.fp.box.buffer, r.roads.off.buffer, r.roads.xy.buffer, r.roads.cls.buffer);
    }
    self.postMessage({ id: job.id, ...r }, tr);
  } catch (err) {
    self.postMessage({ id: job.id, error: String(err && err.message || err) });
  }
};
