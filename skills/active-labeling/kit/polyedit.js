// polyedit.js — shared polyline editor for labelkit pages, modelled on medida-web's annotate tool.
// One editable set of polylines or polygons (PE.create({closed: true})) ("pieces") per sample, drawn on one LK.viewer. Load after labelkit.js.
//
//   const ed = PE.create({ name: 'shaped' });          // localStorage namespace
//   LK.start({ ..., extra: ed.extra, keys: ed.keys,
//     renderItem(el, it, q) { ed.mount(el, q.id, { src, w, h, start, pieces: it.pred }); } });
//   verdict 'submit' (LK.submit) saves label.data = {edited, pieces, orig_pieces}.
//
// Controls (as in medida-web): drag a point to move it (grab offset kept); right-click a segment -> Add midpoint /
// Cut / Delete line / Simplification; right-click a point -> Remove vertex / Cut / Delete line / Simplification;
// hover a point + Del removes it; left-drag elsewhere pans, wheel zooms; 3x magnifier; ⌘/Ctrl+Z undo, ⇧ redo.
// Tools (left rail): Edit (v), Draw line (p: click to add points, Enter or double-click finishes, Esc cancels),
// snap to edge (g, off by default), magnifier (l). Navigating never edits; edits live in localStorage and server
// state never overwrites them.
(() => {
const PURPLE = '#a855f7', PINK = '#fa93e9', BLUE = '#197CE5';
const CROSS = "url(\"data:image/svg+xml;utf8," + encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40'><g stroke='${BLUE}' stroke-width='1.5' fill='none'>` +
  `<circle cx='20' cy='20' r='9'/><line x1='20' y1='2' x2='20' y2='13'/><line x1='20' y1='27' x2='20' y2='38'/>` +
  `<line x1='2' y1='20' x2='13' y2='20'/><line x1='27' y1='20' x2='38' y2='20'/></g><circle cx='20' cy='20' r='1.5' fill='${BLUE}'/></svg>`) + "\") 20 20, crosshair";
const SVG = body => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const ICON = { plus: SVG('<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/><path d="M12 8v8"/>'),
               minus: SVG('<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/>'),
               spline: SVG('<circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><path d="M5 17A12 12 0 0 1 17 5"/>'),
               cut: SVG('<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>'),
               trash: SVG('<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'),
               pointer: SVG('<path d="M4 4l7.07 17 2.51-7.39L21 11.07z"/>'),
               pen: SVG('<path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/><circle cx="11" cy="11" r="2"/>'),
               magnet: SVG('<path d="m6 15-4-4 6.75-6.77a7.79 7.79 0 0 1 11 11L13 22l-4-4 6.39-6.36a2.14 2.14 0 0 0-3-3L6 15"/><path d="m5 8 4 4"/><path d="m12 15 4 4"/>'),
               loupe: SVG('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="M11 8v6"/><path d="M8 11h6"/>') };
const clone = P => P.map(p => [p[0], p[1]]);
const flat = pieces => { const pts = [], brk = []; pieces.forEach(P => P.forEach((q, k) => { pts.push([q[0], q[1]]); brk.push(k === 0 && pts.length > 1); })); return { pts, brk }; };
const piecesOf = e => { const out = []; e.pts.forEach((q, i) => { if (i === 0 || e.brk[i]) out.push([]); out[out.length - 1].push(q); }); return out; };
const sameP = (A, B) => A.length === B.length && A.every((P, i) => P.length === B[i].length && P.every((q, k) => Math.abs(q[0] - B[i][k][0]) < 1e-6 && Math.abs(q[1] - B[i][k][1]) < 1e-6));
const tri = (a, b, c) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
function segD(q, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2)) : 0;
  return Math.hypot(a[0] + t * dx - q[0], a[1] + t * dy - q[1]);
}

