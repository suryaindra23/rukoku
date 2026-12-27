import { CAT, type KodeCat, type Tempat } from '@/lib/aturan';
import { BANGUNAN, BENDA, iso, kedalaman, kedalamanBangunan, L, lantai, POHON, PX, PY, T, type Bangunan, type Benda } from './peta';

type C = CanvasRenderingContext2D;
export type Tampilan = { nama: string; cat: KodeCat; level: Record<Tempat, number> };

const gelap = (hex: string, f: number) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f))).toString(16).padStart(2, '0')).join('');
function poli(c: C, warna: string, ...t: { x: number; y: number }[]) {
  c.fillStyle = warna; c.beginPath(); t.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath(); c.fill();
}
/** Angka tetap per posisi, supaya gambar sama setiap kali dibuat. */
const acak = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); };

export function gambarTanah(c: C) {
  const warna = { jalan: '#6F7B80', trotoar: '#C9CFC8', rumput: '#93B878' };
  for (let y = 0; y < T; y++) for (let x = 0; x < L; x++) {
    const j = lantai(x, y);
    const f = 0.97 + acak(x, y) * 0.06;
    const p = [iso(x, y), iso(x + 1, y), iso(x + 1, y + 1), iso(x, y + 1)];
    poli(c, gelap(warna[j], f), ...p);
    c.strokeStyle = gelap(warna[j], f); c.lineWidth = 0.7; c.stroke();
    if (j === 'trotoar') {
      c.strokeStyle = '#AEB6B0'; c.lineWidth = 0.6; c.beginPath();
      const a = iso(x + 0.5, y), b = iso(x + 0.5, y + 1), d = iso(x, y + 0.5), e = iso(x + 1, y + 0.5);
      c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.moveTo(d.x, d.y); c.lineTo(e.x, e.y); c.stroke();
    }
    if (j === 'rumput' && acak(y, x) > 0.55) {
      const q = iso(x + 0.2 + acak(x, y) * 0.6, y + 0.3); c.fillStyle = '#7FA566'; c.fillRect(q.x, q.y, 2, 3); c.fillRect(q.x + 3, q.y + 1, 2, 2);
    }
    const garis = (y === 11 || y === 19) && x !== 13 && x !== 14 && x % 2 === 0;
    if (garis) poli(c, '#E4E6DC', iso(x + 0.2, y + 0.96), iso(x + 0.85, y + 0.96), iso(x + 0.85, y + 1.04), iso(x + 0.2, y + 1.04));
    if ((x === 12 || x === 15) && (y === 11 || y === 12)) for (let i = 0; i < 3; i++)
      poli(c, '#E4E6DC', iso(x + 0.15, y + 0.1 + i * 0.33), iso(x + 0.85, y + 0.1 + i * 0.33), iso(x + 0.85, y + 0.26 + i * 0.33), iso(x + 0.15, y + 0.26 + i * 0.33));
  }
  // Bayangan pagi jatuh ke arah kanan bawah layar.
  for (const b of BANGUNAN) poli(c, 'rgba(38,62,66,.2)', iso(b.x + b.w, b.y), iso(b.x + b.w + 1, b.y + 0.5), iso(b.x + b.w + 1, b.y + b.h + 0.5), iso(b.x + 0.6, b.y + b.h + 0.5), iso(b.x, b.y + b.h), iso(b.x + b.w, b.y + b.h));
}

export const MARGIN = 26;
export const RUANG_ATAS = 215;
export const ukuran = (b: Bangunan) => ({ lebar: (b.w + b.h) * PX + MARGIN * 2, tinggi: (b.w + b.h) * PY + RUANG_ATAS + MARGIN, ox: b.h * PX + MARGIN, oy: RUANG_ATAS });

