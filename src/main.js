// Skrydis po pasaulį – supaprastinta internetinė versija.
import * as THREE from 'three';
import { Frame } from './geo.js';
import { Terrain } from './tiles.js';
import { Sky } from './sky.js';
import { Person } from './person.js';
import { Plane, GEAR } from './plane.js';
import { Input } from './input.js';
import { Buildings } from './buildings.js';
import { t, setLang, getLang } from './i18n.js';
import { Music } from './music.js';
import { Spawner } from './spawn.js';
import { track, tickPlaytime } from './stats.js';
import { Maps } from './map.js';
import { Touch, touchOnly } from './touch.js';

const $ = (id) => document.getElementById(id);

// [pavadinimas LT, pavadinimas EN, platuma, ilguma]
export const PLACES = [
  ['Vilnius – Katedros aikštė', 'Vilnius – Cathedral Square', 54.68570, 25.28700],
  ['Trakų pilis', 'Trakai Island Castle', 54.65190, 24.93390],
  ['Nida – Parnidžio kopa', 'Nida – Parnidis Dune', 55.29590, 20.98370],
  ['Kauno pilis', 'Kaunas Castle', 54.89880, 23.88520],
  ['Ryga – Senamiestis', 'Riga – Old Town', 56.94880, 24.10630],
  ['Paryžius – Eifelio bokštas', 'Paris – Eiffel Tower', 48.85710, 2.29560],
  ['Alpės – Materhornas', 'Alps – Matterhorn', 45.99340, 7.67450],
  ['Norvegija – Geirangerio fjordas', 'Norway – Geirangerfjord', 62.10180, 7.20600],
  ['Islandija – Tingvelyras', 'Iceland – Þingvellir', 64.25590, -21.12950],
  ['Niujorkas – Manhatanas', 'New York – Manhattan', 40.75800, -73.98550],
  ['Didysis kanjonas', 'Grand Canyon', 36.05700, -112.14010],
  ['Rio de Žaneiras', 'Rio de Janeiro', -22.95190, -43.21050],
  ['Fudzijama', 'Mount Fuji', 35.33350, 138.72660],
  ['Himalajai – Everestas', 'Himalayas – Everest', 27.98810, 86.92500],
];
const placeLabel = (p) => (getLang() === 'en' ? p[1] : p[0]);
const WARPS = [1, 5, 20, 60];

// ---------- Nustatymai ----------
const settings = { quality: 'high', invert: false, lang: 'lt', musicOn: true, musicVol: 60, musicVideo: true, minimap: true, touch: 'auto' };
try { Object.assign(settings, JSON.parse(localStorage.getItem('pasaulis.nust') || '{}')); } catch (e) { /* nėra saugyklos */ }
try { if (touchOnly() && !('quality' in JSON.parse(localStorage.getItem('pasaulis.nust') || '{}'))) settings.quality = 'medium'; } catch (e) { /* */ } // telefonams – vidutinė grafika
if (!(settings.v >= 2)) { settings.musicVideo = false; settings.v = 2; } // nuo šiol vaizdo langelis pagal nutylėjimą išjungtas
const saveSettings = () => { try { localStorage.setItem('pasaulis.nust', JSON.stringify(settings)); } catch (e) { /* */ } };

// ---------- Scena ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
$('game').appendChild(renderer.domElement);
const canvas = renderer.domElement;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 4e6);
// Saulė: šiaurės pusrutulyje – pietryčiuose, pietų – šiaurės rytuose (taip šešėliai krenta ta pačia kryptimi
// kaip ir daugumoje palydovo nuotraukų, darytų priešpiet)
const sunDir = new THREE.Vector3();
function sunFor(lat) {
  const az = (lat >= 0 ? 150 : 30) * Math.PI / 180, el = 42 * Math.PI / 180;
  return sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
}
sunFor(PLACES[0][2]);
scene.add(new THREE.HemisphereLight(0xd8e8ff, 0x7a7262, 2.0));
const sun = new THREE.DirectionalLight(0xfff0d8, 2.8);
sun.castShadow = true;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.4; sun.shadow.intensity = 0.62;
sun.shadow.camera.near = 50; sun.shadow.camera.far = 7000;
scene.add(sun, sun.target);
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const sky = new Sky(scene, sunDir);
let shadowR = 0;
/** Šešėliai tik 3D objektams (pastatams, medžiams, lėktuvui, žmogui); žemės nuotraukose šešėliai jau yra. */
function applyShadows(q) {
  const on = q !== 'low';
  if (renderer.shadowMap.enabled !== on) {
    renderer.shadowMap.enabled = on;
    scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((mm) => { mm.needsUpdate = true; }); });
  }
  const size = q === 'high' ? 4096 : 2048;
  if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
}

