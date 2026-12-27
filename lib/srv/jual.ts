import { z } from 'zod';
import { Galat } from '../api';
import { q } from '../db';
import { ambilDok, ambilRekam, buatDok, daftarDok, daftarRekam, dompet, gerak, hadiah, hariIni, id, jumlah, jurnal, kas, kunciBarang, lokasiUtama, opsi, opsional, setDok, setelan, simpanRekam, tanggal, teks, tersedia, uang, type Aksi, type Baca, type K } from '../inti';
import { noDok } from '../modul';
import { BarisLanjut, bulat3, cari } from './beli';

const positif = jumlah('Jumlah').positive('Jumlah harus lebih dari nol.');
type Aturan = { nama: string; produk?: string; segmen?: string; minimal: number; diskon: number; mulai?: string; sampai?: string };
/** Potongan terbesar yang memenuhi syarat dipakai; potongan tidak dijumlahkan. */
export function hargaJual(p: { id: string; harga: number }, qty: number, segmen: string | undefined, aturan: Aturan[]) {
  const t = hariIni(), cocok = aturan.filter((a) => (!a.produk || a.produk === p.id) && (!a.segmen || a.segmen === segmen) && qty >= a.minimal && (!a.mulai || a.mulai <= t) && (!a.sampai || a.sampai >= t)).sort((a, b) => b.diskon - a.diskon)[0];
  return { harga: Math.round(p.harga * (1 - (cocok?.diskon ?? 0) / 100)), promo: cocok?.nama };
}
export async function buatQt(k: K, d: { pelanggan: string; baris: { produk: string; qty: number; harga?: number }[]; sales?: string; kampanye?: string; berlaku?: string; sumber?: string; ref?: string }) {
  const c = await ambilRekam(k, d.pelanggan, 'pelanggan'), aturan = await daftarRekam(k, 'harga', { status: 'aktif' }) as unknown as Aturan[];
  if (d.sales) await ambilRekam(k, d.sales, 'karyawan');
  if (d.kampanye) await ambilRekam(k, d.kampanye, 'kampanye');
  const baris = [], promo = new Set<string>();
  for (const b of d.baris) {
    const p = await kunciBarang(k.t, k.biz, b.produk), h = hargaJual(p, b.qty, c.data.segmen, aturan);
    if (h.promo && b.harga === undefined) promo.add(h.promo);
    baris.push({ product_id: p.id, nama: p.nama, satuan: p.satuan, qty: b.qty, harga: b.harga ?? h.harga });
  }
  return buatDok(k, 'QT', { status: 'penawaran', kontak: c.id, kontak_nama: c.data.nama, jatuh: d.berlaku, total: baris.reduce((a, b) => a + Math.round(b.qty * b.harga), 0), data: { sales: d.sales, kampanye: d.kampanye, sumber: d.sumber, ref: d.ref, promo: [...promo] }, baris });
}
export async function pelangganDari(k: K, nama: string, telepon: string, sumber: string) {
  const [ada] = await q<{ id: string }>(k.t, `select id from records where business_id=$1 and jenis='pelanggan' and data->>'telepon'=$2 limit 1`, [k.biz, telepon]);
  return ada?.id ?? (await simpanRekam(k, 'pelanggan', undefined, { nama, telepon, segmen: 'Online', sumber })).id;
}
export async function faktur(k: K, d: { induk: string; kontak: string | null; kontak_nama: string | null; jatuh?: string; data: Record<string, unknown>; baris: { nama: string; satuan?: string; qty: number; harga: number; product_id?: string | null; asal?: number | null }[]; akun: string }) {
  const s = await setelan(k.t, k.biz), net = d.baris.reduce((a, b) => a + Math.round(b.qty * b.harga), 0), ppn = s.pkp ? Math.round(net * s.ppn / 100) : 0;
  const r = await buatDok(k, 'INV', { status: net ? 'terbit' : 'lunas', induk: d.induk, kontak: d.kontak, kontak_nama: d.kontak_nama, jatuh: d.jatuh, total: net + ppn, data: { ...d.data, ppn }, baris: d.baris });
  await jurnal(k.t, k.biz, `Faktur ${noDok('INV', r.nomor)} untuk ${d.kontak_nama}`, [['1200', net + ppn], [d.akun, -net], ['2200', -ppn]], { sumber: 'penjualan', ref: r.id });
  return r;
}