function alat(c: C, w: number, h: number) {
  const depan = (u: number, v: number) => iso(u, h, v);
  const samping = (u: number, v: number) => iso(w, h - u, v);
  const kotak = (s: typeof depan, warna: string, u: number, v: number, lu: number, tv: number) => poli(c, warna, s(u, v), s(u + lu, v), s(u + lu, v + tv), s(u, v + tv));
  return {
    depan, samping, kotak,
    balok(warna: string, atap: string, z0: number, z1: number, m = 0) {
      poli(c, warna, iso(-m, h + m, z0), iso(w + m, h + m, z0), iso(w + m, h + m, z1), iso(-m, h + m, z1));
      poli(c, gelap(warna, 0.8), iso(w + m, h + m, z0), iso(w + m, -m, z0), iso(w + m, -m, z1), iso(w + m, h + m, z1));
      poli(c, atap, iso(-m, -m, z1), iso(w + m, -m, z1), iso(w + m, h + m, z1), iso(-m, h + m, z1));
    },
    pintuGulung(u: number, lu: number, tv: number, warna = '#8FA3AB', buka = 0) {
      kotak(depan, '#2B3D44', u, 0, lu, tv);
      const bawah = tv * buka;
      kotak(depan, warna, u, bawah, lu, tv - bawah);
      for (let v = bawah; v < tv; v += 4) kotak(depan, gelap(warna, 0.84), u, v, lu, 1.1);
    },
    jendela(s: typeof depan, u: number, v: number, lu: number, tv: number) {
      kotak(s, '#F2F4EF', u - 0.05, v - 1.5, lu + 0.1, tv + 3); kotak(s, '#4C7F92', u, v, lu, tv);
      poli(c, '#8DBBC8', s(u, v + tv), s(u + lu * 0.6, v + tv), s(u + lu * 0.2, v), s(u, v));
    },
    tenda(u: number, lu: number, v: number, a: string, b: string, maju = 0.6) {
      const n = Math.max(3, Math.round(lu * 3));
      for (let i = 0; i < n; i++) {
        const x0 = u + (lu * i) / n, x1 = u + (lu * (i + 1)) / n, wr = i % 2 ? b : a;
        poli(c, wr, iso(x0, h, v), iso(x1, h, v), iso(x1, h + maju, v - 11), iso(x0, h + maju, v - 11));
        poli(c, gelap(wr, 0.86), iso(x0, h + maju, v - 11), iso(x1, h + maju, v - 11), iso(x1, h + maju, v - 16), iso(x0, h + maju, v - 16));
      }
      poli(c, gelap(a, 0.7), iso(u + lu, h, v), iso(u + lu, h + maju, v - 11), iso(u + lu, h, v - 9));
    },
    papan(teks: string, u: number, v: number, lu: number, tv: number, dasar: string, huruf: string) {
      kotak(depan, gelap(dasar, 0.6), u - 0.04, v - 1.5, lu + 0.08, tv + 3); kotak(depan, dasar, u, v, lu, tv);
      const o = depan(u + lu / 2, v + tv / 2);
      c.save(); c.transform(1, 0.5, 0, 1, o.x, o.y);
      c.fillStyle = huruf; c.textAlign = 'center'; c.textBaseline = 'middle';
      const font = (n: number) => `700 ${n}px "Passion One", "Arial Narrow", sans-serif`;
      let n = tv * 0.98; c.font = font(n);
      const muat = lu * PX - 5;
      if (c.measureText(teks).width > muat) { n = Math.max(6, (n * muat) / c.measureText(teks).width); c.font = font(n); }
      while (teks.length > 2 && c.measureText(teks).width > muat) teks = teks.slice(0, -2).trimEnd() + '.';
      c.fillText(teks, 0, 0.5); c.restore();
    },
    kardus(x: number, y: number, z = 0, s = 0.42, warna = '#C39A62') {
      const t = s * 30;
      poli(c, warna, iso(x, y + s, z), iso(x + s, y + s, z), iso(x + s, y + s, z + t), iso(x, y + s, z + t));
      poli(c, gelap(warna, 0.78), iso(x + s, y + s, z), iso(x + s, y, z), iso(x + s, y, z + t), iso(x + s, y + s, z + t));
      poli(c, gelap(warna, 1.14), iso(x, y, z + t), iso(x + s, y, z + t), iso(x + s, y + s, z + t), iso(x, y + s, z + t));
    },
    toren(x: number, y: number, z: number) {
      const p = iso(x, y, z); c.fillStyle = '#5C666A'; c.fillRect(p.x - 9, p.y - 6, 18, 6);
      c.fillStyle = '#D9742B'; c.fillRect(p.x - 10, p.y - 28, 20, 22); c.fillStyle = '#B95D1E'; c.fillRect(p.x + 3, p.y - 28, 7, 22);
      c.beginPath(); c.ellipse(p.x, p.y - 28, 10, 5, 0, 0, 7); c.fillStyle = '#EC9048'; c.fill();
      c.fillStyle = '#A9511A'; for (const d of [12, 19]) c.fillRect(p.x - 10, p.y - d, 20, 1.2);
    },
  };
}

