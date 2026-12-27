/** Denah kota. Satu petak = 64x32 px layar. Semua pintu menghadap +y (kiri bawah layar). */
export const L = 30, T = 24, PX = 32, PY = 16;
export const iso = (x: number, y: number, z = 0) => ({ x: (x - y) * PX, y: (x + y) * PY - z });
export const kePetak = (px: number, py: number) => ({ x: (px / PX + py / PY) / 2, y: (py / PY - px / PX) / 2 });

export type IdTempat = 'toko' | 'gudang' | 'bank' | 'balai' | 'cat' | 'pos' | 'mitra' | 'kantor';
export type Bangunan = { id: string; jenis: IdTempat | 'rumah'; x: number; y: number; w: number; h: number; no?: number };

export const TEMPAT: Record<IdTempat, { nama: string; guna: string }> = {
  toko: { nama: 'Toko', guna: 'Kasir dan nota' },
  gudang: { nama: 'Gudang', guna: 'Barang dan stok' },
  bank: { nama: 'Bank', guna: 'Uang, utang, laba' },
  balai: { nama: 'Balai Usaha', guna: 'Ringkasan dan dashboard' },
  mitra: { nama: 'Rumah Pelanggan', guna: 'Pesanan, faktur, keluhan' },
  kantor: { nama: 'Kantor Tim', guna: 'Absen, gaji, proyek' },
  cat: { nama: 'Tukang Cat', guna: 'Ganti warna toko' },
  pos: { nama: 'Pos Paket', guna: 'Antar paket, dapat koin' },
};

const rumah = [[1, 2], [5, 2], [9, 2], [16, 2], [20, 2], [24, 2], [6, 15], [10, 15], [16, 15], [20, 15]];
export const BANGUNAN: Bangunan[] = [
  { id: 'gudang', jenis: 'gudang', x: 1, y: 7, w: 4, h: 3 }, { id: 'toko', jenis: 'toko', x: 6, y: 7, w: 3, h: 3 },
  { id: 'bank', jenis: 'bank', x: 10, y: 7, w: 3, h: 3 }, { id: 'balai', jenis: 'balai', x: 16, y: 7, w: 4, h: 3 },
  { id: 'cat', jenis: 'cat', x: 21, y: 7, w: 3, h: 3 }, { id: 'pos', jenis: 'pos', x: 25, y: 7, w: 3, h: 3 },
  ...rumah.map(([x, y], i): Bangunan => ({ id: `rumah${i + 1}`, jenis: 'rumah', x, y, w: 3, h: 3, no: i + 1 })),
  { id: 'mitra', jenis: 'mitra', x: 1, y: 15, w: 4, h: 3 }, { id: 'kantor', jenis: 'kantor', x: 24, y: 15, w: 4, h: 3 },
];
export const RUMAH = BANGUNAN.filter((b) => b.jenis === 'rumah');
export const pintu = (b: Bangunan) => ({ x: b.x + b.w / 2, y: b.y + b.h + 0.5 });

export const POHON: [number, number][] = [[0, 0], [3, 0], [7, 1], [11, 0], [17, 0], [22, 1], [27, 0], [29, 3], [29, 8], [29, 16], [0, 14], [5, 14], [9, 14], [17, 14], [23, 14], [28, 14], [2, 23], [6, 22], [11, 23], [16, 22], [21, 23], [26, 22], [0, 5], [5, 8], [9, 8], [20, 8], [24, 8]];
export type Benda = { jenis: 'gerobak' | 'motor' | 'tiang'; x: number; y: number };
export const BENDA: Benda[] = [
  { jenis: 'gerobak', x: 12, y: 13 }, { jenis: 'gerobak', x: 18, y: 21 }, { jenis: 'motor', x: 5, y: 10 }, { jenis: 'motor', x: 20, y: 10 }, { jenis: 'motor', x: 9, y: 18 },
  ...[2, 8, 15, 21, 27].map((x): Benda => ({ jenis: 'tiang', x, y: 13 })),
];

export type Lantai = 'jalan' | 'trotoar' | 'rumput';
export function lantai(x: number, y: number): Lantai {
  if (y === 11 || y === 12 || y === 19 || y === 20 || x === 13 || x === 14) return 'jalan';
  if ([5, 6, 10, 13, 18, 21].includes(y)) return 'trotoar';
  return 'rumput';
}

const penuh = new Set<number>();
const kunci = (x: number, y: number) => y * L + x;
for (const b of BANGUNAN) for (let i = 0; i < b.w; i++) for (let j = 0; j < b.h; j++) penuh.add(kunci(b.x + i, b.y + j));
for (const [x, y] of POHON) penuh.add(kunci(x, y));
for (const b of BENDA) penuh.add(kunci(b.x, b.y));
export const bisa = (x: number, y: number) => x >= 0 && y >= 0 && x < L && y < T && !penuh.has(kunci(Math.floor(x), Math.floor(y)));

/** BFS delapan arah tanpa memotong sudut bangunan. */
export function rute(dari: { x: number; y: number }, ke: { x: number; y: number }) {
  const a = kunci(Math.floor(dari.x), Math.floor(dari.y)), z = kunci(Math.floor(ke.x), Math.floor(ke.y));
  const asal = new Map([[a, -1]]), antre = [a];
  for (let i = 0; i < antre.length && !asal.has(z); i++) {
    const x = antre[i] % L, y = Math.floor(antre[i] / L);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const k = kunci(x + dx, y + dy);
      if (!bisa(x + dx, y + dy) || asal.has(k) || (dx && dy && !(bisa(x + dx, y) && bisa(x, y + dy)))) continue;
      asal.set(k, antre[i]); antre.push(k);
    }
  }
  if (!asal.has(z)) return [];
  const jalur = [];
  for (let k = z; k !== a; k = asal.get(k)!) jalur.unshift({ x: (k % L) + 0.5, y: Math.floor(k / L) + 0.5 });
  return jalur;
}

/** Bangunan tersusun dalam baris, jadi urutan gambar cukup dari baris lalu kolom. */
const BARIS = [[2, 5], [7, 10], [15, 18]];
export const kedalaman = (x: number, y: number) => (BARIS.find(([a, b]) => y > a && y < b)?.[1] ?? y) * 100 + x;
export const kedalamanBangunan = (b: Bangunan) => (b.y + b.h) * 100 + b.x;