const frame = new Frame(PLACES[0][2], PLACES[0][3]);
const terrain = new Terrain(scene, renderer, frame);
terrain.setQuality(settings.quality);
applyShadows(settings.quality);
const buildings = new Buildings(scene, frame, renderer);
buildings.setQuality(settings.quality);
buildings.init();
const blocked = (x, z, y) => buildings.hit(x, z, y) != null;
const spawner = new Spawner(buildings, terrain);
const input = new Input(canvas);
const touch = new Touch(input, canvas, settings.touch);
const person = new Person(scene);
const plane = new Plane(scene);

// Šešėlio dėmės po žmogumi ir lėktuvu
function blobTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.6, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const btex = blobTexture();
function makeBlob(sx, sz) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), new THREE.MeshBasicMaterial({ map: btex, transparent: true, depthWrite: false }));
  m.geometry.rotateX(-Math.PI / 2); m.renderOrder = 2; scene.add(m); return m;
}
const personBlob = makeBlob(1.0, 1.0), planeBlob = makeBlob(10.5, 9);

// ---------- Būsena ----------
let mode = 'walk';                 // 'walk' | 'fly'
let camYaw = 0, camPitch = 0.28, camDist = 6, firstPerson = false;
let flyYaw = 0, flyPitch = 0.16, flyDist = 20, cockpit = false, camHead = 0;
let warpI = 0, pending = null, started = false, paused = false;
function setPause(p) { paused = p; $('paused').classList.toggle('on', p); }

// ---------- Pranešimai ----------
let toastTimer = 0;
function toast(t, ms = 2600) {
  const el = $('toast'); el.textContent = t; el.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), ms);
}

// ---------- Persikėlimas ----------
function teleport(lat, lon, name) {
  if (started) track('Kelionė', { vieta: name });
  frame.set(lat, lon);
  terrain.reset(); buildings.reset();
  if (mode === 'fly') {
    plane.pos.set(0, plane.pos.y, 0); plane.frozen = true;
  } else {
    person.pos.set(0, 0, 0); person.vy = 0; plane.frozen = true;
  }
  pending = { t0: performance.now(), name };
  $('travel').textContent = t('travel', name);
  $('travel').classList.add('on');
  placeName = name; lastGeo = null;
}

function finishTeleport() {
  const g = terrain.heightAt(0, 0) ?? 0;
  if (mode === 'fly') {
    const hd = plane.mode === 'air' ? Math.atan2(-plane.forward(tmpV).x, -tmpV.z) : plane.heading;
    plane.frozen = false;
    plane.placeAir(0, g + 600, 0, hd, 55);
  } else {
    // Ieškome saugios vietos ant kelio: lėktuvas – ant tiesios gatvės, žmogus – šalia jo
    const sp = spawner.find(0, 0);
    if (sp && sp.person) {
      const p = sp.person;
      person.pos.set(p.x, terrain.heightAt(p.x, p.z) ?? g, p.z);
      person.yaw = p.yaw; camYaw = p.yaw; person.vy = 0;
    } else person.pos.y = g;
    if (sp && sp.plane) placePlane(sp.plane);
    else parkPlaneBeside();
  }
  $('travel').classList.remove('on');
  toast(pending.name);
  pending = null;
}

function placePlane(p) {
  plane.frozen = false;
  plane.place(p.x, p.z, p.heading, terrain.heightAt(p.x, p.z) ?? person.pos.y);
}
/** Lėktuvas – ant artimiausio tinkamo kelio; jei tokio nėra – tiesiog šalia žmogaus. */
function parkPlaneNearPerson() {
  const p = spawner.findPlane(person.pos.x, person.pos.z, 150) || spawner.findPlane(person.pos.x, person.pos.z, 500);
  if (p) placePlane(p); else parkPlaneBeside();
}
function parkPlaneBeside() {
  const d = 22, a = person.yaw;
  const x = person.pos.x - Math.sin(a) * d, z = person.pos.z - Math.cos(a) * d;
  plane.frozen = false;
  plane.place(x, z, a + Math.PI / 2, terrain.heightAt(x, z) ?? person.pos.y);
}