/** Titik nol kanvas harus berada di sudut belakang bangunan. */
export function gambarBangunan(c: C, b: Bangunan, t: Tampilan) {
  const { w, h } = b, a = alat(c, w, h);
  const lv = b.jenis === 'toko' || b.jenis === 'gudang' || b.jenis === 'bank' ? t.level[b.jenis] : 1;
  const P = '#0B5C74', K = '#FFC629';
  if (b.jenis === 'toko') {
    const dinding = CAT[t.cat].warna;
    if (lv === 1) {
      a.balok('#A8794C', '#8E9A9C', 0, 36);
      for (let u = 0.25; u < w; u += 0.3) a.kotak(a.depan, '#946840', u, 0, 0.03, 36);
      a.kotak(a.depan, '#3B2D20', 0.35, 12, w - 0.7, 17); a.kotak(a.depan, dinding, 0.35, 2, w - 0.7, 10);
      a.tenda(0.1, w - 0.2, 38, '#2F7FA8', '#F1F3EE', 0.8);
      a.papan(t.nama, 0.5, 39, w - 1, 12, P, K);
      return;
    }
    const lantaiN = Math.max(1, lv - 2), z = lv === 2 ? 46 : 50 * lantaiN + 10;
    a.balok(dinding, '#B4BDBB', 0, z);
    a.kotak(a.depan, gelap(dinding, 0.72), 0, 0, w, 5); a.kotak(a.samping, gelap(dinding, 0.6), 0, 0, h, 5);
    a.pintuGulung(0.25, lv === 2 ? 1.5 : 2.5, 28, '#7FA0AC', 0.72);
    a.kotak(a.depan, '#D8A24A', 0.4, 0, 0.7, 9); a.kotak(a.depan, '#B9503B', 1.15, 0, 0.45, 12);
    if (lv === 2) a.jendela(a.depan, 2.05, 12, 0.6, 14);
    a.tenda(0.1, w - 0.2, 35, '#C8452F', '#F4F1E6');
    if (lv === 2) a.papan(t.nama, 0.4, 47, w - 0.8, 13, P, K);
    else a.papan(t.nama, 0.12, 38, w - 0.24, 19, P, K);
    for (let l = 1; l < lantaiN; l++) {
      const v = 50 * l + 16;
      for (const u of [0.25, 1.15, 2.05]) a.jendela(a.depan, u, v, 0.65, 24);
      a.kotak(a.depan, gelap(dinding, 0.72), 0, v - 7, w, 3);
      a.kotak(a.samping, '#DDE2DF', 0.5, v + 2, 0.6, 12); a.kotak(a.samping, '#8A979B', 0.6, v + 4, 0.36, 8);
      a.jendela(a.samping, 1.6, v, 0.8, 20);
    }
    if (lv >= 3) { a.balok(gelap(dinding, 0.9), '#9FA9A8', z, z + 6, 0.05); a.toren(0.9, 0.9, z + 6); }
    if (lv === 5) { const p = iso(2.4, 0.8, z + 6); c.fillStyle = '#6A777B'; c.fillRect(p.x, p.y - 34, 2, 34); poli(c, K, { x: p.x + 2, y: p.y - 34 }, { x: p.x + 22, y: p.y - 28 }, { x: p.x + 2, y: p.y - 21 }); }
    return;
  }
  if (b.jenis === 'gudang') {
    const z = 34 + lv * 8, n = lv < 3 ? 1 : lv < 5 ? 2 : 3;
    a.balok('#A9BBBF', '#7C9095', 0, z);
    for (let u = 0.12; u < w; u += 0.16) a.kotak(a.depan, '#98ACB1', u, 0, 0.05, z);
    for (let u = 0.12; u < h; u += 0.16) a.kotak(a.samping, '#7B8E93', u, 0, 0.05, z);
    // Atap pelana seng.
    const m = 0.15, puncak = z + 27;
    poli(c, '#8FA2A6', iso(-m, -m, z), iso(w + m, -m, z), iso(w + m, h / 2, puncak), iso(-m, h / 2, puncak));
    poli(c, '#B5563F', iso(-m, h + m, z - 2), iso(w + m, h + m, z - 2), iso(w + m, h / 2, puncak), iso(-m, h / 2, puncak));
    poli(c, '#8A9DA2', iso(w, h, z), iso(w, 0, z), iso(w, h / 2, puncak - 2));
    c.strokeStyle = '#99442F'; c.lineWidth = 1; c.beginPath();
    for (let u = 0; u < w; u += 0.25) { const p = iso(u, h + m, z - 2), q = iso(u, h / 2, puncak); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); } c.stroke();
    const lb = (w - 0.4) / n;
    for (let i = 0; i < n; i++) a.pintuGulung(0.3 + i * lb, lb - 0.25, 26, '#5E7F8A', i === 0 ? 0.6 : 0);
    a.papan('GUDANG', 0.9, 28, 2.2, 11, '#F1F3EE', '#A3391F');
    [[3.2, 3.1], [3.6, 3.1], [3.2, 3.5], [0.1, 3.15]].slice(0, lv).forEach(([x, y]) => a.kardus(x, y));
    if (lv > 3) a.kardus(3.4, 3.2, 12.6, 0.42, '#B0854F');
    return;
  }
  if (b.jenis === 'bank') {
    const z = 44 + (lv - 1) * 13;
    a.balok('#DCE3DD', '#A7B3B0', 0, z); a.kotak(a.depan, '#7F8F91', 0, 0, w, 6); a.kotak(a.samping, '#697879', 0, 0, h, 6);
    for (let v = 40; v + 14 < z; v += 18) for (const u of [0.3, 0.95, 1.6, 2.25]) a.jendela(a.depan, u, v + 14, 0.42, 9);
    a.kotak(a.depan, '#2F5866', 1, 0, 1, 27); a.kotak(a.depan, '#87B7C4', 1.05, 2, 0.42, 24); a.kotak(a.depan, '#87B7C4', 1.53, 2, 0.42, 24);
    a.jendela(a.depan, 0.25, 10, 0.5, 15); a.jendela(a.depan, 2.25, 10, 0.5, 15); a.jendela(a.samping, 0.6, 12, 1.8, 14);
    for (const u of [0.86, 2.02]) a.kotak(a.depan, '#F6F7F2', u, 0, 0.12, 34);
    a.balok('#F1F3EE', '#C2CCC8', z, z + 5, 0.08); a.papan('BANK', 0.55, 34, 1.9, 13, '#17693F', '#FFFFFF');
    if (lv >= 4) a.toren(0.8, 0.9, z + 5);
    return;
  }
  if (b.jenis === 'balai') {
    a.balok('#F0EBDD', '#C8CDC5', 0, 34); a.kotak(a.depan, '#B9503B', 0, 0, w, 6); a.kotak(a.samping, '#93402F', 0, 0, h, 6);
    a.kotak(a.depan, '#6E4A2E', 1.6, 0, 0.8, 25); for (const u of [0.4, 1, 2.7, 3.3]) a.jendela(a.depan, u, 11, 0.4, 14);
    // Atap limas susun.
    const m = 0.4, atas = iso(w / 2, h / 2, 78);
    const s = [iso(-m, -m, 32), iso(w + m, -m, 32), iso(w + m, h + m, 32), iso(-m, h + m, 32)];
    poli(c, '#9A4431', s[0], s[1], atas); poli(c, '#A94C36', s[3], s[0], atas); poli(c, '#94402D', s[1], s[2], atas); poli(c, '#C05A41', s[2], s[3], atas);
    a.papan('BALAI USAHA', 0.7, 27, 2.6, 11, P, K);
    return;
  }
  if (b.jenis === 'cat') {
    a.balok('#EADFC4', '#B4BDBB', 0, 48); a.pintuGulung(0.3, 1.5, 28, '#9BAAA5', 0.85);
    Object.values(CAT).forEach((k, i) => { a.kotak(a.depan, k.warna, 0.36 + (i % 3) * 0.45, i < 3 ? 1 : 10, 0.36, 7); });
    a.jendela(a.depan, 2.1, 11, 0.6, 15); a.papan('TUKANG CAT', 0.2, 34, 2.6, 12, '#F1F3EE', '#7A2E78');
    Object.values(CAT).forEach((k, i) => a.kotak(a.samping, k.warna, 0.35 + i * 0.47, 10, 0.42, 26));
    return;
  }
  if (b.jenis === 'pos') {
    a.balok('#E8873A', '#B4BDBB', 0, 44); a.kotak(a.depan, '#F4F1E6', 0, 0, w, 14); a.kotak(a.samping, '#CFCABB', 0, 0, h, 14);
    a.kotak(a.depan, '#2E3F45', 0.35, 0, 0.75, 26); a.kotak(a.depan, '#2E3F45', 1.35, 13, 1.35, 14); a.kotak(a.depan, '#F4F1E6', 1.3, 10, 1.45, 3);
    a.papan('POS PAKET', 0.25, 30, 2.5, 12, '#F4F1E6', '#A3391F'); a.kardus(2.3, 3.1); a.kardus(1.8, 3.15, 0, 0.36); a.kardus(2.35, 3.15, 12.6, 0.32);
    return;
  }
  if (b.jenis === 'mitra') { // Ruko dua petak dengan teras berkanopi
    a.balok('#E7C9A6', '#B4BDBB', 0, 58); a.kotak(a.depan, '#A8683F', 0, 0, w, 5); a.kotak(a.samping, '#8C5532', 0, 0, h, 5);
    for (const u of [0.3, 2.3]) { a.kotak(a.depan, '#2F5866', u, 0, 1.4, 26); a.kotak(a.depan, '#87B7C4', u + 0.06, 3, 0.6, 21); a.kotak(a.depan, '#87B7C4', u + 0.74, 3, 0.6, 21); }
    a.tenda(0.1, w - 0.2, 32, '#17693F', '#F4F1E6'); a.papan('PELANGGAN', 0.7, 40, 2.6, 13, '#F1F3EE', '#17693F'); a.jendela(a.samping, 0.8, 16, 1.4, 18);
    return;
  }
  if (b.jenis === 'kantor') { // Kantor dua lantai
    a.balok('#CFDCE0', '#A7B3B0', 0, 78); a.kotak(a.depan, '#5C7681', 0, 0, w, 5); a.kotak(a.samping, '#4A616B', 0, 0, h, 5);
    a.kotak(a.depan, '#2B3D44', 1.55, 0, 0.9, 26); a.kotak(a.depan, '#87B7C4', 1.62, 2, 0.36, 23); a.kotak(a.depan, '#87B7C4', 2.04, 2, 0.36, 23);
    for (const u of [0.35, 2.8]) a.jendela(a.depan, u, 10, 0.8, 15); for (const u of [0.35, 1.2, 2.05, 2.9]) a.jendela(a.depan, u, 52, 0.65, 16); for (const v of [10, 52]) a.jendela(a.samping, 0.7, v, 1.5, 16);
    a.papan('KANTOR TIM', 0.6, 31, 2.8, 13, P, K); a.balok('#B9C8CD', '#8FA0A6', 78, 82, 0.06);
    return;
  }
  const n = b.no ?? 1, dinding = ['#E9D9B8', '#BFD8CE', '#E7C2AE', '#D5DDE0', '#DCE2B6'][n % 5];
  a.balok(dinding, '#999', 0, 30); a.kotak(a.depan, gelap(dinding, 0.7), 0, 0, w, 4);
  a.kotak(a.depan, '#7A5236', 1.2, 0, 0.6, 22); a.jendela(a.depan, 0.3, 9, 0.6, 12); a.jendela(a.depan, 2.1, 9, 0.6, 12); a.jendela(a.samping, 1, 9, 1, 12);
  const m = 0.3, z = 28, p = 58, g = n % 2 ? '#B9573E' : '#9C4A3A';
  poli(c, gelap(g, 0.85), iso(-m, -m, z), iso(w + m, -m, z), iso(w + m, h / 2, p), iso(-m, h / 2, p));
  poli(c, gelap(dinding, 0.8), iso(w, h, 30), iso(w, 0, 30), iso(w, h / 2, p - 3));
  poli(c, g, iso(-m, h + m, z), iso(w + m, h + m, z), iso(w + m, h / 2, p), iso(-m, h / 2, p));
  c.strokeStyle = gelap(g, 0.86); c.lineWidth = 1; c.beginPath();
  for (let i = 1; i < 6; i++) { const f = i / 6, y = h + m - (h / 2 + m) * f, zz = z + (p - z) * f, q = iso(-m, y, zz), r = iso(w + m, y, zz); c.moveTo(q.x, q.y); c.lineTo(r.x, r.y); } c.stroke();
  a.papan(String(n), 1.92, 13, 0.0001 + 0.16 + (n > 9 ? 0.2 : 0.14), 9, '#F4F1E6', '#12262E');
}

