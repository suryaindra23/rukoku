import { z } from 'zod';
import { Galat } from '../api';
import { q } from '../db';
import { ambilDok, ambilRekam, buatDok, daftarDok, daftarRekam, dompet, gerak, hariIni, id, jumlah, jurnal, kas, kunciBarang, lokasiUtama, opsi, opsional, sebelum, setDok, simpanRekam, tanggal, teks, uang, type Aksi, type Baca, type K } from '../inti';
import { noDok } from '../modul';
import { buatPr, bulat3 } from './beli';

const positif = jumlah('Jumlah').positive('Jumlah harus lebih dari nol.');
/** Memindahkan barang antar lokasi tanpa mengubah total dan harga pokok. */
export async function pindah(k: K, pid: string, dari: string | undefined, ke: string, qty: number, o: { lot?: string; doc?: string; jenis?: string } = {}) {
  const g = await gerak(k.t, k.biz, pid, -qty, o.jenis ?? 'pindah', { lokasi: dari, lot: o.lot, doc: o.doc, kedaluwarsa: !!dari });
  // Dua gerakan berpasangan; harga pokok dikirim ulang supaya rata-ratanya tetap.
  for (const a of g.ambil) await gerak(k.t, k.biz, pid, a.qty, o.jenis ?? 'pindah', { lokasi: ke, lot: a.lot, exp: a.exp, doc: o.doc });
  return g;
}

type Resep = { id: string; produk: string; nama_produk: string; hasil: number; menit: number; tarif: number; mesin: string; kapasitas: number; bahan: { produk: string; nama: string; satuan: string; qty: number }[] };
const reseps = async (k: K) => (await daftarRekam(k, 'bom', { status: 'aktif' })) as unknown as Resep[];

/** Rincian kebutuhan sampai bahan paling dasar. Stok dan pesanan yang sedang datang dikurangi dulu. */
export async function hitungMrp(k: K) {
  const bom = await reseps(k);
  const barang = await q<{ id: string; nama: string; satuan: string; stok_min: number; ada: number; janji: number; datang: number; dibuat: number }>(k.t, `select p.id,p.nama,p.satuan,p.stok_min,
      coalesce((select sum(l.qty) from stock_lots l join locations o on o.id=l.location_id where l.product_id=p.id and o.jenis='gudang'),0) ada,
      coalesce((select sum(l.qty-l.selesai) from document_lines l join documents d on d.id=l.doc_id where l.product_id=p.id and d.jenis='SO' and d.status in ('dipesan','sebagian')),0) janji,
      coalesce((select sum(l.qty-l.selesai) from document_lines l join documents d on d.id=l.doc_id where l.product_id=p.id and (d.jenis='PO' and d.status in ('dipesan','sebagian') or d.jenis='PR' and d.status in ('menunggu','disetujui','sebagian'))),0) datang,
      coalesce((select sum((d.data->>'qty')::numeric) from documents d where d.business_id=$1 and d.jenis='MO' and d.status in ('rencana','siap','dikerjakan') and d.data->>'produk'=p.id::text),0) dibuat
    from products p where p.business_id=$1 and not p.arsip`, [k.biz]);
  const perlu = new Map<string, number>(), buat = new Map<string, number>(), beli = new Map<string, number>();
  // Bahan untuk perintah kerja yang belum diserahkan ikut dihitung.
  const mo = await q<{ product_id: string; qty: number }>(k.t, `select l.product_id,sum(l.qty) qty from document_lines l join documents d on d.id=l.doc_id where d.business_id=$1 and d.jenis='MO' and d.status='rencana' group by l.product_id`, [k.biz]);
  for (const b of barang) perlu.set(b.id, b.janji + b.stok_min);
  for (const m of mo) perlu.set(m.product_id, (perlu.get(m.product_id) ?? 0) + m.qty);
  const urai = (pid: string, dalam: number) => {
    const b = barang.find((x) => x.id === pid); if (!b) return;
    const r = bom.find((x) => x.produk === pid), kurang = bulat3((perlu.get(pid) ?? 0) - b.ada - b.datang - b.dibuat - (buat.get(pid) ?? 0) - (beli.get(pid) ?? 0));
    if (kurang <= 0) return;
    if (!r || dalam > 8) { beli.set(pid, bulat3((beli.get(pid) ?? 0) + kurang)); return; }
    const kali = Math.ceil(kurang / r.hasil);
    buat.set(pid, bulat3((buat.get(pid) ?? 0) + kali * r.hasil));
    for (const x of r.bahan) { perlu.set(x.produk, (perlu.get(x.produk) ?? 0) + x.qty * kali); }
    for (const x of r.bahan) urai(x.produk, dalam + 1);
  };
  for (const b of [...barang].sort((a, z) => +!!bom.find((r) => r.produk === z.id) - +!!bom.find((r) => r.produk === a.id))) urai(b.id, 0);
  return barang.filter((b) => buat.has(b.id) || beli.has(b.id)).map((b) => ({ id: b.id, nama: b.nama, satuan: b.satuan, perlu: bulat3(perlu.get(b.id) ?? 0), ada: b.ada, datang: bulat3(b.datang + b.dibuat), cara: buat.has(b.id) ? 'buat' : 'beli', kurang: buat.get(b.id) ?? beli.get(b.id)!, bom: bom.find((r) => r.produk === b.id)?.id }));
}