// Kai nutolstame nuo pradžios taško – perkeliame koordinačių pradžią (tikslumui išlaikyti)
function rebase() {
  const f = mode === 'fly' ? plane.pos : person.pos;
  if (Math.abs(f.x) < 15000 && Math.abs(f.z) < 15000) return;
  const [lon, lat] = frame.lonLat(f.x, f.z);
  if (Math.abs(lat - frame.kLat) < 1.5) {
    // Įprastai: tik pastumiame pasaulį – nieko nereikia krauti iš naujo
    const [dx, dz] = frame.shiftTo(lat, lon);
    for (const p of [person.pos, plane.pos]) { p.x += dx; p.z += dz; }
    terrain.shift(dx, dz); buildings.shift(dx, dz);
    return;
  }
  // Labai toli į šiaurę ar pietus – perskaičiuojame mastelį
  const old = new Frame(frame.lat, frame.lon); old.k = frame.k; old.ox = frame.ox; old.oy = frame.oy;
  frame.set(lat, lon);
  for (const p of [person.pos, plane.pos]) {
    const [lo, la] = old.lonLat(p.x, p.z);
    const [x, z] = frame.fromLonLat(lo, la);
    p.x = x; p.z = z;
  }
  terrain.reset(); buildings.reset();
}

// ---------- Įlipimas / išlipimas ----------
function toggleVehicle() {
  if (mode === 'walk') {
    if (person.pos.distanceTo(plane.pos) < 9) {
      mode = 'fly'; person.model.visible = false;
      track('Įlipo į lėktuvą');
      camHead = plane.heading; flyYaw = 0;
      toast(t(touch.on ? 'boardT' : input.pad ? 'boardPad' : 'boardKb'));
    } else toast(t('planeFar'));
  } else {
    if (plane.mode === 'ground' && plane.v < 2) {
      mode = 'walk'; person.model.visible = true;
      const h = plane.heading;
      person.pos.set(plane.pos.x - Math.cos(h) * 3.2, plane.pos.y - GEAR, plane.pos.z + Math.sin(h) * 3.2);
      person.yaw = h; camYaw = h; plane.throttle = 0;
    } else toast(t('exitStop'));
  }
}