/** Titik nol: tengah petak. Kanvas 80x100, nol di (40, 84). */
export function gambarPohon(c: C, n: number) {
  c.fillStyle = 'rgba(38,62,66,.2)'; c.beginPath(); c.ellipse(9, 3, 20, 8, 0, 0, 7); c.fill();
  c.fillStyle = '#7A5B3C'; c.fillRect(-2.5, -28, 5, 29);
  if (n % 3 === 0) { // Pisang
    for (let i = 0; i < 7; i++) { const s = -2.7 + i * 0.38, x = Math.cos(s) * 26, y = Math.sin(s) * 24 - 30; c.fillStyle = i % 2 ? '#5E9A4B' : '#74B057'; c.beginPath(); c.moveTo(-1, -30); c.quadraticCurveTo(x * 0.5 - 5, y - 14, x, y + 6); c.quadraticCurveTo(x * 0.5 + 5, y + 2, 1, -28); c.fill(); }
    return;
  }
  for (const [x, y, r, w] of [[0, -38, 19, '#4F8547'], [-10, -46, 13, '#5F9852'], [8, -52, 14, '#6BA65B'], [-3, -60, 10, '#7DB768']] as const) { c.fillStyle = w; c.beginPath(); c.ellipse(x, y, r, r * 0.82, 0, 0, 7); c.fill(); }
}

