import { z } from 'zod';
import { Galat } from '../api';
import { q } from '../db';
import { ambilDok, ambilRekam, buatDok, daftarDok, daftarRekam, dompet, gerak, hadiah, hariIni, id, jumlah, jurnal, kas, kunciBarang, opsi, opsional, setDok, setelan, simpanRekam, tanggal, teks, uang, type Aksi, type Baca, type Dok, type K } from '../inti';
import { noDok } from '../modul';

const positif = jumlah('Jumlah').positive('Jumlah harus lebih dari nol.');
const Baris = z.array(z.object({ produk: id, qty: positif })).min(1, 'Tambahkan minimal satu barang.').max(100);
/** Baris dokumen lanjutan: memilih baris dokumen induk, bukan barang bebas. */
export const BarisLanjut = z.array(z.object({ baris: z.number().int(), qty: jumlah('Jumlah').min(0), harga: uang('Harga').optional() })).max(100)
  .transform((b) => b.filter((x) => x.qty > 0)).refine((b) => b.length > 0, 'Isi jumlah minimal untuk satu barang.');
export const cari = (d: Dok, n: number) => { const b = d.baris.find((x) => x.id === n); if (!b) throw new Galat('Baris dokumen tidak dikenal.'); return b; };
export const bulat3 = (n: number) => Number(n.toFixed(3));

/** Sisa anggaran belanja stok bulan ini, atau null kalau anggaran belum dibuat. */
async function sisaAnggaran(k: K) {
  const b = hariIni().slice(0, 7);
  const [a] = await q<{ n: number }>(k.t, `select (data->>'jumlah')::bigint n from records where business_id=$1 and jenis='anggaran' and data->>'akun'='1300' and data->>'bulan'=$2`, [k.biz, b]);
  if (!a) return null;
  const [p] = await q<{ n: number }>(k.t, `select coalesce(sum(total),0)::bigint n from documents where business_id=$1 and jenis='PO' and status<>'batal' and to_char(tanggal,'YYYY-MM')=$2`, [k.biz, b]);
  return a.n - p.n;
}

export async function buatPr(k: K, d: { baris: { produk: string; qty: number }[]; alasan?: string; perlu?: string; sumber?: string }) {
  const baris = [];
  for (const b of d.baris) { const p = await kunciBarang(k.t, k.biz, b.produk); baris.push({ product_id: p.id, nama: p.nama, satuan: p.satuan, qty: b.qty, harga: Math.round(p.modal) }); }
  return buatDok(k, 'PR', { status: 'menunggu', jatuh: d.perlu, total: baris.reduce((a, b) => a + Math.round(b.qty * b.harga), 0), data: { alasan: d.alasan, sumber: d.sumber }, baris });
}