export const aksi: Aksi = {
  'katalog.simpan': async (k, b) => {
    const d = z.object({ id, sku: opsional(40), jenis: z.enum(['barang', 'bahan', 'jadi']), lacak: z.enum(['tidak', 'lot', 'seri']), tunggu: z.number().int().min(0).max(365) }).parse(b), p = await kunciBarang(k.t, k.biz, d.id); sebelum(p);
    if (p.lacak !== d.lacak && p.stok > 0) throw new Galat('Cara pelacakan hanya bisa diubah saat stok kosong.', 409);
    await q(k.t, `update products set sku=$2,jenis=$3,lacak=$4,tunggu=$5 where id=$1`, [d.id, d.sku || null, d.jenis, d.lacak, d.tunggu]);
  },
  'lokasi.simpan': async (k, b) => {
    const d = z.object({ id: id.optional(), nama: teks('Nama lokasi', 40), jenis: z.enum(['gudang', 'produksi', 'karantina']) }).parse(b);
    const r = d.id ? await q(k.t, `update locations set nama=$3 where id=$1 and business_id=$2 returning id`, [d.id, k.biz, d.nama]) : await q(k.t, `insert into locations(business_id,nama,jenis) values($1,$2,$3) on conflict do nothing returning id`, [k.biz, d.nama, d.jenis]);
    if (!r.length) throw new Galat('Nama lokasi sudah dipakai.', 409);
  },
  'stok.pindah': async (k, b) => {
    const d = z.object({ lot: z.number().int(), ke: id, qty: positif }).parse(b);
    const [l] = await q<{ product_id: string; location_id: string; lot: string; qty: number }>(k.t, `select product_id,location_id,lot,qty from stock_lots where id=$1 and business_id=$2`, [d.lot, k.biz]);
    if (!l) throw new Galat('Stok tidak ditemukan.', 404);
    if (l.location_id === d.ke) throw new Galat('Lokasi tujuan sama dengan lokasi asal.');
    if (d.qty > l.qty) throw new Galat('Jumlah pindah melebihi stok di lokasi ini.');
    const [a] = await q<{ exp: string | null }>(k.t, `update stock_lots set qty=qty-$2 where id=$1 returning exp`, [d.lot, d.qty]);
    if (!(await q(k.t, `select 1 from locations where id=$1 and business_id=$2`, [d.ke, k.biz])).length) throw new Galat('Lokasi tidak ditemukan.', 404);
    await q(k.t, `insert into stock_lots(business_id,product_id,location_id,lot,exp,qty) values($1,$2,$3,$4,$5,$6) on conflict (product_id,location_id,lot) do update set qty=stock_lots.qty+excluded.qty`, [k.biz, l.product_id, d.ke, l.lot, a.exp, d.qty]);
  },
  'opname.catat': async (k, b) => {
    const d = z.object({ lot: z.number().int(), fisik: jumlah('Jumlah fisik').min(0, 'Jumlah fisik tidak boleh negatif.'), catatan: opsional() }).parse(b);
    const [l] = await q<{ product_id: string; location_id: string; lot: string; qty: number; exp: string | null; nama: string; satuan: string }>(k.t, `select l.*,p.nama,p.satuan from stock_lots l join products p on p.id=l.product_id where l.id=$1 and l.business_id=$2`, [d.lot, k.biz]);
    if (!l) throw new Galat('Stok tidak ditemukan.', 404);
    const beda = bulat3(d.fisik - l.qty);
    await buatDok(k, 'SOP', { status: 'selesai', data: { fisik: d.fisik, tercatat: l.qty, beda, catatan: d.catatan }, baris: [{ product_id: l.product_id, nama: l.nama, satuan: l.satuan, qty: d.fisik }] });
    if (!beda) return { pesan: 'Cocok. Hasil hitung tersimpan tanpa perubahan stok.' };
    const { nilai } = await gerak(k.t, k.biz, l.product_id, beda, 'koreksi', { lokasi: l.location_id, lot: l.lot, exp: l.exp, catatan: d.catatan, kedaluwarsa: true });
    await jurnal(k.t, k.biz, `Stock opname ${l.nama}`, [['1300', Math.sign(beda) * nilai], ['5200', -Math.sign(beda) * nilai]], { sumber: 'gudang' });
  },
  'pr.ramalan': async (k, b) => buatPr(k, { baris: z.object({ baris: z.array(z.object({ produk: id, qty: positif })).min(1) }).parse(b).baris, alasan: 'Ramalan kebutuhan', sumber: 'ramalan' }),
  'armada.simpan': async (k, b) => { const { id: i, ...d } = z.object({ id: id.optional(), nama: teks('Kendaraan'), pelat: teks('Nomor polisi', 15), muatan: opsional(40), servis: tanggal('Servis berikutnya').optional() }).parse(b); return simpanRekam(k, 'armada', i, d); },
  'trip.buat': async (k, b) => {
    const d = z.object({ armada: id.optional(), ekspedisi: opsional(60), sopir: opsional(60), kiriman: z.array(id).min(1, 'Pilih minimal satu surat jalan.'), rute: teks('Rute', 200), biaya: uang('Biaya'), akun: dompet }).parse(b);
    if (!d.armada && !d.ekspedisi) throw new Galat('Pilih armada sendiri atau isi nama ekspedisi.');
    const a = d.armada ? await ambilRekam(k, d.armada, 'armada') : null, nomor = [];
    for (const i of d.kiriman) { const x = await ambilDok(k, i, 'DO', ['dikirim']); nomor.push(noDok('DO', x.nomor)); await setDok(k, i, 'jalan'); }
    const r = await buatDok(k, 'TRIP', { status: 'jalan', total: d.biaya, data: { ...d, kendaraan: a ? `${a.data.nama} ${a.data.pelat}` : d.ekspedisi, nomor } });
    await kas(k.t, k.biz, 'keluar', d.akun, d.biaya, 'Transportasi', noDok('TRIP', r.nomor), { lawan: '6400', doc: r.id, cekSaldo: true });
    return r;
  },
  'trip.selesai': async (k, b) => { const t = await ambilDok(k, (b as { id: string }).id, 'TRIP', ['jalan']); for (const i of t.data.kiriman) await setDok(k, i, 'diterima', { diterima: hariIni() }); await setDok(k, t.id, 'selesai'); },

  'bom.simpan': async (k, b) => {
    const { id: i, ...d } = z.object({ id: id.optional(), produk: id, hasil: positif, menit: uang('Lama kerja'), tarif: uang('Upah per jam'), mesin: teks('Mesin atau meja kerja', 40), kapasitas: z.number().min(1, 'Kapasitas minimal 1 jam.').max(24), bahan: z.array(z.object({ produk: id, qty: positif })).min(1, 'Tambahkan minimal satu bahan.').max(50) }).parse(b);
    const p = await kunciBarang(k.t, k.biz, d.produk), bahan = [], semua = await reseps(k);
    for (const x of d.bahan) { const m = await kunciBarang(k.t, k.biz, x.produk); bahan.push({ ...x, nama: m.nama, satuan: m.satuan }); }
    const memuat = (pid: string, lihat = new Set<string>()): boolean => pid === d.produk || (!lihat.has(pid) && !!lihat.add(pid) && !!semua.find((r) => r.produk === pid && r.id !== i)?.bahan.some((x) => memuat(x.produk, lihat)));
    if (bahan.some((x) => memuat(x.produk))) throw new Galat('Barang jadi tidak boleh menjadi bahan untuk dirinya sendiri.');
    if (semua.some((r) => r.produk === d.produk && r.id !== i)) throw new Galat(`Resep ${p.nama} sudah ada. Ubah resep yang ada.`, 409);
    await q(k.t, `update products set jenis='jadi' where id=$1`, [p.id]);
    return simpanRekam(k, 'bom', i, { ...d, bahan, nama_produk: p.nama, satuan: p.satuan, nama: p.nama });
  },
  'mo.buat': async (k, b) => {
    const d = z.object({ bom: id, qty: positif, jadwal: tanggal('Jadwal') }).parse(b), r = (await ambilRekam(k, d.bom, 'bom')).data as unknown as Resep, kali = d.qty / r.hasil;
    return buatDok(k, 'MO', { status: 'rencana', jatuh: d.jadwal, data: { produk: r.produk, nama: r.nama_produk, qty: d.qty, mesin: r.mesin, tarif: r.tarif, menit: Math.round(r.menit * kali), jam: 0, jadi: 0 }, baris: r.bahan.map((x) => ({ product_id: x.produk, nama: x.nama, satuan: x.satuan, qty: Math.max(.001, bulat3(x.qty * kali)) })) });
  },
  'mo.bahan': async (k, b) => {
    const m = await ambilDok(k, (b as { id: string }).id, 'MO', ['rencana']), area = await lokasiUtama(k.t, k.biz, 'produksi'); let nilai = 0;
    for (const x of m.baris) { const g = await pindah(k, x.product_id!, undefined, area, x.qty, { doc: m.id, jenis: 'bahan' }); nilai += g.nilai; await q(k.t, `update document_lines set selesai=qty where id=$1`, [x.id]); }
    await jurnal(k.t, k.biz, `Bahan untuk ${noDok('MO', m.nomor)}`, [['1310', nilai], ['1300', -nilai]], { sumber: 'produksi', ref: m.id });
    await setDok(k, m.id, 'siap', { nilai });
  },
  'mo.progres': async (k, b) => {
    const d = z.object({ id, jam: z.number().min(0).max(1000), jadi: jumlah('Jumlah jadi').min(0) }).parse(b), m = await ambilDok(k, d.id, 'MO', ['siap', 'dikerjakan']);
    if (d.jam + d.jadi === 0) throw new Galat('Isi jam kerja atau jumlah yang sudah jadi.');
    await setDok(k, m.id, 'dikerjakan', { jam: bulat3(m.data.jam + d.jam), jadi: bulat3(m.data.jadi + d.jadi) });
  },
  'mutu.catat': async (k, b) => {
    const d = z.object({ dok: id, tahap: z.enum(['masuk', 'proses', 'akhir'], 'Pilih tahap.'), baik: jumlah('Lolos').min(0), gagal: jumlah('Gagal').min(0), catatan: opsional() }).parse(b);
    if (d.baik + d.gagal === 0) throw new Galat('Isi jumlah yang diperiksa.');
    const x = await ambilDok(k, d.dok, d.tahap === 'masuk' ? 'GR' : 'MO'), maks = x.jenis === 'GR' ? x.baris.reduce((a, l) => a + l.qty, 0) : x.data.qty;
    if (x.jenis === 'MO' && x.status !== 'dikerjakan') throw new Galat('Inspeksi hanya untuk perintah kerja yang sedang dikerjakan.', 409);
    if (d.baik + d.gagal > maks) throw new Galat(`Jumlah yang diperiksa melebihi isi dokumen (${maks}).`);
    if (d.tahap === 'akhir') await setDok(k, x.id, x.status, { qc: { baik: d.baik, gagal: d.gagal } });
    return simpanRekam(k, 'mutu', undefined, { ...d, nomor: noDok(x.jenis, x.nomor), nama: x.data.nama ?? x.baris.map((l) => l.nama).join(', ') }, d.gagal ? 'selisih' : 'selesai');
  },
  'mo.tutup': async (k, b) => {
    const m = await ambilDok(k, (b as { id: string }).id, 'MO', ['dikerjakan']);
    if (!m.data.qc) throw new Galat('Catat inspeksi mutu tahap akhir dulu di layar Kontrol mutu.', 409);
    if (!m.data.qc.baik) throw new Galat('Tidak ada hasil yang lolos mutu. Batalkan perintah kerja ini supaya bahannya bisa dihitung ulang.', 409);
    const area = await lokasiUtama(k.t, k.biz, 'produksi'); let bahan = 0;
    for (const x of m.baris) bahan += (await gerak(k.t, k.biz, x.product_id!, -x.qty, 'dipakai', { lokasi: area, doc: m.id, kedaluwarsa: true })).nilai;
    const upah = Math.round(m.data.jam * m.data.tarif), biaya = bahan + upah, baik = m.data.qc.baik;
    const p = await kunciBarang(k.t, k.biz, m.data.produk);
    await gerak(k.t, k.biz, p.id, baik, 'produksi', { modal: biaya / baik, doc: m.id, lot: p.lacak === 'tidak' ? '' : p.lacak === 'lot' ? noDok('MO', m.nomor) : Array.from({ length: baik }, (_, n) => `${noDok('MO', m.nomor)}-${n + 1}`).join(',') });
    // Bahan keluar dari akun proses senilai saat diserahkan; beda karena harga rata-rata bergerak kembali ke persediaan.
    await jurnal(k.t, k.biz, `Selesai ${noDok('MO', m.nomor)}, ${p.nama}`, [['1300', biaya], ['1300', m.data.nilai - bahan], ['1310', -m.data.nilai], ['5400', -upah]], { sumber: 'produksi', ref: m.id });
    await setDok(k, m.id, 'selesai', { bahan, upah, hpp: Math.round(biaya / baik) });
    return { nomor: noDok('MO', m.nomor), pesan: `Harga pokok ${p.nama} dari produksi ini Rp${Math.round(biaya / baik).toLocaleString('id-ID')} per ${p.satuan}.` };
  },
  'mo.batal': async (k, b) => {
    const m = await ambilDok(k, (b as { id: string }).id, 'MO', ['rencana', 'siap', 'dikerjakan']);
    if (m.status !== 'rencana') { const area = await lokasiUtama(k.t, k.biz, 'produksi'), g = await lokasiUtama(k.t, k.biz); for (const x of m.baris) await pindah(k, x.product_id!, area, g, x.qty, { doc: m.id, jenis: 'bahan' }); await jurnal(k.t, k.biz, `Batal ${noDok('MO', m.nomor)}`, [['1300', m.data.nilai], ['1310', -m.data.nilai]], { sumber: 'produksi', ref: m.id }); }
    await setDok(k, m.id, 'batal');
  },
};