export function gambarBenda(c: C, j: Benda['jenis']) {
  c.fillStyle = 'rgba(38,62,66,.2)'; c.beginPath(); c.ellipse(3, 2, j === 'tiang' ? 6 : 19, j === 'tiang' ? 3 : 8, 0, 0, 7); c.fill();
  if (j === 'tiang') { c.fillStyle = '#8B9698'; c.fillRect(-1.5, -76, 3, 77); c.fillRect(-10, -72, 20, 2.5); c.fillRect(-7, -65, 14, 2); return; }
  if (j === 'gerobak') {
    c.fillStyle = '#2E3F45'; for (const x of [-10, 9]) { c.beginPath(); c.arc(x, -2, 5, 0, 7); c.fill(); }
    c.fillStyle = '#2F7FA8'; c.fillRect(-17, -20, 34, 15); c.fillStyle = '#F4F1E6'; c.fillRect(-15, -18, 30, 5);
    c.fillStyle = 'rgba(190,222,226,.85)'; c.fillRect(-14, -36, 19, 16); c.fillStyle = '#C98D4B'; c.fillRect(-11, -27, 13, 4);
    c.fillStyle = '#6A777B'; c.fillRect(-16, -42, 2, 24); c.fillRect(14, -42, 2, 24); c.fillStyle = '#C8452F'; c.fillRect(-20, -46, 40, 6); c.fillStyle = '#F4F1E6'; for (let x = -16; x < 18; x += 10) c.fillRect(x, -46, 5, 6);
    return;
  }
  c.fillStyle = '#23323A'; for (const x of [-10, 10]) { c.beginPath(); c.arc(x, -4, 5.5, 0, 7); c.fill(); } c.fillStyle = '#A9B4B6'; for (const x of [-10, 10]) { c.beginPath(); c.arc(x, -4, 2.3, 0, 7); c.fill(); }
  c.fillStyle = '#B42318'; c.beginPath(); c.moveTo(-13, -11); c.lineTo(2, -9); c.lineTo(8, -19); c.lineTo(11, -10); c.lineTo(5, -5); c.lineTo(-9, -5); c.fill();
  c.fillStyle = '#23323A'; c.fillRect(-13, -15, 14, 4); c.fillRect(5, -23, 7, 2.5);
}

