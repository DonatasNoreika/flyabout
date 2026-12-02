// Muzika iš YouTube: oficialus YouTube grotuvas (IFrame API), kūriniai atsitiktine tvarka.
import { t } from './i18n.js';

export const TRACKS = [
  { id: 't-t0N6Ekllk', title: 'Isotoxin VS Noreika: 2025-12-21 Part 2', author: 'Donatas Noreika' },
  { id: 'KlidmAfMmaw', title: 'Live@Noreika #jam session recorded on 2023-05-01, VOLUME 1 of 4', author: 'Isotoxin' },
  { id: 'SFea97tB6oo', title: "Live@Noreika #jam session recorded on 2024-09-15, VOLUME 2 of 3 (bird's-eye view)", author: 'Isotoxin' },
  { id: 'DZKnG8abbAU', title: 'Live@Noreika #jam session recorded on 2024-01-27, VOLUME 2 of 3 (Red-light district view)', author: 'Isotoxin' },
  { id: '4BezBREA5Rg', title: 'Isotoxin vs Noreika: 2025-06-23 JAM', author: 'Donatas Noreika' },
  { id: '5zg22IRx0NA', title: 'Isotoxin vs Noreika: 2025-03-08 JAM', author: 'Donatas Noreika' },
  { id: 'a8n-aeU6oHQ', title: 'from Noise to Nirvana | DraugasMartynas vs Noreika | 20261108 JAM', author: 'Syntetika' },
];

const $ = (id) => document.getElementById(id);

export class Music {
  /** opts: { volume, on, video, save(state), toast(text) } */
  constructor(opts) {
    this.o = opts;
    this.order = []; this.pos = -1; this.cur = -1;
    this.player = null; this.ready = false; this.playing = false;
    this.wantPlay = false; this.errors = 0; this.bad = new Set();
    this.menuOpen = true;
    this.reshuffle();
    this.pos = 0; this.cur = this.order[0];
    this.buildUI();
    this.loadApi();
    addEventListener('resize', () => this.place());
    // Pirmas klavišo ar pelės paspaudimas: jei naršyklė neleido groti su garsu – įjungiame garsą / grojimą
    addEventListener('keydown', (e) => this.kick(e.code === 'KeyM'), true);
    addEventListener('pointerdown', () => this.kick(), true);
    const sheet = document.querySelector('#menu .sheet');
    if (sheet) sheet.addEventListener('scroll', () => this.place());
  }

  reshuffle() {
    const a = TRACKS.map((_, i) => i);
    for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
    if (a.length > 1 && a[0] === this.cur) [a[0], a[1]] = [a[1], a[0]]; // tas pats kūrinys du kartus iš eilės – ne
    this.order = a; this.pos = -1;
  }

  loadApi() {
    if (location.protocol === 'file:') { this.fileMode(); return; }   // iš failo YouTube negroja (klaida 153)
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev && prev(); this.createPlayer(); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => this.status(t('mNoNet'));
    document.head.appendChild(s);
  }

  /** Atidaryta tiesiai iš failo: vietoje YouTube klaidos parodome, ką daryti. */
  fileMode() {
    this.noYT = true;
    const slot = $('ytslot');
    slot.classList.add('m-file');
    slot.innerHTML = '<b></b><p></p><code>Paleisti.bat</code>';
    this.renderFile();
    for (const id of ['m-prev', 'm-play', 'm-next', 'm-shuffle']) $(id).disabled = true;
  }
  renderFile() {
    const slot = $('ytslot');
    slot.querySelector('b').textContent = t('mFileT');
    slot.querySelector('p').textContent = t('mFileP');
  }

  createPlayer() {
    const vars = { autoplay: 0, controls: 1, rel: 0, playsinline: 1, modestbranding: 1 };
    if (location.protocol.startsWith('http')) vars.origin = location.origin;
    this.player = new YT.Player('ytplayer', {
      width: 320, height: 180, videoId: TRACKS[this.cur].id, playerVars: vars,
      events: {
        onReady: () => {
          this.ready = true;
          this.player.setVolume(this.o.volume);
          this.place(); this.render();
          if (this.wantPlay && this.o.on) this.tryPlay();
        },
        onStateChange: (e) => {
          if (e.data === YT.PlayerState.ENDED) this.next(true);
          if (e.data === YT.PlayerState.PLAYING) {
            if (this.reported !== this.cur) { this.reported = this.cur; this.o.onTrack && this.o.onTrack(TRACKS[this.cur].title); }
            this.playing = true; this.errors = 0; if (location.protocol !== 'file:') this.status(''); }
          if (e.data === YT.PlayerState.PAUSED || e.data === YT.PlayerState.ENDED) this.playing = false;
          this.render();
        },
        onError: (e) => {
          this.bad.add(this.cur); this.errors++;
          this.status(e.data === 153 || location.protocol === 'file:' ? t('mFile') : t('mErr'));
          this.render();
          if (this.errors < TRACKS.length) setTimeout(() => this.next(true), 1500);
        },
      },
    });
  }

  load(i, play) {
    this.cur = i;
    if (!this.ready) { this.render(); return; }
    if (play) this.player.loadVideoById(TRACKS[i].id); else this.player.cueVideoById(TRACKS[i].id);
    if (play) this.o.toast('♪ ' + TRACKS[i].title);
    this.render();
  }

  next(play = this.playing || this.wantPlay) {
    this.pos++;
    if (this.pos >= this.order.length) this.reshuffle(), (this.pos = 0);
    this.load(this.order[this.pos], play && this.o.on);
  }