/** Pencocokan tiga arah: pesanan, barang diterima, dan tagihan. Hanya tagihan yang cocok masuk buku besar. */
export async function periksaTagihan(k: K, bid: string, paksa = false) {
  const b = await ambilDok(k, bid, 'BILL', ['diajukan', 'selisih']), po = await ambilDok(k, b.induk, 'PO'), s = await setelan(k.t, k.biz);
  const beda: string[] = [];
  for (const x of b.baris) {
    const p = cari(po, x.asal!), boleh = bulat3(p.selesai - p.retur - p.tagih);
    if (x.qty > boleh) beda.push(`${x.nama}: ditagih ${x.qty}, sudah diterima dan belum ditagih ${Math.max(0, boleh)}`);
    if (x.harga !== p.harga) beda.push(`${x.nama}: harga tagihan ${x.harga.toLocaleString('id-ID')}, harga pesanan ${p.harga.toLocaleString('id-ID')}`);
  }
  if (beda.length && !paksa) { await setDok(k, b.id, 'selisih', { beda }); return { nomor: noDok('BILL', b.nomor), pesan: 'Tagihan ditahan karena tidak cocok. Lihat rinciannya, lalu minta manajer memutuskan.' }; }
  if (b.baris.some((x) => x.qty > bulat3(cari(po, x.asal!).selesai - cari(po, x.asal!).retur - cari(po, x.asal!).tagih))) throw new Galat('Jumlah yang ditagih melebihi barang diterima. Terima barangnya dulu, atau tolak tagihan ini.', 409);
  const terima = b.baris.reduce((a, x) => a + Math.round(x.qty * cari(po, x.asal!).harga), 0), tagih = b.baris.reduce((a, x) => a + Math.round(x.qty * x.harga), 0);
  const ppn = s.pkp && b.data.ppn ? Math.round(tagih * s.ppn / 100) : 0;
  for (const x of b.baris) await q(k.t, `update document_lines set tagih=tagih+$2 where id=$1`, [x.asal, x.qty]);
  await jurnal(k.t, k.biz, `Tagihan ${b.data.nomor_vendor} dari ${b.kontak_nama}`, [['2150', terima], ['5300', tagih - terima], ['1400', ppn], ['2100', -tagih - ppn]], { sumber: 'pembelian', ref: b.id });
  await q(k.t, `update documents set status='cocok', total=$2, data=data||$3::jsonb where id=$1`, [b.id, tagih + ppn, JSON.stringify({ beda, ppn_n: ppn })]);
  return { nomor: noDok('BILL', b.nomor), pesan: 'Tagihan cocok dan masuk utang usaha.' };
}
export async function simpanTagihan(k: K, po: Dok, b: { nomor_vendor: string; jatuh?: string; ppn?: boolean; baris: { baris: number; qty: number; harga?: number }[] }) {
  if ((await q(k.t, `select 1 from documents where business_id=$1 and jenis='BILL' and kontak=$2 and lower(data->>'nomor_vendor')=lower($3) and status<>'ditolak'`, [k.biz, po.kontak, b.nomor_vendor])).length) throw new Galat('Nomor tagihan ini sudah pernah dicatat untuk pemasok yang sama.', 409);
  const baris = b.baris.map((x) => { const p = cari(po, x.baris); return { asal: p.id, product_id: p.product_id, nama: p.nama, satuan: p.satuan, qty: x.qty, harga: x.harga ?? p.harga }; });
  return buatDok(k, 'BILL', { status: 'diajukan', induk: po.id, kontak: po.kontak, kontak_nama: po.kontak_nama, jatuh: b.jatuh, total: baris.reduce((a, x) => a + Math.round(x.qty * x.harga), 0), data: { nomor_vendor: b.nomor_vendor, ppn: !!b.ppn }, baris });
}
export const Tagihan = z.object({ id, nomor_vendor: teks('Nomor tagihan', 40), jatuh: tanggal('Jatuh tempo').optional(), ppn: z.boolean().optional(), baris: BarisLanjut });

