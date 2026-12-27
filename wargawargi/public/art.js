// Semua gambar desa digambar dengan kode di canvas, tanpa file gambar.
(function () {
  const TW = 32, TH = 16; // setengah lebar dan setengah tinggi satu petak
  const iso = (x, y, z = 0) => [(x - y) * TW, (x + y) * TH - z];
  const INK = '#2a1e3f';
  const rng = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  function shade(hex, k) { // k<1 lebih gelap, k>1 lebih terang
    if (hex.length === 4) hex = '#' + [...hex.slice(1)].map(d => d + d).join('');
    const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k)));
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }
  function poly(c, pts, fill, stroke) {
    c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1; c.lineJoin = 'round'; c.stroke(); }
  }
  function blob(c, x, y, rx, ry, fill) { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }

  function box(c, x, y, w, d, z, h, col, top) {
    const t = z + h;
    poly(c, [iso(x, y + d, z), iso(x + w, y + d, z), iso(x + w, y + d, t), iso(x, y + d, t)], shade(col, 0.93));
    poly(c, [iso(x + w, y, z), iso(x + w, y + d, z), iso(x + w, y + d, t), iso(x + w, y, t)], shade(col, 0.74));
    poly(c, [iso(x, y, t), iso(x + w, y, t), iso(x + w, y + d, t), iso(x, y + d, t)], top || shade(col, 1.25));
  }
  // bidang di dinding kiri (menghadap +y) dan dinding kanan (menghadap +x)
  const onL = (c, d, x0, x1, z0, z1, f, s) => poly(c, [iso(x0, d, z0), iso(x1, d, z0), iso(x1, d, z1), iso(x0, d, z1)], f, s);
  const onR = (c, w, y0, y1, z0, z1, f, s) => poly(c, [iso(w, y0, z0), iso(w, y1, z0), iso(w, y1, z1), iso(w, y0, z1)], f, s);
  function win(c, side, at, a, b, z0, z1, frame = '#fff') {
    const f = side === 'L' ? onL : onR;
    f(c, at, a, b, z0, z1, frame); const g = (b - a) * 0.1; f(c, at, a + g, b - g, z0 + 2, z1 - 2, side === 'L' ? '#7fc4d8' : '#5b9fb8');
    const m = (a + b) / 2; f(c, at, m - 0.02, m + 0.02, z0 + 1, z1 - 1, frame);
  }
  function gable(c, x, y, w, d, h, rh, col, wall, o = 0.22) {
    const m = y + d / 2, A = iso(x - o, y + d + o, h - 3), B = iso(x + w + o, y + d + o, h - 3), C = iso(x + w + o, m, h + rh), D = iso(x - o, m, h + rh);
    poly(c, [D, C, iso(x + w + o, y - o, h - 3), iso(x - o, y - o, h - 3)], shade(col, 0.7));
    poly(c, [iso(x + w, y, h), iso(x + w, y + d, h), iso(x + w, m, h + rh)], shade(wall, 0.74));
    poly(c, [A, B, C, D], col);
    c.strokeStyle = shade(col, 0.84); c.lineWidth = 1.2; // barisan genteng
    for (let i = 1; i < 6; i++) { const t = i / 6; c.beginPath(); c.moveTo(A[0] + (D[0] - A[0]) * t, A[1] + (D[1] - A[1]) * t); c.lineTo(B[0] + (C[0] - B[0]) * t, B[1] + (C[1] - B[1]) * t); c.stroke(); }
    c.strokeStyle = shade(col, 1.35); c.lineWidth = 3; c.beginPath(); c.moveTo(...D); c.lineTo(...C); c.stroke();
    c.strokeStyle = shade(col, 0.6); c.lineWidth = 2; c.beginPath(); c.moveTo(...C); c.lineTo(...B); c.lineTo(...A); c.stroke();
  }
  function hip(c, r0, z0, r1, z1, col) { // limas terpancung dari persegi r0 ke r1
    const q = (r, z) => [iso(r[0], r[1], z), iso(r[0] + r[2], r[1], z), iso(r[0] + r[2], r[1] + r[3], z), iso(r[0], r[1] + r[3], z)], a = q(r0, z0), b = q(r1, z1);
    poly(c, [a[0], a[1], b[1], b[0]], shade(col, 0.6)); poly(c, [a[0], a[3], b[3], b[0]], shade(col, 0.85));
    poly(c, [a[1], a[2], b[2], b[1]], shade(col, 0.72)); poly(c, [a[3], a[2], b[2], b[3]], col);
    c.strokeStyle = shade(col, 0.86); c.lineWidth = 1.2;
    for (let i = 1; i < 5; i++) { const t = i / 5; c.beginPath(); c.moveTo(a[3][0] + (b[3][0] - a[3][0]) * t, a[3][1] + (b[3][1] - a[3][1]) * t); c.lineTo(a[2][0] + (b[2][0] - a[2][0]) * t, a[2][1] + (b[2][1] - a[2][1]) * t); c.stroke(); }
    poly(c, b, shade(col, 1.2));
  }
  function awning(c, x0, x1, y, z, a, b) { // terpal belang di sisi kiri
    const n = Math.round((x1 - x0) * 3);
    for (let i = 0; i < n; i++) { const p = x0 + ((x1 - x0) * i) / n, q = x0 + ((x1 - x0) * (i + 1)) / n; poly(c, [iso(p, y, z), iso(q, y, z), iso(q, y + 0.55, z - 11), iso(p, y + 0.55, z - 11)], i % 2 ? a : b); }
  }
  function tree(c, x, y, k, s = 1) {
    blob(c, x, y, 15 * s, 7 * s, 'rgba(30,40,60,.18)');
    if (k === 1) { // kelapa
      c.strokeStyle = '#8a6242'; c.lineWidth = 4 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 2 * s, y - 28 * s, x + 9 * s, y - 50 * s); c.stroke();
      for (const [dx, dy, col] of [[-24, 2, '#2f8f4e'], [24, 4, '#2f8f4e'], [-18, -13, '#3fae5c'], [19, -12, '#3fae5c'], [-9, 13, '#267a42'], [13, 14, '#267a42'], [1, -20, '#58c06d']]) {
        c.fillStyle = col; const tx = x + 9 * s, ty = y - 50 * s; c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + dx * 0.5 * s, ty + (dy - 13) * s, tx + dx * s, ty + dy * s); c.quadraticCurveTo(tx + dx * 0.5 * s, ty + (dy - 4) * s, tx, ty); c.fill();
      }
      blob(c, x + 6 * s, y - 47 * s, 3 * s, 3 * s, '#c98a3c'); blob(c, x + 11 * s, y - 46 * s, 3 * s, 3 * s, '#b87a30');
    } else if (k === 2) { // pisang
      for (const [dx, dy, col] of [[-15, -24, '#4fae4a'], [15, -26, '#5cbd55'], [-7, -36, '#67c95f'], [8, -38, '#4fae4a'], [18, -13, '#3f9a45'], [-18, -12, '#3f9a45']]) { c.fillStyle = col; c.beginPath(); c.moveTo(x, y - 8 * s); c.quadraticCurveTo(x + (dx - 8) * s, y + (dy - 8) * s, x + dx * s, y + dy * s); c.quadraticCurveTo(x + (dx + 4) * s, y + dy * 0.5 * s, x, y - 8 * s); c.fill(); }
      c.fillStyle = '#88a94f'; c.fillRect(x - 2.5 * s, y - 14 * s, 5 * s, 14 * s);
    } else { // mangga
      c.fillStyle = '#7b5238'; c.fillRect(x - 3 * s, y - 16 * s, 6 * s, 16 * s);
      blob(c, x, y - 26 * s, 19 * s, 15 * s, '#23794a'); blob(c, x - 6 * s, y - 32 * s, 14 * s, 12 * s, '#339a58'); blob(c, x + 7 * s, y - 36 * s, 12 * s, 10 * s, '#43b066'); blob(c, x - 8 * s, y - 37 * s, 6 * s, 4 * s, '#6bcb7c');
      blob(c, x + 11 * s, y - 23 * s, 2.4 * s, 3 * s, '#ffc531'); blob(c, x - 10 * s, y - 22 * s, 2.4 * s, 3 * s, '#ffc531');
    }
  }

  function fence(c, x, y, w, d, k = '#ffffff') { for (let i = 0; i <= w * 3; i++) box(c, x + i / 3 - 0.04, y + d, 0.08, 0.05, 0, 9, k); }
  const line = (c, a, b, col, w = 2) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(...iso(...a)); c.lineTo(...iso(...b)); c.stroke(); };
  const pad = (c, x, y, w, d, f, z = 0) => poly(c, [iso(x, y, z), iso(x + w, y, z), iso(x + w, y + d, z), iso(x, y + d, z)], f);
  function bush(c, x, y, k) { const p = iso(x, y); blob(c, p[0], p[1] - 4, 8, 6, '#2f9150'); blob(c, p[0] - 2, p[1] - 7, 5, 4, '#45ad63'); if (k) { blob(c, p[0] + 3, p[1] - 7, 2.6, 2.4, k); blob(c, p[0] - 4, p[1] - 5, 2.4, 2.2, k); } }
  function vault(c, x, y, w, d, h, rh, col, wall) { // atap lengkung
    const n = 10, P = (X, i) => { const t = (i / n) * Math.PI; return iso(X, y + d / 2 - Math.cos(t) * (d / 2 + 0.12), h + Math.sin(t) * rh); };
    poly(c, Array.from({ length: n + 1 }, (_, i) => P(x + w, i)), shade(wall, 0.74)); for (let i = 0; i < n; i++) poly(c, [P(x - 0.1, i), P(x + w + 0.1, i), P(x + w + 0.1, i + 1), P(x - 0.1, i + 1)], shade(col, 0.72 + 0.045 * Math.min(i + 1, 8)));
    c.strokeStyle = shade(col, 0.6); c.lineWidth = 2; c.beginPath(); for (let i = 0; i <= n; i++) { const p = P(x + w + 0.1, i); i ? c.lineTo(...p) : c.moveTo(...p); } c.stroke();
  }
  // Pelukis bangunan umum: dinding, atap, pintu, jendela, pita nama, lalu hiasan khas tiap tempat.
  function B(c, W, D, o) {
    const x = 0.25, y = 0.25, w = W - 0.5, d = D - 0.75, h = o.h || 44, wall = o.wall, r = o.atap || 'pelana', rc = o.genteng || '#c94a35', X = x + w, Y = y + d;
    box(c, x - 0.12, y - 0.12, w + 0.24, d + 0.3, 0, 4, '#cfc6d8'); box(c, x, y, w, d, 4, h, wall, o.top); onL(c, Y, x, X, 4, 10, shade(o.kaki || wall, 0.72)); onR(c, X, y, Y, 4, 10, shade(o.kaki || wall, 0.56));
    const door = x + w * (o.pintu ?? 0.5), dw = o.lebar || 0.42; const z0 = 19, z1 = Math.min(h - 4, 36);
    for (let lv = 0; lv < (o.lantai || 1); lv++) { const zz = lv * 32, n = Math.max(1, Math.round(w / 1.25)); for (let i = 0; i < n; i++) { const a = x + (w * (i + 0.5)) / n; if (!o.kaca && (lv || Math.abs(a - door) > dw + 0.36)) win(c, 'L', Y, a - 0.32, a + 0.32, z0 + zz, z1 + zz, o.kusen); } const m = Math.max(1, Math.round(d / 1.3)); for (let i = 0; i < m; i++) { const a = y + (d * (i + 0.5)) / m; win(c, 'R', X, a - 0.32, a + 0.32, z0 + zz, z1 + zz, o.kusen); } }
    if (o.kaca) { onL(c, Y, x + 0.18, door - dw - 0.08, 10, 34, o.kusen || '#fff'); onL(c, Y, x + 0.24, door - dw - 0.14, 12, 32, '#a5dbe8'); onL(c, Y, door + dw + 0.08, X - 0.18, 10, 34, o.kusen || '#fff'); onL(c, Y, door + dw + 0.14, X - 0.24, 12, 32, '#a5dbe8'); }
    if (o.pintu !== null) { onL(c, Y, door - dw, door + dw, 4, 36, o.kusen || '#fff'); onL(c, Y, door - dw + 0.07, door + dw - 0.07, 4, 33, o.daun || '#7b4a2c'); if (dw > 0.35) onL(c, Y, door - 0.015, door + 0.015, 4, 33, 'rgba(255,255,255,.5)'); }
    const H = h + 4; if (o.pita) { onL(c, Y, x, X, H - 9, H, o.pita); onR(c, X, y, Y, H - 9, H, shade(o.pita, 0.76)); }
    if (r === 'pelana') gable(c, x, y, w, d, H, o.rh || 28, rc, wall); else if (r === 'limas') hip(c, [x - 0.25, y - 0.25, w + 0.5, d + 0.5], H - 2, [x + w * 0.3, y + d * 0.42, w * 0.4, d * 0.16], H + (o.rh || 34), rc); else if (r === 'lengkung') vault(c, x, y, w, d, H, o.rh || 36, rc, wall);
    else if (r === 'gerigi') { const n = 3, s = w / n; for (let i = 0; i < n; i++) { const a = x + i * s; poly(c, [iso(a, Y, H), iso(a + s, Y, H), iso(a, Y, H + 26)], shade(wall, 0.93)); poly(c, [iso(a, y, H + 26), iso(a + s, y, H), iso(a + s, Y, H), iso(a, Y, H + 26)], shade(rc, 0.95 + i * 0.05)); } }
    else { box(c, x - 0.06, y - 0.06, w + 0.12, 0.1, H, 6, rc); box(c, x - 0.06, y, 0.1, d, H, 6, rc); pad(c, x + 0.05, y + 0.05, w - 0.1, d - 0.1, shade(o.top || wall, 1.1), H + 0.5); box(c, X - 0.04, y, 0.1, d + 0.06, H, 6, rc); box(c, x - 0.06, Y - 0.04, w + 0.12, 0.1, H, 6, rc); }
    if (o.terpal) awning(c, x + 0.1, X - 0.1, Y + 0.02, 40, o.terpal, '#fff'); if (o.plus) o.plus(c, { x, y, w, d, X, Y, H, door });
    if (o.semak !== 0) { bush(c, x + 0.25, Y + 0.32, o.semak || '#ff5b8d'); bush(c, X - 0.2, Y + 0.32, o.semak || '#ffd21f'); }
  }
  const flag = (c, x, y, h = 92) => { const p = iso(x, y); c.strokeStyle = '#f5f5f5'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(...p); c.lineTo(p[0], p[1] - h); c.stroke(); c.fillStyle = '#e3242b'; c.fillRect(p[0], p[1] - h, 26, 8); c.fillStyle = '#fff'; c.fillRect(p[0], p[1] - h + 8, 26, 8); };
  const board = (c, a, b, y, z, h, bg, fn) => { onL(c, y, a, b, z, z + h, INK); onL(c, y, a + 0.05, b - 0.05, z + 2, z + h - 2, bg); if (fn) fn(); };
  const crate = (c, x, y, k, z = 0) => { box(c, x, y, 0.42, 0.36, z, 11, k || '#c98d54'); };
  const LAMA = {
    ltaman(c) {
      poly(c, [iso(0, 0), iso(3, 0), iso(3, 3), iso(0, 3)], '#9bd873'); poly(c, [iso(1.2, 0), iso(1.8, 0), iso(1.8, 3), iso(1.2, 3)], '#efdcb4'); poly(c, [iso(0, 1.2), iso(3, 1.2), iso(3, 1.8), iso(0, 1.8)], '#efdcb4');
      const p = iso(0.5, 0.5); tree(c, p[0], p[1], 0, 0.8); const q = iso(1.5, 1.5); blob(c, q[0], q[1], 26, 13, '#d5d8e6'); blob(c, q[0], q[1] - 3, 21, 10, '#49b9e0'); blob(c, q[0], q[1] - 16, 9, 4.5, '#eef0f7'); c.fillStyle = '#d5d8e6'; c.fillRect(q[0] - 3, q[1] - 15, 6, 13); c.strokeStyle = '#d9f5ff'; c.lineWidth = 2; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(q[0], q[1] - 18); c.quadraticCurveTo(q[0] + s * 9, q[1] - 30, q[0] + s * 14, q[1] - 6); c.stroke(); }
      for (const [x, y, k] of [[2.4, 0.4, '#ff5b8d'], [2.6, 0.8, '#ffd21f'], [0.4, 2.3, '#fff'], [0.8, 2.6, '#ff5b8d'], [2.3, 2.4, '#ff8a3a'], [2.7, 2.6, '#b16cf0']]) { const f = iso(x, y); blob(c, f[0], f[1] - 3, 8, 6, '#2f9150'); blob(c, f[0], f[1] - 6, 4, 3, k); }
    },
    lklinik(c) { box(c, 0, 0, 3, 2.5, 0, 46, '#ffffff', '#dfeaf0'); onL(c, 2.5, 0, 3, 36, 42, '#16a37c'); onR(c, 3, 0, 2.5, 36, 42, '#0f7a5c'); onL(c, 2.5, 1.1, 1.9, 0, 26, '#8fd3e6'); win(c, 'L', 2.5, 0.2, 0.8, 12, 27, '#cfe0e8'); win(c, 'L', 2.5, 2.2, 2.8, 12, 27, '#cfe0e8'); win(c, 'R', 3, 0.7, 1.7, 12, 27, '#cfe0e8'); box(c, 1.1, 2.1, 0.9, 0.3, 46, 24, '#ffffff'); onL(c, 2.4, 1.46, 1.64, 49, 67, '#16a37c'); onL(c, 2.4, 1.27, 1.83, 55, 61, '#16a37c'); },
    lbaca(c) { box(c, 0, 0, 3, 2.4, 0, 36, '#ffcf5c'); for (let i = 0; i < 9; i++) onL(c, 2.4, 0.2 + i * 0.13, 0.31 + i * 0.13, 9, 25 + (i % 3) * 2, ['#e5176e', '#1f8fd6', '#18a05a', '#fff'][i % 4]); onL(c, 2.4, 1.7, 2.5, 0, 28, '#4a2a6b'); win(c, 'R', 3, 0.6, 1.7, 11, 27); gable(c, 0, 0, 3, 2.4, 36, 34, '#1f8fd6', '#ffcf5c'); },
    lstudio(c) { box(c, 0, 0, 3, 2.5, 0, 38, '#8b3fd1', '#6b2aa8'); box(c, 0.2, 0.2, 1.7, 1.6, 38, 28, '#ff5b8d', '#ff8fb3'); onL(c, 2.5, 0.3, 1.9, 8, 28, '#fff'); onL(c, 2.5, 0.36, 1.84, 10, 26, '#2b1650'); onL(c, 2.5, 2.1, 2.7, 0, 28, '#ffd21f'); win(c, 'R', 3, 0.6, 1.8, 12, 27); const p = iso(2.4, 0.6, 38); c.strokeStyle = '#ddd'; c.lineWidth = 2; c.beginPath(); c.moveTo(...p); c.lineTo(p[0], p[1] - 46); c.moveTo(p[0] - 8, p[1] - 36); c.lineTo(p[0] + 8, p[1] - 36); c.stroke(); blob(c, p[0], p[1] - 47, 3.5, 3.5, '#ff3b3b'); },
    lkoperasi(c) { box(c, 0, 0, 3, 2.4, 0, 42, '#fff3dc'); onL(c, 2.4, 0.2, 1.8, 7, 27, '#8fd3e6'); onL(c, 2.4, 2, 2.7, 0, 27, '#0e7a46'); onL(c, 2.4, 0, 3, 31, 40, '#18a05a'); onR(c, 3, 0, 2.4, 31, 40, '#0e7a46'); win(c, 'R', 3, 0.6, 1.7, 8, 27); gable(c, 0, 0, 3, 2.4, 42, 22, '#0f8f50', '#fff3dc'); for (const x of [0.3, 0.8]) box(c, x, 2.6, 0.35, 0.3, 0, 10, '#c98d54'); },
    llapangan(c) {
      poly(c, [iso(0, 0), iso(3, 0), iso(3, 3), iso(0, 3)], '#1b8a5a'); const L = (a, b) => { c.beginPath(); c.moveTo(...iso(...a)); c.lineTo(...iso(...b)); c.stroke(); }; c.strokeStyle = '#fff'; c.lineWidth = 2; poly(c, [iso(0.4, 0.2), iso(2.6, 0.2), iso(2.6, 2.8), iso(0.4, 2.8)], '#e0563b'); c.lineWidth = 2;
      L([0.4, 0.2], [2.6, 0.2]); L([2.6, 0.2], [2.6, 2.8]); L([2.6, 2.8], [0.4, 2.8]); L([0.4, 2.8], [0.4, 0.2]); L([0.4, 1], [2.6, 1]); L([0.4, 2], [2.6, 2]); L([1.5, 0.2], [1.5, 1]); L([1.5, 2], [1.5, 2.8]);
      box(c, 0.3, 1.47, 0.08, 0.08, 0, 26, '#333'); onL(c, 1.5, 0.35, 2.65, 13, 25, 'rgba(255,255,255,.55)'); box(c, 2.65, 1.47, 0.08, 0.08, 0, 26, '#333');
    },
    lot(c) {
      poly(c, [iso(0.1, 0.1), iso(2.9, 0.1), iso(2.9, 2.9), iso(0.1, 2.9)], '#d9b98a'); c.setLineDash([7, 6]); poly(c, [iso(0.25, 0.25), iso(2.75, 0.25), iso(2.75, 2.75), iso(0.25, 2.75)], null, '#fff'); c.setLineDash([]);
      box(c, 1.1, 1.5, 0.08, 0.08, 0, 26, '#7a5334'); box(c, 1.9, 1.5, 0.08, 0.08, 0, 26, '#7a5334'); onL(c, 1.6, 0.85, 2.2, 14, 32, '#fff', INK); onL(c, 1.6, 1, 2.05, 22, 26, '#e5176e'); onL(c, 1.6, 1.15, 1.9, 17, 19, '#2a1e3f');
    },
    proyek(c) {
      poly(c, [iso(0, 0), iso(3, 0), iso(3, 3), iso(0, 3)], '#c9a26e'); box(c, 0.4, 0.4, 2.2, 1.9, 0, 18, '#d98b62', '#b86a45'); c.strokeStyle = '#d8a744'; c.lineWidth = 3; c.lineCap = 'round';
      const L = (a, b) => { c.beginPath(); c.moveTo(...iso(...a)); c.lineTo(...iso(...b)); c.stroke(); };
      for (const [x, y] of [[0.2, 2.6], [1.5, 2.6], [2.8, 2.6], [2.8, 1.4], [2.8, 0.2], [0.2, 0.2]]) L([x, y, 0], [x, y, 58]); for (const z of [22, 44]) { L([0.2, 2.6, z], [2.8, 2.6, z]); L([2.8, 2.6, z], [2.8, 0.2, z]); } L([0.2, 2.6, 22], [1.5, 2.6, 44]); L([2.8, 2.6, 22], [2.8, 1.4, 44]);
      for (const [x, k] of [[0.5, '#c65a3a'], [0.9, '#c65a3a']]) box(c, x, 2.7, 0.3, 0.2, 0, 7, k);
    },
    lkafe(c) { box(c, 0.1, 0.1, 2.8, 2.2, 0, 44, '#6b4a3a', '#8a6a55'); onL(c, 2.3, 0.3, 2, 6, 32, '#ffdf9a'); onL(c, 2.3, 2.2, 2.7, 0, 32, '#2f211b'); win(c, 'R', 2.9, 0.5, 1.8, 10, 32, '#2f211b'); awning(c, 0.1, 2.9, 2.3, 42, '#18a05a', '#fff'); for (const x of [0.5, 1.7]) { box(c, x, 2.6, 0.35, 0.25, 0, 9, '#f5f0e6'); } },
    lbengkel(c) { box(c, 0, 0, 3, 2.4, 0, 40, '#c3ccd6', '#8f9baa'); onL(c, 2.4, 0.2, 1.4, 0, 28, '#3a4252'); onL(c, 2.4, 1.6, 2.8, 0, 28, '#ff7a1a'); for (let z = 5; z < 28; z += 6) onL(c, 2.4, 1.6, 2.8, z, z + 1, '#c95a0c'); onL(c, 2.4, 0, 3, 32, 38, '#1f5fd6'); onR(c, 3, 0, 2.4, 32, 38, '#17469e'); for (const z of [0, 5, 10]) { const p = iso(2.7, 2.8, z); blob(c, p[0], p[1] - 3, 9, 5, '#23232b'); blob(c, p[0], p[1] - 4, 4, 2, '#5a5a66'); } }
  };
  const DRAW = {
    balai: (c, W, D) => B(c, W, D, { wall: '#fff3dc', h: 40, atap: 'limas', genteng: '#d8502f', rh: 26, daun: '#8a4b2d', lebar: 0.6, kusen: '#8a4b2d', semak: '#ffd21f', plus(c, o) { hip(c, [o.x + o.w * 0.3, o.y + o.d * 0.42, o.w * 0.4, o.d * 0.16], o.H + 26, [o.x + o.w * 0.42, o.y + o.d * 0.48, o.w * 0.16, 0.06], o.H + 66, '#e6613a'); for (let i = 0; i < 5; i++) box(c, o.x + 0.1 + (i * (o.w - 0.35)) / 4, o.Y + 0.22, 0.12, 0.1, 2, 42, '#8a4b2d'); } }),
    ronda: (c) => { box(c, 0.1, 0.1, 1.7, 1.6, 0, 10, '#c98d54'); for (const [x, y] of [[0.15, 0.15], [1.6, 0.15]]) box(c, x, y, 0.1, 0.1, 10, 34, '#7a4a2a'); onL(c, 0.3, 0.25, 1.6, 10, 26, '#e8c48a'); for (const [x, y] of [[0.15, 1.5], [1.6, 1.5]]) box(c, x, y, 0.1, 0.1, 10, 34, '#7a4a2a'); gable(c, 0, 0, 1.85, 1.75, 42, 20, '#b9563a', '#e8c48a'); const p = iso(1.75, 1.75); c.fillStyle = '#7a4a2a'; c.fillRect(p[0] - 3, p[1] - 36, 6, 15); },
    karang: (c, W, D) => B(c, W, D, { wall: '#ffb84a', genteng: '#1f6fb8', pita: '#e5176e', kaca: 1, plus(c, o) { board(c, o.x + 0.2, o.x + 1.5, o.Y + 0.05, 40, 15, '#fff'); } }),
    rumah1: (c) => LAMA.rumah(c, { seed: 2, w: 1 }),
    gor: (c, W, D) => B(c, W, D, { wall: '#e8eef4', h: 46, atap: 'lengkung', genteng: '#e0563b', rh: 48, pita: '#1f5fd6', lebar: 0.6, daun: '#1f3f7a', kaki: '#1f5fd6' }),
    bioskop: (c, W, D) => B(c, W, D, { wall: '#5b2a86', h: 58, atap: 'datar', genteng: '#ffd21f', kaca: 1, lebar: 0.5, daun: '#2b1650', plus(c, o) { board(c, o.x + 0.5, o.X - 0.5, o.Y + 0.04, 42, 26, '#e5176e'); for (let i = 0; i < 10; i++) { const p = iso(o.x + 0.55 + i * 0.38, o.Y + 0.06, 43); blob(c, p[0], p[1], 2, 2, '#ffe27a'); } } }),
    sd: (c, W, D) => B(c, W, D, { wall: '#ffe9a8', genteng: '#c94a35', kaki: '#c8372d', daun: '#c8372d', plus(c, o) { flag(c, o.X - 0.1, o.Y + 0.4); } }),
    smp: (c, W, D) => B(c, W, D, { wall: '#d8e8fb', genteng: '#2b62b5', kaki: '#1f4f9e', daun: '#1f4f9e', plus(c, o) { flag(c, o.X - 0.1, o.Y + 0.4); } }),
    sma: (c, W, D) => B(c, W, D, { wall: '#eee9e2', h: 74, lantai: 2, atap: 'datar', genteng: '#7a8698', kaki: '#7a8698', daun: '#46536a', plus(c, o) { flag(c, o.X - 0.1, o.Y + 0.35); } }),
    kantin: (c, W, D) => B(c, W, D, { wall: '#ffcfa0', h: 34, genteng: '#18a05a', terpal: '#ff7a1a', rh: 20 }),
    pustaka: (c, W, D) => B(c, W, D, { wall: '#c98d6a', genteng: '#3b4a6b', kusen: '#ffe9c9', rh: 34, plus(c, o) { ['#e5176e', '#ffd21f', '#1f8fd6', '#18a05a', '#fff'].forEach((k, i) => onL(c, o.Y + 0.03, o.x + 0.2 + i * 0.12, o.x + 0.31 + i * 0.12, 20, 32 + (i % 2) * 3, k)); } }),
    puskesmas: (c, W, D) => B(c, W, D, { wall: '#ffffff', h: 48, atap: 'datar', genteng: '#16a37c', pita: '#16a37c', daun: '#8fd3e6', lebar: 0.55, plus(c, o) { box(c, o.door - 0.5, o.Y - 0.3, 1, 0.3, o.H, 28, '#fff'); onL(c, o.Y, o.door - 0.1, o.door + 0.1, o.H + 4, o.H + 24, '#16a37c'); onL(c, o.Y, o.door - 0.32, o.door + 0.32, o.H + 11, o.H + 17, '#16a37c'); } }),
    polisi: (c, W, D) => B(c, W, D, { wall: '#e9e4d8', h: 46, atap: 'limas', genteng: '#4c4a5e', pita: '#6a4a2a', daun: '#3d3a4c', plus(c, o) { const p = iso(o.door, o.Y, 44); c.fillStyle = '#ffd21f'; c.beginPath(); c.moveTo(p[0], p[1] - 9); c.lineTo(p[0] + 8, p[1] - 5); c.lineTo(p[0] + 5, p[1] + 7); c.lineTo(p[0], p[1] + 10); c.lineTo(p[0] - 5, p[1] + 3); c.lineTo(p[0] - 8, p[1] - 9); c.fill(); flag(c, o.X, o.Y + 0.35, 80); } }),
    damkar: (c, W, D) => B(c, W, D, { wall: '#e23b30', h: 50, atap: 'datar', genteng: '#fff', kaca: 0, pintu: null, plus(c, o) { for (const a of [0.2, 2.15]) { onL(c, o.Y + 0.01, o.x + a, o.x + a + 1.7, 4, 38, '#fff'); onL(c, o.Y + 0.02, o.x + a + 0.1, o.x + a + 1.6, 4, 35, '#8b97a8'); for (let z = 9; z < 35; z += 5) onL(c, o.Y + 0.03, o.x + a + 0.1, o.x + a + 1.6, z, z + 1, '#6d7888'); } box(c, o.X - 0.8, o.y + 0.1, 0.7, 0.7, o.H, 40, '#e23b30', '#ffd21f'); } }),
    bank: (c, W, D) => B(c, W, D, { wall: '#eef0f7', genteng: '#1b8a5a', h: 44, rh: 20, daun: '#1b5a3c', plus(c, o) { for (const x of [0, 0.62, 1.7, 2.32]) box(c, o.x + x, o.Y + 0.12, 0.16, 0.12, 0, 46, '#fff'); const p = iso(o.door, o.Y + 0.2, 52); blob(c, p[0], p[1], 9, 9, '#d89a00'); blob(c, p[0], p[1], 6.5, 6.5, '#ffd21f'); } }),
    warta: (c, W, D) => B(c, W, D, { wall: '#f4f4f8', h: 74, lantai: 2, atap: 'datar', genteng: '#d9125f', pita: '#d9125f', kaca: 0, plus(c, o) { const p = iso(o.X - 0.7, o.y + 0.7, o.H); c.strokeStyle = '#ccc'; c.lineWidth = 2; c.beginPath(); c.moveTo(...p); c.lineTo(p[0], p[1] - 30); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(p[0] - 5, p[1] - 28, 6, 13, -0.6, 0, 7); c.fill(); } }),
    rahayu: (c, W, D) => { pad(c, 0, 0, W, D, '#e6dcc8'); c.save(); c.translate(...iso(0.2, 0.2)); B(c, 4.4, 4.4, { wall: '#f8f6ef', h: 42, atap: 'datar', genteng: '#2f9c84', daun: '#2f9c84', kusen: '#bfe3d8', semak: 0, plus(c, o) { const p = iso(o.x + o.w / 2, o.y + o.d / 2, o.H); c.fillStyle = '#2f9c84'; c.beginPath(); c.moveTo(p[0] - 42, p[1]); c.bezierCurveTo(p[0] - 48, p[1] - 38, p[0] - 14, p[1] - 44, p[0], p[1] - 66); c.bezierCurveTo(p[0] + 14, p[1] - 44, p[0] + 48, p[1] - 38, p[0] + 42, p[1]); c.quadraticCurveTo(p[0], p[1] + 20, p[0] - 42, p[1]); c.fill(); c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.ellipse(p[0] - 16, p[1] - 22, 7, 16, 0.3, 0, 7); c.fill(); } }); c.restore(); c.save(); c.translate(...iso(4.9, 0.4)); B(c, 3, 3.6, { wall: '#fdf6ea', genteng: '#8d5a3c', rh: 42, semak: 0, plus(c, o) { box(c, o.x + 0.95, o.Y - 0.4, 0.6, 0.6, 0, 84, '#fdf6ea'); hip(c, [o.x + 0.9, o.Y - 0.45, 0.7, 0.7], 84, [o.x + 1.24, o.Y - 0.1, 0.02, 0.02], 108, '#8d5a3c'); } }); c.restore(); for (const x of [1, 3, 5, 7]) bush(c, x, 5.6, '#fff'); },
    pasar: (c, W, D) => { pad(c, 0, 0, W, D, '#e2d2bd'); const cs = ['#e5176e', '#ffd21f', '#18a05a', '#1f8fd6', '#ff7a1a', '#8b3fd1', '#e23b30', '#12a3a3']; let i = 0; for (const y of [0.3, 2.7]) for (const x of [0.2, 1.9, 3.6, 5.3]) { const k = cs[i++]; for (const a of [0, 1.2]) box(c, x + a, y, 0.08, 0.08, 0, 42, '#8b5a3a'); box(c, x, y + 0.45, 1.3, 0.75, 0, 15, '#b97d4b'); for (let j = 0; j < 9; j++) { const p = iso(x + 0.15 + (j % 5) * 0.25, y + 0.62 + (j > 4 ? 0.3 : 0), 18); blob(c, p[0], p[1], 4, 3.4, ['#f04b3a', '#ffc12e', '#5bbd4a', '#ff8a2a'][(i + j) % 4]); } for (const a of [0, 1.2]) box(c, x + a, y + 1.4, 0.08, 0.08, 0, 36, '#8b5a3a'); for (let s = 0; s < 6; s++) { const a = x - 0.1 + s * 0.25; poly(c, [iso(a, y - 0.1, 48), iso(a + 0.25, y - 0.1, 48), iso(a + 0.25, y + 1.6, 36), iso(a, y + 1.6, 36)], s % 2 ? '#fff' : k); } } },
    minimarket: (c, W, D) => B(c, W, D, { wall: '#ffffff', h: 44, atap: 'datar', genteng: '#1f8fd6', pita: '#e5176e', kaca: 1, daun: '#a5dbe8', lebar: 0.5, semak: 0, plus(c, o) { onL(c, o.Y + 0.01, o.x, o.X, 36, 39, '#ffd21f'); crate(c, o.x + 0.1, o.Y + 0.2, '#1f8fd6'); crate(c, o.x + 0.6, o.Y + 0.2, '#e5176e'); } }),
    koperasi: (c, W, D) => B(c, W, D, { wall: '#fff3dc', genteng: '#0f8f50', pita: '#18a05a', kaca: 1, daun: '#0e7a46', plus(c, o) { crate(c, o.x + 0.2, o.Y + 0.25); crate(c, o.x + 0.65, o.Y + 0.25); crate(c, o.x + 0.42, o.Y + 0.25, '#d9a066', 11); } }),
    gudang: (c, W, D) => B(c, W, D, { wall: '#c58a5a', h: 48, atap: 'lengkung', genteng: '#8f9baa', rh: 28, pintu: null, plus(c, o) { onL(c, o.Y + 0.01, o.x + 1, o.x + 3.4, 4, 40, '#7a4a2a'); onL(c, o.Y + 0.02, o.x + 1.1, o.x + 2.15, 4, 38, '#96613a'); onL(c, o.Y + 0.02, o.x + 2.25, o.x + 3.3, 4, 38, '#96613a'); for (const [x, z] of [[0.1, 0], [0.45, 0], [0.28, 8]]) { const p = iso(o.x + x, o.Y + 0.35, z); blob(c, p[0], p[1] - 5, 9, 6, '#e6cf9a'); } } }),
    resto: (c, W, D) => B(c, W, D, { wall: '#ffd7ba', genteng: '#a23b2c', terpal: '#e23b30', kaca: 1, plus(c, o) { box(c, o.X - 0.6, o.y + 0.5, 0.35, 0.35, o.H + 4, 34, '#c86a4a'); } }),
    kafe: (c, W, D) => B(c, W, D, { wall: '#7a5442', h: 46, atap: 'datar', genteng: '#3a2820', terpal: '#18a05a', kaca: 1, kusen: '#2f211b', daun: '#ffdf9a', semak: 0, plus(c, o) { for (const x of [0.5, 2.6]) { box(c, o.x + x, o.Y + 0.35, 0.4, 0.3, 0, 10, '#f5f0e6'); } } }),
    butik: (c, W, D) => B(c, W, D, { wall: '#ffc4dc', h: 48, atap: 'datar', genteng: '#d9125f', terpal: '#8b3fd1', kaca: 1, daun: '#d9125f', plus(c, o) { for (const [x, k] of [[0.6, '#1f8fd6'], [o.w - 0.6, '#ffb400']]) { const p = iso(o.x + x, o.Y + 0.02, 12); c.fillStyle = k; c.beginPath(); c.moveTo(p[0] - 5, p[1]); c.lineTo(p[0] - 3, p[1] - 14); c.lineTo(p[0] + 3, p[1] - 14); c.lineTo(p[0] + 5, p[1]); c.fill(); } } }),
    hewan: (c, W, D) => B(c, W, D, { wall: '#bfe8d2', h: 42, genteng: '#ff8a3a', kaca: 1, daun: '#c95a0c', plus(c, o) { const p = iso(o.door, o.Y + 0.02, 43); blob(c, p[0], p[1] + 2, 6, 5, '#7b4a2c'); for (const x of [-7, -2.5, 2.5, 7]) blob(c, p[0] + x, p[1] - 6 + Math.abs(x) * 0.4, 2.2, 2.8, '#7b4a2c'); } }),
    lab: (c, W, D) => B(c, W, D, { wall: '#eaf3fb', h: 74, lantai: 2, atap: 'datar', genteng: '#12a3a3', pita: '#12a3a3', kaca: 1, daun: '#0d5d6b', lebar: 0.55, plus(c, o) { for (let i = 0; i < 3; i++) poly(c, [iso(o.x + 0.5 + i * 1.5, o.y + 1.6, o.H + 3), iso(o.x + 1.7 + i * 1.5, o.y + 1.6, o.H + 3), iso(o.x + 1.7 + i * 1.5, o.y + 0.7, o.H + 20), iso(o.x + 0.5 + i * 1.5, o.y + 0.7, o.H + 20)], '#2b4f8f', '#8fb8e8'); } }),
    bengkel: (c, W, D) => B(c, W, D, { wall: '#c3ccd6', h: 48, atap: 'datar', genteng: '#1f5fd6', pita: '#1f5fd6', pintu: null, semak: 0, plus(c, o) { onL(c, o.Y + 0.01, o.x + 0.2, o.x + 2.5, 4, 38, '#343c4c'); onL(c, o.Y + 0.01, o.x + 2.8, o.x + 5.1, 4, 38, '#ff7a1a'); for (let z = 9; z < 38; z += 5) onL(c, o.Y + 0.02, o.x + 2.8, o.x + 5.1, z, z + 1.2, '#c95a0c'); for (const z of [0, 5, 10]) { const p = iso(o.X - 0.1, o.Y + 0.4, z); blob(c, p[0], p[1] - 3, 9, 5, '#23232b'); blob(c, p[0], p[1] - 4, 4, 2, '#5a5a66'); } c.save(); c.translate(...iso(o.x + 1.3, o.Y + 0.35)); ride(c, 'motor', 1, '#e5176e', 0); c.restore(); } }),
    plta: (c, W, D) => { c.save(); B(c, 4, D, { wall: '#dfe6ee', h: 50, atap: 'datar', genteng: '#1f8fd6', pita: '#1f8fd6', semak: 0, plus(c, o) { const p = iso(o.X, o.y + 1.8, 28); c.strokeStyle = '#7a4a2a'; c.lineWidth = 4; c.beginPath(); c.ellipse(p[0] + 4, p[1] + 6, 15, 24, 0.15, 0, 7); c.stroke(); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; c.beginPath(); c.moveTo(p[0] + 4, p[1] + 6); c.lineTo(p[0] + 4 + Math.cos(a) * 15, p[1] + 6 + Math.sin(a) * 24); c.stroke(); } } }); c.restore(); for (const y of [0.3, 1.8, 3.3]) { box(c, 5, y + 0.4, 0.1, 0.1, 0, 12, '#889'); poly(c, [iso(4.5, y + 1, 6), iso(5.8, y + 1, 6), iso(5.8, y, 24), iso(4.5, y, 24)], '#234a8c', '#a9c8f0'); line(c, [5.15, y + 1, 6], [5.15, y, 24], '#7fa5dd', 1); } },
    pilah: (c, W, D) => B(c, W, D, { wall: '#d9f0d2', h: 44, atap: 'lengkung', genteng: '#18a05a', rh: 26, lebar: 0.8, daun: '#46705a', semak: 0, plus(c, o) { ['#18a05a', '#ffb400', '#e23b30'].forEach((k, i) => box(c, o.x + 0.2 + i * 0.55, o.Y + 0.2, 0.4, 0.3, 0, 15, k)); } }),
    warung: (c, W, D) => { box(c, 0.2, 0.2, W - 0.5, D - 0.9, 0, 38, '#35b3a2'); const Y = D - 0.7; onL(c, Y, 0.45, 2.5, 13, 30, '#23333a'); onL(c, Y, 0.35, 2.6, 10, 13, '#ffd21f'); onL(c, Y, 2.85, 3.45, 0, 29, '#7b4a2c'); for (let i = 0; i < 9; i++) { const p = iso(0.6 + i * 0.22, Y, 26); c.fillStyle = ['#e5176e', '#ffd21f', '#1f8fd6'][i % 3]; c.fillRect(p[0] - 2, p[1], 4, 7); } win(c, 'R', W - 0.3, 0.7, 1.6, 14, 28); gable(c, 0.2, 0.2, W - 0.5, D - 0.9, 38, 24, '#b9704a', '#35b3a2'); awning(c, 0.2, 2.8, Y + 0.02, 38, '#e5176e', '#fff'); box(c, 0.5, D - 0.25, 1.6, 0.2, 0, 8, '#9a6237'); },
    banksampah: (c, W, D) => B(c, W, D, { wall: '#ffe48a', h: 40, genteng: '#2f8f4e', semak: 0, plus(c, o) { for (let i = 0; i < 4; i++) box(c, o.x + 0.1 + i * 0.4, o.Y + 0.2, 0.32, 0.28, 0, 10 + (i % 2) * 5, ['#1f8fd6', '#e5176e', '#18a05a', '#ff7a1a'][i]); } }),
    pabrik: (c, W, D) => { B(c, 5, D, { wall: '#d6c3b4', h: 50, atap: 'gerigi', genteng: '#7a8698', pintu: 0.7, lebar: 0.7, daun: '#5a6476', semak: 0, plus(c, o) { for (const x of [0.4, 1.1]) { box(c, o.x + x, o.y + 0.3, 0.4, 0.4, o.H, 62, '#c86a4a'); box(c, o.x + x, o.y + 0.3, 0.4, 0.4, o.H + 50, 7, '#fff'); } } }); for (const y of [0.5, 2.6]) { const p = iso(6, y + 0.9), q = iso(6, y + 0.9, 20); c.fillStyle = '#9aa8b8'; c.beginPath(); c.ellipse(p[0], p[1], 32, 16, 0, 0, Math.PI); c.lineTo(q[0] - 32, q[1]); c.lineTo(q[0] + 32, q[1]); c.fill(); blob(c, q[0], q[1], 32, 16, '#c7d2de'); blob(c, q[0], q[1], 27, 13, y < 1 ? '#6d8a5a' : '#49b9e0'); } },
    tps: (c, W, D) => { pad(c, 0, 0, W, D, '#cfc4b0'); onL(c, 0.25, 0.2, W - 0.2, 0, 26, '#a9b0b8'); onR(c, 0.35, 0.25, D - 0.5, 0, 26, '#8d959e'); for (const [x, y, k] of [[0.7, 0.6, '#3a4252'], [1.5, 0.6, '#1f6fb8'], [2.1, 0.9, '#3a4252'], [0.8, 1.3, '#18a05a'], [1.5, 1.4, '#3a4252']]) { const p = iso(x, y); blob(c, p[0], p[1] - 6, 11, 9, k); blob(c, p[0], p[1] - 15, 3, 3, k); } box(c, 1.9, 1.9, 0.8, 0.55, 0, 17, '#2f8f4e'); },
    sewa: (c, W, D) => B(c, W, D, { wall: '#dcd7e4', h: 46, atap: 'datar', genteng: '#a79fb8', kaca: 1, daun: '#8c84a0', semak: '#fff', plus(c, o) { board(c, o.door - 0.9, o.door + 0.9, o.Y + 0.05, 34, 17, '#ffd21f'); onL(c, o.Y + 0.05, o.door - 0.6, o.door + 0.6, 40, 44, INK); } }),
    // area terbuka
    taman(c, W, D) { pad(c, 0, 0, W, D, '#9bd873'); pad(c, W / 2 - 0.4, 0, 0.8, D, '#efdcb4'); pad(c, 0, D / 2 - 0.4, W, 0.8, '#efdcb4'); const q = iso(W / 2, D / 2); blob(c, q[0], q[1], 52, 26, '#efdcb4'); blob(c, q[0], q[1], 40, 20, '#d5d8e6'); blob(c, q[0], q[1] - 3, 34, 16, '#49b9e0'); blob(c, q[0], q[1] - 20, 12, 6, '#eef0f7'); c.fillStyle = '#d5d8e6'; c.fillRect(q[0] - 3, q[1] - 19, 6, 17); c.strokeStyle = '#d9f5ff'; c.lineWidth = 2; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(q[0], q[1] - 24); c.quadraticCurveTo(q[0] + s * 12, q[1] - 38, q[0] + s * 20, q[1] - 8); c.stroke(); } for (const [x, y, k] of [[0.4, 0.4, '#ff5b8d'], [1.3, 0.5, '#ffd21f'], [5.4, 0.5, '#fff'], [0.5, 4.4, '#b16cf0'], [1.4, 4.5, '#ff8a3a'], [5.5, 4.4, '#ff5b8d'], [4.5, 4.5, '#ffd21f']]) bush(c, x, y, k); for (const [x, y] of [[1, 1.5], [4.3, 1.5], [1, 3.8], [4.3, 3.8]]) { box(c, x, y, 0.8, 0.22, 3, 4, '#b97d4b'); } },
    bola(c, W, D) { for (let i = 0; i < W; i++) pad(c, i, 0, 1, D, i % 2 ? '#5db54e' : '#6cc45b'); const L = (a, b) => line(c, a, b, '#fff', 2.5), m = 0.4; L([m, m], [W - m, m]); L([W - m, m], [W - m, D - m]); L([W - m, D - m], [m, D - m]); L([m, D - m], [m, m]); L([W / 2, m], [W / 2, D - m]); const p = iso(W / 2, D / 2); c.beginPath(); c.ellipse(p[0], p[1], 44, 22, 0, 0, 7); c.stroke(); for (const s of [0, 1]) { const x = s ? W - m : m, k = s ? -1 : 1; L([x, 1.5], [x + k * 1.3, 1.5]); L([x + k * 1.3, 1.5], [x + k * 1.3, D - 1.5]); L([x + k * 1.3, D - 1.5], [x, D - 1.5]); L([x, 2.2, 0], [x, 2.2, 26]); L([x, 2.2, 26], [x, D - 2.2, 26]); L([x, D - 2.2, 26], [x, D - 2.2, 0]); } blob(c, p[0], p[1] - 3, 4, 4, '#fff'); },
    alun(c, W, D) { for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) pad(c, x, y, 1, 1, (x + y) & 1 ? '#f3d6c0' : '#eac3a6'); const p = iso(W / 2, D / 2); blob(c, p[0], p[1], 40, 20, '#fff3dc'); box(c, W / 2 - 0.45, D / 2 - 0.45, 0.9, 0.9, 0, 9, '#d9cfe0'); box(c, W / 2 - 0.2, D / 2 - 0.2, 0.4, 0.4, 9, 42, '#fff'); const t = iso(W / 2, D / 2, 58); c.fillStyle = '#ffd21f'; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 5 : 12, a = (i / 10) * 6.28 - 1.57; c.lineTo(t[0] + Math.cos(a) * r, t[1] + Math.sin(a) * r); } c.fill(); for (const x of [0.4, W - 0.4]) for (const y of [0.4, D - 0.4]) bush(c, x, y, '#ff5b8d'); },
    suaka(c, W, D) { pad(c, 0, 0, W, D, '#a6dc7e'); const p = iso(6.4, 6); blob(c, p[0], p[1], 104, 50, '#f1dfae'); blob(c, p[0], p[1], 94, 44, '#45b8e2'); for (const [x, y] of [[-50, -6], [-20, 14], [26, -16], [50, 8], [4, 0]]) { blob(c, p[0] + x, p[1] + y, 11, 5, '#2f9150'); blob(c, p[0] + x + 2, p[1] + y - 3, 4, 3, '#ff8fb3'); } for (const [x, y, s] of [[2, 3, 1], [3.4, 1.8, -1], [2.4, 7.6, 1]]) deer(c, ...iso(x, y), s); fence(c, 0, 0, W, D, '#b97d4b'); },
    hutan(c, W, D) { pad(c, 0, 0, W, D, '#5fae4a'); for (let i = 0; i < 12; i++) { const p = iso(i * 0.85 + 0.2, D / 2 + Math.sin(i) * 0.5); blob(c, p[0], p[1], 27, 12, '#e2c892'); } },
    malam(c, W, D) { for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) pad(c, x, y, 1, 1, (x + y) & 1 ? '#5a4a7a' : '#524270'); const cs = ['#e5176e', '#ffd21f', '#18a05a', '#1f8fd6', '#ff7a1a']; for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { const x = 0.7 + i * 2.7, y = 0.8 + r * 3, k = cs[(i + r) % 5]; box(c, x, y, 1.6, 0.8, 0, 13, '#8b5a3a'); for (const a of [0, 1.5]) box(c, x + a, y + 0.8, 0.07, 0.07, 0, 34, '#ddd'); for (let s = 0; s < 6; s++) { const a = x - 0.1 + s * 0.3; poly(c, [iso(a, y - 0.2, 44), iso(a + 0.3, y - 0.2, 44), iso(a + 0.3, y + 1.1, 34), iso(a, y + 1.1, 34)], s % 2 ? '#fff' : k); } } for (const x of [5.6, 8.2]) box(c, x, D - 0.4, 0.2, 0.2, 0, 66, '#d9125f'); onL(c, D - 0.18, 5.5, 8.5, 56, 80, '#d9125f'); onL(c, D - 0.17, 5.65, 8.35, 60, 76, '#ffd21f'); for (let i = 0; i <= 12; i++) { const p = iso(0.4 + i * 1.1, D - 0.3, 50 - Math.sin((i / 12) * Math.PI) * 14); blob(c, p[0], p[1], 3, 3, i % 2 ? '#ffe27a' : '#ff8fb3'); } },
    airterjun(c) { box(c, 0, 0, 2, 1.4, 0, 74, '#8b8f9c', '#6cc45b'); onL(c, 1.42, 0.4, 1.6, 0, 74, '#7fd4f0'); for (const x of [0.6, 0.9, 1.25]) onL(c, 1.43, x, x + 0.08, 4, 72, '#fff'); const p = iso(1, 2); blob(c, p[0], p[1], 38, 17, '#45b8e2'); for (const x of [-16, 0, 15]) blob(c, p[0] + x, p[1] - 9, 11, 5, 'rgba(255,255,255,.8)'); },
    ternak(c, W, D) { pad(c, 0, 0, W, D, '#d8bf8a'); c.save(); c.translate(...iso(0.3, 0.2)); B(c, 4, 3, { wall: '#e8674a', h: 30, genteng: '#8f9baa', rh: 24, semak: 0 }); c.restore(); for (const [x, y, k] of [[5.6, 1.6, 1], [7, 1, -1], [6.6, 3, 1], [4, 4.2, -1], [2, 4.6, 1], [7.7, 4.4, -1], [5.4, 4.8, 1]]) { c.save(); c.translate(...iso(x, y)); pet(c, 'ayam', 0, k); c.restore(); } box(c, 5, 3.6, 1.2, 0.25, 0, 7, '#9a6237'); fence(c, 0, 0, W, D); },
    kebun(c, W, D) { fence(c, 0, 0, W, D); }, dermaga(c) { for (const x of [0, 1.4, 2.8, 3.8]) for (const y of [0, 0.9]) box(c, x, y, 0.12, 0.12, 0, 13, '#7a5334'); },
    gapura(c, W) { for (const x of [-0.35, W + 0.05]) { box(c, x, 0.2, 0.3, 0.4, 0, 74, '#d9125f'); box(c, x - 0.05, 0.15, 0.4, 0.5, 74, 7, '#ffd21f'); } onL(c, 0.62, -0.3, W + 0.3, 56, 74, '#d9125f'); onL(c, 0.63, -0.1, W + 0.1, 59, 71, '#ffd21f'); hip(c, [-0.5, -0.05, W + 1, 0.9], 78, [W / 2 - 0.5, 0.38, 1, 0.06], 98, '#c94a35'); },
    rumah(c, W, D, seed) { LAMA.rumah(c, { seed, w: 1 }); },
    lot: c => LAMA.lot(c), proyek: c => LAMA.proyek(c)
  };
  DRAW.sewa1 = DRAW.sewa2 = DRAW.sewa; for (const k of ['kafe', 'bengkel', 'taman', 'klinik', 'baca', 'studio', 'koperasi', 'lapangan']) DRAW['l_' + k] = c => LAMA['l' + k](c);
  LAMA.rumah = (c, o) => { // rumah 2x2 atau 3x3
    const W = ['#ffd9c2', '#cdeae5', '#fff0c4', '#e4d5f5', '#d6ecc6', '#ffd0dc'][o.seed % 6], R = ['#cf5438', '#a8483a', '#e07a45', '#8e4b62'][o.seed % 4], k = o.seed === 2 && o.w === 1 ? 1 : 0.72; c.save(); c.scale(k, k);
    box(c, 0.2, 0.2, 2.6, 2.2, 0, 34, W); onL(c, 2.4, 1.2, 1.75, 0, 25, '#7b4a2c'); win(c, 'L', 2.4, 0.4, 0.95, 12, 25); win(c, 'L', 2.4, 2, 2.6, 12, 25); win(c, 'R', 2.8, 0.8, 1.6, 12, 25); gable(c, 0.2, 0.2, 2.6, 2.2, 34, 26, R, W); for (const [x, f] of [[0.3, '#ff5b8d'], [0.7, '#ffd21f'], [2.4, '#ff8a3a']]) bush(c, x, 2.75, f); c.restore();
  };
  function deer(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, 1); blob(c, 0, 0, 13, 5, 'rgba(30,20,60,.2)'); c.strokeStyle = '#8a5a32'; c.lineWidth = 2.6; for (const a of [-7, -4, 5, 8]) { c.beginPath(); c.moveTo(a, -9); c.lineTo(a, 0); c.stroke(); } blob(c, 0, -13, 12, 6.5, '#c08048'); for (const a of [-6, -1, 4]) blob(c, a, -15, 1.4, 1.2, '#fff'); c.strokeStyle = '#c08048'; c.lineWidth = 5; c.beginPath(); c.moveTo(9, -15); c.lineTo(14, -24); c.stroke(); blob(c, 16, -25, 5, 3.4, '#c08048'); blob(c, 17, -26, 1, 1, INK); c.strokeStyle = '#8a5a32'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(14, -28); c.lineTo(11, -37); c.moveTo(13, -32); c.lineTo(16, -37); c.moveTo(16, -28); c.lineTo(19, -35); c.stroke(); c.restore(); }
  const FLAT = ['taman', 'bola', 'alun', 'suaka', 'hutan', 'malam', 'ternak', 'kebun', 'dermaga', 'lot', 'l_taman', 'l_lapangan'], cache = new Map();
  // Gambar sekali ke canvas tersendiri, lalu dipakai ulang tiap frame
  function sprite(kind, w, d, seed = 0) {
    seed %= 12; const key = kind + seed; if (cache.has(key)) return cache.get(key);
    const S = w * d > 60 ? 1.5 : 2, pd = 44, up = 178, cv = document.createElement('canvas'); cv.width = ((w + d) * TW + pd * 2) * S; cv.height = ((w + d) * TH + up + pd) * S;
    const c = cv.getContext('2d'); c.scale(S, S); const ox = d * TW + pd, oy = up; c.translate(ox, oy);
    if (![...FLAT, 'gapura', 'airterjun', 'proyek'].includes(kind)) poly(c, [iso(0, 0), iso(w + 0.4, 0.3), iso(w + 0.4, d + 0.2), iso(0.2, d + 0.2)], 'rgba(35,25,60,.16)');
    DRAW[kind](c, w, d, seed); const s = { cv, ox, oy, w: cv.width / S, h: cv.height / S }; cache.set(key, s); return s;
  }

  // Tanah, jalan, sungai: satu gambar besar yang dibuat sekali
  function ground(P) {
    const n = P.SIZE, m = 5, S = 1, cv = document.createElement('canvas'); cv.width = (n + m * 2) * TW * 2 * S; cv.height = (n + m * 2) * TH * 2 * S;
    const c = cv.getContext('2d', { alpha: false }), ox = (n + m * 2) * TW, oy = m * 2 * TH; c.fillStyle = '#5dab4c'; c.fillRect(0, 0, cv.width, cv.height); c.translate(ox, oy); const r = rng(7), G = ['#86cf63', '#8bd468', '#81ca5f', '#8fd66d'], C = P.COLS, R = P.ROWS;
    for (let y = -m; y < n + m; y++) for (let x = -m; x < n + m; x++) {
      const t = P.tile(x, y), q = (f, e = 0.02) => pad(c, x - e, y - e, 1 + 2 * e, 1 + 2 * e, f), river = Math.abs(x - P.riverX(y)) <= 2;
      if (t === 'void') q(river ? '#3fb0dc' : C.includes(x) || R.includes(y) ? '#6d6f80' : ['#63b251', '#5dab4c'][(x * 3 + y) & 1]);
      else if (t === 'water' || t === 'dock') { q('#45b8e2'); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.5; if (r() < 0.5) { const p = iso(x + r(), y + r()); c.beginPath(); c.moveTo(p[0] - 8, p[1]); c.quadraticCurveTo(p[0], p[1] - 4, p[0] + 8, p[1]); c.stroke(); } }
      else if (t === 'road') q('#74768a'); else if (t === 'bridge') q('#b98552'); else if (t === 'plaza') q((x + y) & 1 ? '#f6c9b0' : '#efb79b');
      else if (t === 'farm') { q('#9b6a43'); c.strokeStyle = '#7e5232'; c.lineWidth = 4; for (const k of [0.25, 0.75]) { c.beginPath(); c.moveTo(...iso(x + 0.05, y + k)); c.lineTo(...iso(x + 0.95, y + k)); c.stroke(); } if (y % 2) { const p = iso(x + 0.5, y + 0.25); blob(c, p[0], p[1] - 5, 6, 6, '#3f9a45'); blob(c, p[0] - 4, p[1] - 9, 4, 4, '#67c95f'); } }
      else { q(G[Math.floor(r() * 4)]); if (r() < 0.25) { const p = iso(x + r(), y + r()); c.strokeStyle = '#5fae48'; c.lineWidth = 1.4; for (const d of [-3, 0, 3]) { c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + d, p[1] - 5); c.stroke(); } } if (r() < 0.05) { const p = iso(x + r(), y + r()); blob(c, p[0], p[1], 2.4, 2, r() < 0.5 ? '#fff' : '#ffd21f'); } }
    }
    // marka: garis putus di tengah, trotoar di tepi, zebra di persimpangan
    const cross = (a, l) => l.some(v => a >= v - 1.6 && a < v + 1.6);
    for (let i = 0; i < 4; i++) {
      const cx = C[i * 2] + 1, ry = R[i * 2] + 1;
      for (let a = 0; a < n; a++) {
        if (cx && !cross(a, R.filter((_, k) => k % 2).map(v => v)) && C[i * 2] !== undefined) { pad(c, cx - 0.04, a + 0.2, 0.08, 0.55, '#fff'); for (const s of [-1.12, 1]) pad(c, cx + s, a, 0.12, 1.02, '#e4dfec'); }
        if (Math.abs(a - P.riverX(ry)) > 3 && !cross(a, C.filter((_, k) => k % 2))) { pad(c, a + 0.2, ry - 0.04, 0.55, 0.08, '#fff'); for (const s of [-1.12, 1]) pad(c, a, ry + s, 1.02, 0.12, '#e4dfec'); }
      }
      for (const k of [0, 2, 4]) for (let j = 0; j < 5; j++) { pad(c, C[k] + 0.12 + j * 0.39, ry - 1.7, 0.2, 0.5, '#fff'); pad(c, C[k] + 0.12 + j * 0.39, ry + 1.2, 0.2, 0.5, '#fff'); pad(c, C[k] - 0.7, ry - 0.9 + j * 0.39, 0.5, 0.2, '#fff'); pad(c, C[k] + 2.2, ry - 0.9 + j * 0.39, 0.5, 0.2, '#fff'); }
    }
    for (let y = -m; y < n + m; y++) { const cx = P.riverX(y); for (const [x, s] of [[cx - 2, 1], [cx + 3, -1]]) { if (P.tile(x - (s < 0 ? 1 : 0), y) !== 'water' && y >= 0 && y < n) continue; poly(c, [iso(x, y), iso(x + 0.16 * s, y), iso(x + 0.16 * s, y + 1), iso(x, y + 1)], '#f1dfae'); } }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const t = P.tile(x, y); if (t === 'bridge' || t === 'dock') { if (t === 'dock') pad(c, x, y, 1, 1, '#c79059'); c.strokeStyle = '#8f6038'; c.lineWidth = 1.5; for (let k = 0; k <= 1; k += 0.25) { c.beginPath(); c.moveTo(...iso(x + k, y)); c.lineTo(...iso(x + k, y + 1)); c.stroke(); } } }
    return { cv, ox, oy, w: cv.width / S, h: cv.height / S };
  }
  let nightLand = null;
  function nightGround() { // lantai pasar malam
    if (nightLand) return nightLand; const n = 34, cv = document.createElement('canvas'); cv.width = (n + 2) * TW * 2; cv.height = (n + 2) * TH * 2; const c = cv.getContext('2d'), ox = (n + 2) * TW, oy = 2 * TH; c.translate(ox, oy);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) pad(c, x - 0.02, y - 0.02, 1.04, 1.04, (x + y) & 1 ? '#5a4a7a' : '#524270'); pad(c, 16, 0, 2, n, '#7a5f96'); return nightLand = { cv, ox, oy, w: cv.width, h: cv.height };
  }
  function stall(c, k, open) { box(c, 0, 0.1, 2, 0.8, 0, 13, open ? '#8b5a3a' : '#5c4d6e'); for (const a of [0, 1.93]) box(c, a, 0.85, 0.07, 0.07, 0, 38, open ? '#eee' : '#6f6084'); if (!open) return; for (let j = 0; j < 7; j++) { const p = iso(0.2 + j * 0.26, 0.55, 16); blob(c, p[0], p[1], 4, 3.4, ['#f04b3a', '#ffc12e', '#5bbd4a', '#fff'][j % 4]); } for (let s = 0; s < 8; s++) { const a = -0.1 + s * 0.275; poly(c, [iso(a, -0.2, 48), iso(a + 0.275, -0.2, 48), iso(a + 0.275, 1.1, 38), iso(a, 1.1, 38)], s % 2 ? '#fff' : k); } }
  const stalls = new Map(); function stallSprite(k, open) { const key = k + open; if (!stalls.has(key)) { const cv = document.createElement('canvas'); cv.width = 260; cv.height = 240; const c = cv.getContext('2d'); c.scale(2, 2); c.translate(46, 62); stall(c, k, open); stalls.set(key, cv); } return stalls.get(key); }
  function trees(P) {
    const r = rng(42), out = [], n = P.SIZE, blocks = [...P.PLACES, ...P.HOUSES, ...P.LOTS], wild = id => P.place(id);
    for (let y = -6; y < n + 6; y++) for (let x = -6; x < n + 6; x++) {
      const px = x + 0.2 + r() * 0.6, py = y + 0.2 + r() * 0.6, k = r(), a = r(), s = 0.8 + r() * 0.4, t = P.tile(x, y); if (Math.abs(x - P.riverX(y)) <= 2 || (t === 'void' && (P.COLS.includes(x) || P.ROWS.includes(y)))) continue;
      if (t !== 'void' && (t !== 'grass' || blocks.some(b => x >= b.x - 1 && x <= b.x + b.w && y >= b.y - 1 && y <= b.y + b.d + 1))) continue;
      const edge = Math.min(x, y, n - 1 - x, n - 1 - y); if (a < (edge < 0 ? 0.42 : edge < 3 ? 0.24 : 0.1)) out.push({ x: px, y: py, k: Math.abs(x - P.riverX(y)) < 5 ? 1 : k < 0.6 ? 0 : k < 0.8 ? 1 : 2, s });
    }
    const add = (id, l) => { const b = wild(id); for (const [x, y, k, s] of l) out.push({ x: b.x + x, y: b.y + y, k, s }); };
    add('hutan', Array.from({ length: 26 }, (_, i) => [0.3 + (i % 13) * 0.75, i < 13 ? 0.3 + (i % 3) * 0.4 : 3.1 + (i % 3) * 0.3, i % 5 ? 0 : 1, 1.15 + (i % 3) * 0.2]));
    add('suaka', [[0.6, 0.6, 0, 1.2], [4.8, 0.8, 0, 1], [8.8, 1, 1, 1.1], [0.8, 5.5, 2, 1.1], [1.1, 9.2, 0, 1.2], [9.2, 3.2, 0, 0.9], [4, 9.4, 1, 1]]); add('taman', [[0.9, 1, 0, 0.8], [5.1, 1, 0, 0.8]]); return out;
  }
  const treeCache = {};
  function treeSprite(k) { if (!treeCache[k]) { const cv = document.createElement('canvas'); cv.width = 160; cv.height = 180; const c = cv.getContext('2d'); c.scale(2, 2); tree(c, 38, 78, k); treeCache[k] = cv; } return treeCache[k]; }

  // Warga. `walk` = fase langkah, 0 saat diam; face -1 kiri, 1 kanan; back = membelakangi layar; o = { em: emote, t: detik, sit }
  const HAIRC = l => l.hair || '#2b1d1a';
  function person(c, look, walk, face, back, o = {}) {
    const dz = look.design, s = dz ? dz.a : look.shirt || '#e5176e', sk = look.skin || '#c68642', pn = look.pants || '#33406b', baju = look.baju || 'b_polos', cel = look.celana || 'c_panjang', ram = look.rambut || 'r_pendek', kep = look.kepala || 't_none', aks = look.aksesori || 'a_none', mim = look.mimik || 'm_ramah', em = o.em, t = o.t || 0, S = Math.sin;
    let sw = S(walk) * 4, bob = walk ? Math.abs(S(walk)) * 1.6 : 0, la = 0, ra = 0; const sit = o.sit || em === 'e_duduk';
    if (em === 'e_lompat') bob = Math.abs(S(t * 7)) * 16; if (em === 'e_joget') { bob = Math.abs(S(t * 9)) * 4; la = 7 + S(t * 9) * 7; ra = 7 - S(t * 9) * 7; sw = S(t * 9) * 3; } if (em === 'e_lambai') ra = 14 + S(t * 14) * 3; if (em === 'e_tepuk') la = ra = 6; if (em === 'e_kaget') { la = ra = 13; bob = 3; } if (em === 'e_silat') { la = 9; ra = S(t * 6) > 0 ? 5 : 12; sw = 5; } if (em === 'e_putar') face *= Math.cos(t * 8) > 0 ? 1 : -1;
    blob(c, 0, 0, 10, 4.5, 'rgba(30,20,60,.25)'); c.save(); if (em === 'e_permisi') c.transform(1, 0, 0.18 * face, 1, 0, 0); c.scale(face, 1); c.lineCap = 'round'; if (sit) c.translate(0, 6);
    if (aks === 'a_sayap') { c.fillStyle = '#fff'; c.strokeStyle = '#c9b8e0'; c.lineWidth = 1; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * 4, -19 - bob); c.quadraticCurveTo(k * 24, -36 - bob, k * 21, -18 - bob); c.quadraticCurveTo(k * 14, -8 - bob, k * 4, -14 - bob); c.fill(); c.stroke(); } }
    const leg = (x, d) => { const fy = -2 - (d > 0 ? 1.5 : 0) - (sit ? 6 : 0), fx = sit ? x + 6 : x + d; c.lineWidth = 4.6; c.strokeStyle = cel === 'c_pendek' || cel === 'c_rok' ? sk : pn; c.beginPath(); c.moveTo(x, -11); c.lineTo(fx, fy); c.stroke(); if (cel === 'c_pendek') { c.strokeStyle = pn; c.lineWidth = 5.4; c.beginPath(); c.moveTo(x, -11); c.lineTo(x + (fx - x) * 0.4, -8); c.stroke(); } const sh = look.sepatu; if (sh !== 's_nyeker') { c.fillStyle = sh === 's_sneaker' ? '#fff' : sh === 's_bot' ? '#4a3426' : '#d9125f'; c.beginPath(); c.ellipse(fx + 1, fy + 1.4, 3.8, sh === 's_sandal' || !sh ? 1.4 : 2.4, 0, 0, 7); c.fill(); if (sh === 's_bot') c.fillRect(fx - 2.6, fy - 4, 5.2, 5); } };
    leg(-3, sw); leg(3, -sw); c.translate(0, -bob); if (cel === 'c_sarung' || cel === 'c_rok') { c.fillStyle = pn; c.beginPath(); c.moveTo(-6.5, -13); c.lineTo(6.5, -13); c.lineTo(cel === 'c_rok' ? 9 : 7.5, cel === 'c_rok' ? -6 : -3); c.lineTo(cel === 'c_rok' ? -9 : -7.5, cel === 'c_rok' ? -6 : -3); c.fill(); if (cel === 'c_sarung') { c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1; for (const x of [-3, 1, 5]) { c.beginPath(); c.moveTo(x, -12.5); c.lineTo(x, -3.5); c.stroke(); } } }
    const slv = ['b_kemeja', 'b_jaket', 'b_kebaya', 'b_musim', 'b_batik'].includes(baju) ? s : sk, arm = (k, lift) => { c.strokeStyle = slv; c.lineWidth = 3.8; const x = k * 7, hx = k * (8.5 + (lift ? 2 : 0)) + (em === 'e_tepuk' ? -k * 8 + S(t * 16) * k * 2 : 0) - (k < 0 ? sw * 0.6 : -sw * 0.6), hy = -12 - lift * 1.6; c.beginPath(); c.moveTo(x, -20); c.lineTo(hx, hy); c.stroke(); if (slv !== sk) blob(c, hx, hy, 2, 2, sk); };
    if (aks === 'a_ransel') { c.fillStyle = '#ff7a1a'; c.beginPath(); c.roundRect(back ? -7 : -11, -24, back ? 14 : 8, 14, 3); c.fill(); }
    arm(-1, la); c.fillStyle = s; c.beginPath(); c.roundRect(-7.5, -24, 15, 15, 5); c.fill(); c.save(); c.beginPath(); c.roundRect(-7.5, -24, 15, 15, 5); c.clip();
    const acc = dz ? dz.b : shade(s, 0.62), W = '#fff'; const stripeH = (k, h) => { c.fillStyle = k; for (let y = -23; y < -9; y += h * 2) c.fillRect(-8, y, 16, h); };
    if (dz) { c.fillStyle = c.strokeStyle = acc; c.lineWidth = 2; if (dz.p === 1) stripeH(acc, 2.5); else if (dz.p === 2) for (let x = -6; x < 8; x += 5) c.fillRect(x, -24, 2.4, 16); else if (dz.p === 3) for (let i = 0; i < 9; i++) blob(c, -5 + (i % 3) * 5, -21 + Math.floor(i / 3) * 4.6, 1.4, 1.4, acc); else if (dz.p === 4) { c.beginPath(); c.moveTo(-8, -10); c.lineTo(8, -24); c.lineTo(8, -8); c.fill(); } else if (dz.p === 5) { c.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? 2 : 4.8, a = (i / 10) * 6.28 - 1.57; c.lineTo(Math.cos(a) * q, -16 + S(a) * q); } c.fill(); } }
    else if (baju === 'b_belang') stripeH(W, 2.4); else if (baju === 'b_batik') { for (let i = 0; i < 12; i++) blob(c, -6 + (i % 4) * 4, -22 + Math.floor(i / 4) * 4.6, 1.7, 1, i % 2 ? '#ffd21f' : acc); } else if (baju === 'b_kemeja') { c.fillStyle = W; c.beginPath(); c.moveTo(-4, -24); c.lineTo(0, -19); c.lineTo(4, -24); c.fill(); c.fillRect(-0.5, -19, 1, 11); } else if (baju === 'b_jaket') { c.fillStyle = W; c.fillRect(-2, -24, 4, 16); c.fillStyle = acc; c.fillRect(-7.5, -11, 15, 3); } else if (baju === 'b_kebaya') { c.fillStyle = '#ffe9c9'; c.beginPath(); c.moveTo(-3, -24); c.lineTo(0, -16); c.lineTo(3, -24); c.fill(); for (let y = -20; y < -9; y += 3) { blob(c, -5, y, 1, 1, W); blob(c, 5, y, 1, 1, W); } } else if (baju === 'b_jersey') { c.fillStyle = W; c.fillRect(-7.5, -24, 3, 16); c.fillRect(4.5, -24, 3, 16); c.font = '800 8px sans-serif'; c.textAlign = 'center'; c.save(); c.scale(face, 1); c.fillText('7', 0, -13); c.restore(); } else if (baju === 'b_overall') { c.fillStyle = '#2b4f8f'; c.fillRect(-5, -19, 10, 11); c.fillRect(-5, -24, 2, 6); c.fillRect(3, -24, 2, 6); } else if (baju === 'b_musim') { c.fillStyle = W; for (let x = -7; x < 8; x += 3) { c.beginPath(); c.moveTo(x, -15); c.lineTo(x + 1.5, -19); c.lineTo(x + 3, -15); c.fill(); } c.fillRect(-8, -13, 16, 1.5); }
    c.fillStyle = 'rgba(0,0,0,.13)'; c.fillRect(-7.5, -11.5, 15, 2.6); c.restore(); arm(1, ra);
    if (aks === 'a_syal') { c.fillStyle = '#e23b30'; c.beginPath(); c.roundRect(-7, -26, 14, 4.5, 2); c.fill(); c.fillRect(2, -23, 4, 9); }
    const scarf = kep === 't_kerudung', sc = shade(s, 0.8), hc = HAIRC(look); if (scarf) { c.fillStyle = sc; c.beginPath(); c.ellipse(0, -29, 11.5, 13, 0, 0, 7); c.fill(); }
    if (!scarf && ram === 'r_panjang') { c.fillStyle = hc; c.beginPath(); c.roundRect(-9.6, -36, 19, 20, 7); c.fill(); } if (!scarf && ram === 'r_kuncir') blob(c, -10, -31, 4, 6, hc); if (!scarf && ram === 'r_kribo') blob(c, 0, -36, 14, 12.5, hc);
    blob(c, 0, -32, 9, 9, sk);
    if (!scarf && ram !== 'r_botak') { c.fillStyle = hc; c.beginPath(); if (back) c.arc(0, -33, 9.4, 0, 7); else if (ram === 'r_cepak') { c.arc(0, -33, 9.2, Math.PI * 1.08, -0.08 * Math.PI); c.quadraticCurveTo(0, -38, -9, -35); } else { c.arc(0, -33, 9.4, Math.PI, 0); c.quadraticCurveTo(4, -37, -3, -35.5); c.quadraticCurveTo(-8, -35, -9.4, -31); } c.fill(); }
    if (!back) {
      const e = (x, f) => { c.strokeStyle = INK; c.lineWidth = 1.3; f(x); }, dot = x => blob(c, x, -31, 1.3, 1.7, INK), arc = (x, y, r, a, b) => { c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); }; c.strokeStyle = INK; c.lineWidth = 1.2; const sad = em === 'e_sedih', oh = em === 'e_kaget';
      if (oh) { blob(c, 1, -31, 1.9, 2.2, INK); blob(c, 6, -31, 1.9, 2.2, INK); blob(c, 3.5, -27.2, 1.5, 2, '#7a1f2a'); } else if (sad) { dot(1); dot(6); arc(3.5, -25.6, 2, 3.5, 5.9); blob(c, 7, -27.5, 1.2, 1.8, '#5cc4f0'); }
      else { if (mim === 'm_senang' || mim === 'm_merem') { e(1, x => arc(x, -30.5, 1.7, mim === 'm_merem' ? 0.2 : 3.4, mim === 'm_merem' ? 2.9 : 6)); e(6, x => arc(x, -30.5, 1.7, mim === 'm_merem' ? 0.2 : 3.4, mim === 'm_merem' ? 2.9 : 6)); } else { dot(1); dot(6); } if (mim === 'm_garang') { c.beginPath(); c.moveTo(-1, -35); c.lineTo(2.4, -33.4); c.moveTo(8, -35); c.lineTo(4.8, -33.4); c.stroke(); } if (mim === 'm_datar' || mim === 'm_garang') { c.beginPath(); c.moveTo(2, -27.4); c.lineTo(5.4, -27.4); c.stroke(); } else if (mim === 'm_senang') { c.fillStyle = '#7a1f2a'; c.beginPath(); c.arc(3.5, -28.6, 2.6, 0, Math.PI); c.fill(); } else arc(3.5, -28.6, 2, 0.2, 2.9); if (mim === 'm_melet') { blob(c, 4, -26, 1.5, 2, '#ff6b8f'); } }
      blob(c, -1.5, -28.5, mim === 'm_malu' ? 2.6 : 1.7, mim === 'm_malu' ? 1.7 : 1.1, `rgba(255,90,90,${mim === 'm_malu' ? 0.7 : 0.35})`); if (mim === 'm_malu') blob(c, 7.6, -28.5, 1.6, 1.6, 'rgba(255,90,90,.6)');
      if (aks === 'a_kacamata' || aks === 'a_hitam') { c.strokeStyle = INK; c.fillStyle = aks === 'a_hitam' ? INK : 'rgba(255,255,255,.35)'; c.lineWidth = 1.1; for (const x of [0.8, 6.2]) { c.beginPath(); c.arc(x, -31, 2.7, 0, 7); c.fill(); c.stroke(); } } if (aks === 'a_masker') { c.fillStyle = '#d9f2fb'; c.beginPath(); c.roundRect(-3, -29.8, 11.5, 6, 2.5); c.fill(); }
    } else if (scarf) blob(c, 0, -32, 10, 10, sc);
    const dome = (k, r) => { c.fillStyle = k; c.beginPath(); c.arc(0, -36, r, Math.PI, 0); c.fill(); };
    if (kep === 't_peci') { c.fillStyle = '#17131f'; c.beginPath(); c.moveTo(-9, -36); c.lineTo(-7.6, -45); c.lineTo(7.6, -45); c.lineTo(9, -36); c.closePath(); c.fill(); }
    if (kep === 't_caping') { c.fillStyle = '#e8bd68'; c.beginPath(); c.moveTo(-16, -35); c.quadraticCurveTo(0, -31, 16, -35); c.lineTo(0, -50); c.closePath(); c.fill(); c.strokeStyle = '#b98a3c'; c.lineWidth = 1; for (const x of [-9, 0, 9]) { c.beginPath(); c.moveTo(0, -50); c.lineTo(x, -33.6); c.stroke(); } }
    if (kep === 't_topi') { dome(shade(s, 0.75), 9.6); if (!back) { c.beginPath(); c.roundRect(2, -38, 13, 3.4, 2); c.fill(); } } if (kep === 't_helm') { dome('#e23b30', 11); c.fillRect(-11, -36.5, 22, 4); c.fillStyle = '#fff'; c.fillRect(-1.5, -47, 3, 11); }
    if (kep === 't_blangkon') { dome('#6a3f24', 9.8); c.fillRect(-9.8, -37, 19.6, 3); c.fillStyle = '#e8bd68'; for (let x = -7; x < 8; x += 3.4) c.fillRect(x, -39, 1.4, 3); blob(c, -9, -36, 3.4, 3, '#6a3f24'); } if (kep === 't_bunga') for (let i = 0; i < 7; i++) blob(c, -8.4 + i * 2.8, -38 - S((i / 6) * 3.14) * 3, 2.3, 2.3, ['#ff5b8d', '#ffd21f', '#fff'][i % 3]); if (kep === 't_kupluk') { dome('#1f8fd6', 9.8); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-10.4, -38, 20.8, 4.4, 2); c.fill(); blob(c, 0, -47, 3.4, 3.4, '#fff'); }
    c.restore();
  }
  const PETC = { kucing: '#f2a65a', anjing: '#b9794a', ayam: '#ffffff', kelinci: '#d9d3e6', bebek: '#ffd84a', kambing: '#efe6d8' };
  function pet(c, k, walk, face, gear) {
    const f = PETC[k], d = shade(f, 0.8), b = walk ? Math.abs(Math.sin(walk)) * 2 : 0, w = Math.sin(walk || 0) * 2; blob(c, 0, 0, 8, 3.2, 'rgba(30,20,60,.22)'); c.save(); c.scale(face, 1); c.lineCap = 'round'; const bird = k === 'ayam' || k === 'bebek', hx = k === 'kambing' ? 9 : 7, hy = (k === 'kambing' ? -17 : bird ? -14 : -12) - b;
    c.strokeStyle = bird ? '#ff8a2a' : d; c.lineWidth = bird ? 1.6 : 2.6; for (const [x, s] of bird ? [[-1.5, w], [2, -w]] : [[-5, w], [-3, -w], [3, w], [5, -w]]) { c.beginPath(); c.moveTo(x, -5); c.lineTo(x + s, -0.5); c.stroke(); }
    if (!bird) { c.strokeStyle = f; c.lineWidth = k === 'kelinci' ? 5 : 2.6; c.beginPath(); c.moveTo(-7, -8 - b); c.quadraticCurveTo(-12, -10 - b, k === 'kelinci' ? -8.5 : -11, (k === 'kelinci' ? -9 : -17) - b); c.stroke(); } else { c.fillStyle = d; c.beginPath(); c.moveTo(-5, -8 - b); c.lineTo(-12, -14 - b); c.lineTo(-4, -12 - b); c.fill(); }
    blob(c, 0, -7.5 - b, bird ? 6.5 : k === 'kambing' ? 9 : 8, bird ? 5.4 : k === 'kambing' ? 6 : 4.8, f); if (bird) blob(c, -1.5, -7.5 - b, 3.6, 2.6, d); blob(c, hx, hy, bird ? 3.8 : 5, bird ? 3.8 : 4.6, f);
    c.fillStyle = d; if (k === 'kucing') { for (const x of [-3, 2]) { c.beginPath(); c.moveTo(hx + x - 1.6, hy - 3); c.lineTo(hx + x, hy - 8.4); c.lineTo(hx + x + 2.4, hy - 3); c.fill(); } } if (k === 'anjing') blob(c, hx - 3.5, hy + 0.5, 2, 4, d); if (k === 'kelinci') for (const x of [-2, 1.6]) blob(c, hx + x, hy - 8, 1.7, 5.6, x < 0 ? d : f); if (k === 'kambing') { c.strokeStyle = '#8a7a66'; c.lineWidth = 2; c.beginPath(); c.moveTo(hx - 1, hy - 4); c.quadraticCurveTo(hx - 3, hy - 10, hx - 7, hy - 9); c.stroke(); c.fillStyle = '#fff'; c.fillRect(hx + 1, hy + 3, 2, 5); } if (k === 'ayam') { blob(c, hx, hy - 4, 2, 2, '#e23b30'); blob(c, hx - 2, hy - 3.6, 1.6, 1.6, '#e23b30'); }
    if (bird) { c.fillStyle = '#ff8a2a'; c.beginPath(); c.moveTo(hx + 3, hy - 1); c.lineTo(hx + 8, hy + 0.6); c.lineTo(hx + 3, hy + 1.8); c.fill(); } blob(c, hx + 1.6, hy - 0.6, 1, 1.2, INK); if (!bird) blob(c, hx + 4.4, hy + 0.8, 1, 0.8, '#7a3b3b');
    if (gear === 'pita') { c.fillStyle = '#e5176e'; c.beginPath(); c.moveTo(hx - 2, hy - 5); c.lineTo(hx - 7, hy - 8); c.lineTo(hx - 7, hy - 2); c.fill(); c.beginPath(); c.moveTo(hx - 2, hy - 5); c.lineTo(hx + 3, hy - 8); c.lineTo(hx + 3, hy - 3); c.fill(); } if (gear === 'syal') { c.fillStyle = '#1f8fd6'; c.fillRect(hx - 6, hy + 3, 8, 3); c.fillRect(hx - 5, hy + 5, 2.6, 5); } if (gear === 'topi') { c.fillStyle = '#ffb400'; c.beginPath(); c.moveTo(hx - 4, hy - 4); c.lineTo(hx, hy - 12); c.lineTo(hx + 4, hy - 4); c.fill(); blob(c, hx, hy - 12, 1.8, 1.8, '#fff'); } if (gear === 'lonceng') { blob(c, hx - 2, hy + 5, 2.2, 2.2, '#ffd21f'); blob(c, hx - 2, hy + 6, 0.8, 0.8, INK); }
    c.restore();
  }
  // Kendaraan dilihat dari samping, jadi cukup dibalik kiri dan kanan
  function ride(c, k, face, col, t) {
    c.save(); c.scale(face, 1); const wheel = (x, r) => { blob(c, x, -r, r, r, '#23232b'); blob(c, x, -r, r * 0.45, r * 0.45, '#c9ced8'); c.strokeStyle = '#8b93a5'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x + Math.cos(t) * r * 0.7, -r + Math.sin(t) * r * 0.7); c.lineTo(x - Math.cos(t) * r * 0.7, -r - Math.sin(t) * r * 0.7); c.stroke(); };
    if (k === 'motor') { blob(c, 0, 0, 21, 6, 'rgba(30,20,60,.22)'); wheel(-13, 6.5); wheel(14, 6.5); c.fillStyle = col; c.beginPath(); c.moveTo(-17, -15); c.lineTo(3, -15); c.lineTo(5, -9); c.lineTo(10, -9); c.lineTo(11, -21); c.lineTo(15, -21); c.lineTo(17, -9); c.lineTo(8, -4); c.lineTo(-8, -4); c.lineTo(-10, -11); c.lineTo(-17, -12); c.fill(); c.fillStyle = '#2a1e3f'; c.beginPath(); c.roundRect(-16, -18, 19, 4, 2); c.fill(); c.strokeStyle = '#2a1e3f'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(13, -21); c.lineTo(8, -26); c.stroke(); blob(c, 16, -19, 2.4, 2.4, '#fff3b0'); }
    else { blob(c, 0, 1, 36, 9, 'rgba(30,20,60,.22)'); c.fillStyle = col; c.beginPath(); c.roundRect(-34, -22, 68, 17, 6); c.fill(); c.beginPath(); c.moveTo(-24, -21); c.lineTo(-17, -38); c.lineTo(11, -38); c.lineTo(21, -21); c.fill(); c.fillStyle = '#bfe6f2'; c.beginPath(); c.moveTo(-19, -22); c.lineTo(-14, -34); c.lineTo(-3, -34); c.lineTo(-3, -22); c.fill(); c.beginPath(); c.moveTo(0, -22); c.lineTo(0, -34); c.lineTo(9, -34); c.lineTo(16, -22); c.fill(); blob(c, 31, -16, 3, 3, '#fff3b0'); c.fillStyle = '#e23b30'; c.fillRect(-34, -18, 3, 5); wheel(-20, 7); wheel(20, 7); }
    c.restore();
  }
  globalThis.Gambar = { iso, TW, TH, sprite, ground, nightGround, stallSprite, trees, treeSprite, person, pet, ride, blob, box, INK, FLAT, shade };
})();