let styled = false;
function style() {
  if (styled) return; styled = true;
  const st = document.createElement('style');
  st.textContent = `
.pe-wrap{display:flex;gap:8px;flex:1 1 auto;min-height:0;min-width:0}
.pe-rail{display:flex;flex-direction:column;gap:4px;flex:0 0 auto;padding-top:2px}
.pe-rail button{width:36px;height:36px;display:grid;place-items:center;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--fg);cursor:pointer;position:relative}
.pe-rail button.on{background:${PURPLE};border-color:${PURPLE};color:#fff}
.pe-rail button kbd{position:absolute;right:2px;bottom:0;font-size:9px;opacity:.7;border:0;background:none;padding:0}
.pe-rail hr{border:0;border-top:1px solid var(--line);margin:4px 2px}
.pe-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column}
.pe-main .lk-zv{position:relative}
.pe-list{position:absolute;top:8px;right:8px;z-index:6;background:var(--card);color:var(--fg);border:1px solid var(--line);border-radius:8px;
  box-shadow:0 2px 10px rgba(0,0,0,.25);font-size:12px;min-width:140px;padding:4px}
.pe-list .row{display:flex;align-items:center;gap:6px;padding:4px 6px;border-radius:5px;cursor:default}
.pe-list .row:hover{background:rgba(168,85,247,.15)}
.pe-list .sw{width:10px;height:10px;border-radius:50%;background:${PURPLE}}
.pe-list .row span{flex:1}
.pe-list button{border:0;background:none;color:var(--mut);cursor:pointer;padding:0 2px;display:grid}
.pe-list .hd{padding:3px 6px;color:var(--mut)}
.pe-menu{position:absolute;z-index:20;background:var(--card);color:var(--fg);border:1px solid var(--line);border-radius:6px;
  box-shadow:0 4px 14px rgba(0,0,0,.35);display:flex;flex-direction:column;padding:3px;min-width:160px}
.pe-menu button{display:flex;align-items:center;gap:8px;text-align:left;border:0;background:none;color:var(--fg);padding:7px 10px;font-size:14px;cursor:pointer}
.pe-menu button:hover:not(:disabled){background:rgba(168,85,247,.22)}.pe-menu button:disabled{color:var(--mut);opacity:.55;cursor:default}
.pe-simp-bg{position:absolute;inset:0;z-index:19}
.pe-simp{position:absolute;z-index:20;width:210px;background:var(--card);color:var(--fg);border:1px solid var(--line);border-radius:6px;
  box-shadow:0 4px 14px rgba(0,0,0,.35);padding:10px 12px;display:flex;flex-direction:column;gap:6px;font-size:14px}
.pe-simp p{margin:0}.pe-simp input{width:100%;accent-color:${PURPLE}}.pe-simp small{color:var(--mut);font-size:12px}
.pe-simp button{background:${PURPLE};color:#fff;border:0;border-radius:5px;padding:5px;font-size:13px;cursor:pointer}`;
  document.head.append(st);
}