export const baca: Baca = {
  stoklokasi: async (k) => ({ rows: await q(k.t, `select l.id,p.nama,p.satuan,p.sku,o.nama lokasi,o.jenis,l.lot,l.exp,l.qty from stock_lots l join products p on p.id=l.product_id join locations o on o.id=l.location_id where l.business_id=$1 and l.qty>0 order by lower(p.nama),o.created_at`, [k.biz]), opsi: await opsi(k, 'lokasi') }),
  lot: async (k) => ({ rows: await q(k.t, `select l.id,p.nama,p.satuan,o.nama lokasi,l.lot,l.exp,l.qty,l.exp-(now() at time zone 'Asia/Jakarta')::date sisa from stock_lots l join products p on p.id=l.product_id join locations o on o.id=l.location_id where l.business_id=$1 and l.qty>0 and (l.lot<>'' or l.exp is not null) order by l.exp nulls last`, [k.biz]) }),
  mutasi: async (k) => ({ rows: await q(k.t, `select m.id,p.nama,p.satuan,m.jenis,m.qty,m.catatan,m.created_at,(select d.jenis||'-'||lpad(d.nomor::text,4,'0') from documents d where d.id=m.doc_id) dok,(select 'Nota '||s.nomor from sales s where s.id=m.sale_id) nota from stock_moves m join products p on p.id=m.product_id where m.business_id=$1 order by m.id desc limit 200`, [k.biz]) }),
  lokasi: async (k) => ({ rows: await q(k.t, `select o.id,o.nama,o.jenis,count(l.id) filter (where l.qty>0)::int isi from locations o left join stock_lots l on l.location_id=o.id where o.business_id=$1 group by o.id order by o.created_at`, [k.biz]) }),
  katalog: async (k) => ({ rows: await q(k.t, `select id,nama,satuan,sku,jenis,lacak,tunggu,stok,harga from products where business_id=$1 and not arsip order by lower(nama)`, [k.biz]) }),
  ramalan: async (k) => {
    const r = await q<{ id: string; nama: string; satuan: string; stok: number; stok_min: number; tunggu: number; kini: number; lalu: number; umur: number; datang: number }>(k.t, `select p.id,p.nama,p.satuan,p.stok,p.stok_min,p.tunggu,
      -coalesce(sum(m.qty) filter (where m.created_at > now()-interval '30 days'),0) kini, -coalesce(sum(m.qty) filter (where m.created_at <= now()-interval '30 days'),0) lalu,
      greatest(1, least(30, extract(day from now()-p.created_at)+1))::int umur,
      coalesce((select sum(l.qty-l.selesai) from document_lines l join documents d on d.id=l.doc_id where l.product_id=p.id and (d.jenis='PO' and d.status in ('dipesan','sebagian') or d.jenis='PR' and d.status in ('menunggu','disetujui','sebagian'))),0) datang
      from products p left join stock_moves m on m.product_id=p.id and m.jenis in ('jual','kirim','batal','dipakai') and m.created_at > now()-interval '60 days' where p.business_id=$1 and not p.arsip group by p.id order by lower(p.nama)`, [k.biz]);
    // Rata-rata harian 30 hari terakhir, digeser setengah dari tren terhadap 30 hari sebelumnya.
    return { rows: r.map((x) => { const tren = x.lalu > 0 ? Math.max(-.5, Math.min(1, (x.kini - x.lalu) / x.lalu)) : 0, harian = (x.kini / x.umur) * (1 + tren / 2), butuh = harian * (30 + x.tunggu) + x.stok_min; return { ...x, tren, ramal: bulat3(harian * 30), habis: harian > 0 ? Math.floor(x.stok / harian) : null, saran: Math.max(0, Math.ceil(butuh - x.stok - x.datang)) }; }) };
  },
  armada: async (k) => ({ rows: await daftarRekam(k, 'armada') }),
  trip: async (k) => ({ rows: await daftarDok(k, 'TRIP'), kiriman: await daftarDok(k, 'DO', { status: ['dikirim'] }), opsi: await opsi(k, 'armada') }),
  bom: async (k) => ({ rows: await reseps(k), opsi: await opsi(k, 'barang') }),
  mrp: async (k) => ({ rows: await hitungMrp(k) }),
  mo: async (k) => {
    const rows = await daftarDok(k, 'MO'), bom = await reseps(k), beban = new Map<string, number>();
    for (const r of rows) if (['rencana', 'siap', 'dikerjakan'].includes(r.status)) beban.set(r.data.mesin, (beban.get(r.data.mesin) ?? 0) + Math.max(0, r.data.menit / 60 - r.data.jam));
    return { rows, mesin: [...beban].map(([nama, jam]) => ({ nama, jam: bulat3(jam), kapasitas: bom.find((b) => b.mesin === nama)?.kapasitas ?? 8 })), opsi: { bom: bom.map((b) => ({ id: b.id, nama: `${b.nama_produk}, hasil ${b.hasil}` })) } };
  },
  mutu: async (k) => ({ rows: await daftarRekam(k, 'mutu'), opsi: { dok: [...(await daftarDok(k, 'MO', { status: ['dikerjakan'] })).map((d) => ({ id: d.id, nama: `${noDok('MO', d.nomor)} ${d.data.nama}` })), ...(await daftarDok(k, 'GR', { batas: 50 })).map((d) => ({ id: d.id, nama: `${noDok('GR', d.nomor)} ${d.kontak_nama}` }))] } }),
};
