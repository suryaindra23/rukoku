/** Aturan yang dipakai server dan browser. */
export type Tempat = 'toko' | 'gudang' | 'bank';

export const AMBANG_XP = [0, 50, 150, 400, 900];

export function tingkat(xp: number) {
  let level = 1;
  AMBANG_XP.forEach((batas, i) => { if (xp >= batas) level = i + 1; });
  const berikut = AMBANG_XP[level] ?? null;
  return { level, xp, berikut, dari: AMBANG_XP[level - 1] };
}

export const CAT = {
  putih: { nama: 'Putih kapur', harga: 0, warna: '#E9ECE6' },
  pupus: { nama: 'Hijau pupus', harga: 40, warna: '#A9CF9A' },
  kunyit: { nama: 'Kuning kunyit', harga: 60, warna: '#EDBE4C' },
  bata: { nama: 'Merah bata', harga: 80, warna: '#C96F52' },
  langit: { nama: 'Biru langit', harga: 80, warna: '#86BAD6' },
} as const;
export type KodeCat = keyof typeof CAT;

export const METODE = { tunai: 'Tunai', qris: 'QRIS', transfer: 'Transfer', utang: 'Utang' } as const;
export type Metode = keyof typeof METODE;

export const KATEGORI_MASUK = ['Modal', 'Pendapatan lain'] as const;
export const KATEGORI_KELUAR = ['Sewa', 'Gaji', 'Listrik dan air', 'Transportasi', 'Biaya lain', 'Ambil pribadi'] as const;
/** Uang keluar yang mengurangi laba. "Ambil pribadi" dan "Belanja stok" tidak termasuk. */
export const KATEGORI_BEBAN = ['Sewa', 'Gaji', 'Listrik dan air', 'Transportasi', 'Biaya lain'];

export const HADIAH_ANTAR = 10;
export const BATAS_ANTAR_DETIK = 90;
export const MAKS_ANTAR_PER_HARI = 20;