function create(opt = {}) {
  const NS = 'pe:' + (opt.name || 'edit') + ':' + location.port + ':';
  const CLOSED = !!opt.closed, NOUN = opt.noun || (CLOSED ? 'polygon' : 'line'), MINP = CLOSED ? 3 : 2;
  const ED = {};          // id -> {pts, brk, init (pieces), undo, redo}
  let live = null, lastT = null, hover = null, mouse = null, drag = null, menu = null, simp = null, draft = null, down = null;
  let tool = 'edit', snap = false, showLoupe = true;
  const store = {
    get: id => { try { return JSON.parse(localStorage.getItem(NS + id)); } catch { return null; } },
    set: (id, e) => { try { localStorage.setItem(NS + id, JSON.stringify({ pieces: piecesOf(e) })); } catch { /* private mode */ } },
  };
  const curId = () => live && live.id;
  const snapOf = e => ({ pts: clone(e.pts), brk: e.brk.slice() });
  function state(id, init) {
    if (!ED[id]) {
      const saved = store.get(id), lab = LK.labelOf(id), ld = lab && lab.data && lab.data.pieces ? lab.data : null;
      const P = saved && saved.pieces ? saved.pieces : ld ? ld.pieces : init || [];
      ED[id] = { ...flat(P), init: (init || []).map(clone), undo: [], redo: [] };
    }
    return ED[id];
  }
  const isEdited = e => !sameP(piecesOf(e).filter(P => P.length >= MINP), e.init);
  function push(id) { const e = ED[id]; e.undo.push(snapOf(e)); if (e.undo.length > 200) e.undo.shift(); e.redo = []; }
  function changed(id) { store.set(id, ED[id]); list(); redraw(); }
  function redraw() { live && live.api && live.api.redraw(); }

  // ---------- drawing
  function shape(c, T, e) {   // all pieces; polygons closed except the one being drawn
    c.beginPath(); const P = piecesOf(e);
    P.forEach((L, k) => { L.forEach((q, j) => (j ? c.lineTo(T.x(q[0]), T.y(q[1])) : c.moveTo(T.x(q[0]), T.y(q[1]))));
      if (CLOSED && !(draft && k === P.length - 1)) c.closePath(); });
  }
  function path(c, T, p, brk) { c.beginPath(); p.forEach((q, j) => (j && !(brk && brk[j]) ? c.lineTo(T.x(q[0]), T.y(q[1])) : c.moveTo(T.x(q[0]), T.y(q[1])))); }
  function simpView() {
    const gone = new Set(simp.order.slice(0, simp.n)), src = simp.src;
    return { pts: src.pts.filter((_, i) => !gone.has(i)), brk: src.brk.filter((_, i) => !gone.has(i)) };
  }
  function draw(c, T) {
    lastT = T; const e0 = ED[curId()]; if (!e0) return;
    const e = simp && simp.id === curId() ? simpView() : e0;
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    c.shadowColor = 'rgba(80,80,80,.9)'; c.shadowBlur = 0.5;
    shape(c, T, e); if (CLOSED) { c.fillStyle = 'rgba(168,85,247,.2)'; c.fill('evenodd'); }
    c.strokeStyle = PURPLE; c.lineWidth = 2; c.stroke();
    if (hover && hover.kind === 'l' && e.pts[hover.a] && e.pts[hover.b]) { c.strokeStyle = PINK; path(c, T, [e.pts[hover.a], e.pts[hover.b]]); c.stroke(); }
    if (hover && hover.kind === 'piece') {
      const P = piecesOf(e)[hover.i]; if (P) { c.strokeStyle = PINK; c.lineWidth = 3; path(c, T, P); if (CLOSED) c.closePath(); c.stroke(); }
    }
    if (draft && mouse && e.pts.length) {   // rubber band from the last drafted point
      const q = e.pts[e.pts.length - 1]; c.setLineDash([4, 4]); c.strokeStyle = PURPLE; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(T.x(q[0]), T.y(q[1])); c.lineTo(mouse[0], mouse[1]); c.stroke(); c.setLineDash([]);
    }
    c.shadowBlur = 0;
    e.pts.forEach((q, i) => {
      const x = T.x(q[0]), y = T.y(q[1]), hot = (hover && hover.kind === 'v' && hover.i === i) || (drag && drag.i === i);
      c.beginPath(); c.arc(x, y, 2, 0, 7); c.fillStyle = hot ? '#fff' : PURPLE; c.fill();
      c.beginPath(); c.arc(x, y, 10, 0, 7); c.strokeStyle = hot ? '#fff' : PURPLE; c.lineWidth = 1.5; c.stroke();
    });
    c.restore();
    loupe(c, T);
  }
  function loupe(c, T) {
    if (menu || simp || !showLoupe || !mouse || !live || !live.img.complete || !live.img.naturalWidth) return;
    const e = ED[curId()];
    const R = 70, OFF = 90, Z = 3, W = live.box.clientWidth, H = live.box.clientHeight;
    const at = drag && e.pts[drag.i] ? [T.x(e.pts[drag.i][0]), T.y(e.pts[drag.i][1])] : mouse;
    const u = (at[0] - T.x(0)) / T.k, v = (at[1] - T.y(0)) / T.k;
    const cx = at[0] + (at[0] + OFF + R > W ? -OFF : OFF), cy = at[1] + (at[1] + OFF + R > H ? -OFF : OFF);
    const M = Z * T.k, half = R / M, im = live.img, sx = im.naturalWidth / live.w, sy = im.naturalHeight / live.h;
    c.save(); c.beginPath(); c.arc(cx, cy, R, 0, 7); c.clip();
    c.fillStyle = '#000'; c.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    c.imageSmoothingEnabled = M < 4;
    c.drawImage(im, (u - half) * sx, (v - half) * sy, 2 * half * sx, 2 * half * sy, cx - R, cy - R, 2 * R, 2 * R);
    // the trace inside the loupe, so a dragged point can be placed precisely
    c.translate(cx, cy); c.scale(Z, Z); c.translate(-at[0], -at[1]);
    c.strokeStyle = PURPLE; c.lineWidth = 1.5 / Z; shape(c, T, e); c.stroke();
    c.restore();
    c.save(); c.beginPath(); c.arc(cx, cy, R, 0, 7); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
    c.strokeStyle = BLUE; c.lineWidth = 1; c.beginPath();
    c.arc(cx, cy, 6, 0, 7); c.moveTo(cx - 16, cy); c.lineTo(cx - 8, cy); c.moveTo(cx + 8, cy); c.lineTo(cx + 16, cy);
    c.moveTo(cx, cy - 16); c.lineTo(cx, cy - 8); c.moveTo(cx, cy + 8); c.lineTo(cx, cy + 16); c.stroke();
    c.fillStyle = BLUE; c.beginPath(); c.arc(cx, cy, 1, 0, 7); c.fill(); c.restore();
  }

  // ---------- hit tests (screen px: 10 on points, 8 on segments, as in medida-web)
  const local = (e, box) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const toImg = (T, s) => [(s[0] - T.x(0)) / T.k, (s[1] - T.y(0)) / T.k];
  function hitVertex(pts, T, s) {
    let best = -1, bd = 10;
    pts.forEach((q, i) => { const d = Math.hypot(T.x(q[0]) - s[0], T.y(q[1]) - s[1]); if (d <= bd) { bd = d; best = i; } });
    return best;
  }
  // segment (a -> b); i = insertion index for a new point on it. Polygons also have the closing edge last -> first.
  function hitSegment(pts, T, s, brk) {
    let best = null, bd = 8;
    const test = (a, b, i, closing) => {
      const ax = T.x(pts[a][0]), ay = T.y(pts[a][1]), bx = T.x(pts[b][0]), by = T.y(pts[b][1]);
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((s[0] - ax) * dx + (s[1] - ay) * dy) / L2));
      const sx = ax + t * dx, sy = ay + t * dy, d = Math.hypot(sx - s[0], sy - s[1]);
      if (d <= bd) { bd = d; best = { i, a, b, t, sx, sy, closing }; }
    };
    for (let i = 1; i < pts.length; i++) if (!(brk && brk[i])) test(i - 1, i, i, false);
    if (CLOSED) {
      const n = pts.length, P = piecesOf({ pts, brk }); let a = 0;
      P.forEach((L, k) => { const b = a + L.length - 1; if (L.length >= 3 && !(draft && k === P.length - 1)) test(b, a, b + 1, true); a = b + 1; });
    }
    return best;
  }
  const pieceIndexOf = (e, i) => { let k = 0; for (let j = 1; j <= i; j++) if (e.brk[j]) k++; return k; };

  // ---------- optional snap: along the local normal to the strongest gradient within +-3 px
  function grayPatch(cx, cy, r) {
    const im = live && live.img; if (!im || !im.complete) return null;
    const sx = im.naturalWidth / live.w, sy = im.naturalHeight / live.h;
    const n = 2 * r + 1, cv = document.createElement('canvas'); cv.width = n; cv.height = n;
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.drawImage(im, (cx - r) * sx, (cy - r) * sy, n * sx, n * sy, 0, 0, n, n);
    const d = c.getImageData(0, 0, n, n).data, g = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) g[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];
    return { g, n, x0: cx - r, y0: cy - r };
  }
  function snapPoint(p, pts, i) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const L = Math.hypot(tx, ty); if (!L) return p;
    tx /= L; ty /= L; const nx = -ty, ny = tx;
    const P = grayPatch(Math.round(p[0]), Math.round(p[1]), 6); if (!P) return p;
    const val = (x, y) => {
      const u = x - P.x0 - 0.5, v = y - P.y0 - 0.5, i0 = Math.floor(u), j0 = Math.floor(v);
      if (i0 < 0 || j0 < 0 || i0 + 1 >= P.n || j0 + 1 >= P.n) return NaN;
      const fu = u - i0, fv = v - j0, G = (ii, jj) => P.g[jj * P.n + ii];
      return (1 - fu) * (1 - fv) * G(i0, j0) + fu * (1 - fv) * G(i0 + 1, j0) + (1 - fu) * fv * G(i0, j0 + 1) + fu * fv * G(i0 + 1, j0 + 1);
    };
    let best = 0, bv = -1;
    for (let s = -3; s <= 3.001; s += 0.25) {
      const g = Math.abs(val(p[0] + (s + 0.5) * nx, p[1] + (s + 0.5) * ny) - val(p[0] + (s - 0.5) * nx, p[1] + (s - 0.5) * ny));
      if (g > bv) { bv = g; best = s; }
    }
    return [p[0] + best * nx, p[1] + best * ny];
  }

  // ---------- pointer
  function cursorFor(box) {
    box.style.cursor = drag ? 'grabbing' : tool === 'draw' ? CROSS : hover && hover.kind === 'v' ? 'grab' : hover && hover.kind === 'l' ? 'pointer' : CROSS;
  }
  function onDown(e, T, box) {
    closeMenu();
    const id = curId(); if (!live || !ED[id]) return false;
    if (e.button !== 0 || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return e.button === 2;
    const ed = ED[id], s = local(e, box);
    down = { s, moved: false };
    if (tool === 'draw') return false;                  // a click (no drag) adds a point on release; a drag pans
    const vi = hitVertex(ed.pts, T, s);
    if (vi < 0) { box.style.cursor = 'grabbing'; return false; }
    const q = ed.pts[vi];
    push(id); drag = { i: vi, moved: false, off: [T.x(q[0]) - s[0], T.y(q[1]) - s[1]] };
    box.setPointerCapture(e.pointerId); cursorFor(box); redraw(); return true;
  }
  function onMove(e, T, box) {
    const id = curId(); if (!live || !ED[id]) return false;
    const ed = ED[id], s = local(e, box); mouse = s;
    if (down && Math.hypot(s[0] - down.s[0], s[1] - down.s[1]) > 4) down.moved = true;
    if (drag) { ed.pts[drag.i] = toImg(T, [s[0] + drag.off[0], s[1] + drag.off[1]]); drag.moved = true; redraw(); return true; }
    if (e.buttons & 1) { redraw(); return false; }
    if (tool === 'draw') { hover = null; cursorFor(box); redraw(); return false; }
    const vi = hitVertex(ed.pts, T, s), sg = vi < 0 ? hitSegment(ed.pts, T, s, ed.brk) : null;
    hover = vi >= 0 ? { kind: 'v', i: vi } : sg ? { kind: 'l', a: sg.a, b: sg.b } : null;
    cursorFor(box); redraw(); return false;
  }
  function onUp(e, T, box) {
    const d = drag, dn = down; drag = null; down = null;
    if (box) cursorFor(box);
    const id = curId(), ed = ED[id]; if (!ed) return;
    if (tool === 'draw' && dn && !dn.moved && e && e.button === 0) { addDraftPoint(toImg(T, local(e, box))); return; }
    if (!d) return;
    if (!d.moved) { ed.undo.pop(); redraw(); return; }
    if (snap) ed.pts[d.i] = snapPoint(ed.pts[d.i], ed.pts, d.i);
    changed(id);
  }
  function onDbl(e) { if (tool === 'draw') { e.stopPropagation(); finishDraft(); } }

  // ---------- drawing a new line (pen tool)
  function addDraftPoint(p) {
    const id = curId(), ed = ED[id];
    if (snap && draft && ed.pts.length) p = snapPoint(p, [ed.pts[ed.pts.length - 1], p, p], 1);
    push(id);
    ed.pts.push(p); ed.brk.push(!draft ? ed.pts.length > 1 : false);
    draft = draft || { id };
    changed(id);
  }
  function finishDraft() {
    if (!draft) return;
    const id = draft.id, ed = ED[id]; draft = null;
    if (ed) {   // a one-point line is dropped
      const P = piecesOf(ed); if (P.length && P[P.length - 1].length < MINP) { const f = flat(P.slice(0, -1)); ed.pts = f.pts; ed.brk = f.brk; }
      changed(id);
    }
  }
  function cancelDraft() {
    if (!draft) return;
    const id = draft.id, ed = ED[id]; draft = null;
    if (ed) { const P = piecesOf(ed); const f = flat(P.slice(0, -1)); ed.pts = f.pts; ed.brk = f.brk; changed(id); }
  }
  function setTool(t) { if (tool === 'draw' && t !== 'draw') finishDraft(); tool = t; hover = null; rail(); live && cursorFor(live.box); redraw(); }

  // ---------- edits
  function pieceBounds(e, i) { let a = i; while (a > 0 && !e.brk[a]) a--; let b = i; while (b + 1 < e.pts.length && !e.brk[b + 1]) b++; return [a, b]; }
  const canRemove = (e, i) => { const [a, b] = pieceBounds(e, i); return b - a >= MINP; };
  function removeAt(i) {
    const id = curId(), ed = ED[id]; if (!ed || i < 0 || !canRemove(ed, i)) return;
    push(id);
    const nb = !!(ed.brk[i] || ed.brk[i + 1]);
    ed.pts.splice(i, 1); ed.brk.splice(i, 1);
    if (i < ed.brk.length) ed.brk[i] = nb;
    ed.brk[0] = false; hover = null; changed(id);
  }
  function deletePiece(k) {
    const id = curId(), ed = ED[id]; if (!ed) return;
    push(id); const P = piecesOf(ed); P.splice(k, 1); const f = flat(P); ed.pts = f.pts; ed.brk = f.brk; hover = null; changed(id);
  }
  function addMidpoint(sg, T) {
    const id = curId(), ed = ED[id]; if (!ed || !sg || sg.t <= 0.001 || sg.t >= 0.999) return;
    push(id); const q = toImg(T, [sg.sx, sg.sy]); ed.pts.splice(sg.i, 0, q); ed.brk.splice(sg.i, 0, false);
    if (snap) ed.pts[sg.i] = snapPoint(q, ed.pts, sg.i);
    changed(id);
  }
  const GAP = 8;
  function cutSegment(sg, T) {
    const id = curId(), ed = ED[id]; if (!ed || !sg || sg.t <= 0.001 || sg.t >= 0.999) return;
    const a = ed.pts[sg.i - 1], b = ed.pts[sg.i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, q = toImg(T, [sg.sx, sg.sy]), d = GAP / T.k;
    push(id);
    ed.pts.splice(sg.i, 0, [q[0] - d * ux, q[1] - d * uy], [q[0] + d * ux, q[1] + d * uy]);
    ed.brk.splice(sg.i, 0, false, true);
    changed(id);
  }
  const canCutVertex = (e, i) => !CLOSED && i > 0 && i < e.pts.length - 1 && !e.brk[i] && !e.brk[i + 1];
  function cutVertex(i, T) {
    const id = curId(), ed = ED[id]; if (!ed || !canCutVertex(ed, i)) return;
    const p = ed.pts[i], dir = o => { const L = Math.hypot(o[0] - p[0], o[1] - p[1]) || 1; return [(o[0] - p[0]) / L, (o[1] - p[1]) / L]; };
    const da = dir(ed.pts[i - 1]), db = dir(ed.pts[i + 1]), d = GAP / T.k;
    push(id);
    ed.pts.splice(i, 1, [p[0] + d * da[0], p[1] + d * da[1]], [p[0] + d * db[0], p[1] + d * db[1]]);
    ed.brk.splice(i + 1, 0, true);
    hover = null; changed(id);
  }
  function undo(redo) {
    const id = curId(), e = ED[id]; if (!e) return;
    if (draft) draft = null;
    const from = redo ? e.redo : e.undo, to = redo ? e.undo : e.redo;
    if (!from.length) return; to.push(snapOf(e)); const st = from.pop(); e.pts = st.pts; e.brk = st.brk; changed(id);
  }

  // ---------- right-click menu
  function closeMenu() { if (menu) { menu.remove(); menu = null; redraw(); } }
  function onContext(e, T, box) {
    closeMenu(); if (draft) { finishDraft(); return; }
    const id = curId(); if (!ED[id]) return;
    const s = local(e, box), ed = ED[id], vi = hitVertex(ed.pts, T, s), sg = vi < 0 ? hitSegment(ed.pts, T, s, ed.brk) : null;
    const inner = sg && sg.t > 0.001 && sg.t < 0.999;
    const at = vi >= 0 ? vi : sg ? sg.i : -1;
    const simpItem = ['Simplification', ICON.spline, () => openSimp(id, s, box), simpSteps(ed) > 0];
    const delItem = ['Delete ' + NOUN, ICON.trash, () => deletePiece(pieceIndexOf(ed, at)), at >= 0];
    const items = vi >= 0 ? [['Remove vertex', ICON.minus, () => removeAt(vi), canRemove(ed, vi)], ...(CLOSED ? [] : [['Cut', ICON.cut, () => cutVertex(vi, T), canCutVertex(ed, vi)]]), simpItem, delItem]
                : sg ? [['Add midpoint', ICON.plus, () => addMidpoint(sg, T), inner], ...(CLOSED ? [] : [['Cut', ICON.cut, () => cutSegment(sg, T), inner]]), simpItem, delItem] : [];
    if (!items.length) return;
    menu = document.createElement('div'); menu.className = 'pe-menu';
    menu.style.left = s[0] + 'px'; menu.style.top = s[1] + 'px';
    for (const [label, icon, fn, ok] of items) {
      const b = document.createElement('button'); b.innerHTML = icon + '<span>' + label + '</span>'; b.disabled = !ok;
      b.onpointerdown = ev => ev.stopPropagation();
      b.onclick = ev => { ev.stopPropagation(); closeMenu(); fn(); };
      menu.append(b);
    }
    box.append(menu); redraw();
  }

  // ---------- Simplification (medida-web): least-area vertex removal, piece ends stay; preview until Submit/Enter
  function removalOrder(e) {
    const n = e.pts.length, alive = e.pts.map(() => true), order = [];
    const end = i => i === 0 || e.brk[i] || (!CLOSED && (i === n - 1 || e.brk[i + 1]));
    const bnd = e.pts.map((_, i) => pieceBounds(e, i)), cnt = bnd.map(([a, b]) => b - a + 1);
    const nb = (i, d) => { const [a, b] = bnd[i]; let j = i; do { j += d; if (j > b) j = a; if (j < a) j = b; } while (!alive[j]); return j; };
    for (;;) {
      let best = -1, ba = Infinity;
      for (let i = 0; i < n; i++) if (alive[i] && !end(i) && (!CLOSED || cnt[bnd[i][0]] > 3)) { const a = tri(e.pts[nb(i, -1)], e.pts[i], e.pts[nb(i, 1)]); if (a < ba) { ba = a; best = i; } }
      if (best < 0) return order;
      alive[best] = false; cnt[bnd[best][0]]--; order.push(best);
    }
  }
  const simpSteps = e => CLOSED ? piecesOf(e).reduce((s, P) => s + Math.max(0, P.length - 3), 0)
                               : e.pts.filter((_, i) => i > 0 && i < e.pts.length - 1 && !e.brk[i] && !e.brk[i + 1]).length;
  function simpDev() {
    const gone = new Set(simp.order.slice(0, simp.n)), P = simp.src.pts, B = simp.src.brk; let m = 0, a = 0;
    for (let i = 1; i < P.length; i++) {
      if (B[i]) { a = i; continue; }
      if (!gone.has(i)) { for (let k = a + 1; k < i; k++) m = Math.max(m, segD(P[k], P[a], P[i])); a = i; }
    }
    return m;
  }
  function openSimp(id, s, box) {
    const e = ED[id]; if (!e || simpSteps(e) === 0) return;
    closeSimp();
    simp = { id, src: snapOf(e), order: removalOrder(e), n: 0 };
    const bg = document.createElement('div'); bg.className = 'pe-simp-bg';
    bg.onpointerdown = ev => { ev.stopPropagation(); ev.preventDefault(); closeSimp(); };
    bg.oncontextmenu = ev => { ev.preventDefault(); closeSimp(); };
    const el = document.createElement('div'); el.className = 'pe-simp';
    el.style.left = Math.min(s[0], box.clientWidth - 220) + 'px'; el.style.top = Math.min(s[1], box.clientHeight - 120) + 'px';
    el.innerHTML = `<p>Simplification</p><input type="range" min="0" max="${simp.order.length}" step="1" value="0" aria-label="Polyline simplification">` +
                   `<small></small><button>Submit</button>`;
    el.onpointerdown = ev => ev.stopPropagation();
    const r = el.querySelector('input'), info = el.querySelector('small');
    const upd = () => { simp.n = +r.value; info.textContent = `${simp.src.pts.length - simp.n} of ${simp.src.pts.length} points · max ${simpDev().toFixed(1)} px off`; redraw(); };
    r.oninput = upd; el.querySelector('button').onclick = commitSimp;
    box.append(bg, el); simp.el = [bg, el]; upd(); r.focus();
  }
  function closeSimp() { if (!simp) return; simp.el && simp.el.forEach(x => x.remove()); simp = null; redraw(); }
  function commitSimp() {
    if (!simp) return;
    const id = simp.id, e = ED[id], v = simp.n ? simpView() : null; closeSimp();
    if (!e || !v) return;
    push(id); e.pts = v.pts; e.brk = v.brk; e.brk[0] = false; hover = null; changed(id);
  }

  // ---------- left rail (tools) and floating list of lines
  function rail() {
    const el = live && live.rail; if (!el) return;
    const B = (k, icon, title, on, key) => `<button data-k="${k}" class="${on ? 'on' : ''}" title="${title}">${icon}<kbd>${key}</kbd></button>`;
    el.innerHTML = B('edit', ICON.pointer, 'Edit: drag points, right-click for more (v)', tool === 'edit', 'v') +
                   B('draw', ICON.pen, 'Draw a new ' + NOUN + ': click to add points, Enter or double-click to finish, Esc to cancel (p)', tool === 'draw', 'p') +
                   '<hr>' + B('snap', ICON.magnet, 'Snap to image edges (g)', snap, 'g') + B('loupe', ICON.loupe, 'Magnifier (l)', showLoupe, 'l');
    el.querySelectorAll('button').forEach(b => b.onclick = () => {
      const k = b.dataset.k;
      if (k === 'edit' || k === 'draw') setTool(k);
      else if (k === 'snap') { snap = !snap; rail(); } else { showLoupe = !showLoupe; rail(); redraw(); }
    });
  }
  function list() {
    const el = live && live.list, ed = ED[curId()]; if (!el || !ed) return;
    const P = piecesOf(ed);
    el.innerHTML = `<div class="hd">${P.length ? P.length + ' ' + NOUN + (P.length > 1 ? 's' : '') : 'no ' + NOUN + 's'} · ${isEdited(ed) ? '<b style="color:' + PURPLE + '">edited</b>' : 'as proposed'}</div>` +
      P.map((L, k) => `<div class="row" data-k="${k}"><i class="sw"></i><span>${NOUN} ${k + 1} · ${L.length} pts</span><button title="Delete ${NOUN}" data-del="${k}">${ICON.trash}</button></div>`).join('');
    el.querySelectorAll('.row').forEach(r => {
      r.onmouseenter = () => { hover = { kind: 'piece', i: +r.dataset.k }; redraw(); };
      r.onmouseleave = () => { hover = null; redraw(); };
    });
    el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => deletePiece(+b.dataset.del));
  }

  // ---------- keys the kit leaves to the page
  document.addEventListener('keydown', e => {
    const t = e.target; if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT')) return;
    const k = e.key.toLowerCase();
    if (simp) {
      if (e.key === 'Escape') { e.preventDefault(); closeSimp(); } else if (e.key === 'Enter') { e.preventDefault(); commitSimp(); }
      e.stopImmediatePropagation(); return;
    }
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.stopImmediatePropagation(); undo(e.shiftKey); }
    else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); e.stopImmediatePropagation(); undo(true); }
    else if (draft && e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); finishDraft(); }
    else if (draft && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); cancelDraft(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && hover && hover.kind === 'v') { e.preventDefault(); removeAt(hover.i); }
    else if (e.key === 'Escape' && menu) { e.stopImmediatePropagation(); closeMenu(); }
  }, true);
  document.addEventListener('pointerdown', e => { if (menu && !menu.contains(e.target)) closeMenu(); }, true);

  // ---------- public
  function mount(el, id, o) {
    style();
    if (draft) draft = null;
    state(id, o.pieces); hover = null; drag = null; mouse = null; down = null; closeMenu(); closeSimp();
    const wrap = document.createElement('div'); wrap.className = 'pe-wrap'; el.append(wrap);
    const railEl = document.createElement('div'); railEl.className = 'pe-rail'; wrap.append(railEl);
    const main = document.createElement('div'); main.className = 'pe-main'; wrap.append(main);
    const box = LK.figure(main, o.caption || 'drag a point: move · right-click: add / remove / cut / simplify / delete · drag: pan · wheel: zoom · hold h: hide');
    const api = LK.viewer(box, { src: o.src, w: o.w, h: o.h, start: o.start, maxZoom: o.maxZoom || 40, draw,
                                 onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onContextMenu: onContext, onDblClick: onDbl });
    const listEl = document.createElement('div'); listEl.className = 'pe-list'; box.append(listEl);   // after the viewer fills the box
    listEl.onpointerdown = ev => ev.stopPropagation(); listEl.onwheel = ev => ev.stopPropagation();
    live = { id, api, box, rail: railEl, list: listEl, img: LK.image(o.src), w: o.w, h: o.h };
    box.style.cursor = CROSS;
    box.addEventListener('pointerleave', () => { if (!drag) { mouse = null; if (!hover || hover.kind !== 'piece') hover = null; redraw(); } });
    rail(); list();
    return api;
  }
  function extra(it, q) {
    finishDraft();
    const e = ED[q.id]; if (!e) return null;
    const r = P => P.map(p => [+p[0].toFixed(2), +p[1].toFixed(2)]);
    return { edited: isEdited(e), closed: CLOSED, pieces: piecesOf(e).filter(P => P.length >= MINP).map(r), orig_pieces: e.init, snap };
  }
  const keys = [
    { keys: 'v', label: 'Edit tool: drag points, right-click a line or point for more', fn: () => setTool('edit'), group: 'Edit' },
    { keys: 'p', label: 'Draw tool: click to add points, Enter or double-click finishes the ' + NOUN + ', Esc cancels it', fn: () => setTool('draw'), group: 'Edit' },
    { keys: 'g', label: 'snap to image edges on/off', fn: () => { snap = !snap; rail(); }, group: 'Edit' },
    { keys: 'l', label: 'magnifier on/off', fn: () => { showLoupe = !showLoupe; rail(); redraw(); }, group: 'Edit' },
  ];
  return { mount, extra, keys, pieces: id => (ED[id] ? piecesOf(ED[id]) : null), screen: () => (ED[curId()] && lastT ? ED[curId()].pts.map(q => [lastT.x(q[0]), lastT.y(q[1])]) : null) };
}
window.PE = { create };
})();