export const aksi: Aksi = {
  'pr.buat': async (k, b) => buatPr(k, z.object({ baris: Baris, alasan: opsional(), perlu: tanggal('Tanggal perlu').optional() }).parse(b)),
  'pr.setuju': async (k, b) => {
    const d = await ambilDok(k, (b as { id: string }).id, 'PR', ['menunggu']);
    if (k.peran !== 'pemilik') {
      if (d.user_id === k.uid) throw new Galat('Permintaan sendiri harus disetujui orang lain.', 403);
      const s = await setelan(k.t, k.biz), sisa = await sisaAnggaran(k);
      if (d.total > s.batas_setuju) throw new Galat(`Nilainya di atas batas manajer (Rp${s.batas_setuju.toLocaleString('id-ID')}). Pemilik yang harus menyetujui.`, 403);
      if (sisa !== null && d.total > sisa) throw new Galat('Nilainya melewati sisa anggaran belanja stok bulan ini. Pemilik yang harus menyetujui.', 403);
    }
    await setDok(k, d.id, 'disetujui', { penyetuju: k.nama });
  },
  'pr.tolak': async (k, b) => { const { id: i, alasan } = z.object({ id, alasan: teks('Alasan', 200) }).parse(b); const d = await ambilDok(k, i, 'PR', ['menunggu']); await setDok(k, d.id, 'ditolak', { penyetuju: k.nama, alasan_tolak: alasan }); },
  'po.buat': async (k, b) => {
    const d = z.object({ id, vendor: id, jatuh: tanggal('Tanggal kirim'), baris: BarisLanjut }).parse(b);
    const pr = await ambilDok(k, d.id, 'PR', ['disetujui', 'sebagian']), v = await ambilRekam(k, d.vendor, 'vendor');
    const baris = d.baris.map((x) => { const p = cari(pr, x.baris); if (x.qty > bulat3(p.qty - p.selesai)) throw new Galat(`${p.nama}: jumlah pesanan melebihi permintaan yang disetujui.`); if (!x.harga) throw new Galat(`${p.nama}: harga beli wajib diisi.`); return { ...p, asal: p.id, qty: x.qty, harga: x.harga }; });
    const total = baris.reduce((a, x) => a + Math.round(x.qty * x.harga), 0), wajar = baris.reduce((a, x) => a + Math.round(x.qty * cari(pr, x.asal).harga), 0);
    // Harga jadi lebih mahal dari yang disetujui: manajer atau pemilik yang boleh meneruskan.
    if (wajar > 0 && total > wajar * 1.1 && !['pemilik', 'manajer'].includes(k.peran)) throw new Galat('Total pesanan lebih dari 10% di atas nilai yang disetujui. Minta manajer yang membuat pesanannya.', 403);
    const r = await buatDok(k, 'PO', { status: 'dipesan', induk: pr.id, kontak: v.id, kontak_nama: v.data.nama, jatuh: d.jatuh, total, baris });
    for (const x of baris) await q(k.t, `update document_lines set selesai=selesai+$2 where id=$1`, [x.asal, x.qty]);
    await q(k.t, `update documents set status=case when exists(select 1 from document_lines where doc_id=$1 and selesai<qty) then 'sebagian' else 'selesai' end where id=$1`, [pr.id]);
    return r;
  },
  'po.batal': async (k, b) => {
    const po = await ambilDok(k, (b as { id: string }).id, 'PO', ['dipesan', 'sebagian']);
    for (const x of po.baris) await q(k.t, `update document_lines set selesai=selesai-$2 where id=$1`, [x.asal, bulat3(x.qty - x.selesai)]);
    await q(k.t, `update documents set status='disetujui' where id=$1`, [po.induk]);
    await setDok(k, po.id, po.baris.some((x) => x.selesai > 0) ? 'selesai' : 'batal');
  },
  'gr.buat': async (k, b) => {
    const d = z.object({ id, surat_jalan: teks('Nomor surat jalan', 40), lokasi: id, lot: opsional(2000), exp: tanggal('Kedaluwarsa').optional(), baris: BarisLanjut }).parse(b);
    const po = await ambilDok(k, d.id, 'PO', ['dipesan', 'sebagian']);
    const baris = d.baris.map((x) => { const p = cari(po, x.baris); if (x.qty > bulat3(p.qty - p.selesai)) throw new Galat(`${p.nama}: yang datang melebihi pesanan. Sisa pesanan ${bulat3(p.qty - p.selesai)} ${p.satuan}.`); return { ...p, asal: p.id, qty: x.qty }; });
    const r = await buatDok(k, 'GR', { status: 'selesai', induk: po.id, kontak: po.kontak, kontak_nama: po.kontak_nama, data: { surat_jalan: d.surat_jalan, tepat: !po.jatuh || hariIni() <= po.jatuh }, baris });
    let nilai = 0;
    for (const x of baris) {
      const p = await kunciBarang(k.t, k.biz, x.product_id!);
      if (p.lacak !== 'tidak' && !d.lot) throw new Galat(`${p.nama} wajib memakai nomor ${p.lacak === 'seri' ? 'seri' : 'lot'}.`);
      if (p.lacak !== 'tidak' && baris.length > 1) throw new Galat(`${p.nama} memakai nomor ${p.lacak}. Terima satu per satu supaya nomornya tidak tertukar.`);
      nilai += (await gerak(k.t, k.biz, x.product_id!, x.qty, 'terima', { modal: x.harga, lokasi: d.lokasi, lot: d.lot, exp: d.exp, doc: r.id, catatan: noDok('PO', po.nomor) })).nilai;
      await q(k.t, `update document_lines set selesai=selesai+$2 where id=$1`, [x.asal, x.qty]);
    }
    await jurnal(k.t, k.biz, `Terima barang ${noDok('GR', r.nomor)} dari ${po.kontak_nama}`, [['1300', nilai], ['2150', -nilai]], { sumber: 'pembelian', ref: r.id });
    await q(k.t, `update documents set status=case when exists(select 1 from document_lines where doc_id=$1 and selesai<qty) then 'sebagian' else 'selesai' end where id=$1`, [po.id]);
    return { ...r, xp: await hadiah(k.t, k.biz, 'gudang', 'terima', 15, 10) };
  },
  'bill.buat': async (k, b) => { const d = Tagihan.parse(b); return periksaTagihan(k, (await simpanTagihan(k, await ambilDok(k, d.id, 'PO', ['dipesan', 'sebagian', 'selesai']), d)).id); },
  'bill.periksa': async (k, b) => periksaTagihan(k, (b as { id: string }).id),
  'bill.lepas': async (k, b) => periksaTagihan(k, (b as { id: string }).id, true),
  'bill.tolak': async (k, b) => { const { id: i, alasan } = z.object({ id, alasan: teks('Alasan', 200) }).parse(b); const d = await ambilDok(k, i, 'BILL', ['diajukan', 'selisih']); await setDok(k, d.id, 'ditolak', { alasan_tolak: alasan }); },
  'bill.bayar': async (k, b) => {
    const d = z.object({ id, jumlah: uang('Jumlah bayar', 1), akun: dompet, bukti: teks('Nomor bukti', 60) }).parse(b), x = await ambilDok(k, d.id, 'BILL', ['cocok']);
    if (d.jumlah > x.total - x.dibayar) throw new Galat('Jumlah bayar melebihi sisa tagihan.');
    await kas(k.t, k.biz, 'keluar', d.akun, d.jumlah, 'Bayar pemasok', `${x.kontak_nama}, ${x.data.nomor_vendor}, bukti ${d.bukti}`, { lawan: '2100', doc: x.id, cekSaldo: true });
    await q(k.t, `update documents set dibayar=dibayar+$2, status=case when dibayar+$2>=total then 'lunas' else status end where id=$1`, [x.id, d.jumlah]);
    return { xp: await hadiah(k.t, k.biz, 'bank', 'bayar', 10, 10) };
  },
  'vendor.simpan': async (k, b) => { const { id: i, ...d } = z.object({ id: id.optional(), nama: teks('Nama pemasok'), telepon: opsional(30), email: opsional(80), kontrak: tanggal('Akhir kontrak').optional(), tempo: z.number().int().min(0).max(365).optional(), pkp: z.boolean().optional(), catatan: opsional() }).parse(b); return simpanRekam(k, 'vendor', i, d); },
  'hargavendor.simpan': async (k, b) => {
    const d = z.object({ vendor: id, produk: id, harga: uang('Harga', 1), minimal: positif }).parse(b), v = await ambilRekam(k, d.vendor, 'vendor'), p = await kunciBarang(k.t, k.biz, d.produk);
    const [ada] = await q<{ id: string }>(k.t, `select id from records where business_id=$1 and jenis='hargavendor' and data->>'vendor'=$2 and data->>'produk'=$3`, [k.biz, d.vendor, d.produk]);
    return simpanRekam(k, 'hargavendor', ada?.id, { ...d, nama_vendor: v.data.nama, nama_produk: p.nama });
  },
};

