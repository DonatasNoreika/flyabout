// Kalbos: lietuvių ir anglų.
const LT = {
  spd: 'Greitis', alt: 'Aukštis', hdg: 'Kryptis', agl: 'Virš žemės', vs: 'Vertikalus', thr: 'Galia', warp: 'Laikas',
  menu: 'Meniu', paused: 'Pauzė', pausedHint: 'P – tęsti',
  credit: 'Nuotraukos © Esri, Maxar, Earthstar Geographics · Reljefas: AWS Terrain Tiles (Mapzen) · Pastatai, miškai, žemėlapis ir paieška © OpenStreetMap bendraautoriai (OpenFreeMap)',
  title: 'Skrydis po pasaulį',
  sub: 'Visa Žemė iš palydovo nuotraukų, tikro reljefo, 3D pastatų ir miškų. Vaikščiok, sėsk į lėktuvėlį ir skrisk kur nori.',
  play: 'Pradėti', resume: 'Tęsti', whereTo: 'Kur keliauti?', searchPh: 'Miestas, kalnas, adresas…', search: 'Ieškoti',
  gfx: 'Grafika', qHigh: 'Aukšta (daugiausia detalių)', qMed: 'Vidutinė', qLow: 'Žema (lėtam kompiuteriui)',
  invert: 'Apversti aukštį (rodyklės ir lazdelė priešingai)', lang: 'Kalba',
  walk: 'Pėsčiomis', flying: 'Skrydis', onGround: 'Lėktuvas ant žemės',
  boardPad: 'RT – galia, kairė lazdelė nuo savęs – kilti', boardKb: 'W – galia, ↓ – kilti, ←/→ – posvyris, A/D – vairas',
  planeFar: 'Lėktuvas per toli. L – atsikviesti lėktuvą.', exitStop: 'Išlipti galima tik nusileidus ir sustojus (Tarpas arba B – stabdžiai).',
  ocean: 'Virš vandenyno', searching: 'Ieškoma…', notFound: 'Nieko nerasta.', searchFail: 'Paieška nepavyko – patikrink interneto ryšį.',
  loadMaps: 'Kraunami žemėlapiai: {0}', loadBld: 'Statomi pastatai: {0}',
  bWorkers: 'Pastatai neįkelti (naršyklė neleido gijų)', bNoData: 'Pastatų duomenys nepasiekiami',
  hBoardPad: 'Y – sėsti į lėktuvą', hBoardKb: 'E – sėsti į lėktuvą',
  hThrPad: 'RT – didinti galią · Y – išlipti', hThrKb: 'W – didinti galią · E – išlipti',
  hUpPad: 'Kairė lazdelė nuo savęs – kilti', hUpKb: '↓ – kilti',
  pad: 'Prijungtas pultelis: RT – galia, kairė lazdelė – kryptis, Y – įlipti',
  warpT: 'Greičio daugiklis ×{0}', planeCame: 'Lėktuvas atskrido šalia tavęs',
  crash: 'Avarija! Lėktuvas pastatytas ant žemės.', landed: 'Nusileidai!', takeoff: 'Pakilai!', bump: 'Atsitrenkei į pastatą',
  travel: 'Keliaujama: {0}…',
  tJump: 'Šokti', tBoard: 'Įlipti', tExit: 'Išlipti', tView: 'Vaizdas', tThrUp: 'Galia +', tThrDown: 'Galia −', tBrake: 'Stabdžiai',
  touch: 'Valdymas ekrane (jutikliniam ekranui)', touchAuto: 'Automatiškai', touchOn: 'Įjungtas', touchOff: 'Išjungtas',
  hBoardT: 'Spausk „Įlipti“', hThrT: 'Laikyk „Galia +“ · „Išlipti“ – išlipti', hUpT: 'Vairalazdė aukštyn – kilti',
  boardT: 'Laikyk „Galia +“, įsibėgėjęs – vairalazdė aukštyn',
  map: 'Žemėlapis', mapGo: 'Keliauti čia', mapMe: 'Į mano vietą', mapClose: 'Uždaryti', mapPoint: 'Pasirinkta vieta', miniMap: 'Rodyti mažą žemėlapį kampe',
  mapHint: 'Spustelėk vietą ir spausk „Keliauti čia“ (arba spustelėk dukart). Tempk – stumdyti, ratukas – artinti. M arba Esc – uždaryti.',
  music: 'Muzika', mPlay: 'Groti', mPause: 'Pauzė', mPrev: 'Ankstesnis kūrinys', mNext: 'Kitas kūrinys', mShuffle: 'Sumaišyti iš naujo',
  mVol: 'Garsumas', mVideo: 'Rodyti vaizdo langelį žaidime', mOpen: 'Atidaryti YouTube naujame skirtuke', mBad: 'nepavyko groti',
  mErr: 'Šio video groti nepavyko – leidžiamas kitas.', mNoNet: 'YouTube nepasiekiamas – patikrink interneto ryšį.',
  mFile: 'YouTube negroja iš failo: paleisk žaidimą per Paleisti.bat (arba iš interneto).',
  mFileT: 'Muzikai paleisk žaidimą per Paleisti.bat',
  mFileP: 'Dabar žaidimas atidarytas tiesiai iš failo, o YouTube tokiame puslapyje video negroja (klaida 153). Uždaryk šį skirtuką ir dukart spustelėk Paleisti.bat žaidimo aplanke – muzika gros. Paskelbus žaidimą internete to nereikės.',
  compass: ['Š', 'ŠR', 'R', 'PR', 'P', 'PV', 'V', 'ŠV'], N: 'Š', S: 'P', E: 'R', W: 'V',
  help: [
    ['Pėsčiomis', [['W A S D', 'eiti'], ['Shift', 'bėgti'], ['Tarpas', 'šokti'], ['E', 'sėsti į lėktuvą'], ['L', 'atsikviesti lėktuvą']]],
    ['Lėktuvu', [['W / S', 'didinti / mažinti galią'], ['↓ / ↑', 'nosis aukštyn / žemyn'], ['← / →', 'posvyris'], ['A / D', 'posūkis vairu (ant žemės – vairavimas)'], ['Tarpas', 'stabdžiai ant žemės'], ['E', 'išlipti (sustojus)']]],
    ['Xbox pultelis', [['Kairė lazdelė', 'eiti; lėktuve – nuo savęs nosis aukštyn, į save – žemyn, į šonus – posvyris'], ['RT / LT', 'galia + / − (LT be galios – stabdžiai)'], ['LB / RB', 'posūkis vairu'], ['Dešinė lazdelė', 'kamera'], ['A · B · X · Y', 'šokti · stabdžiai · vaizdas · įlipti / išlipti'], ['Kryžmė ↑ / ↓', 'greičio daugiklis / ×1'], ['Kryžmė ← / →', 'ankstesnis / kitas kūrinys'], ['View · Menu', 'žemėlapis · meniu ir pauzė'], ['Dešinės lazdelės paspaudimas', 'atstatyti kamerą']]],
    ['Jutiklinis ekranas', [['Kairė pusė', 'vairalazdė: eiti (iki galo – bėgti); lėktuve – aukštyn nosis kyla, į šonus – posvyris'], ['Dešinė pusė', 'tempk pirštu – apsidairyti'], ['Mygtukai', 'Šokti, Įlipti / Išlipti, Galia + / −, Stabdžiai, Vaizdas, Žemėlapis']]],
    ['Visada', [['Pelė, ratukas', 'apsidairyti, atstumas'], ['V', 'vaizdas iš akių / kabinos'], ['C', 'atstatyti kamerą'], ['T', 'greičio daugiklis ×1 ×5 ×20 ×60'], ['F', 'visas ekranas'], ['P', 'pauzė'], ['M', 'žemėlapis (persikėlimas į pasirinktą vietą)'], ['K / N', 'muzika groti ar sustabdyti / kitas kūrinys'], ['Esc', 'šis meniu (žaidimas sustoja)']]],
  ],
};