export const aksi: Aksi = {
  'qt.buat': async (k, b) => buatQt(k, z.object({ pelanggan: id, sales: id.optional(), kampanye: id.optional(), berlaku: tanggal('Berlaku sampai').optional(), baris: z.array(z.object({ produk: id, qty: positif })).min(1, 'Tambahkan minimal satu barang.').max(100) }).parse(b)),
  'qt.batal': async (k, b) => { const d = await ambilDok(k, (b as { id: string }).id, 'QT', ['penawaran']); await setDok(k, d.id, 'batal'); },
  'so.buat': async (k, b) => {
    const { id: i, kirim } = z.object({ id, kirim: tanggal('Tanggal kirim').optional() }).parse(b), qt = await ambilDok(k, i, 'QT', ['penawaran']);
    if (qt.jatuh && qt.jatuh < hariIni()) throw new Galat('Masa berlaku penawaran sudah lewat. Buat penawaran baru.', 409);
    const kurang: string[] = [];
    for (const x of qt.baris) { const ada = await tersedia(k.t, x.product_id!); if (ada < x.qty) kurang.push(`${x.nama} kurang ${bulat3(x.qty - Math.max(0, ada))} ${x.satuan}`); }
    const r = await buatDok(k, 'SO', { status: 'dipesan', induk: qt.id, kontak: qt.kontak, kontak_nama: qt.kontak_nama, jatuh: kirim, total: qt.total, data: { sales: qt.data.sales, kampanye: qt.data.kampanye, sumber: qt.data.sumber }, baris: qt.baris.map((x) => ({ ...x, asal: x.id })) });
    await setDok(k, qt.id, 'disetujui');
    return { ...r, pesan: kurang.length ? `Pesanan tersimpan, tetapi stok belum cukup: ${kurang.join(', ')}. Lihat Kebutuhan bahan atau buat permintaan barang.` : 'Pesanan tersimpan dan stoknya sudah dikunci.' };
  },
  'so.batal': async (k, b) => { const d = await ambilDok(k, (b as { id: string }).id, 'SO', ['dipesan', 'sebagian']); await setDok(k, d.id, d.baris.some((x) => x.selesai > 0) ? 'selesai' : 'batal', { sisa_batal: true }); },
  'do.buat': async (k, b) => {
    const d = z.object({ id, baris: BarisLanjut, alamat: opsional() }).parse(b), so = await ambilDok(k, d.id, 'SO', ['dipesan', 'sebagian']);
    const r = await buatDok(k, 'DO', { status: 'dikirim', induk: so.id, kontak: so.kontak, kontak_nama: so.kontak_nama, data: { ...so.data, alamat: d.alamat } });
    let hpp = 0; const ambil: string[] = [];
    for (const x of d.baris) {
      const p = cari(so, x.baris);
      if (x.qty > bulat3(p.qty - p.selesai)) throw new Galat(`${p.nama}: jumlah kirim melebihi sisa pesanan.`);
      if (await tersedia(k.t, p.product_id!, so.nomor) < x.qty) throw new Galat(`${p.nama}: stok belum cukup, sebagian sudah dikunci untuk pesanan yang lebih dulu.`, 409);
      const g = await gerak(k.t, k.biz, p.product_id!, -x.qty, 'kirim', { doc: r.id, catatan: noDok('SO', so.nomor) });
      hpp += g.nilai;
      for (const a of g.ambil) ambil.push(`${p.nama} ${a.qty}${a.lot ? ' lot ' + a.lot : ''}`);
      await q(k.t, `insert into document_lines(doc_id,product_id,nama,satuan,qty,harga,modal,asal) values($1,$2,$3,$4,$5,$6,$7,$8)`, [r.id, p.product_id, p.nama, p.satuan, x.qty, p.harga, g.p.modal, p.id]);
      await q(k.t, `update document_lines set selesai=selesai+$2 where id=$1`, [p.id, x.qty]);
    }
    await jurnal(k.t, k.biz, `Kirim barang ${noDok('DO', r.nomor)} ke ${so.kontak_nama}`, [['5100', hpp], ['1300', -hpp]], { sumber: 'penjualan', ref: r.id });
    await setDok(k, r.id, 'dikirim', { ambil });
    await q(k.t, `update documents set status=case when exists(select 1 from document_lines where doc_id=$1 and selesai<qty) then 'sebagian' else 'selesai' end where id=$1`, [so.id]);
    return { ...r, xp: await hadiah(k.t, k.biz, 'gudang', 'kirim', 15, 10) };
  },
  'do.terima': async (k, b) => { const d = await ambilDok(k, (b as { id: string }).id, 'DO', ['dikirim']); await setDok(k, d.id, 'diterima', { diterima: hariIni() }); },
  'inv.buat': async (k, b) => {
    const { id: i, jatuh } = z.object({ id, jatuh: tanggal('Jatuh tempo') }).parse(b), d = await ambilDok(k, i, 'DO', ['dikirim', 'jalan', 'diterima']);
    if (d.data.inv) throw new Galat('Surat jalan ini sudah difakturkan.', 409);
    const r = await faktur(k, { induk: d.id, kontak: d.kontak, kontak_nama: d.kontak_nama, jatuh, akun: '4100', data: { sales: d.data.sales, kampanye: d.data.kampanye }, baris: d.baris.map((x) => ({ ...x, asal: x.id })) });
    await setDok(k, d.id, d.status, { inv: r.id });
    return { ...r, xp: await hadiah(k.t, k.biz, 'toko', 'faktur', 10, 10) };
  },
  'inv.bayar': async (k, b) => {
    const d = z.object({ id, jumlah: uang('Jumlah', 1), akun: dompet }).parse(b), x = await ambilDok(k, d.id, 'INV', ['terbit']);
    if (d.jumlah > x.total - x.dibayar) throw new Galat('Jumlah bayar melebihi sisa faktur.');
    await kas(k.t, k.biz, 'masuk', d.akun, d.jumlah, 'Pelunasan faktur', `${x.kontak_nama}, ${noDok('INV', x.nomor)}`, { lawan: '1200', doc: x.id });
    await q(k.t, `update documents set dibayar=dibayar+$2, status=case when dibayar+$2>=total then 'lunas' else status end where id=$1`, [x.id, d.jumlah]);
    return { xp: await hadiah(k.t, k.biz, 'bank', 'pelunasan', 10, 10) };
  },
  'harga.simpan': async (k, b) => {
    const { id: i, status, ...d } = z.object({ id: id.optional(), nama: teks('Nama aturan'), produk: id.optional(), segmen: opsional(40), minimal: positif, diskon: z.number().min(0.1, 'Diskon harus lebih dari nol.').max(90, 'Diskon maksimal 90%.'), mulai: tanggal('Mulai').optional(), sampai: tanggal('Sampai').optional(), status: z.enum(['aktif', 'nonaktif']).optional() }).parse(b);
    return simpanRekam(k, 'harga', i, { ...d, nama_produk: d.produk ? (await kunciBarang(k.t, k.biz, d.produk)).nama : null }, status);
  },
  'pelanggan.simpan': async (k, b) => { const { id: i, ...d } = z.object({ id: id.optional(), nama: teks('Nama pelanggan'), telepon: opsional(30), email: opsional(80), alamat: opsional(), segmen: opsional(40), batas: uang('Batas utang').optional() }).parse(b); return simpanRekam(k, 'pelanggan', i, d); },

  'retur.jual': async (k, b) => {
    const d = z.object({ id, baris: BarisLanjut, alasan: teks('Alasan', 200), kondisi: z.enum(['baik', 'rusak'], 'Pilih kondisi barang.'), akun: dompet }).parse(b), inv = await ambilDok(k, d.id, 'INV', ['terbit', 'lunas']);
    const lokasi = await lokasiUtama(k.t, k.biz, d.kondisi === 'baik' ? 'gudang' : 'karantina');
    let net = 0, hpp = 0; const baris = [];
    for (const x of d.baris) {
      const p = cari(inv, x.baris);
      if (!p.product_id) throw new Galat('Faktur jasa tidak bisa diretur.');
      if (x.qty > bulat3(p.qty - p.retur)) throw new Galat(`${p.nama}: jumlah retur melebihi yang difakturkan.`);
      const [asal] = await q<{ modal: number }>(k.t, `select modal from document_lines where id=$1`, [p.asal]);
      hpp += (await gerak(k.t, k.biz, p.product_id, x.qty, 'retur', { modal: asal.modal, lokasi, catatan: d.alasan })).nilai;
      net += Math.round(x.qty * p.harga); baris.push({ ...p, asal: p.id, qty: x.qty });
      await q(k.t, `update document_lines set retur=retur+$2 where id=$1`, [p.id, x.qty]);
    }
    const netInv = inv.total - inv.data.ppn, ppn = netInv ? Math.round(net * inv.data.ppn / netInv) : 0, nilai = net + ppn, potong = Math.min(nilai, inv.total - inv.dibayar), uangKembali = nilai - potong;
    const r = await buatDok(k, 'RJ', { status: 'selesai', induk: inv.id, kontak: inv.kontak, kontak_nama: inv.kontak_nama, total: nilai, data: { alasan: d.alasan, kondisi: d.kondisi, uangKembali }, baris });
    if (uangKembali) await kas(k.t, k.biz, 'keluar', d.akun, uangKembali, 'Uang kembali retur', `${inv.kontak_nama}, ${noDok('INV', inv.nomor)}`, { lawan: '1200', doc: r.id, cekSaldo: true });
    await jurnal(k.t, k.biz, `Retur ${noDok('RJ', r.nomor)} dari ${inv.kontak_nama}`, [['4150', net], ['2200', ppn], ['1200', -nilai], ['1300', hpp], ['5100', -hpp]], { sumber: 'penjualan', ref: r.id });
    // Nota kredit mengurangi tagihan lewat kolom dibayar, sehingga total faktur asli tetap terbaca.
    await q(k.t, `update documents set dibayar=dibayar+$2, status=case when dibayar+$2>=total then 'lunas' else status end where id=$1`, [inv.id, potong]);
    return r;
  },
  'retur.beli': async (k, b) => {
    const d = z.object({ id, baris: BarisLanjut, alasan: teks('Alasan', 200), lokasi: id, akun: dompet }).parse(b), bill = await ambilDok(k, d.id, 'BILL', ['cocok', 'lunas']);
    let net = 0, nilaiStok = 0; const baris = [];
    for (const x of d.baris) {
      const p = cari(bill, x.baris);
      if (x.qty > bulat3(p.qty - p.retur)) throw new Galat(`${p.nama}: jumlah retur melebihi yang ditagih.`);
      nilaiStok += (await gerak(k.t, k.biz, p.product_id!, -x.qty, 'retur beli', { lokasi: d.lokasi, catatan: d.alasan, kedaluwarsa: true })).nilai;
      net += Math.round(x.qty * p.harga); baris.push({ ...p, asal: p.id, qty: x.qty });
      await q(k.t, `update document_lines set retur=retur+$2 where id=$1`, [p.id, x.qty]);
    }
    const netBill = bill.total - (bill.data.ppn_n ?? 0), ppn = netBill ? Math.round(net * (bill.data.ppn_n ?? 0) / netBill) : 0, nilai = net + ppn, potong = Math.min(nilai, bill.total - bill.dibayar), uangKembali = nilai - potong;
    const r = await buatDok(k, 'RB', { status: 'selesai', induk: bill.id, kontak: bill.kontak, kontak_nama: bill.kontak_nama, total: nilai, data: { alasan: d.alasan, uangKembali }, baris });
    if (uangKembali) await kas(k.t, k.biz, 'masuk', d.akun, uangKembali, 'Uang kembali dari pemasok', bill.kontak_nama, { lawan: '2100', doc: r.id });
    await jurnal(k.t, k.biz, `Retur ${noDok('RB', r.nomor)} ke ${bill.kontak_nama}`, [['2100', nilai], ['1400', -ppn], ['1300', -nilaiStok], ['5300', nilaiStok - net]], { sumber: 'pembelian', ref: r.id });
    await q(k.t, `update documents set dibayar=dibayar+$2, status=case when dibayar+$2>=total then 'lunas' else status end where id=$1`, [bill.id, potong]);
    return r;
  },
};

