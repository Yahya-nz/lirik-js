/* core.js — util, parser LRC, timing per kata, deteksi reff otomatis, pencarian LRCLIB */
(function () {
  'use strict';
  const LK = (window.LK = window.LK || {});

  // ---------- math & warna ----------
  const clamp = (LK.clamp = (v, a, b) => (v < a ? a : v > b ? b : v));
  LK.lerp = (a, b, t) => a + (b - a) * t;
  LK.smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  LK.outCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  LK.inOut = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  LK.rgb = (h) => {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h.replace(/./g, '$&$&');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  LK.mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  LK.css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

  LK.BASE = { bg: '#09090b', text: '#f4f4f5', comment: '#5d6170', num: '#3a3d46', numOn: '#a1a1aa', chrome: '#80838f' };
  LK.THEMES = {
    lavender: { accent: '#c4b5fd', glow: '#6d28d9' },
    rose: { accent: '#fda4af', glow: '#be123c' },
    ice: { accent: '#a5f3fc', glow: '#0e7490' },
    amber: { accent: '#fcd34d', glow: '#b45309' },
    mono: { accent: '#fafafa', glow: '#3f3f46' },
  };

  // ---------- waktu ----------
  LK.fmt = (t) => {
    t = Math.max(0, t || 0);
    const m = Math.floor(t / 60), s = t - m * 60;
    return String(m).padStart(2, '0') + ':' + s.toFixed(2).padStart(5, '0');
  };
  LK.short = (t) => { t = Math.max(0, t || 0); return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'); };
  LK.parseTime = (s) => {
    s = String(s == null ? '' : s).trim();
    if (!s) return 0;
    if (s.includes(':')) { const [m, r] = s.split(':'); return (parseFloat(m) || 0) * 60 + (parseFloat(r) || 0); }
    return parseFloat(s) || 0;
  };

  // ---------- LRC mentah: [{t|null, text}] (baris kosong dipertahankan sebagai jeda) ----------
  const STAMP = /^\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/;
  LK.parseRaw = function (src) {
    const out = [];
    for (const line of String(src || '').split(/\r?\n/)) {
      let rest = line.trim();
      if (!rest || (/^\[[a-z]+:/i.test(rest) && !STAMP.test(rest))) continue;
      const stamps = [];
      let m;
      while ((m = rest.match(STAMP))) { stamps.push(+m[1] * 60 + parseFloat(m[2].replace(':', '.'))); rest = rest.slice(m[0].length).trim(); }
      rest = rest.replace(/^\{[a-z]+\}\s*/i, ''); // sisa format lama {efek}
      if (!stamps.length) stamps.push(null);
      for (const t of stamps) out.push({ t, text: rest });
    }
    const timed = out.filter((x) => x.t != null).length;
    return timed ? out.filter((x) => x.t != null).sort((a, b) => a.t - b.t) : out.filter((x) => x.text);
  };

  // ---------- timing per kata (perkiraan dari jumlah suku kata) ----------
  const syl = (w) => {
    const s = w.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
    if (!s) return 0.5;
    const g = s.match(/[aeiouy]+/g);
    let n = g ? g.length : 1;
    if (n > 1 && /[^aeiouy]e$/.test(s) && !/le$/.test(s)) n--;
    return Math.max(1, n);
  };
  LK.timeWords = function (L, emphMode) {
    const toks = L.text.split(/\s+/).filter(Boolean);
    const manual = toks.some((w) => /^\*.*\*\W*$/.test(w));
    const words = toks.map((w, i) => {
      const emph = manual ? /^\*.*\*\W*$/.test(w) : emphMode === 'auto' && i === toks.length - 1 && toks.length > 1 && /\p{L}{2,}/u.test(w);
      const text = w.replace(/\*/g, '');
      return { text, emph, syl: syl(text), pause: /[.!?…]$/.test(text) ? 0.9 : /[,;:—–]$/.test(text) ? 0.6 : 0 };
    }).filter((w) => w.text);
    const total = words.reduce((a, w) => a + w.syl + w.pause, 0) || 1;
    const sylSum = words.reduce((a, w) => a + w.syl, 0);
    const span = clamp(sylSum * 0.24 + 0.2, 0.45, Math.max(0.45, L.dur * 0.86));
    let acc = 0;
    for (const w of words) {
      w.t0 = L.t + (span * acc) / total;
      w.t1 = w.t0 + (span * w.syl) / total;
      acc += w.syl + w.pause;
    }
    return words;
  };

  // ---------- lirik siap tampil ----------
  LK.parseLyrics = function (src, emphMode) {
    const raw = LK.parseRaw(src).map((x) => ({ t: x.t, text: x.text }));
    let prev = null;
    for (const it of raw) { if (it.t == null) it.t = prev == null ? 4 : prev + 3.2; prev = it.t; }
    raw.sort((a, b) => a.t - b.t);
    const lines = [];
    for (const it of raw) {
      if (!it.text) { const L = lines[lines.length - 1]; if (L && L.endT == null) L.endT = it.t; continue; }
      lines.push({ t: it.t, text: it.text, endT: null });
    }
    lines.forEach((L, i) => {
      const nx = lines[i + 1];
      if (L.endT == null || (nx && L.endT > nx.t) || L.endT <= L.t) L.endT = nx ? nx.t : L.t + clamp(L.text.length * 0.12, 2.5, 5);
      L.dur = Math.max(0.4, L.endT - L.t);
      L.idx = i;
      L.words = LK.timeWords(L, emphMode);
    });
    return lines;
  };
  LK.toLRC = (lines) => lines.map((L) => `[${LK.fmt(L.t)}] ${L.text}`).join('\n') + (lines.length ? `\n[${LK.fmt(lines[lines.length - 1].endT)}]` : '');

  // ---------- deteksi reff: blok baris berurutan yang paling sering berulang ----------
  const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim();
  const sim = (a, b) => {
    if (a === b) return 1;
    const A = new Set(a.split(' ')), B = new Set(b.split(' '));
    let k = 0;
    for (const x of A) if (B.has(x)) k++;
    return k / Math.max(A.size, B.size);
  };
  const endOf = (raw, s, e) => { const last = raw[e - 1], nx = raw[e]; return nx ? Math.min(nx.t, last.t + 6) : last.t + 4; };
  LK.findReffs = function (raw) {
    const n = raw.length, N = raw.map((r) => norm(r.text));
    const run = Array.from({ length: n + 1 }, () => new Uint16Array(n + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = n - 1; j > i; j--) if (N[i] && N[j] && sim(N[i], N[j]) >= 0.75) run[i][j] = 1 + run[i + 1][j + 1];
    let best = null;
    for (let i = 0; i < n; i++) {
      if (!N[i]) continue;
      for (let k = 2; k <= 12 && i + k <= n; k++) {
        if (!N[i + k - 1]) break;
        if (endOf(raw, i, i + k) - raw[i].t > 42) break;
        const occ = [i];
        for (let j = i + k; j < n; j++) if (run[i][j] >= k) { occ.push(j); j += k - 1; }
        if (occ.length < 2) continue;
        const score = Math.pow(k, 1.5) * occ.length;
        if (!best || score > best.score + 1e-9) best = { score, k, occ };
      }
    }
    if (!best) {
      const f = N.findIndex(Boolean);
      if (f < 0) return { k: 0, occ: [] };
      let e = f;
      while (e < n && N[e] && e - f < 6 && raw[e].t - raw[f].t < 30) e++;
      return { k: e - f, occ: [{ s: f, e, t0: raw[f].t, t1: endOf(raw, f, e) }], guessed: true };
    }
    const occ = best.occ.map((s) => ({ s, e: s + best.k, t0: raw[s].t, t1: endOf(raw, s, s + best.k) }));
    // reff terakhir: ikutkan baris penutup sesudahnya sampai ketemu jeda / baris kosong
    const L = occ[occ.length - 1];
    let e = L.e;
    while (e < n && N[e] && raw[e].t - raw[e - 1].t <= 9 && raw[e].t - raw[L.s].t < 60) e++;
    if (e !== L.e) { L.e = e; L.t1 = endOf(raw, L.s, e); }
    return { k: best.k, occ };
  };
  LK.rangeToLRC = function (raw, s, e) {
    const out = [];
    for (let i = s; i < e; i++) out.push(raw[i].text ? `[${LK.fmt(raw[i].t)}] ${raw[i].text}` : `[${LK.fmt(raw[i].t)}]`);
    out.push(`[${LK.fmt(endOf(raw, s, e))}]`);
    return out.join('\n');
  };

  // ---------- LRCLIB ----------
  LK.searchSongs = async function (q) {
    const r = await fetch('https://lrclib.net/api/search?q=' + encodeURIComponent(q));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json();
    const bad = /\b(live|video|remix|sped|slowed|acoustic|karaoke|instrumental|cover|demo|version|kimmel)\b/i;
    const sc = (x) => {
      const nm = x.trackName || '';
      return (x.syncedLyrics ? 10 : x.plainLyrics ? 2 : 0) + (/[()[\]]/.test(nm) ? 0 : 3) + (bad.test(nm) ? 0 : 2) + (/ - /.test(nm) ? 0 : 1);
    };
    return d.map((x, i) => ({ x, i, s: sc(x) })).sort((a, b) => b.s - a.s || a.i - b.i).map((o) => o.x);
  };
  LK.cleanTitle = (name, artist) => {
    let t = String(name || '').replace(/\s*[([].*?[)\]]\s*/g, ' ').trim();
    if (artist && t.toLowerCase().startsWith(String(artist).toLowerCase() + ' - ')) t = t.slice(String(artist).length + 3);
    return t.trim() || String(name || '');
  };
  LK.slug = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'lirik';
})();
