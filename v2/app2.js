/* v2/app2.js — logika versi IDE: jam (file mp3 / internal + tap-start), lirik LRCLIB (reff akhir), tap sync, mode rekam */
(function () {
  'use strict';
  const LK = window.LK, IDE = LK.IDE;
  const $ = (s) => document.querySelector(s);
  const cv = $('#cv'), stage = $('#stage');
  const PRESET = window.LIRIK_PRESET || null; // v4: { id, key, endPhrase, defaults } — kosong di v2
  const PREROLL = 4, KEY = (PRESET && PRESET.key) || 'lirikjs.ide';
  const DEMO = new URLSearchParams(location.search).has('demo'); // ?demo = baris tes buatan sendiri, nggak disimpan
  const DEMO_LRC = ['[00:05.00] i wrote your name in every line', '[00:08.20] compiled it twice, it still will not run', '[00:11.40] so i leave a comment where you used to be', '[00:15.00] and press save again', '[00:18.20]'].join('\n');
  const DEF = { q: 'the cure olivia rodrigo', lrc: '', title: 'the cure — olivia rodrigo', handle: 'future', theme: 'tokyo', lang: 'js', size: 'm', format: 'fill', camera: true, tapFrom: 0, track: null, sel: null, offset: 0, startMode: 'auto' };
  let cfg = Object.assign({}, DEF);
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s) cfg = Object.assign(cfg, s);
    else { // pertama kali: bawa lirik & pengaturan dari versi sebelumnya
      for (const from of PRESET ? ['lirikjs.ide', 'lirikjs.v2'] : ['lirikjs.v2']) {
        const prev = JSON.parse(localStorage.getItem(from) || 'null');
        if (!prev) continue;
        for (const k of ['q', 'lrc', 'title', 'handle', 'track', 'sel', 'offset', 'theme', 'lang', 'size', 'format', 'camera', 'startMode']) if (prev[k] != null) cfg[k] = prev[k];
        break;
      }
      if (PRESET && PRESET.defaults) Object.assign(cfg, PRESET.defaults); // mis. v4 → tema lavender
    }
  } catch (e) { /* storage diblok → default */ }
  if (cfg.hv !== 1) { cfg.handle = 'future'; cfg.hv = 1; } // username TikTok, tanpa @
  if (DEMO) Object.assign(cfg, { lrc: DEMO_LRC, track: null, sel: null, title: 'demo — lirik.js' });
  const save = () => { if (DEMO) return; try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) { /* abaikan */ } };

  let lines = [], mode = 'idle', recMode = false, fromPreroll = false, recTimer = 0;
  let results = [], raw = [], reffs = null;

  // ---------- jam: 'file' (mp3 sendiri) | 'none' (jam internal, tap-start pakai sound TikTok) ----------
  let src = 'none';
  const audio = new Audio();
  audio.preload = 'auto';
  const clock = { run: false, base: 0, t0: 0 };
  const clockRaw = () => (clock.run ? clock.base + (performance.now() - clock.t0) / 1000 : clock.base);
  const songTime = () => (src === 'file' ? audio.currentTime : clockRaw());
  const now = () => songTime() - cfg.offset;
  const running = () => (src === 'file' ? !audio.paused : clock.run);
  function seekTo(t) { const s = t + cfg.offset; if (src === 'file') audio.currentTime = Math.max(0, s); else { clock.base = s; clock.t0 = performance.now(); } }
  function startClock(from) {
    if (from != null) seekTo(from);
    if (src === 'file') audio.play().catch(() => {}); else { clock.t0 = performance.now(); clock.run = true; }
  }
  function stopClock() { if (src === 'file') audio.pause(); else { clock.base = clockRaw(); clock.run = false; } }
  function loadSong(file) {
    if (!file) return;
    stopClock();
    if (audio.src) URL.revokeObjectURL(audio.src);
    audio.src = URL.createObjectURL(file);
    src = 'file'; resetPlayback();
    $('#songName').textContent = '♪ ' + file.name;
    toast('Lagu dimuat: ' + file.name);
  }

  // ---------- timeline ----------
  const first = () => lines[0];
  const introStart = () => (lines.length ? first().t - PREROLL : 0);
  async function ensureLyrics() { if (!lines.length) await fetchSong(cfg.q, true); return lines.length > 0; }
  async function preview() {
    if (!(await ensureLyrics())) return;
    mode = 'play'; fromPreroll = true; IDE.resetView();
    startClock(introStart());
    calmSoon();
  }
  function togglePlay() {
    if (recMode && mode === 'idle') return; // masih layar hitam
    if (mode === 'idle' || mode === 'end') return preview();
    if (mode === 'armed') { mode = 'play'; fromPreroll = false; startClock(first().t); return; } // SPASI pas baris pertama dinyanyikan
    if (running()) { stopClock(); mode = 'pause'; } else { startClock(); mode = 'play'; calmSoon(); }
  }
  async function startRec() {
    if (panelOpen()) applyFromPanel();
    if (!(await ensureLyrics())) return;
    closePanel(); recMode = true;
    document.body.classList.add('rec'); $('#blackout').classList.add('on');
    stopClock(); mode = 'idle'; IDE.resetView();
    clearTimeout(recTimer);
    recTimer = setTimeout(() => {
      $('#blackout').classList.remove('on');
      if (src !== 'file' && cfg.startMode === 'tap') mode = 'armed'; // opsional: nunggu SPASI
      else { mode = 'play'; fromPreroll = true; startClock(introStart()); } // default: langsung jalan
    }, 1000);
  }
  function exitRec() {
    recMode = false; clearTimeout(recTimer);
    document.body.classList.remove('rec'); $('#blackout').classList.remove('on');
    if (mode === 'armed') mode = 'idle';
  }
  function nudge(d) {
    cfg.offset = Math.round((cfg.offset + d) * 100) / 100;
    save(); $('#offset').value = cfg.offset;
    toast(`Timing lirik ${cfg.offset >= 0 ? '+' : ''}${cfg.offset.toFixed(2)} dtk`);
  }

  // ---------- loop ----------
  let lastP = performance.now(), playLbl = '';
  function frame() {
    requestAnimationFrame(frame);
    const np = performance.now(), dt = Math.min(Math.max((np - lastP) / 1000, 0), 0.1);
    lastP = np;
    const T = now();
    if (tap.on) $('#tapTime').textContent = LK.fmt(T);
    const live = mode === 'play' || mode === 'pause' || mode === 'end';
    const tm = IDE.times();
    let fade = 0;
    if (live && lines.length) {
      fade = LK.smooth((T - tm.fade) / 1.3);
      if (fromPreroll) fade = Math.max(fade, 1 - LK.smooth((T - introStart()) / 0.7));
      if (mode === 'play' && T > tm.end) { stopClock(); mode = 'end'; }
    }
    const hint = !recMode && !tap.on && mode === 'idle'
      ? (lines.length ? 'SPASI ▶ preview   ·   ENTER rekam   ·   E pengaturan' : 'SPASI ▶ ambil reff & play   ·   E pengaturan') : null;
    IDE.draw({ T, now: np / 1000, dt, live, armed: mode === 'armed', introStart: introStart(), fade, hint });
    const lbl = running() ? '❚❚ Pause' : '▶ Play';
    if (lbl !== playLbl) { playLbl = lbl; $('#bPlay').firstChild.textContent = lbl; }
  }

  // ---------- stage & dokumen ----------
  function layoutStage() {
    const vw = window.innerWidth, vh = window.innerHeight;
    if (vw < 2 || vh < 2) return;
    let w = vw, h = vh;
    if (cfg.format === '9:16') { w = (h * 9) / 16; if (w > vw) { w = vw; h = (w * 16) / 9; } }
    else if (cfg.format === '16:9') { h = (w * 9) / 16; if (h > vh) { h = vh; w = (h * 16) / 9; } }
    w = Math.floor(w); h = Math.floor(h);
    stage.style.width = w + 'px'; stage.style.height = h + 'px';
    IDE.resize(w, h, Math.min(window.devicePixelRatio || 1, 2));
  }
  function rebuild() {
    lines = LK.parseLyrics(cfg.lrc, 'off');
    const py = cfg.lang === 'py';
    const name = cfg.track ? cfg.track.name : DEMO ? 'demo' : 'lirik';
    const parts = LK.slug(name).split('-').filter(Boolean); // "the cure" → theCure / the_cure
    let fn = py ? parts.join('_') : parts.map((p, i) => (i ? p[0].toUpperCase() + p.slice(1) : p)).join('');
    if (!/^[a-z_]\w*$/i.test(fn)) fn = py ? 'lagu' : 'lagu';
    IDE.setDoc({
      title: cfg.title, handle: cfg.handle, theme: cfg.theme, size: cfg.size, lang: cfg.lang, camera: cfg.camera, lines, fn,
      file: py ? parts.join('_') + '.py' : parts.join('-') + '.js',
    });
    document.documentElement.style.setProperty('--acc', (IDE.THEMES[cfg.theme] || IDE.THEMES.tokyo).accent);
    $('#bFetch').hidden = lines.length > 0;
  }
  function resetPlayback() { if (tap.on) return; stopClock(); mode = 'idle'; IDE.resetView(); }

  // ---------- LRCLIB + pilih reff ----------
  async function fetchSong(q, auto) {
    q = String(q || '').trim();
    if (!q) return;
    cfg.q = q; $('#q').value = q;
    setMsg('Mencari lirik…'); busy(true);
    try {
      const all = await LK.searchSongs(q);
      results = all.slice(0, 6);
      if (!results.length) { renderResults(null); setMsg('Lagu nggak ketemu. Coba kata kunci lain, atau tulis manual di bawah.'); return; }
      const best = all.find((r) => r.syncedLyrics) || all[0];
      if (!results.includes(best)) results = [best, ...results].slice(0, 6);
      renderResults(best.id);
      pickTrack(best);
      if (auto) toast(`Reff akhir "${cfg.track.name}" siap ✓`);
    } catch (e) {
      console.warn(e);
      setMsg('Gagal ambil lirik (cek koneksi internet). Bisa juga tulis manual di bawah.');
      toast('Gagal ambil lirik — cek internet');
    } finally { busy(false); }
  }
  function pickTrack(r) {
    const synced = !!r.syncedLyrics;
    raw = LK.parseRaw(synced ? r.syncedLyrics : r.plainLyrics || '').map((x) => ({ t: x.t, text: x.text }));
    cfg.track = { id: r.id, name: LK.cleanTitle(r.trackName, r.artistName), artist: r.artistName || '', synced, dur: r.duration || 0, raw: raw.map((x) => [x.t, x.text]) };
    cfg.title = `${cfg.track.name} — ${cfg.track.artist}`.toLowerCase();
    if (synced && raw.length) {
      reffs = LK.findReffs(raw);
      const r = defaultRange();
      cfg.v = 3; if (PRESET) cfg.preset = PRESET.id;
      selectRange(r ? r[0] : 0, r ? r[1] : Math.min(raw.length, 6));
      setMsg(reffs.guessed ? 'Reff nggak kedeteksi pasti, pilih barisnya manual di bawah.' : `Yang dipakai: reff akhir${PRESET ? ' (dipotong sebelum baris penutup)' : ''}. Mau yang lain? Pilih di bawah.`);
    } else {
      reffs = null; cfg.sel = null;
      cfg.lrc = raw.slice(0, 8).map((x) => x.text).join('\n');
      writeEditor(); rebuild(); resetPlayback();
      setMsg('Lagu ini belum ada timestamp-nya. Sisakan baris reff di "Edit manual", lalu pakai Tap Sync.');
      $('#manual').open = true;
    }
    renderReffs(); save();
  }
  // reff akhir; kalau ada preset (v4), dipotong setelah baris terakhir yang memuat endPhrase
  const normTxt = (s) => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
  function defaultRange() {
    const o = reffs && reffs.occ.length ? reffs.occ[reffs.occ.length - 1] : null;
    if (!o) return null;
    let e = o.e;
    if (PRESET && PRESET.endPhrase) {
      const want = normTxt(PRESET.endPhrase);
      for (let i = o.e - 1; i >= o.s; i--) if (normTxt(raw[i].text).includes(want)) { e = i + 1; break; }
    }
    return [o.s, e];
  }
  function selectRange(s, e) {
    if (!raw.length) return;
    s = LK.clamp(s, 0, raw.length - 1); e = LK.clamp(e, s + 1, raw.length);
    cfg.sel = [s, e];
    cfg.lrc = LK.rangeToLRC(raw, s, e);
    writeEditor(); rebuild(); resetPlayback(); markSel(); save();
  }
  function renderResults(selId) {
    const box = $('#results');
    box.textContent = '';
    for (const r of results) {
      const b = document.createElement('button'), a = document.createElement('span'), c = document.createElement('span');
      a.textContent = `${LK.cleanTitle(r.trackName, r.artistName)} — ${r.artistName || '?'}`;
      c.textContent = `${LK.short(r.duration)} · ${r.syncedLyrics ? 'sync ✓' : 'tanpa sync'}`;
      b.append(a, c);
      if (r.id === selId) b.classList.add('on');
      b.onclick = () => { for (const x of box.children) x.classList.remove('on'); b.classList.add('on'); pickTrack(r); };
      box.append(b);
    }
  }
  function renderReffs() {
    const box = $('#reffBox'), chips = $('#chips'), list = $('#lines');
    chips.textContent = ''; list.textContent = '';
    if (!cfg.track || !cfg.track.synced || !raw.length) { box.hidden = true; return; }
    box.hidden = false;
    const cut = defaultRange();
    (reffs ? reffs.occ : []).forEach((o, k, all) => {
      const b = document.createElement('button'), last = all.length > 1 && k === all.length - 1;
      const [s, e] = last && cut ? cut : [o.s, o.e];
      b.textContent = `${last ? 'Reff akhir' : 'Reff ' + (k + 1)} · ${LK.short(o.t0)}`;
      b.dataset.s = s; b.dataset.e = e;
      b.onclick = () => selectRange(s, e);
      chips.append(b);
    });
    raw.forEach((x, i) => {
      const d = document.createElement('div'), ts = document.createElement('span'), tx = document.createElement('span');
      d.className = 'ln'; d.dataset.i = i; ts.className = 'ts';
      ts.textContent = LK.short(x.t); tx.textContent = x.text || '♪';
      d.append(ts, tx);
      d.onclick = (ev) => {
        const [s, e] = cfg.sel || [i, i + 1];
        if (ev.shiftKey) selectRange(Math.min(s, i), Math.max(s, i) + 1);
        else selectRange(i, Math.min(raw.length, i + Math.max(1, e - s)));
      };
      list.append(d);
    });
    markSel();
  }
  function markSel() {
    const [s, e] = cfg.sel || [-1, -1];
    for (const d of $('#lines').children) { const i = +d.dataset.i; d.classList.toggle('sel', i >= s && i < e); }
    for (const b of $('#chips').children) b.classList.toggle('on', +b.dataset.s === s && +b.dataset.e === e);
  }
  function setMsg(t) { $('#msg').textContent = t; }
  function busy(on) {
    $('#btnSearch').disabled = on; $('#bFetch').disabled = on;
    $('#btnSearch').textContent = on ? '…' : 'Cari';
    $('#bFetch').textContent = on ? 'Mengambil lirik…' : '⚡ Ambil reff';
  }

  // ---------- tap sync ----------
  const tap = { on: false, i: 0, lines: [], times: [] };
  function startTap() {
    readEditor();
    const ls = LK.parseLyrics(cfg.lrc, 'off');
    if (!ls.length) { toast('Isi teks liriknya dulu'); return; }
    Object.assign(tap, { on: true, i: 0, lines: ls, times: [] });
    closePanel(); stopClock(); mode = 'idle';
    seekTo(cfg.tapFrom - cfg.offset); startClock();
    $('#tap').classList.add('on'); tapUI();
    if (src === 'none') toast('Putar lagunya barengan, lalu tap');
  }
  function tapUI() {
    const n = tap.lines.length;
    $('#tapCount').textContent = Math.min(tap.i + 1, n) + '/' + n;
    $('#tapLine').textContent = tap.i < n ? tap.lines[tap.i].text.replace(/\*/g, '') : '— baris terakhir selesai? tekan SPASI —';
  }
  function tapPress() {
    if (tap.i < tap.lines.length) { tap.times[tap.i++] = now(); tapUI(); return; }
    const end = now(), ls = tap.lines;
    ls.forEach((L, k) => { L.t = tap.times[k]; });
    ls.forEach((L, k) => { L.endT = k < ls.length - 1 ? ls[k + 1].t : Math.max(end, L.t + 0.5); });
    cfg.lrc = LK.toLRC(ls); cfg.sel = null;
    tap.on = false; $('#tap').classList.remove('on');
    writeEditor(); rebuild(); resetPlayback(); markSel(); save(); openPanel();
    toast('Sync beres ✓ — tekan Preview');
  }
  function cancelTap() { tap.on = false; $('#tap').classList.remove('on'); resetPlayback(); toast('Tap Sync dibatalkan'); }

  // ---------- panel ----------
  const panel = $('#panel');
  const panelOpen = () => panel.classList.contains('open');
  function writeEditor() {
    $('#q').value = cfg.q; $('#lrc').value = cfg.lrc; $('#handle').value = cfg.handle; $('#theme').value = cfg.theme; $('#lang').value = cfg.lang;
    $('#size').value = cfg.size; $('#format').value = cfg.format; $('#title').value = cfg.title; $('#camera').checked = cfg.camera;
    $('#tapFrom').value = cfg.tapFrom ? LK.fmt(cfg.tapFrom) : ''; $('#offset').value = cfg.offset; $('#startMode').value = cfg.startMode;
  }
  function readEditor() {
    cfg.q = $('#q').value.trim() || cfg.q; cfg.lrc = $('#lrc').value; cfg.handle = $('#handle').value.trim();
    cfg.theme = $('#theme').value; cfg.lang = $('#lang').value; cfg.size = $('#size').value; cfg.format = $('#format').value;
    cfg.title = $('#title').value.trim(); cfg.camera = $('#camera').checked;
    cfg.tapFrom = Math.max(0, LK.parseTime($('#tapFrom').value));
    cfg.offset = Math.round((parseFloat(String($('#offset').value).replace(',', '.')) || 0) * 100) / 100;
    cfg.startMode = $('#startMode').value === 'tap' ? 'tap' : 'auto';
  }
  function applyFromPanel() { const f = cfg.format; readEditor(); if (cfg.format !== f) layoutStage(); rebuild(); save(); }
  function openPanel() { writeEditor(); panel.classList.add('open'); }
  function closePanel() { panel.classList.remove('open'); if (document.activeElement) document.activeElement.blur(); }
  for (const id of ['handle', 'theme', 'lang', 'size', 'format', 'title', 'camera', 'offset', 'startMode']) $('#' + id).addEventListener('change', applyFromPanel);
  $('#lrc').addEventListener('change', () => { cfg.sel = null; applyFromPanel(); resetPlayback(); markSel(); });

  let toastT = 0;
  function toast(m) { const el = $('#toast'); el.textContent = m; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2600); }
  let calmT = 0;
  function calmSoon() { clearTimeout(calmT); calmT = setTimeout(() => { if (running()) document.body.classList.add('calm'); }, 1500); }
  window.addEventListener('mousemove', () => { document.body.classList.remove('calm'); calmSoon(); });
  function toggleFS() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }

  window.addEventListener('keydown', (e) => {
    const el = document.activeElement, tag = el && el.tagName;
    if (e.key === 'Escape') { if (tap.on) cancelTap(); else if (recMode) exitRec(); else if (panelOpen()) closePanel(); return; }
    if (/INPUT|TEXTAREA|SELECT/.test(tag || '')) { if (e.key === 'Enter' && el.id === 'q') { e.preventDefault(); fetchSong(el.value, false); } return; }
    if (tap.on) { if (e.code === 'Space') { e.preventDefault(); tapPress(); } return; }
    switch (e.code) {
      case 'Space': e.preventDefault(); togglePlay(); break;
      case 'Enter': e.preventDefault(); startRec(); break;
      case 'KeyE': panelOpen() ? closePanel() : openPanel(); break;
      case 'KeyR': recMode ? startRec() : preview(); break;
      case 'KeyF': toggleFS(); break;
      case 'KeyC': cfg.camera = !cfg.camera; save(); rebuild(); toast('Kamera zoom: ' + (cfg.camera ? 'ON' : 'OFF')); break;
      case 'KeyA': cfg.format = { fill: '9:16', '9:16': '16:9', '16:9': 'fill' }[cfg.format] || 'fill'; save(); layoutStage(); toast('Format: ' + cfg.format); break;
      case 'BracketLeft': nudge(-0.1); break;
      case 'BracketRight': nudge(0.1); break;
      case 'ArrowLeft': if (mode === 'play' || mode === 'pause') seekTo(now() - 3); break;
      case 'ArrowRight': if (mode === 'play' || mode === 'pause') seekTo(now() + 3); break;
    }
  });

  $('#bFetch').onclick = () => fetchSong(cfg.q, true);
  $('#bEdit').onclick = openPanel;
  $('#bPlay').onclick = (e) => { e.currentTarget.blur(); togglePlay(); };
  $('#bRec').onclick = (e) => { e.currentTarget.blur(); startRec(); };
  $('#bFs').onclick = (e) => { e.currentTarget.blur(); toggleFS(); };
  $('#btnClose').onclick = closePanel;
  $('#btnSearch').onclick = () => fetchSong($('#q').value, false);
  $('#btnPrev').onclick = () => { applyFromPanel(); closePanel(); preview(); };
  $('#btnRec').onclick = () => startRec();
  $('#btnTap').onclick = startTap;
  $('#song').onchange = (e) => loadSong(e.target.files[0]);

  window.addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('drag'); });
  window.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('drag'); });
  window.addEventListener('drop', (e) => {
    e.preventDefault(); document.body.classList.remove('drag');
    const files = [...e.dataTransfer.files];
    const song = files.find((f) => /^audio\//.test(f.type) || /\.(mp3|m4a|wav|ogg|aac|flac)$/i.test(f.name));
    if (song) loadSong(song);
    const lrc = files.find((f) => /\.(lrc|txt)$/i.test(f.name));
    if (lrc) lrc.text().then((s) => { cfg.lrc = s; cfg.sel = null; writeEditor(); rebuild(); resetPlayback(); markSel(); save(); toast('Lirik dimuat: ' + lrc.name); });
  });
  let rz = 0;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(layoutStage, 120); });

  // ---------- start ----------
  IDE.init(cv);
  if (cfg.track && Array.isArray(cfg.track.raw)) {
    raw = cfg.track.raw.map(([t, text]) => ({ t, text }));
    reffs = cfg.track.synced && raw.length ? LK.findReffs(raw) : null;
  }
  writeEditor(); layoutStage(); rebuild(); renderReffs();
  if (!DEMO && reffs && reffs.occ.length && (cfg.v !== 3 || (PRESET && cfg.preset !== PRESET.id))) {
    const r = defaultRange();
    cfg.v = 3; if (PRESET) cfg.preset = PRESET.id;
    selectRange(r[0], r[1]);
  }
  const fonts = ['400 20px "JetBrains Mono"', '500 20px "JetBrains Mono"', 'italic 400 20px "JetBrains Mono"', '500 20px Inter'];
  Promise.all(fonts.map((f) => document.fonts.load(f))).catch(() => {}).then(() => rebuild());
  window.__ide = {
    cfg, get mode() { return mode; }, get lines() { return lines; }, get reffs() { return reffs; }, times: () => IDE.times(),
    now, seek: (t) => seekTo(t), play: () => { mode = 'play'; startClock(); }, pause: () => { stopClock(); mode = 'pause'; }, preview, fetchSong,
  };
  requestAnimationFrame(frame);
})();