export type Orang = { baju: string; bawah: string; kepala: 'rambut' | 'jilbab' | 'peci' | 'topi'; warna: string };
/** Titik nol di telapak kaki. Kanvas 40x56, nol di (20, 50). Langkah 0 diam, 1 dan 3 melangkah. */
export function gambarOrang(c: C, o: Orang, langkah: number, paket = false) {
  const a = langkah === 1 ? 3 : langkah === 3 ? -3 : 0;
  c.fillStyle = 'rgba(38,62,66,.28)'; c.beginPath(); c.ellipse(1, 1, 9, 4, 0, 0, 7); c.fill();
  c.fillStyle = o.bawah; c.fillRect(-5 + a / 2, -12, 4.5, 11 - Math.abs(a) / 3); c.fillRect(0.5 - a / 2, -12, 4.5, 11);
  c.fillStyle = '#3A2C22'; c.fillRect(-5 + a / 2, -2 - Math.abs(a) / 3, 6, 2.5); c.fillRect(0.5 - a / 2, -2, 6, 2.5);
  c.fillStyle = o.baju; c.beginPath(); c.roundRect(-7, -27, 14, 16, 3); c.fill();
  c.fillStyle = gelap(o.baju, 0.82); c.fillRect(-9, -26 + a / 3, 3.5, 11); c.fillRect(5.5, -26 - a / 3, 3.5, 11);
  c.fillStyle = '#B9805A'; c.fillRect(-9, -16 + a / 3, 3.5, 3); c.fillRect(5.5, -16 - a / 3, 3.5, 3);
  c.beginPath(); c.arc(0, -33, 7, 0, 7); c.fill();
  c.fillStyle = o.warna;
  if (o.kepala === 'jilbab') { c.beginPath(); c.arc(0, -34, 8.2, 0, 7); c.fill(); c.beginPath(); c.moveTo(-8, -33); c.lineTo(8, -33); c.lineTo(9, -22); c.lineTo(-9, -22); c.fill(); c.fillStyle = '#B9805A'; c.beginPath(); c.ellipse(2, -33.5, 4.8, 5.2, 0, 0, 7); c.fill(); }
  else if (o.kepala === 'peci') c.fillRect(-7, -43, 13.5, 7);
  else if (o.kepala === 'topi') { c.beginPath(); c.arc(0, -35, 7.4, Math.PI, 0); c.fill(); c.fillRect(0, -36, 12, 2.4); }
  else { c.beginPath(); c.arc(-0.8, -35, 7.4, Math.PI * 0.85, Math.PI * 1.95); c.fill(); c.fillRect(-8, -36, 4, 6); }
  c.fillStyle = '#23323A'; c.fillRect(1.6, -34, 1.6, 2.2); c.fillRect(5, -34, 1.4, 2.2);
  if (paket) { c.fillStyle = '#C39A62'; c.fillRect(-7, -24, 16, 12); c.fillStyle = '#E4CB9B'; c.fillRect(-0.5, -24, 3, 12); c.strokeStyle = '#8E6A3C'; c.lineWidth = 0.8; c.strokeRect(-7, -24, 16, 12); }
}
export const PEMAIN: Orang = { baju: '#FFC629', bawah: '#23323A', kepala: 'topi', warna: '#0B5C74' };
export const WARGA: Orang[] = [
  { baju: '#F1F3EE', bawah: '#5B4632', kepala: 'peci', warna: '#23232B' }, { baju: '#8A5E8E', bawah: '#4A3A5A', kepala: 'jilbab', warna: '#D9A7B8' },
  { baju: '#4F8547', bawah: '#38454A', kepala: 'rambut', warna: '#2B211C' }, { baju: '#C8653F', bawah: '#2F4A66', kepala: 'jilbab', warna: '#EFE4D0' }, { baju: '#5D88A8', bawah: '#6A5A45', kepala: 'rambut', warna: '#40302A' },
];