export const baca: Baca = {
  pr: async (k) => ({ rows: await daftarDok(k, 'PR', { uid: ['pemilik', 'manajer', 'pembelian', 'keuangan'].includes(k.peran) ? null : k.uid }), sisaAnggaran: ['pemilik', 'manajer'].includes(k.peran) ? await sisaAnggaran(k) : null, opsi: { ...await opsi(k, 'vendor'), barang: (await q(k.t, `select id,nama,satuan from products where business_id=$1 and not arsip order by lower(nama)`, [k.biz])), hargavendor: k.peran === 'karyawan' ? [] : await daftarRekam(k, 'hargavendor') } }),
  po: async (k) => ({ rows: await daftarDok(k, 'PO'), terima: await daftarDok(k, 'GR', { batas: 50 }), opsi: await opsi(k, 'lokasi') }),
  bill: async (k) => ({ rows: await daftarDok(k, 'BILL') }),
  vendor: async (k) => {
    const nilai = await q<{ kontak: string; terima: number; tepat: number; pesan: number }>(k.t, `select kontak, count(*) filter (where jenis='GR')::int terima, count(*) filter (where jenis='GR' and (data->>'tepat')::boolean)::int tepat, coalesce(sum(total) filter (where jenis='PO' and status<>'batal'),0)::bigint pesan from documents where business_id=$1 and jenis in ('GR','PO') group by kontak`, [k.biz]);
    const mutu = await q<{ kontak: string; cek: number; gagal: number }>(k.t, `select d.kontak, sum((r.data->>'baik')::numeric+(r.data->>'gagal')::numeric) cek, sum((r.data->>'gagal')::numeric) gagal from records r join documents d on d.id=(r.data->>'dok')::uuid where r.business_id=$1 and r.jenis='mutu' and d.jenis='GR' group by d.kontak`, [k.biz]);
    return { rows: (await daftarRekam(k, 'vendor')).map((v) => ({ ...v, ...nilai.find((n) => n.kontak === v.id), mutu: mutu.find((m) => m.kontak === v.id) })) };
  },
  hargavendor: async (k) => ({ rows: await daftarRekam(k, 'hargavendor'), opsi: await opsi(k, 'vendor', 'barang') }),
};
