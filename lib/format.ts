export const rupiah = (n: number) =>
  (n < 0 ? '-' : '') + 'Rp' + Math.abs(Math.round(n)).toLocaleString('id-ID');
export const angka = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 3 });
export const waktu = (iso: string) =>
  new Date(iso).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const tgl = (d?: string | null) => d ? new Date(d.slice(0, 10) + 'T12:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
export const namaBulan = (b: string) => new Date(b + '-15T12:00:00').toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
export const persen = (n: number) => (n * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%';
/** Tanggal di Jakarta, digeser sekian hari. */
export const tanggalIni = (geser = 0) => new Date(Date.now() + 7 * 3600e3 + geser * 86400e3).toISOString().slice(0, 10);
