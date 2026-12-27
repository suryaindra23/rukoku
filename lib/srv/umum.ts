import { z } from 'zod';
import { Galat } from '../api';
import { db, q } from '../db';
import { ambilDok, daftarDok, id, jumlah, setelan, teks, tersedia, ubah, type K } from '../inti';
import { noDok, STATUS } from '../modul';
import { pelaku } from '../pelaku';
import { simpanTagihan, Tagihan } from './beli';
import { buatQt, pelangganDari } from './jual';

/* Halaman tanpa akun: toko online dan portal mitra. Hanya mengirim data yang memang boleh dilihat orang luar. */
async function tokoDari(slug: string) {
  const d = await db(), [b] = await q<{ id: string; nama: string }>(d, `select id,nama from businesses where slug=$1`, [slug]);
  if (!b || !(await setelan(d, b.id)).online) throw new Galat('Toko ini tidak ditemukan atau sedang tutup.', 404);
  return b;
}
export async function katalog(slug: string) {
  const b = await tokoDari(slug), d = await db();
  const barang = await q<{ id: string; nama: string; satuan: string; harga: number; sku: string | null }>(d, `select id,nama,satuan,harga,sku from products where business_id=$1 and online and not arsip order by lower(nama)`, [b.id]);
  return { nama: b.nama, barang: await Promise.all(barang.map(async (p) => ({ ...p, ada: await tersedia(d, p.id) > 0 }))) };
}
/** Pembatas pesanan tersimpan di memori, cukup untuk satu server. */
const jejak = new Map<string, number[]>();
function batasi(kunci: string, maks: number) {
  const t = Date.now(), r = (jejak.get(kunci) ?? []).filter((x) => t - x < 3600e3);
  if (r.length >= maks) throw new Galat('Terlalu banyak pesanan dalam satu jam. Coba lagi nanti.', 429);
  if (jejak.size > 5000) jejak.clear();
  jejak.set(kunci, [...r, t]);
}
export async function pesan(slug: string, body: unknown, ip: string) {
  const b = await tokoDari(slug);
  const d = z.object({ nama: teks('Nama'), telepon: z.string().trim().regex(/^[+0-9][0-9 -]{7,18}$/, 'Nomor telepon belum benar.'), isi: z.array(z.object({ produk: id, qty: jumlah('Jumlah').positive('Jumlah harus lebih dari nol.').max(1000, 'Jumlah terlalu banyak. Hubungi toko langsung.') })).min(1, 'Pilih minimal satu barang.').max(50) }).parse(body);
  batasi(`${slug}|${ip}`, 10); batasi(slug, 200);
  return pelaku.run({ uid: null, nama: 'Toko online', peran: 'karyawan', aksi: 'online.pesan', data: d }, () => ubah(b.id, async (t) => {
    const k: K = { t, biz: b.id, uid: null, nama: 'Toko online', peran: 'karyawan' };
    const boleh = await q<{ id: string }>(t, `select id from products where business_id=$1 and online and not arsip and id=any($2)`, [b.id, d.isi.map((x) => x.produk)]);
    if (boleh.length !== new Set(d.isi.map((x) => x.produk)).size) throw new Galat('Ada barang yang sudah tidak dijual. Muat ulang halaman.', 409);
    const r = await buatQt(k, { pelanggan: await pelangganDari(k, d.nama, d.telepon.replace(/[ -]/g, ''), 'Toko online'), baris: d.isi, sumber: 'Toko online' });
    return { nomor: noDok('QT', r.nomor) };
  }));
}

type Mitra = { id: string; jenis: 'pelanggan' | 'vendor'; business_id: string; nama: string; usaha: string };
async function mitraDari(token: string) {
  const [m] = await q<Mitra>(await db(), `select r.id,r.jenis,r.business_id,r.data->>'nama' nama,b.nama usaha from records r join businesses b on b.id=r.business_id where r.data->>'token'=$1 and r.status='aktif' and r.jenis in ('pelanggan','vendor')`, [z.string().min(20, 'Tautan tidak lengkap.').max(80).parse(token)]);
  if (!m) throw new Galat('Tautan ini sudah tidak berlaku. Minta tautan baru.', 404);
  return m;
}
export async function mitra(token: string) {
  const m = await mitraDari(token), k: K = { t: await db(), biz: m.business_id, uid: null, nama: m.nama, peran: 'karyawan' };
  const semua = (await daftarDok(k, m.jenis === 'vendor' ? ['PO', 'BILL'] : ['QT', 'SO', 'DO', 'INV'], { batas: 2000 })).filter((d) => d.kontak === m.id).slice(0, 100);
  return {
    nama: m.nama, usaha: m.usaha, jenis: m.jenis,
    dok: semua.map((d) => ({ id: d.id, jenis: d.jenis, no: d.jenis === 'BILL' ? d.data.nomor_vendor : noDok(d.jenis, d.nomor), tanggal: d.tanggal, jatuh: d.jatuh, status: d.status === 'selisih' ? 'Sedang diperiksa' : STATUS[d.status] ?? d.status, alasan: d.status === 'ditolak' ? d.data.alasan_tolak : undefined, total: d.jenis === 'DO' ? null : d.total, sisa: d.jenis === 'INV' || d.jenis === 'BILL' ? d.total - d.dibayar : null, baris: d.baris.map((b) => ({ id: b.id, nama: b.nama, satuan: b.satuan, qty: b.qty, harga: b.harga, bisa: d.jenis === 'PO' ? Math.max(0, Number((b.selesai - b.tagih).toFixed(3))) : 0 })) })),
  };
}
export async function tagihDariMitra(token: string, body: unknown) {
  const m = await mitraDari(token); if (m.jenis !== 'vendor') throw new Galat('Tautan ini bukan untuk pemasok.', 403);
  const d = Tagihan.parse(body); batasi(token, 20);
  return pelaku.run({ uid: null, nama: m.nama, peran: 'karyawan', aksi: 'portal.tagih', data: d }, () => ubah(m.business_id, async (t) => {
    const k: K = { t, biz: m.business_id, uid: null, nama: m.nama, peran: 'karyawan' }, po = await ambilDok(k, d.id, 'PO', ['dipesan', 'sebagian', 'selesai']);
    if (po.kontak !== m.id) throw new Galat('Dokumen tidak ditemukan.', 404);
    await simpanTagihan(k, po, d); return { ok: true };
  }));
}
