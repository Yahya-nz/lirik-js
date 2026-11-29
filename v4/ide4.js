/* v4/ide4.js — IDE ala VS Code dengan gaya teks lavender.
   Geist Mono; tiap huruf naik + menyala lavender lalu memutih; kata terakhir tiap baris Instrument Serif italic yang
   bersinar; baris yang sudah lewat jadi // komentar & meredup. Latar editor rata.
   Ketikan tetap manusiawi (burst per kata, autocomplete di-Tab, salah ketik → backspace), sinkron ke vokal. */
(function () {
  'use strict';
  const LK = window.LK;
  const { clamp, css, rgb, mix, smooth, outCubic, inOut } = LK;
  const MONO = '"Geist Mono", "JetBrains Mono", ui-monospace, Menlo, monospace';
  const SERIF = '"Instrument Serif", Georgia, "Times New Roman", serif';
  const SANS = 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif';
  const AGE = [1, 0.92, 0.74, 0.58, 0.46, 0.36, 0.28, 0.22];
  const IDE = (LK.IDE = {});
  IDE.THEMES = {
    lavender: { wall: ['#06060a', '#140d26'], blobs: ['#6d28d9', '#a78bfa'], bg: '#0b0b10', side: '#09090d', bar: '#09090d', border: '#17171f', hl: '#14141c', sel: '#2a2342', text: '#f4f4f5', dim: '#8a8f9c', num: '#3a3d46', numOn: '#a1a1aa', kw: '#c4b5fd', fn: '#a5b4fc', st: '#8b8fa3', ly: '#f4f4f5', pn: '#8b8fa3', cm: '#5d6170', tx: '#e4e4e7', status: '#2e1065', statusText: '#ddd6fe', accent: '#c4b5fd', glow: '#6d28d9', git: '#8b5cf6', ok: '#a7f3d0', term: '#a1a1aa', cursor: '#c4b5fd' },
    tokyo: { wall: ['#0c0e1c', '#261b4a'], blobs: ['#7aa2f7', '#bb9af7'], bg: '#1a1b26', side: '#16161e', bar: '#16161e', border: '#101016', hl: '#22243a', sel: '#283457', text: '#c0caf5', dim: '#7a82ad', num: '#3b4261', numOn: '#a9b1d6', kw: '#bb9af7', fn: '#7aa2f7', st: '#9ece6a', ly: '#c3e88d', pn: '#89ddff', cm: '#565f89', tx: '#c0caf5', status: '#3d59a1', statusText: '#e9edff', accent: '#7aa2f7', glow: '#3d59a1', git: '#41a6b5', ok: '#9ece6a', term: '#a9b1d6', cursor: '#c0caf5' },
    modern: { wall: ['#09111d', '#123049'], blobs: ['#0078d4', '#2ea043'], bg: '#1f1f1f', side: '#181818', bar: '#181818', border: '#2b2b2b', hl: '#282828', sel: '#04395e', text: '#cccccc', dim: '#9d9d9d', num: '#6e7681', numOn: '#cccccc', kw: '#c586c0', fn: '#dcdcaa', st: '#ce9178', ly: '#eab08a', pn: '#d4d4d4', cm: '#6a9955', tx: '#cccccc', status: '#0078d4', statusText: '#ffffff', accent: '#4fc1ff', glow: '#0e639c', git: '#2ea043', ok: '#89d185', term: '#cccccc', cursor: '#aeafad' },
    mocha: { wall: ['#13121e', '#3b2c58'], blobs: ['#cba6f7', '#f5c2e7'], bg: '#1e1e2e', side: '#181825', bar: '#11111b', border: '#11111b', hl: '#2a2b3d', sel: '#45475a', text: '#cdd6f4', dim: '#9399b2', num: '#45475a', numOn: '#bac2de', kw: '#cba6f7', fn: '#89b4fa', st: '#a6e3a1', ly: '#bdf2b6', pn: '#94e2d5', cm: '#6c7086', tx: '#cdd6f4', status: '#cba6f7', statusText: '#1e1e2e', accent: '#cba6f7', glow: '#7c3aed', git: '#a6e3a1', ok: '#a6e3a1', term: '#bac2de', cursor: '#f5e0dc' },
  };

  let cv, ctx, W = 1, H = 1, dpr = 1, doc = null, C = null, M = null, portrait = false;
  let fs = 14, cw = 8, lh = 22, win, titleH, actW, sideW, tabsH, crumbH, statusH, termH, mmW, gutW, ed;
  let sfont = '', sW = {};
  const cam = { x: 0, y: 0, z: 1, ok: false }, caret = { x: 0, y: 0, ok: false };
  let scroll = 0, scrollOk = false;
  const mono = (w, s, it) => `${it ? 'italic ' : ''}${w} ${s}px ${MONO}`;
  const sans = (w, s) => `${w} ${s}px ${SANS}`;

  // ---------- helper ketikan ----------
  const KW = { js: new Set(['await', 'async', 'function', 'export', 'import', 'from', 'const', 'return']), py: new Set(['def', 'from', 'import', 'await', 'async', 'return']) };
  const SUGG = { js: [['await', 'kw'], ['async', 'kw'], ['sing', 'fn'], ['sigh', 'fn'], ['silence', 'fn'], ['setTimeout', 'fn']], py: [['sing', 'fn'], ['sigh', 'fn'], ['silence', 'fn'], ['sorted', 'fn'], ['str', 'fn']] };
  const NB = { q: 'wa', w: 'qes', e: 'wrd', r: 'etf', t: 'ryg', y: 'tuh', u: 'yij', i: 'uok', o: 'ipl', p: 'ol', a: 'qsz', s: 'awdx', d: 'sefc', f: 'drgv', g: 'fthb', h: 'gyjn', j: 'hukm', k: 'jil', l: 'kop', z: 'asx', x: 'zsdc', c: 'xdfv', v: 'cfgb', b: 'vghn', n: 'bhjm', m: 'njk' };
  const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function neighbor(c, R) { const lc = c.toLowerCase(), n = NB[lc]; if (!n) return null; const k = n[Math.floor(R() * n.length)]; return c === lc ? k : k.toUpperCase(); }
  // putar ulang ketikan sampai waktu T → isi baris, posisi kursor, dan waktu muncul tiap huruf (untuk animasi)
  function replay(ev, T, base) {
    let s = base, cur = base.length;
    const ts = new Array(base.length).fill(-1e9);
    for (const e of ev) {
      if (e.t > T) break;
      if (e.op === 'b') { if (cur > 0) { s = s.slice(0, cur - 1) + s.slice(cur); ts.splice(cur - 1, 1); cur--; } continue; }
      if (e.op === 'a') { s = s.slice(0, cur) + e.v + s.slice(cur); ts.splice(cur, 0, ...new Array(e.v.length).fill(e.t)); cur += e.v.length; continue; }
      const c = e.v, inStr = (s.slice(0, cur).split('"').length - 1) % 2 === 1;
      if (s[cur] === c && (c === '"' || (c === ')' && !inStr))) { cur++; continue; }
      if (!inStr && (c === '(' || c === '"')) { s = s.slice(0, cur) + c + (c === '(' ? ')' : '"') + s.slice(cur); ts.splice(cur, 0, e.t, e.t); cur++; continue; }
      s = s.slice(0, cur) + c + s.slice(cur); ts.splice(cur, 0, e.t); cur++;
    }
    return { s, cur, ts };
  }
  function tokenize(s, kw, fnSet) {
    const out = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === ' ') { let j = i; while (j < s.length && s[j] === ' ') j++; out.push([s.slice(i, j), 'tx']); i = j; }
      else if (ch === '"') {
        let j = i + 1;
        while (j < s.length && s[j] !== '"') j++;
        out.push(['"', 'st']);
        if (j > i + 1) out.push([s.slice(i + 1, j), 'ly']);
        if (j < s.length) { out.push(['"', 'st']); i = j + 1; } else i = j;
      } else if (/[A-Za-z_]/.test(ch)) {
        let j = i;
        while (j < s.length && /\w/.test(s[j])) j++;
        const w = s.slice(i, j);
        out.push([w, kw.has(w) ? 'kw' : fnSet.has(w) ? 'fn' : 'tx']); i = j;
      } else { out.push([ch, 'pn']); i++; }
    }
    return out;
  }
  function kindsOf(s) { const out = []; for (const [t, k] of tokenize(s, M.kw, M.fnSet)) for (let i = 0; i < t.length; i++) out.push(k); return out; }
  function serifW(ch) { if (sW[ch] == null) { ctx.font = sfont; sW[ch] = ctx.measureText(ch).width; } return sW[ch]; }

  IDE.init = (canvas) => {
    cv = canvas; ctx = cv.getContext('2d');
    Promise.all(['400 20px "Geist Mono"', '500 20px "Geist Mono"', 'italic 400 20px "Instrument Serif"'].map((f) => document.fonts.load(f))).then(() => { if (doc) layout(); }).catch(() => {});
  };
  IDE.resize = (w, h, d) => { W = w; H = h; dpr = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); layout(); };
  IDE.setDoc = (d) => {
    doc = d;
    const t = IDE.THEMES[d.theme] || IDE.THEMES.lavender;
    C = {};
    for (const k in t) C[k] = Array.isArray(t[k]) ? t[k].map(rgb) : rgb(t[k]);
    C.sg = C.accent;
    layout();
  };
  IDE.resetView = () => { cam.ok = false; caret.ok = false; scrollOk = false; };
  IDE.times = () => (M ? M.times : { outro: 0, save: 0, fade: 0, end: 0 });

  // ---------- layout jendela IDE ----------
  function layout() {
    if (!doc || !ctx) return;
    portrait = W < H * 0.9;
    const k = { s: 0.86, m: 1, l: 1.18 }[doc.size] || 1;
    fs = Math.round(clamp((portrait ? W * 0.033 : W * 0.0132) * k, 10, 28));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.font = mono(400, fs);
    cw = ctx.measureText('0').width || fs * 0.6;
    sfont = `italic 400 ${Math.round(fs * 1.22)}px ${SERIF}`;
    sW = {};
    lh = Math.round(fs * 1.62);
    const pad = Math.round(portrait ? W * 0.03 : Math.min(W, H) * 0.04);
    win = { x: pad, y: pad, w: W - pad * 2, h: H - pad * 2, r: Math.round(fs * 0.8) };
    titleH = Math.round(fs * 2.15);
    actW = portrait ? 0 : Math.round(fs * 2.8);
    sideW = portrait ? 0 : Math.round(Math.min(fs * 13, win.w * 0.2));
    tabsH = Math.round(fs * 2.3); crumbH = Math.round(fs * 1.65); statusH = Math.round(fs * 1.5);
    termH = Math.round(win.h * (portrait ? 0.2 : 0.26));
    mmW = portrait ? 0 : Math.round(fs * 5.2);
    gutW = Math.round(cw * 4 + fs * 1.4);
    const ex = win.x + actW + sideW, ey = win.y + titleH + tabsH + crumbH;
    ed = { x: ex, y: ey, w: win.x + win.w - ex - mmW, h: win.y + win.h - statusH - termH - ey };
    ed.codeX = ed.x + gutW;
    ed.cols = Math.max(14, Math.floor((ed.w - gutW - cw * 4.5) / cw)); // sisakan ruang untuk "// " saat jadi komentar
    build();
    IDE.resetView();
  }

  // ---------- model: template kode + jadwal tiap ketikan (deterministik per baris) ----------
  function build() {
    const py = doc.lang === 'py', lang = py ? 'py' : 'js', ind = py ? '    ' : '  ';
    const fn = doc.fn || 'lagu', c = py ? '# ' : '// ';
    const top = doc.title ? [[[c + doc.title, 'cm']], []] : [];
    if (py) top.push([['from', 'kw'], [' voice ', 'tx'], ['import', 'kw'], [' ', 'tx'], ['sing', 'fn']], [], [['def', 'kw'], [' ', 'tx'], [fn, 'fn'], ['():', 'pn']]);
    else top.push([['import', 'kw'], [' { ', 'pn'], ['sing', 'fn'], [' } ', 'pn'], ['from', 'kw'], [' ', 'tx'], ['"./voice.js"', 'st'], [';', 'pn']], [], [['export', 'kw'], [' ', 'tx'], ['async', 'kw'], [' ', 'tx'], ['function', 'kw'], [' ', 'tx'], [fn, 'fn'], ['() {', 'pn']]);
    const bottom = py ? [[]] : [[['}', 'pn']], []];
    const call = py ? [[fn, 'fn'], ['()', 'pn']] : [[fn, 'fn'], ['();', 'pn']];
    const hd = String(doc.handle || '').replace(/^@+/, '').trim(), sig = hd ? (py ? '#' : '//') + hd : '';
    const preKeys = py ? ['s', 'i', 0.15, 'A:ng', '(', '"'] : ['a', 'w', 'a', 'i', 't', ' ', 's', 'i', 0.15, 'A:ng', '(', '"'];
    const body = [];
    let prevEnd = -1e9;
    doc.lines.forEach((ln, i) => {
      const R = rng(hashStr(ln.text) + i * 7919 + 1);
      const nxT = doc.lines[i + 1] ? doc.lines[i + 1].t : Infinity;
      const ev = [];
      // 1) awalan kode — kecepatan acak manusiawi, selesai tepat sebelum vokal masuk
      const iv = preKeys.map((k) => (typeof k === 'number' ? k : 0.045 + R() * 0.07));
      const total = iv.reduce((a, b) => a + b, 0), end = ln.t - 0.02;
      const earliest = Math.max(prevEnd + 0.1, end - 1.3);
      const sc = end - total < earliest ? Math.max(0.12, (end - earliest) / total) : 1;
      let t = Math.max(prevEnd + 0.03, end - total * sc);
      preKeys.forEach((k, q) => {
        t += iv[q] * sc;
        if (typeof k === 'number') return;
        ev.push(k.startsWith('A:') ? { t, op: 'a', v: k.slice(2) } : { t, op: 'c', v: k });
      });
      // 2) lirik — burst per kata pas dinyanyikan, lalu jeda; kadang salah ketik → backspace
      let tk = t, typo = R() < 0.32 && !(body.length && body[body.length - 1].ev.some((e) => e.op === 'b'));
      const words = ln.words.map((w) => ({ text: w.text.replace(/"/g, "'"), t0: w.t0, t1: w.t1 }));
      words.forEach((w, wi) => {
        const nx = words[wi + 1], chars = [...(w.text + (nx ? ' ' : ''))];
        const slotEnd = nx ? nx.t0 - 0.03 : Math.max(w.t1, tk) + 0.5;
        const start = Math.max(w.t0 - 0.03, tk + 0.02);
        const base = clamp(((w.t1 - w.t0) * 0.6) / Math.max(1, w.text.length), 0.04, 0.1);
        const ivs = chars.map((ch, q) => (q ? base * (0.55 + R() * 0.9) * (ch === ' ' ? 0.7 : 1) : 0));
        const dur = ivs.reduce((a, b) => a + b, 0);
        let at = -1, wrong = null;
        if (typo && w.text.length >= 4 && slotEnd - start > dur + 0.4) {
          at = 1 + Math.floor(R() * (w.text.length - 2));
          wrong = neighbor(chars[at], R);
          if (wrong) typo = false; else at = -1;
        }
        const s2 = dur > 0 && start + dur > slotEnd ? Math.max(0.35, (slotEnd - start) / dur) : 1;
        let tt = start;
        chars.forEach((ch, q) => {
          tt += ivs[q] * s2;
          if (q === at) {
            ev.push({ t: tt, op: 'c', v: wrong });
            tt += 0.1 + R() * 0.09; ev.push({ t: tt, op: 'b' });
            tt += 0.07 + R() * 0.05;
          }
          ev.push({ t: tt, op: 'c', v: ch });
        });
        tk = tt;
      });
      // 3) penutup — lewati " dan ), ketik ; (JS), lalu Enter
      const k3 = clamp((nxT - tk) / (0.5 + (py ? 0.45 : 0.95) + 0.15), 0.25, 1);
      let tc = tk + (0.13 + R() * 0.1) * k3;
      ev.push({ t: tc, op: 'c', v: '"' }); tc += (0.05 + R() * 0.04) * k3;
      ev.push({ t: tc, op: 'c', v: ')' }); tc += (0.05 + R() * 0.04) * k3;
      if (!py) { ev.push({ t: tc, op: 'c', v: ';' }); tc += (0.08 + R() * 0.06) * k3; }
      prevEnd = tc;
      const lyText = words.map((w) => w.text).join(' ');
      const emOff = words.length > 1 && /\p{L}{2,}/u.test(words[words.length - 1].text) ? lyText.lastIndexOf(' ') + 1 : -1; // kata terakhir → serif
      body.push({ t: ln.t, endT: ln.endT, ev, p0: ev[0].t, last: ev[ev.length - 1].t, tE: doc.lines[i + 1] ? tc : Infinity, lyText, emOff, final: replay(ev, Infinity, ind) });
    });
    const lastB = body[body.length - 1], lastL = doc.lines[doc.lines.length - 1];
    const outro = body.length ? Math.max(lastB.last + 0.45, lastL.endT) : 0;
    const sigEv = [];
    if (sig) { const R = rng(hashStr(sig) + 3); let t = outro + 0.3; for (const ch of sig) { t += 0.05 + R() * 0.07; sigEv.push({ t, op: 'c', v: ch }); } }
    const save = (sigEv.length ? sigEv[sigEv.length - 1].t : outro) + 0.4;
    M = {
      py, ind, mk: py ? 1 : 2, kw: KW[lang], fnSet: new Set(['sing', fn]), sugg: SUGG[lang], fn, top, bottom, call, sig, sigEv, body,
      file: doc.file || (py ? 'lirik.py' : 'lirik.js'), times: { outro, save, fade: save + 2.4, end: save + 3.8 },
    };
  }

  // ---------- isi editor pada waktu T (tiap huruf: [char, jenis, waktu muncul, serif?]) ----------
  function rowsAt(T, live) {
    const rows = [], B = M.body, ind = M.ind;
    let cur = null, lastKey = -1e9, actBi = -1;
    const stat = (segs) => { const ch = []; for (const [t, k] of segs) for (const c of t) ch.push([c, k, -1e9, false]); return { chars: ch }; };
    for (const segs of M.top) rows.push(stat(segs));
    if (!B.length) { rows.push(stat([[ind, 'tx']])); cur = { row: rows.length - 1, col: ind.length }; }
    for (let i = 0; i < B.length; i++) {
      const b = B[i];
      if (i && T < B[i - 1].tE) break;
      actBi = i;
      if (T < b.p0) {
        const r = stat([[ind, 'tx']]); r.git = i > 0; r.bi = i;
        rows.push(r);
        cur = { row: rows.length - 1, col: ind.length };
        if (i) lastKey = B[i - 1].tE;
        continue;
      }
      const st = T >= b.last ? b.final : replay(b.ev, T, ind);
      const kinds = kindsOf(st.s);
      const q0 = st.s.indexOf('"'), qe = q0 >= 0 ? st.s.indexOf('"', q0 + 1) : -1;
      const emS = b.emOff >= 0 && q0 >= 0 ? q0 + 1 + b.emOff : Infinity, emE = qe >= 0 ? qe : st.s.length;
      const chars = [];
      for (let k = 0; k < st.s.length; k++) chars.push([st.s[k], kinds[k], st.ts[k], k >= emS && k < emE]);
      rows.push({ chars, git: true, bi: i });
      cur = { row: rows.length - 1, col: st.cur, bi: i, s: st.s };
      for (let q = b.ev.length - 1; q >= 0; q--) if (b.ev[q].t <= T) { lastKey = b.ev[q].t; break; }
    }
    const bodyN = rows.length - M.top.length;
    for (const segs of M.bottom) rows.push(stat(segs));
    rows.push(stat(M.call));
    if (live && B.length && M.sig && T >= M.times.outro) { // //future di baris baru paling bawah
      let n = 0;
      while (n < M.sigEv.length && M.sigEv[n].t <= T) n++;
      const chars = [];
      for (let k = 0; k < n; k++) chars.push([M.sig[k], k < M.mk ? 'cm' : 'sg', M.sigEv[k].t, false]);
      rows.push({ chars, git: true });
      cur = { row: rows.length - 1, col: n };
      lastKey = n ? M.sigEv[n - 1].t : M.times.outro;
    }
    return { rows, cur, typing: T - lastKey < 0.5, bodyN, actBi };
  }

  // soft-wrap baris panjang (penting di 9:16)
  function visual(rows) {
    const vis = [], cont = Math.min(8, M.ind.length + 2);
    rows.forEach((r, li) => {
      const chars = r.chars;
      let start = 0, first = true;
      do {
        const room = first ? ed.cols : ed.cols - cont;
        let end = chars.length;
        if (end - start > room) {
          end = start + room;
          for (let q = end; q > start + room * 0.4; q--) if (chars[q] && chars[q][0] === ' ') { end = q + 1; break; }
        }
        vis.push({ chars: chars.slice(start, end), num: first ? li + 1 : 0, git: !!r.git, li, off: start, cont: first ? 0 : cont, bi: r.bi });
        start = end; first = false;
      } while (start < chars.length);
    });
    return vis;
  }
  function rowXs(v) { // posisi x tiap huruf (kata serif lebarnya beda dari mono)
    const xs = new Array(v.chars.length + 1);
    let x = 0;
    for (let i = 0; i < v.chars.length; i++) { xs[i] = x; x += v.chars[i][3] ? serifW(v.chars[i][0]) : cw; }
    xs[v.chars.length] = x;
    return xs;
  }

  // ---------- helper gambar ----------
  function rr(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
  function box(col, x, y, w, h, a = 1) { ctx.fillStyle = css(col, a); ctx.fillRect(x, y, w, h); }
  function txt(font, col, s, x, y, align = 'left', a = 1) { ctx.font = font; ctx.fillStyle = css(col, a); ctx.textAlign = align; ctx.fillText(s, x, y); ctx.textAlign = 'left'; }
  function icon(kind, x, y, s, col) {
    ctx.strokeStyle = css(col); ctx.lineWidth = Math.max(1.2, s * 0.08); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    if (kind === 'files') { ctx.rect(x - s * 0.3, y - s * 0.38, s * 0.46, s * 0.6); ctx.moveTo(x - s * 0.1, y + s * 0.38); ctx.lineTo(x + s * 0.32, y + s * 0.38); ctx.lineTo(x + s * 0.32, y - s * 0.18); }
    else if (kind === 'search') { ctx.arc(x - s * 0.06, y - s * 0.06, s * 0.26, 0, Math.PI * 2); ctx.moveTo(x + s * 0.13, y + s * 0.13); ctx.lineTo(x + s * 0.36, y + s * 0.36); }
    else if (kind === 'git') { ctx.arc(x - s * 0.18, y - s * 0.3, s * 0.09, 0, 7); ctx.moveTo(x - s * 0.09, y + s * 0.3); ctx.arc(x - s * 0.18, y + s * 0.3, s * 0.09, 0, 7); ctx.moveTo(x + s * 0.33, y - s * 0.12); ctx.arc(x + s * 0.24, y - s * 0.12, s * 0.09, 0, 7); ctx.moveTo(x - s * 0.18, y - s * 0.21); ctx.lineTo(x - s * 0.18, y + s * 0.21); ctx.moveTo(x + s * 0.24, y - s * 0.03); ctx.quadraticCurveTo(x + s * 0.24, y + s * 0.18, x - s * 0.1, y + s * 0.25); }
    else if (kind === 'run') { ctx.moveTo(x - s * 0.2, y - s * 0.32); ctx.lineTo(x + s * 0.3, y); ctx.lineTo(x - s * 0.2, y + s * 0.32); ctx.closePath(); }
    else { ctx.rect(x - s * 0.34, y - s * 0.04, s * 0.3, s * 0.3); ctx.rect(x - s * 0.04, y - s * 0.04, s * 0.3, s * 0.3); ctx.rect(x - s * 0.34, y - s * 0.34, s * 0.3, s * 0.3); ctx.rect(x + s * 0.06, y - s * 0.44, s * 0.3, s * 0.3); }
    ctx.stroke();
  }

  // satu baris kode: huruf baru naik + menyala lalu memutih, serif bersinar, baris lama jadi komentar
  function drawRow(v, yc, T, actBi) {
    const B = M.body;
    let p = 0, aRow = 1;
    if (v.bi != null && v.bi < actBi && B[v.bi + 1] && T >= B[v.bi + 1].p0) {
      p = smooth((T - B[v.bi + 1].p0) / 0.6);
      aRow = LK.lerp(1, AGE[Math.min(actBi - v.bi, 7)], p);
    }
    const shift = (M.py ? 2 : 3) * cw * inOut(p);
    if (p > 0 && v.num) { ctx.font = mono(400, fs); ctx.fillStyle = css(C.cm, aRow * p); ctx.fillText(M.py ? '#' : '//', ed.codeX + M.ind.length * cw, yc); }
    const x0 = ed.codeX + v.cont * cw + shift, xs = rowXs(v);
    let run = '', rx = 0, rf = '', rc = '', rs = 0;
    const flush = () => {
      if (!run) return;
      ctx.font = rf; ctx.fillStyle = rc;
      if (rs) { ctx.shadowColor = css(C.accent, 0.5 * (1 - p)); ctx.shadowBlur = rs; }
      ctx.fillText(run, rx, yc);
      if (rs) ctx.shadowBlur = 0;
      run = '';
    };
    for (let i = 0; i < v.chars.length; i++) {
      const [ch, k, t, em] = v.chars[i];
      if (ch === ' ') { flush(); continue; }
      const age = T - t, x = x0 + xs[i], base = C[k] || C.text;
      if (em) {
        const ecol = mix(C.accent, mix(C.accent, C.cm, 0.5), p);
        if (age > 1.2) {
          const c = css(ecol, aRow), s = fs * 0.3 * (1 - p * 0.85);
          if (run && (rf !== sfont || rc !== c)) flush();
          if (!run) { rx = x; rf = sfont; rc = c; rs = s; }
          run += ch;
          continue;
        }
        flush();
        const e = outCubic(age / 0.6);
        ctx.font = sfont;
        ctx.shadowColor = css(C.accent, 0.55 * (1 - p)); ctx.shadowBlur = fs * (0.3 + 0.9 * (1 - smooth(age / 1.1))) * (1 - p * 0.85);
        ctx.fillStyle = css(ecol, aRow * e);
        ctx.fillText(ch, x, yc + (1 - e) * fs * 0.3);
        ctx.shadowBlur = 0;
        continue;
      }
      const f = k === 'cm' ? mono(400, fs, true) : k === 'ly' || k === 'sg' ? mono(500, fs) : mono(400, fs);
      if (age > 0.85) {
        const c = css(p ? mix(base, C.cm, p) : base, aRow);
        if (run && (rf !== f || rc !== c || rs)) flush();
        if (!run) { rx = x; rf = f; rc = c; rs = 0; }
        run += ch;
        continue;
      }
      flush();
      const e = outCubic(age / 0.26), kk = smooth(age / 0.8);
      if (kk < 1) { ctx.shadowColor = css(C.accent, 0.8 * (1 - kk)); ctx.shadowBlur = fs * 0.6 * (1 - kk); }
      ctx.font = f;
      ctx.fillStyle = css(mix(mix(C.accent, base, kk), C.cm, p), aRow * e);
      ctx.fillText(ch, x, yc + (1 - e) * fs * 0.22);
      ctx.shadowBlur = 0;
    }
    flush();
  }

  function termLines(T, live, introStart) {
    const B = M.body, cmd = M.py ? 'python3 ' + M.file : 'node --watch ' + M.file;
    const prompt = () => [['~/lirik', 'fn'], [' (main)', 'kw'], [' ❯ ', 'ok']];
    const tc = live ? clamp(Math.floor((T - introStart - 0.4) * 24), 0, cmd.length) : 0;
    const L = [prompt().concat([[cmd.slice(0, tc), 'term']])];
    let cursorEnd = tc < cmd.length;
    if (live && T >= introStart + 0.4 + cmd.length / 24 + 0.3) {
      L.push([[M.py ? 'running… (Ctrl+C untuk berhenti)' : 'Watching for file changes…', 'dim']]);
      B.forEach((b, i) => {
        if (T < b.t) return;
        const id = 'sing #' + String(i + 1).padStart(2, '0') + '  ';
        if (T < b.endT) L.push([['▸ ', 'accent'], [id, 'term'], [LK.fmt(b.t), 'dim']]);
        else L.push([['✓ ', 'ok'], [id, 'term'], [LK.fmt(b.t), 'dim'], ['  ' + (b.endT - b.t).toFixed(2) + 's', 'dim']]);
      });
      if (B.length && T >= M.times.save) {
        L.push([['✓ ', 'ok'], [`${M.fn}() selesai · ${B.length} baris · ${(B[B.length - 1].endT - B[0].t).toFixed(1)}s`, 'ok']]);
        L.push(prompt());
        cursorEnd = true;
      }
    }
    return { L, cursorEnd };
  }

  // ---------- gambar 1 frame ----------
  // st: { T, now, dt, live, armed, introStart, fade, hint }
  IDE.draw = function (st) {
    if (!doc || !C || !M) return;
    const B = M.body, tm = M.times;
    const live = !!(st.live || st.armed);
    const T = st.armed ? (B.length ? B[0].t - 0.02 : 0) : st.live ? st.T : -1e9;
    const { rows, cur, typing, bodyN, actBi } = rowsAt(T, live);
    const vis = visual(rows);
    let vi = 0, va = -1, vb = -1;
    for (let i = 0; i < vis.length; i++) {
      if (vis[i].li === cur.row) { if (va < 0) va = i; vb = i; if (cur.col >= vis[i].off) vi = i; }
    }
    const v0 = vis[vi], xs0 = rowXs(v0);
    const curX = ed.codeX + v0.cont * cw + xs0[clamp(cur.col - v0.off, 0, v0.chars.length)];
    const curDocY = lh * 0.4 + vi * lh + lh / 2;
    const want = Math.max(0, curDocY - ed.h * 0.62);
    if (!scrollOk) { scroll = want; scrollOk = true; } else scroll += (want - scroll) * (1 - Math.exp(-st.dt * 6));
    const curY = ed.y + curDocY - scroll;
    if (!caret.ok) { caret.x = curX; caret.y = curY; caret.ok = true; }
    else { const k = 1 - Math.exp(-st.dt * 34); caret.x += (curX - caret.x) * k; caret.y += (curY - caret.y) * k; }
    const dirty = live && B.length && T >= B[0].p0 && T < tm.save;

    // ---- kamera (zoom lebih dekat, biar teks besar) ----
    let tz = 1, tx = W / 2, ty = H / 2;
    const firstT = B.length ? B[0].t : 0;
    if (doc.camera !== false && live && B.length && (st.armed || (T >= firstT - 1.8 && T < tm.save + 0.2))) {
      tz = (portrait ? 1.3 : 1.85) * ({ s: 1.06, m: 1, l: 0.92 }[doc.size] || 1);
      const vw = W / tz, vh = H / tz, left = ed.x + gutW * 0.2;
      tx = left + vw / 2;
      if (caret.x > left + vw * 0.86) tx = caret.x - vw * 0.86 + vw / 2;
      ty = caret.y - vh * 0.06;
    }
    if (!cam.ok) { cam.x = tx; cam.y = ty; cam.z = tz; cam.ok = true; }
    else { const kp = 1 - Math.exp(-st.dt * 3), kz = 1 - Math.exp(-st.dt * 2.4); cam.x += (tx - cam.x) * kp; cam.y += (ty - cam.y) * kp; cam.z += (tz - cam.z) * kz; }
    const z = cam.z, hx = W / (2 * z), hy = H / (2 * z), slack = win.y * 0.8;
    const cx = clamp(cam.x, hx, W - hx), cy = clamp(cam.y, hy - slack, H - hy);
    ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cx * z), dpr * (H / 2 - cy * z));
    ctx.textBaseline = 'middle'; ctx.globalAlpha = 1; ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'source-over';

    // ---- wallpaper + jendela ----
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, css(C.wall[0])); g.addColorStop(1, css(C.wall[1]));
    ctx.fillStyle = g; ctx.fillRect(-W, -H, W * 3, H * 3);
    for (let i = 0; i < 2; i++) {
      const bx = W * (i ? 0.88 : 0.1) + Math.sin(st.now * 0.07 + i * 2) * W * 0.04, by = H * (i ? 0.9 : 0.12) + Math.cos(st.now * 0.05 + i) * H * 0.04;
      const r = Math.max(W, H) * 0.55, rg = ctx.createRadialGradient(bx, by, 0, bx, by, r);
      rg.addColorStop(0, css(C.blobs[i], 0.3)); rg.addColorStop(1, css(C.blobs[i], 0));
      ctx.fillStyle = rg; ctx.fillRect(-W, -H, W * 3, H * 3);
    }
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 18;
    rr(win.x, win.y, win.w, win.h, win.r); ctx.fillStyle = css(C.bg); ctx.fill();
    ctx.restore();
    ctx.save();
    rr(win.x, win.y, win.w, win.h, win.r); ctx.clip();
    const uf = Math.max(9, fs * 0.76);

    // title bar
    box(C.bar, win.x, win.y, win.w, titleH);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(win.x + fs * 1.1 + i * fs * 0.95, win.y + titleH / 2, fs * 0.31, 0, Math.PI * 2); ctx.fill(); });
    const ccw = Math.min(fs * 18, win.w * 0.36), cch = titleH * 0.62;
    rr(win.x + win.w / 2 - ccw / 2, win.y + (titleH - cch) / 2, ccw, cch, cch * 0.3);
    ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1; ctx.stroke();
    txt(sans(500, uf * 0.92), C.dim, '⌕  lirik', win.x + win.w / 2, win.y + titleH / 2, 'center');
    box(C.border, win.x, win.y + titleH - 1, win.w, 1);

    // activity bar + explorer
    const mainH = win.h - titleH - statusH;
    if (actW) {
      box(C.bar, win.x, win.y + titleH, actW, mainH);
      ['files', 'search', 'git', 'run', 'ext'].forEach((k, i) => icon(k, win.x + actW / 2, win.y + titleH + fs * 1.7 + i * fs * 2.5, fs * 1.1, i === 0 ? C.text : C.num));
      box(C.accent, win.x, win.y + titleH + fs * 0.7, 2, fs * 2);
    }
    if (sideW) {
      const sx = win.x + actW, sy = win.y + titleH;
      box(C.side, sx, sy, sideW, mainH);
      box(C.border, sx + sideW - 1, sy, 1, mainH);
      txt(sans(600, uf * 0.82), C.dim, 'EXPLORER', sx + fs * 0.9, sy + fs * 1.3);
      txt(sans(600, uf * 0.86), C.text, '⌄  LIRIK', sx + fs * 0.6, sy + fs * 3);
      const files = M.py
        ? [['≡', 'requirements.txt', '#8b949e'], ['py', 'voice.py', '#4b8bbe'], ['py', M.file, '#4b8bbe'], ['M↓', 'README.md', '#519aba']]
        : [['{}', 'package.json', '#e5c07b'], ['<>', 'index.html', '#e44d26'], ['JS', 'voice.js', '#e5c07b'], ['JS', M.file, '#e5c07b'], ['M↓', 'README.md', '#519aba']];
      files.forEach(([b, name, col], i) => {
        const y = sy + fs * 3 + (i + 1) * fs * 1.75, on = name === M.file;
        if (on) box(C.sel, sx, y - fs * 0.85, sideW - 1, fs * 1.7, 0.7);
        txt(mono(700, uf * 0.72), rgb(col), b, sx + fs * 1.9, y, 'center');
        txt(sans(400, uf), on ? C.text : C.dim, name, sx + fs * 3, y);
        if (on && dirty) txt(sans(600, uf * 0.86), rgb('#e2c08d'), 'M', sx + sideW - fs * 0.9, y, 'right');
      });
      txt(sans(600, uf * 0.82), C.dim, '›  OUTLINE', sx + fs * 0.6, sy + mainH - fs * 2.9);
      txt(sans(600, uf * 0.82), C.dim, '›  TIMELINE', sx + fs * 0.6, sy + mainH - fs * 1.3);
    }

    // tabs + breadcrumbs
    const tbx = ed.x, tby = win.y + titleH, tbw = win.x + win.w - ed.x;
    box(C.bar, tbx, tby, tbw, tabsH);
    box(C.border, tbx, tby + tabsH - 1, tbw, 1);
    ctx.font = sans(400, uf);
    const tabW = fs * 3.2 + ctx.measureText(M.file).width + fs * 1.6;
    box(C.bg, tbx, tby, tabW, tabsH);
    box(C.accent, tbx, tby, tabW, 2);
    txt(mono(700, uf * 0.72), rgb(M.py ? '#4b8bbe' : '#e5c07b'), M.py ? 'py' : 'JS', tbx + fs * 1.3, tby + tabsH / 2, 'center');
    txt(sans(400, uf), C.text, M.file, tbx + fs * 2.3, tby + tabsH / 2);
    if (dirty) { ctx.fillStyle = css(C.accent, 0.95); ctx.beginPath(); ctx.arc(tbx + tabW - fs * 0.95, tby + tabsH / 2, fs * 0.22, 0, 7); ctx.fill(); }
    else txt(sans(400, uf), C.dim, '×', tbx + tabW - fs * 0.95, tby + tabsH / 2, 'center');
    txt(sans(400, uf), C.dim, M.py ? 'voice.py' : 'voice.js', tbx + tabW + fs * 2.3, tby + tabsH / 2);
    box(C.border, tbx + tabW, tby, 1, tabsH);
    box(C.bg, tbx, tby + tabsH, tbw, crumbH);
    txt(sans(400, uf * 0.88), C.dim, `lirik  ›  ${M.file}  ›  ƒ ${M.fn}`, tbx + fs * 1.2, tby + tabsH + crumbH / 2);

    // editor: latar rata (tanpa glow)
    box(C.bg, ed.x, ed.y, ed.w + mmW, ed.h);
    ctx.save();
    ctx.beginPath(); ctx.rect(ed.x, ed.y, ed.w, ed.h); ctx.clip();
    if (va >= 0) box(C.text, ed.x, ed.y + lh * 0.4 + va * lh - scroll, ed.w, (vb - va + 1) * lh, 0.025);
    const topN = M.top.length;
    for (let i = 0; i < vis.length; i++) {
      const v = vis[i], yc = ed.y + lh * 0.4 + i * lh + lh / 2 - scroll;
      if (yc < ed.y - lh || yc > ed.y + ed.h + lh) continue;
      if (v.li >= topN && v.li < topN + bodyN) box(C.text, ed.codeX + 1, yc - lh / 2, 1, lh, cur.row >= topN && cur.row < topN + bodyN ? 0.12 : 0.05);
      if (v.num) txt(mono(400, fs), v.li === cur.row ? C.numOn : C.num, String(v.num), ed.x + gutW - fs * 1.15, yc, 'right');
      if (v.git) box(C.git, ed.x + gutW - fs * 0.62, yc - lh / 2, Math.max(2, fs * 0.16), lh, 0.85);
      drawRow(v, yc, T, actBi);
    }
    ctx.restore();

    // minimap
    if (mmW) {
      const mx = ed.x + ed.w, my = ed.y + 6, s = Math.max(1, fs * 0.06), rh = Math.max(2, fs * 0.14);
      box(C.border, mx, ed.y, 1, ed.h, 0.6);
      for (let i = 0; i < vis.length; i++) {
        const v = vis[i];
        let j = 0;
        while (j < v.chars.length) {
          const k = v.chars[j][1];
          let e = j;
          while (e < v.chars.length && v.chars[e][1] === k) e++;
          if (k !== 'tx') box(C[k] || C.text, mx + 6 + (v.cont + j) * s, my + i * rh, (e - j) * s, rh * 0.7, 0.7);
          j = e;
        }
      }
      box(C.text, mx + 1, my + (scroll / lh) * rh - 2, mmW - 1, (ed.h / lh) * rh + 4, 0.05);
    }

    // terminal
    const px = ed.x, py0 = ed.y + ed.h, pw = ed.w + mmW, hh = fs * 2;
    box(C.bg, px, py0, pw, termH);
    box(C.border, px, py0, pw, 1);
    let tx0 = px + fs * 1.1;
    (portrait ? ['OUTPUT', 'TERMINAL'] : ['PROBLEMS', 'OUTPUT', 'DEBUG CONSOLE', 'TERMINAL', 'PORTS']).forEach((t) => {
      ctx.font = sans(500, uf * 0.82);
      const w = ctx.measureText(t).width, on = t === 'TERMINAL';
      txt(sans(500, uf * 0.82), on ? C.text : C.dim, t, tx0, py0 + hh / 2);
      if (on) box(C.accent, tx0, py0 + hh - 3, w, 1.5);
      tx0 += w + fs * 1.4;
    });
    const tfs = Math.max(9, Math.round(fs * 0.9)), tlh = tfs * 1.5;
    const { L, cursorEnd } = termLines(T, live, st.introStart);
    const maxL = Math.max(1, Math.floor((termH - hh - tfs * 0.5) / tlh));
    const show = L.slice(-maxL);
    let endX = 0, endY = 0;
    show.forEach((ln, i) => {
      let xx = px + fs * 1.1;
      const yy = py0 + hh + tfs * 0.4 + tlh * (i + 0.5);
      ctx.font = mono(400, tfs);
      for (const [s, k] of ln) { ctx.fillStyle = css(C[k] || C.term); ctx.fillText(s, xx, yy); xx += ctx.measureText(s).width; }
      endX = xx; endY = yy;
    });
    if (cursorEnd && Math.cos((st.now * Math.PI * 2) / 1.06) > -0.2) box(C.term, endX + 2, endY - tfs * 0.55, tfs * 0.58, tfs * 1.1, 0.85);

    // status bar
    const sby = win.y + win.h - statusH, sf = Math.max(8, fs * 0.7);
    box(C.status, win.x, sby, win.w, statusH);
    txt(sans(500, sf), C.statusText, `⎇ main${dirty ? '*' : ''}     ⊗ 0  ⚠ 0`, win.x + fs * 0.9, sby + statusH / 2);
    txt(sans(500, sf), C.statusText, portrait ? `Ln ${cur.row + 1}, Col ${cur.col + 1}` : `Ln ${cur.row + 1}, Col ${cur.col + 1}     Spaces: ${M.ind.length}     UTF-8     LF     ${M.py ? 'Python' : 'JavaScript'}`, win.x + win.w - fs * 0.9, sby + statusH / 2, 'right');

    // autocomplete (saat mengetik nama di luar string) + signature help
    if (live && cur.bi != null && cur.s != null) {
      const before = cur.s.slice(0, cur.col), after = cur.s[cur.col];
      const inStr = (before.split('"').length - 1) % 2 === 1, m = before.match(/([A-Za-z_]\w*)$/);
      const items = !inStr && m && !(after && /\w/.test(after)) ? M.sugg.filter(([nm]) => nm.startsWith(m[1]) && nm !== m[1]).slice(0, 4) : [];
      if (items.length) {
        const typed = m[1].length, bx = caret.x - typed * cw, byy = caret.y + lh * 0.62;
        const ih = lh * 0.9, bw = cw * 24, bh = ih * items.length + 6;
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 18;
        rr(bx - cw, byy, bw, bh, 5); ctx.fillStyle = css(C.side); ctx.fill(); ctx.restore();
        rr(bx - cw, byy, bw, bh, 5); ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1; ctx.stroke();
        items.forEach(([nm, kind], i) => {
          const y = byy + 3 + ih * (i + 0.5);
          if (!i) box(C.sel, bx - cw + 2, y - ih / 2, bw - 4, ih);
          txt(mono(700, fs * 0.8), kind === 'kw' ? C.fn : C.kw, kind === 'kw' ? '⌗' : 'ƒ', bx - cw * 0.2, y);
          txt(mono(700, fs), C.accent, nm.slice(0, typed), bx + cw * 1.3, y);
          txt(mono(400, fs), C.text, nm.slice(typed), bx + cw * (1.3 + typed), y);
          txt(sans(400, fs * 0.72), C.dim, kind === 'kw' ? 'keyword' : M.py ? 'voice.py' : 'voice.js', bx - cw + bw - fs * 0.6, y, 'right');
        });
      }
      const ep = B[cur.bi].ev.find((e) => e.op === 'c' && e.v === '(');
      if (ep && T >= ep.t && T < ep.t + 0.9) {
        const sig = M.py ? 'sing(lyric: str) -> None' : 'sing(lyric: string): Promise<void>';
        const bw = cw * (sig.length + 2), bx = caret.x - cw * 2, byy = caret.y - lh * 1.75;
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 14;
        rr(bx, byy, bw, lh * 1.05, 5); ctx.fillStyle = css(C.side); ctx.fill(); ctx.restore();
        rr(bx, byy, bw, lh * 1.05, 5); ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1; ctx.stroke();
        txt(mono(400, fs * 0.9), C.text, sig, bx + cw, byy + lh * 0.53);
      }
    }

    // kursor lavender bersinar
    if (typing || Math.cos((st.now * Math.PI * 2) / 1.06) > -0.2) {
      ctx.shadowColor = css(C.accent, 0.9); ctx.shadowBlur = fs * 0.5;
      box(C.cursor, caret.x, caret.y - lh * 0.4, Math.max(2, fs * 0.09), lh * 0.8);
      ctx.shadowBlur = 0;
    }
    ctx.restore();
    rr(win.x, win.y, win.w, win.h, win.r); ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 1; ctx.stroke();

    // ---- layer layar (tanpa grain/vignette, biar warnanya rata) ----
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (st.hint) {
      ctx.font = sans(500, Math.max(11, fs * 0.8)); ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(255,255,255,${0.55 + 0.2 * Math.sin(st.now * 2.4)})`;
      ctx.fillText(st.hint, W / 2, H - Math.max(70, fs * 4.6));
      ctx.textAlign = 'left';
    }
    if (st.fade > 0) { ctx.fillStyle = `rgba(0,0,0,${clamp(st.fade, 0, 1)})`; ctx.fillRect(0, 0, W, H); }
  };

  // statistik untuk pengecekan (tanpa teks lirik)
  IDE.stats = () => M && {
    lines: M.body.length,
    typos: M.body.map((b) => b.ev.filter((e) => e.op === 'b').length),
    preStart: M.body.map((b) => +(b.t - b.p0).toFixed(2)),
    lyricLag: M.body.map((b) => { const q = b.ev.findIndex((e) => e.op === 'c' && e.v === '"'); const n = b.ev[q + 1]; return n ? +(n.t - b.t).toFixed(3) : null; }),
    finalMatches: M.body.map((b, i) => b.final.s === M.ind + (M.py ? '' : 'await ') + 'sing("' + doc.lines[i].words.map((w) => w.text.replace(/"/g, "'")).join(' ') + '")' + (M.py ? '' : ';')),
    emWords: M.body.map((b) => b.emOff >= 0),
    tsAligned: M.body.every((b) => b.final.ts.length === b.final.s.length),
    overlap: M.body.filter((b, i) => i && b.p0 < M.body[i - 1].tE).length,
    sig: M.sig,
  };
})();