const EN = {
  spd: 'Speed', alt: 'Altitude', hdg: 'Heading', agl: 'Above ground', vs: 'Vertical', thr: 'Throttle', warp: 'Time',
  menu: 'Menu', paused: 'Paused', pausedHint: 'P – resume',
  credit: 'Imagery © Esri, Maxar, Earthstar Geographics · Terrain: AWS Terrain Tiles (Mapzen) · Buildings, forests, map and search © OpenStreetMap contributors (OpenFreeMap)',
  title: 'Fly Around the World',
  sub: 'The whole Earth from satellite imagery, real terrain, 3D buildings and forests. Walk around, hop into the little plane and fly anywhere.',
  play: 'Start', resume: 'Resume', whereTo: 'Where to?', searchPh: 'City, mountain, address…', search: 'Search',
  gfx: 'Graphics', qHigh: 'High (most detail)', qMed: 'Medium', qLow: 'Low (for slower computers)',
  invert: 'Invert pitch (arrow keys and stick reversed)', lang: 'Language',
  walk: 'On foot', flying: 'Flying', onGround: 'Plane on the ground',
  boardPad: 'RT – throttle, left stick forward – climb', boardKb: 'W – throttle, ↓ – climb, ←/→ – bank, A/D – rudder',
  planeFar: 'The plane is too far away. L – call the plane.', exitStop: 'You can only get out after landing and stopping (Space or B – brakes).',
  ocean: 'Over the ocean', searching: 'Searching…', notFound: 'Nothing found.', searchFail: 'Search failed – check your internet connection.',
  loadMaps: 'Loading maps: {0}', loadBld: 'Building cities: {0}',
  bWorkers: 'Buildings not loaded (the browser blocked workers)', bNoData: 'Building data unavailable',
  hBoardPad: 'Y – get in the plane', hBoardKb: 'E – get in the plane',
  hThrPad: 'RT – more throttle · Y – get out', hThrKb: 'W – more throttle · E – get out',
  hUpPad: 'Left stick forward – take off', hUpKb: '↓ – take off',
  pad: 'Controller connected: RT – throttle, left stick – steer, Y – get in',
  warpT: 'Time multiplier ×{0}', planeCame: 'Your plane is parked next to you',
  crash: 'Crash! The plane has been put back on the ground.', landed: 'Landed!', takeoff: 'Airborne!', bump: 'You hit a building',
  travel: 'Travelling to {0}…',
  tJump: 'Jump', tBoard: 'Get in', tExit: 'Get out', tView: 'View', tThrUp: 'Throttle +', tThrDown: 'Throttle −', tBrake: 'Brakes',
  touch: 'On-screen controls (touchscreen)', touchAuto: 'Automatic', touchOn: 'On', touchOff: 'Off',
  hBoardT: 'Tap “Get in”', hThrT: 'Hold “Throttle +” · “Get out” to leave', hUpT: 'Joystick up – take off',
  boardT: 'Hold “Throttle +”, then push the joystick up',
  map: 'Map', mapGo: 'Travel here', mapMe: 'My location', mapClose: 'Close', mapPoint: 'Selected place', miniMap: 'Show the small map in the corner',
  mapHint: 'Click a place and press “Travel here” (or double-click). Drag to pan, wheel to zoom. M or Esc closes.',
  music: 'Music', mPlay: 'Play', mPause: 'Pause', mPrev: 'Previous track', mNext: 'Next track', mShuffle: 'Reshuffle',
  mVol: 'Volume', mVideo: 'Show the video window in game', mOpen: 'Open on YouTube in a new tab', mBad: 'could not play',
  mErr: 'This video could not be played – skipping to the next one.', mNoNet: 'YouTube is unreachable – check your internet connection.',
  mFile: 'YouTube does not play from a local file: start the game with Paleisti.bat (or from the web).',
  mFileT: 'Start the game with Paleisti.bat for music',
  mFileP: 'The game is open straight from a file, and YouTube does not play videos on such a page (error 153). Close this tab and double-click Paleisti.bat in the game folder – the music will play. Once the game is published online this is not needed.',
  compass: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], N: 'N', S: 'S', E: 'E', W: 'W',
  help: [
    ['On foot', [['W A S D', 'walk'], ['Shift', 'run'], ['Space', 'jump'], ['E', 'get in the plane'], ['L', 'call the plane']]],
    ['Flying', [['W / S', 'more / less throttle'], ['↓ / ↑', 'nose up / down'], ['← / →', 'bank'], ['A / D', 'rudder (steering on the ground)'], ['Space', 'brakes on the ground'], ['E', 'get out (when stopped)']]],
    ['Xbox controller', [['Left stick', 'walk; in the plane – forward nose up, back nose down, sideways bank'], ['RT / LT', 'throttle + / − (LT at zero throttle – brakes)'], ['LB / RB', 'rudder'], ['Right stick', 'camera'], ['A · B · X · Y', 'jump · brakes · view · get in / out'], ['D-pad ↑ / ↓', 'time multiplier / ×1'], ['D-pad ← / →', 'previous / next track'], ['View · Menu', 'map · menu and pause'], ['Right stick click', 'reset camera']]],
    ['Touchscreen', [['Left side', 'joystick: walk (all the way – run); in the plane – up raises the nose, sideways banks'], ['Right side', 'drag with a finger to look around'], ['Buttons', 'Jump, Get in / out, Throttle + / −, Brakes, View, Map']]],
    ['Always', [['Mouse, wheel', 'look around, distance'], ['V', 'first-person / cockpit view'], ['C', 'reset camera'], ['T', 'time multiplier ×1 ×5 ×20 ×60'], ['F', 'full screen'], ['P', 'pause'], ['M', 'map (travel to a chosen place)'], ['K / N', 'music play or pause / next track'], ['Esc', 'this menu (game pauses)']]],
  ],
};

const DICT = { lt: LT, en: EN };
let lang = 'lt';
export const getLang = () => lang;

export function t(key, ...args) {
  let s = DICT[lang][key] ?? LT[key] ?? key;
  if (typeof s === 'string') args.forEach((a, i) => { s = s.replace('{' + i + '}', a); });
  return s;
}

/** Perjungia kalbą ir perrašo visus nekintamus užrašus puslapyje. */
export function setLang(l) {
  lang = DICT[l] ? l : 'lt';
  document.documentElement.lang = lang;
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-i18n-ph]')) el.placeholder = t(el.dataset.i18nPh);
  for (const el of document.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
  const keys = document.getElementById('keys');
  if (keys) {
    keys.textContent = '';
    for (const [title, rows] of t('help')) {
      const h = document.createElement('h2'); h.textContent = title; keys.appendChild(h);
      const dl = document.createElement('dl');
      for (const [k, d] of rows) {
        const dt = document.createElement('dt'); dt.textContent = k;
        const dd = document.createElement('dd'); dd.textContent = d;
        dl.append(dt, dd);
      }
      keys.appendChild(dl);
    }
  }
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
}