/** Potret kota tanpa mesin game, untuk halaman depan. (px, py) menjadi tengah kanvas. */
export function gambarKota(c: C, t: Tampilan, px: number, py: number, skala: number, lebar: number, tinggi: number) {
  c.fillStyle = '#93B878'; c.fillRect(0, 0, lebar, tinggi);
  c.save(); c.translate(lebar / 2, tinggi / 2); c.scale(skala, skala); c.translate(-px, -py);
  gambarTanah(c);
  const di = (x: number, y: number, f: () => void) => { const p = iso(x, y); c.save(); c.translate(p.x, p.y); f(); c.restore(); };
  const semua: [number, () => void][] = [
    ...BANGUNAN.map((b): [number, () => void] => [kedalamanBangunan(b), () => di(b.x, b.y, () => gambarBangunan(c, b, t))]),
    ...POHON.map(([x, y], i): [number, () => void] => [kedalaman(x + 0.5, y + 0.5), () => di(x + 0.5, y + 0.5, () => gambarPohon(c, i))]),
    ...BENDA.map((b): [number, () => void] => [kedalaman(b.x + 0.5, b.y + 0.5), () => di(b.x + 0.5, b.y + 0.5, () => gambarBenda(c, b.jenis))]),
    ...([[7.2, 11.4, 5], [10.6, 10.5, 0], [4.2, 13.4, 1], [15.5, 13.5, 3], [11.4, 12.2, 2], [8.6, 13.6, 4]] as const).map(([x, y, i]): [number, () => void] => [kedalaman(x, y), () => di(x, y, () => gambarOrang(c, i === 5 ? PEMAIN : WARGA[i], i % 2, i === 5))]),
  ];
  semua.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());
  c.restore();
}