// ---------- Vietos pavadinimas ----------
let placeName = PLACES[0][0], lastGeo = null, geoBusy = false;
async function reverseGeocode(lat, lon) {
  geoBusy = true;
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=${getLang()}&lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`);
    const j = await r.json();
    if (j && j.address) {
      const a = j.address;
      const local = a.city || a.town || a.village || a.municipality || a.county || a.state || '';
      placeName = [local, a.country].filter(Boolean).join(', ') || t('ocean');
    } else placeName = t('ocean');
  } catch (e) { /* nepavyko – paliekame senąjį */ }
  geoBusy = false;
}

// ---------- Paieška ----------
async function search(q) {
  const box = $('results');
  box.textContent = t('searching');
  track('Vietos paieška');           // pati paieškos frazė nesiunčiama (gali būti asmeninis adresas)
  try {
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=' + getLang() + '&q=' + encodeURIComponent(q));
    const list = await r.json();
    box.textContent = '';
    if (!list.length) { box.textContent = t('notFound'); return; }
    for (const it of list) {
      const b = document.createElement('button');
      b.className = 'res'; b.textContent = it.display_name;
      b.onclick = () => { closeMenu(); teleport(+it.lat, +it.lon, it.display_name.split(',').slice(0, 2).join(',')); };
      box.appendChild(b);
    }
  } catch (e) { box.textContent = t('searchFail'); }
}

// ---------- Muzika ----------
const music = new Music({
  volume: settings.musicVol, on: settings.musicOn, video: settings.musicVideo,
  save: (st) => { Object.assign(settings, st); saveSettings(); }, toast,
  onTrack: (title) => track('Kūrinys', { pavadinimas: title }),
});

// ---------- Žemėlapiai ----------
const maps = new Maps({
  show: settings.minimap,
  onTravel: (lat, lon) => teleport(lat, lon, t('mapPoint')),
  onToggle: (open) => { if (open && document.pointerLockElement) document.exitPointerLock(); },
});
$('minimap').onclick = () => maps.show();
$('touchmode').value = settings.touch;
$('touchmode').onchange = (e) => { settings.touch = e.target.value; touch.setMode(settings.touch); saveSettings(); };
$('minimap-on').checked = settings.minimap;
$('minimap-on').onchange = (e) => { settings.minimap = e.target.checked; maps.setMini(settings.minimap); saveSettings(); };

// ---------- Meniu ----------
function openMenu() { setPause(false); $('menu').classList.add('on'); music.setMenu(true); if (document.pointerLockElement) document.exitPointerLock(); }
function closeMenu() {
  if (!started) track('Žaidimo pradžia', { kalba: getLang(), pultelis: !!input.pad, grafika: settings.quality });
  $('menu').classList.remove('on'); music.setMenu(false); music.start(); // muzika pasileidžia vos išėjus iš meniu (pvz., pasirinkus kelionę)
  started = true; $('play').textContent = t('resume'); }
$('play').onclick = () => { closeMenu(); lock(); };
$('menubtn').onclick = () => openMenu();
$('searchform').addEventListener('submit', (e) => { e.preventDefault(); const q = $('q').value.trim(); if (q) search(q); });
const plist = $('places');
function renderPlaces() {
  plist.textContent = '';
  for (const p of PLACES) {
    const b = document.createElement('button'); b.className = 'place'; b.textContent = placeLabel(p);
    b.onclick = () => { closeMenu(); teleport(p[2], p[3], placeLabel(p)); };
    plist.appendChild(b);
  }
}
// Kalbos perjungimas
function applyLang(l) {
  settings.lang = l; saveSettings();
  setLang(l);
  renderPlaces();
  music.render();
  $('play').textContent = t(started ? 'resume' : 'play');
  $('langbtn').textContent = l === 'lt' ? 'EN' : 'LT';
  $('results').textContent = '';
  const pr = PLACES.find((p) => p[0] === placeName || p[1] === placeName);
  if (pr) placeName = placeLabel(pr); else lastGeo = null;   // kitą vietos pavadinimą parsiųsime nauja kalba
}
for (const b of document.querySelectorAll('[data-lang]')) b.onclick = () => { applyLang(b.dataset.lang); track('Kalba', { kalba: b.dataset.lang }); };
$('langbtn').onclick = () => { const l = getLang() === 'lt' ? 'en' : 'lt'; applyLang(l); track('Kalba', { kalba: l }); };
applyLang(settings.lang);
$('ver').textContent = 'v' + (typeof __VERSION__ !== 'undefined' ? __VERSION__ : 'dev');
$('quality').value = settings.quality;
$('quality').onchange = (e) => { settings.quality = e.target.value; terrain.setQuality(settings.quality); applyShadows(settings.quality); buildings.setQuality(settings.quality); buildings.reset(); saveSettings(); };
$('invert').checked = settings.invert;
$('invert').onchange = (e) => { settings.invert = e.target.checked; saveSettings(); };
function lock() { if (touch.on) return; try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* tempimas pele veiks */ } }
canvas.addEventListener('click', () => { if (!document.pointerLockElement && !$('menu').classList.contains('on')) lock(); });
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && maps.open) { maps.close(); return; }
  if (e.code === 'Escape') { if ($('menu').classList.contains('on')) { if (started) closeMenu(); } else openMenu(); }
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- Kamera ----------
const tmpV = new THREE.Vector3(), tmpT = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
function angLerp(a, b, k) { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; }

function updateCamera(dt) {
  const mx = input.mx * 0.0024, my = input.my * 0.0024;
  if (mode === 'walk') {
    camYaw -= mx; camPitch = Math.max(-1.2, Math.min(1.45, camPitch + my));
    if (input.wheel) camDist = Math.max(1.6, Math.min(60, camDist * (1 + input.wheel * 0.12)));
    person.model.visible = !firstPerson;
    const t = tmpT.set(person.pos.x, person.pos.y + 1.55, person.pos.z);
    camera.near = 0.08;
    if (firstPerson) {
      camera.position.set(person.pos.x, person.pos.y + 1.68, person.pos.z);
      camera.rotation.set(-camPitch * 0.8, camYaw, 0, 'YXZ');
    } else {
      const cp = Math.cos(camPitch);
      camera.position.set(t.x + Math.sin(camYaw) * cp * camDist, t.y + Math.sin(camPitch) * camDist, t.z + Math.cos(camYaw) * cp * camDist);
      clampCam();
      camera.lookAt(t);
    }
  } else {
    plane.forward(tmpV);
    const head = Math.atan2(-tmpV.x, -tmpV.z);
    camHead = angLerp(camHead, head, Math.min(1, dt * 2.5));
    flyYaw -= mx; flyPitch = Math.max(-1.2, Math.min(1.45, flyPitch + my));
    if (!input.drag && !document.pointerLockElement) flyYaw *= 1 - Math.min(1, dt * 0.8);
    if (input.wheel) flyDist = Math.max(9, Math.min(400, flyDist * (1 + input.wheel * 0.12)));
    if (cockpit) {
      camera.near = 0.08;
      camera.position.set(0, 0.82, -1.8).applyQuaternion(plane.q).add(plane.pos);
      tmpQ.setFromEuler(tmpE.set(-flyPitch * 0.6 + 0.1, flyYaw, 0, 'YXZ'));
      camera.quaternion.copy(plane.q).multiply(tmpQ);
    } else {
      camera.near = 0.3;
      const yaw = camHead + flyYaw, cp = Math.cos(flyPitch);
      const t = tmpT.copy(plane.pos); t.y += 1.6;
      camera.position.set(t.x + Math.sin(yaw) * cp * flyDist, t.y + Math.sin(flyPitch) * flyDist, t.z + Math.cos(yaw) * cp * flyDist);
      clampCam();
      camera.lookAt(t);
    }
  }
  camera.updateProjectionMatrix();
}
function clampCam() {
  const g = terrain.heightAt(camera.position.x, camera.position.z);
  if (g != null && camera.position.y < g + 0.5) camera.position.y = g + 0.5;
}

// ---------- HUD ----------
const hud = { mode: $('h-mode'), spd: $('h-spd'), alt: $('h-alt'), agl: $('h-agl'), hdg: $('h-hdg'), thr: $('h-thr'), thrbar: $('h-thrbar'), vs: $('h-vs'), pos: $('h-pos'), place: $('h-place'), warp: $('h-warp'), load: $('loadinfo'), hint: $('hint') };
let hudT = 0;
function updateHud(dt) {
  hudT += dt; if (hudT < 0.1) return; hudT = 0;
  const f = mode === 'fly' ? plane.pos : person.pos;
  const [lon, lat] = frame.lonLat(f.x, f.z);
  const fly = mode === 'fly';
  hud.mode.textContent = t(fly ? (plane.mode === 'air' ? 'flying' : 'onGround') : 'walk');
  const spd = fly ? plane.v : person.speed;
  hud.spd.textContent = Math.round(spd * 3.6) + ' km/h';
  const alt = fly ? plane.pos.y - GEAR : person.pos.y;
  hud.alt.textContent = Math.round(alt) + ' m';
  hud.agl.textContent = fly ? Math.round(plane.agl) + ' m' : '–';
  let hd;
  if (fly) { plane.forward(tmpV); hd = Math.atan2(tmpV.x, -tmpV.z); } else hd = -person.yaw;
  hd = ((hd * 180 / Math.PI) % 360 + 360) % 360;
  hud.hdg.textContent = Math.round(hd) + '° ' + t('compass')[Math.round(hd / 45) % 8];
  hud.thr.textContent = fly ? Math.round(plane.throttle * 100) + '%' : '–';
  hud.thrbar.style.width = (fly ? plane.throttle * 100 : 0) + '%';
  hud.vs.textContent = fly ? (plane.vs >= 0 ? '+' : '') + plane.vs.toFixed(1) + ' m/s' : '–';
  hud.pos.textContent = Math.abs(lat).toFixed(4) + '° ' + t(lat >= 0 ? 'N' : 'S') + ', ' + Math.abs(lon).toFixed(4) + '° ' + t(lon >= 0 ? 'E' : 'W');
  hud.place.textContent = placeName;
  hud.warp.textContent = '×' + WARPS[warpI];
  document.body.classList.toggle('fly', fly);
  const n = terrain.loader.count, nb = buildings.pending;
  hud.load.textContent = [n ? t('loadMaps', n) : '', nb ? t('loadBld', nb) : '', buildings.status ? t(buildings.status) : ''].filter(Boolean).join(' · ');
  let hint = '';
  const kind = touch.on ? 'T' : input.pad ? 'Pad' : 'Kb';
  if (!fly && person.pos.distanceTo(plane.pos) < 9) hint = t('hBoard' + kind);
  else if (fly && plane.mode === 'ground' && plane.v < 2 && plane.throttle === 0) hint = t('hThr' + kind);
  else if (fly && plane.mode === 'ground' && plane.v > 20) hint = t('hUp' + kind);
  $('tboard').textContent = t(fly ? 'tExit' : 'tBoard');
  hud.hint.textContent = hint;
  hud.hint.classList.toggle('on', !!hint);
  // Vietos pavadinimas atnaujinamas retai (Nominatim taisyklės)
  const now = performance.now();
  if (!geoBusy && !pending && (!lastGeo || (now - lastGeo.t > 20000 && Math.hypot(lat - lastGeo.lat, lon - lastGeo.lon) > 0.02))) {
    lastGeo = { t: now, lat, lon };
    if (now > 4000) reverseGeocode(lat, lon);
  }
}

// ---------- Lėktuvo valdymas: klaviatūra + Xbox pultelis ----------
const clamp1 = (v) => Math.max(-1, Math.min(1, v));
function flightCtl() {
  const k = (c) => (input.down(c) ? 1 : 0);
  let pitch = k('ArrowDown') - k('ArrowUp') - input.ax(1);          // ↓ / lazdelė nuo savęs – nosis aukštyn (lazdelė apversta)
  if (settings.invert) pitch = -pitch;
  return {
    pitch: clamp1(pitch),
    roll: clamp1(k('ArrowRight') - k('ArrowLeft') + input.ax(0)),
    yaw: clamp1(k('KeyD') - k('KeyA') + input.btn(5) - input.btn(4)),
    thr: clamp1(k('KeyW') + k('Equal') + k('NumpadAdd') - k('KeyS') - k('Minus') - k('NumpadSubtract') + input.btn(7) - input.btn(6)),
    brake: input.down('Space') || input.btn(1) > 0.5 || (input.btn(6) > 0.3 && plane.throttle === 0),
  };
}
input.onPad = () => { toast(t('pad')); track('Prijungtas pultelis'); };

// ---------- Pagrindinis ciklas ----------
let last = performance.now();
teleport(PLACES[0][2], PLACES[0][3], placeLabel(PLACES[0]));

function loop() {
  requestAnimationFrame(loop);
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const warp = WARPS[warpI];
  input.poll(dt);
  if (input.padHit(9)) { if ($('menu').classList.contains('on')) closeMenu(); else openMenu(); }
  else if (input.padHit(0) && $('menu').classList.contains('on')) closeMenu();
  const menuOpen = $('menu').classList.contains('on');

  if (!menuOpen && (input.hit('KeyM') || input.padHit(8))) maps.toggle();
  maps.pad(input, dt);
  if (!menuOpen && !maps.open) {
    if (input.hit('KeyE') || input.padHit(3)) toggleVehicle();
    if (input.hit('KeyV') || input.padHit(2)) { if (mode === 'walk') firstPerson = !firstPerson; else cockpit = !cockpit; }
    if (input.hit('KeyC') || input.padHit(11)) { flyYaw = 0; flyPitch = 0.16; camYaw = person.yaw; }
    if (input.hit('KeyT') || input.padHit(12)) { warpI = (warpI + 1) % WARPS.length; toast(t('warpT', WARPS[warpI])); }
    if (input.padHit(13)) { warpI = 0; toast(t('warpT', 1)); }
    if (input.hit('KeyL') && mode === 'walk') { parkPlaneNearPerson(); toast(t('planeCame')); }
    if (input.hit('KeyP') || input.hit('Pause')) setPause(!paused);
    if (input.hit('KeyK')) music.toggle();
    if (input.hit('KeyN') || input.padHit(15)) music.next(true);
    if (input.padHit(14)) music.prev();
    if (input.hit('KeyF')) { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); else document.exitFullscreen(); }
    if (input.hit('KeyH')) openMenu();
  }

  if (pending) {
    const z = terrain.zoomAt(0, 0);
    const ready = z >= Math.min(15, terrain.maxZ) && buildings.readyAt(0, 0);
    if (ready || (z >= 8 && now - pending.t0 > 14000) || now - pending.t0 > 25000) finishTeleport();
  }

  const active = !menuOpen && !pending && !paused && !maps.open;
  const frozen = paused || menuOpen || maps.open;                 // pauzė: niekas nejuda, bet galima apsidairyti
  if (!frozen && started && !pending) tickPlaytime(dt);
  if (frozen) { /* nieko neatnaujiname */ }
  else if (mode === 'walk') {
    if (active) person.update(dt, input, camYaw, terrain, warp, blocked);
    else person.update(dt, { down: () => false, hit: () => false }, camYaw, terrain, 1, blocked);
    plane.update(dt, null, terrain, 1, blocked);
  } else {
    plane.update(dt, active ? flightCtl() : null, terrain, warp, blocked);
    person.pos.copy(plane.pos);
  }
  for (const ev of plane.events) { toast(t(ev)); track({ takeoff: 'Pakilimas', landed: 'Nusileidimas', crash: 'Avarija', bump: 'Atsitrenkė į pastatą' }[ev] || ev); }
  plane.events.length = 0;
  rebase();

  updateCamera(dt);
  camera.updateMatrixWorld();
  terrain.update(camera);
  const gCam = terrain.heightAt(camera.position.x, camera.position.z) ?? 0;
  terrain.setFog(camera.position.y - gCam);
  sky.update(camera, camera.position.y, dt);
  if ((frame.lat >= 0) !== (sunDir.z > 0)) { sunFor(frame.lat); sky.setSun(sunDir); }
  const fg = terrain.heightAt((mode === 'fly' ? plane.pos : person.pos).x, (mode === 'fly' ? plane.pos : person.pos).z) ?? 0;
  buildings.update(mode === 'fly' ? plane.pos : person.pos, camera.position.y - fg);

  // Šešėliai ir šviesa
  const pg = terrain.heightAt(person.pos.x, person.pos.z);
  const shadows = renderer.shadowMap.enabled;
  personBlob.visible = !shadows && mode === 'walk' && pg != null;
  if (pg != null) personBlob.position.set(person.pos.x, pg + 0.06, person.pos.z);
  const lg = terrain.heightAt(plane.pos.x, plane.pos.z);
  planeBlob.visible = !shadows && lg != null && plane.agl < 120;
  if (lg != null) {
    planeBlob.position.set(plane.pos.x, lg + 0.08, plane.pos.z);
    planeBlob.rotation.y = plane.heading;
    if (plane.mode === 'air') { plane.forward(tmpV); planeBlob.rotation.y = Math.atan2(-tmpV.x, -tmpV.z); }
    planeBlob.material.opacity = Math.max(0, 1 - plane.agl / 120) * 0.9;
  }
  const focus = mode === 'fly' ? plane.pos : person.pos;
  // Šešėlių „langas“ seka žaidėją: pėsčiomis – detalus, skrendant – platesnis
  const R = mode === 'walk' ? 90 : Math.min(900, Math.max(140, 80 + plane.agl * 0.9));
  if (Math.abs(R - shadowR) > R * 0.15) {
    shadowR = R; const c = sun.shadow.camera;
    c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.updateProjectionMatrix();
  }
  const texel = (2 * shadowR) / sun.shadow.mapSize.x;
  const fx = Math.round(focus.x / texel) * texel, fz = Math.round(focus.z / texel) * texel;
  sun.target.position.set(fx, focus.y, fz);
  sun.position.set(fx, focus.y, fz).addScaledVector(sunDir, 3000);

  // Mažas žemėlapis: kryptis ir priartinimas pagal tai, kaip greitai ir aukštai judame
  {
    const [mx, my] = frame.toMerc(focus.x, focus.z);
    let hd;
    if (mode === 'fly') { plane.forward(tmpV); hd = Math.atan2(tmpV.x, -tmpV.z); } else hd = -person.yaw;
    const zoom = mode === 'fly' ? Math.max(9, Math.min(16.5, 16.5 - Math.log2(Math.max(1, plane.agl / 100)) - Math.log2(Math.max(1, plane.v * WARPS[warpI] / 40)))) : 16.5;
    maps.update(mx, my, hd, zoom);
  }

  updateHud(dt);
  renderer.render(scene, camera);
  input.endFrame();
}
loop();
window.__game = { buildings, terrain, person, plane, camera, frame, teleport, get mode() { return mode; } };
