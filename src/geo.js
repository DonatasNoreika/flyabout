// Geografinės koordinatės: Web Mercator ir vietinė koordinačių sistema (metrais).
// Vietinė sistema: x – į rytus, z – į pietus, y – aukštis virš jūros lygio.

export const R = 6378137;
export const CIRC = 2 * Math.PI * R;
const D = Math.PI / 180;

export function lonLatToMerc(lon, lat) {
  lat = Math.max(-85, Math.min(85, lat));
  return [R * lon * D, R * Math.log(Math.tan(Math.PI / 4 + (lat * D) / 2))];
}

export function mercToLonLat(x, y) {
  return [x / R / D, (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) / D];
}

/** Plytelės ribos Mercator metrais (y į šiaurę). */
export function tileBounds(z, x, y) {
  const s = CIRC / 2 ** z;
  const minx = -CIRC / 2 + x * s;
  const maxy = CIRC / 2 - y * s;
  return { minx, maxx: minx + s, miny: maxy - s, maxy, size: s };
}

export function tileAt(mx, my, z) {
  const n = 2 ** z, s = CIRC / n;
  let x = Math.floor((mx + CIRC / 2) / s);
  let y = Math.floor((CIRC / 2 - my) / s);
  x = ((x % n) + n) % n;
  y = Math.max(0, Math.min(n - 1, y));
  return [x, y];
}

/** Vietinė sistema, kurios pradžia – tam tikras taškas Žemėje. */
export class Frame {
  constructor(lat, lon) { this.set(lat, lon); }
  set(lat, lon) {
    this.lat = lat; this.lon = lon; this.kLat = lat;
    [this.ox, this.oy] = lonLatToMerc(lon, lat);
    this.k = Math.cos(lat * D);
  }
  /** Perkelia pradžią, mastelio k nekeisdamas. Grąžina [dx, dz], kiek pasislenka visi taškai. */
  shiftTo(lat, lon) {
    const [nx, ny] = lonLatToMerc(lon, lat);
    const d = [-(nx - this.ox) * this.k, (ny - this.oy) * this.k];
    this.ox = nx; this.oy = ny; this.lat = lat; this.lon = lon;
    return d;
  }
  toLocal(mx, my) { return [(mx - this.ox) * this.k, -(my - this.oy) * this.k]; }
  toMerc(x, z) { return [this.ox + x / this.k, this.oy - z / this.k]; }
  lonLat(x, z) { const [mx, my] = this.toMerc(x, z); return mercToLonLat(mx, my); }
  fromLonLat(lon, lat) { const [mx, my] = lonLatToMerc(lon, lat); return this.toLocal(mx, my); }
}