  prev() {
    if (this.ready && this.player.getCurrentTime && this.player.getCurrentTime() > 5) { this.player.seekTo(0, true); return; }
    this.pos = Math.max(0, this.pos - 1);
    this.load(this.order[this.pos], this.playing);
  }

  playIndex(i) {
    if (this.noYT) { window.open('https://www.youtube.com/watch?v=' + TRACKS[i].id, '_blank', 'noopener'); return; }
    const p = this.order.indexOf(i);
    if (p >= 0) this.pos = p;
    this.o.on = true; this.save();
    this.load(i, true);
  }

  /** Kviečiama išėjus iš meniu (naršyklės leidžia garsą tik po paspaudimo). */
  start() {
    this.wantPlay = true;
    this.tryPlay();
  }

  /** Bandome groti; jei per 1,5 s naršyklė neleido – grojame be garso, o garsą įjungsime kitu paspaudimu. */
  tryPlay() {
    if (!this.ready || !this.o.on || this.noYT) return;
    if (!this.playing) this.player.playVideo();
    clearTimeout(this.tryTimer);
    this.tryTimer = setTimeout(() => {
      const st = this.player.getPlayerState ? this.player.getPlayerState() : -1;
      if (this.o.on && st !== 1 && st !== 3) {
        this.player.mute(); this.mutedAuto = true;
        this.player.playVideo();
      }
    }, 1500);
  }

  kick(isToggleKey) {
    if (!this.ready || !this.wantPlay || !this.o.on || this.noYT) return;
    if (this.mutedAuto) {
      this.player.unMute(); this.player.setVolume(this.o.volume); this.mutedAuto = false;
      if (isToggleKey) this.skipToggle = true;   // M paspaudimas tik įjungė garsą – nestabdome
    }
    const st = this.player.getPlayerState ? this.player.getPlayerState() : -1;
    if (st !== 1 && st !== 3) this.player.playVideo();
  }

  toggle() {
    if (this.skipToggle) { this.skipToggle = false; return; }
    if (!this.ready) { this.o.on = !this.o.on; this.save(); this.render(); return; }
    if (this.playing) { this.player.pauseVideo(); this.o.on = false; }
    else {
      this.o.on = true; this.wantPlay = true;
      if (this.mutedAuto) { this.player.unMute(); this.player.setVolume(this.o.volume); this.mutedAuto = false; }
      this.player.playVideo();
    }
    this.save(); this.render();
  }

  setVolume(v) {
    this.o.volume = v;
    if (this.ready) { if (this.mutedAuto) { this.player.unMute(); this.mutedAuto = false; } this.player.setVolume(v); }
    this.save();
  }
  setVideo(v) { this.o.video = v; this.save(); this.place(); }
  save() { this.o.save({ musicOn: this.o.on, musicVol: this.o.volume, musicVideo: this.o.video }); }
  status(s) { const el = $('m-status'); if (el) el.textContent = s; }

  /** Grotuvas meniu – vaizdo vietoje; žaidime – mažas langelis kampe arba paslėptas. */
  setMenu(open) { this.menuOpen = open; this.place(); }
  place() {
    const f = document.getElementById('ytplayer');
    if (!f || this.noYT) return;
    f.classList.remove('yt-menu', 'yt-mini', 'yt-off');
    if (this.menuOpen) {
      const r = $('ytslot').getBoundingClientRect();
      f.classList.add('yt-menu');
      Object.assign(f.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      const sheet = document.querySelector('#menu .sheet').getBoundingClientRect();
      f.style.visibility = r.bottom < sheet.top || r.top > sheet.bottom ? 'hidden' : 'visible';
      f.style.clipPath = `inset(${Math.max(0, sheet.top - r.top)}px 0 ${Math.max(0, r.bottom - sheet.bottom)}px 0)`;
    } else {
      Object.assign(f.style, { left: '', top: '', width: '', height: '', visibility: 'visible', clipPath: '' });
      f.classList.add(this.o.video ? 'yt-mini' : 'yt-off');
    }
  }

  buildUI() {
    $('m-prev').onclick = () => this.prev();
    $('m-play').onclick = () => this.toggle();
    $('m-next').onclick = () => this.next(true);
    $('m-shuffle').onclick = () => { this.reshuffle(); this.next(true); };
    $('m-vol').value = this.o.volume;
    $('m-vol').oninput = (e) => this.setVolume(+e.target.value);
    $('m-video').checked = this.o.video;
    $('m-video').onchange = (e) => this.setVideo(e.target.checked);
    this.render();
  }

  render() {
    const list = $('m-list');
    if (!list) return;
    if (this.noYT) this.renderFile();
    $('m-play').textContent = this.playing ? '❚❚' : '▶';
    $('m-play').setAttribute('aria-label', t(this.playing ? 'mPause' : 'mPlay'));
    $('m-now').textContent = this.cur >= 0 ? TRACKS[this.cur].title : '';
    list.textContent = '';
    TRACKS.forEach((tr, i) => {
      const li = document.createElement('li');
      if (i === this.cur) li.className = 'cur';
      const play = document.createElement('button');
      play.className = 'm-pick'; play.textContent = i === this.cur && this.playing ? '♪' : '▶';
      play.setAttribute('aria-label', t('mPlay') + ': ' + tr.title);
      play.onclick = () => this.playIndex(i);
      const a = document.createElement('a');
      a.href = 'https://www.youtube.com/watch?v=' + tr.id; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = tr.title; a.title = t('mOpen');
      const by = document.createElement('small'); by.textContent = tr.author + (this.bad.has(i) ? ' · ' + t('mBad') : '');
      li.append(play, a, by);
      list.appendChild(li);
    });
  }
}
