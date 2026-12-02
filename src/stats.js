// Žaidimo naudojimo statistika (Umami Cloud – be slapukų).
// Svetainės ID įrašomas index.html faile: window.PASAULIS_STATISTIKA = '...'.
// Iš failo ar localhost statistika nesiunčiama, kad bandymai savo kompiuteryje nesigadintų skaičių.
const ID = (typeof window !== 'undefined' && window.PASAULIS_STATISTIKA) || '';
const DOMAIN = (typeof window !== 'undefined' && window.PASAULIS_DOMENAS) || '';
const local = location.protocol === 'file:' || ['localhost', '127.0.0.1', ''].includes(location.hostname);
// Statistika siunčiama tik iš savo svetainės: nukopijavus žaidimą kitur, svetimi lankytojai neįskaičiuojami
export const statsOn = !!ID && !local && (!DOMAIN || location.hostname === DOMAIN);

if (statsOn) {
  const s = document.createElement('script');
  s.defer = true;
  s.src = 'https://cloud.umami.is/script.js';
  s.dataset.websiteId = ID;
  if (DOMAIN) s.dataset.domains = DOMAIN;
  document.head.appendChild(s);
}

const queue = [];
/** Siunčia įvykį (pvz., 'Kelionė', { vieta: 'Trakų pilis' }). Jei skriptas dar neįsikrovęs – palaukia. */
export function track(name, data) {
  if (!statsOn) return;
  if (window.umami && window.umami.track) { try { window.umami.track(name, data); } catch (e) { /* */ } return; }
  queue.push([name, data]);
  if (queue.length === 1) {
    const iv = setInterval(() => {
      if (window.umami && window.umami.track) {
        clearInterval(iv);
        for (const [n, d] of queue.splice(0)) { try { window.umami.track(n, d); } catch (e) { /* */ } }
      }
    }, 1000);
    setTimeout(() => clearInterval(iv), 60000);
  }
}

// Aktyvaus žaidimo laikas: pranešame pasiekus 5, 15, 30, 60, 120 min (ne kas minutę – taupome įvykius)
const MARKS = [5, 15, 30, 60, 120];
let played = 0, next = 0;
export function tickPlaytime(dt) {
  if (!statsOn || next >= MARKS.length) return;
  played += dt;
  if (played >= MARKS[next] * 60) { track('Žaidimo laikas', { minutės: MARKS[next] }); next++; }
}