export async function komisiBulan(k: K, bulan: string) {
  return q<{ sales: string; nama: string; persen: number; penjualan: number; faktur: number; komisi: number }>(k.t, `select r.id sales, r.data->>'nama' nama, coalesce((r.data->>'komisi')::numeric,0) persen, count(*)::int faktur,
      sum(d.total-(d.data->>'ppn')::bigint)::bigint penjualan, round(sum(d.total-(d.data->>'ppn')::bigint)*coalesce((r.data->>'komisi')::numeric,0)/100)::bigint komisi
    from documents d join records r on r.id=(d.data->>'sales')::uuid where d.business_id=$1 and d.jenis='INV' and to_char(d.tanggal,'YYYY-MM')=$2 group by r.id order by penjualan desc`, [k.biz, bulan]);
}
export const baca: Baca = {
  qt: async (k) => ({ rows: await daftarDok(k, 'QT'), opsi: await opsi(k, 'pelanggan', 'barang', 'karyawan', 'kampanye') }),
  so: async (k) => {
    const rows = await daftarDok(k, 'SO');
    const rak = await q<{ product_id: string; lokasi: string; lot: string; exp: string | null; qty: number }>(k.t, `select l.product_id,o.nama lokasi,l.lot,l.exp,l.qty from stock_lots l join locations o on o.id=l.location_id where l.business_id=$1 and l.qty>0 and o.jenis='gudang' order by l.exp nulls last,l.id`, [k.biz]);
    return { rows: rows.map((r) => ({ ...r, ambil: ['dipesan', 'sebagian'].includes(r.status) ? r.baris.filter((b) => b.qty > b.selesai).map((b) => ({ nama: b.nama, satuan: b.satuan, perlu: bulat3(b.qty - b.selesai), rak: rak.filter((x) => x.product_id === b.product_id).slice(0, 4) })) : [] })) };
  },
  do: async (k) => ({ rows: await daftarDok(k, 'DO') }),
  inv: async (k) => ({ rows: await daftarDok(k, 'INV') }),
  harga: async (k) => ({ rows: await daftarRekam(k, 'harga'), opsi: await opsi(k, 'barang') }),
  komisi: async (k, p) => { const b = p.get('bulan') ?? hariIni().slice(0, 7); return { bulan: b, rows: (await komisiBulan(k, b)).map((x) => ({ ...x, id: x.sales })) }; },
  pelanggan: async (k) => {
    const n = await q<{ kontak: string; belanja: number; sisa: number }>(k.t, `select kontak, sum(total)::bigint belanja, sum(total-dibayar)::bigint sisa from documents where business_id=$1 and jenis='INV' group by kontak`, [k.biz]);
    return { rows: (await daftarRekam(k, 'pelanggan')).map((c) => ({ ...c, ...n.find((x) => x.kontak === c.id) })) };
  },
  retur: async (k) => ({ rows: await daftarDok(k, ['RJ', 'RB']), faktur: (await daftarDok(k, 'INV', { status: ['terbit', 'lunas'] })).filter((d) => d.baris.some((b) => b.product_id && b.qty > b.retur)), tagihan: (await daftarDok(k, 'BILL', { status: ['cocok', 'lunas'] })).filter((d) => d.baris.some((b) => b.qty > b.retur)), opsi: await opsi(k, 'lokasi') }),
};
