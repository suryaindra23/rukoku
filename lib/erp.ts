import { z } from 'zod';
import { Galat } from './api';
import { CAT, HADIAH_ANTAR, BATAS_ANTAR_DETIK, MAKS_ANTAR_PER_HARI, KATEGORI_KELUAR, KATEGORI_MASUK, tingkat, type KodeCat, type Tempat } from './aturan';
import { db, q } from './db';
import { akhirBulan, gerak, hadiah, HARI, HARI_INI, hariIni, id, jumlah, jurnal, kas, kunciBarang, saldoKas, sebelum, setelan, teks, tersedia, uang, ubah } from './inti';
import type { Peran } from './modul';
import { LAWAN } from './siap';

const catatan = z.string().trim().max(200, 'Catatan terlalu panjang.').optional();

export type Produk = { id: string; nama: string; satuan: string; harga: number; modal: number; stok: number; stok_min: number; jenis: string; bebas: number };

export async function daftarProduk(biz: string) {
  return q<Produk>(await db(), `select p.id,p.nama,p.satuan,p.harga,p.modal,p.stok,p.stok_min,p.jenis,
    greatest(0, coalesce((select sum(l.qty) from stock_lots l join locations o on o.id=l.location_id where l.product_id=p.id and o.jenis='gudang' and (l.exp is null or l.exp >= ${HARI_INI})),0)
      - coalesce((select sum(l.qty-l.selesai) from document_lines l join documents d on d.id=l.doc_id where l.product_id=p.id and d.jenis='SO' and d.status in ('dipesan','sebagian')),0)) bebas
    from products p where p.business_id=$1 and not p.arsip order by lower(p.nama)`, [biz]);
}

const Dasar = z.object({ nama: teks('Nama barang'), satuan: teks('Satuan', 12), harga: uang('Harga jual'), stok_min: jumlah('Batas stok').min(0, 'Batas stok tidak boleh negatif.') });
const ProdukBaru = Dasar.extend({ modal: uang('Harga modal'), stok: jumlah('Stok awal').min(0, 'Stok awal tidak boleh negatif.') });

export async function tambahProduk(biz: string, body: unknown) {
  const p = ProdukBaru.parse(body);
  return ubah(biz, async (t) => {
    const [r] = await q<{ id: string }>(t, `insert into products(business_id,nama,satuan,harga,modal,stok,stok_min) values($1,$2,$3,$4,$5,0,$6) returning id`,
      [biz, p.nama, p.satuan, p.harga, p.modal, p.stok_min]);
    if (p.stok > 0) {
      const { nilai } = await gerak(t, biz, r.id, p.stok, 'awal', { modal: p.modal });
      await jurnal(t, biz, `Stok awal ${p.nama}`, [['1300', nilai], ['3100', -nilai]]);
    }
    return { id: r.id, xp: await hadiah(t, biz, 'gudang', 'produk', 10, 10) };
  });
}

export async function ubahProduk(biz: string, pid: string, body: unknown) {
  id.parse(pid);
  const p = z.union([z.object({ arsip: z.literal(true) }), Dasar]).parse(body);
  return ubah(biz, async (t) => {
    const lama = await kunciBarang(t, biz, pid); sebelum(lama);
    if ('arsip' in p) {
      if (lama.stok > 0) throw new Galat(`Masih ada stok ${lama.stok} ${lama.satuan}. Habiskan atau hitung ulang jadi nol dulu.`, 409);
      await q(t, `update products set arsip=true where id=$1`, [pid]);
    } else await q(t, `update products set nama=$2,satuan=$3,harga=$4,stok_min=$5 where id=$1`, [pid, p.nama, p.satuan, p.harga, p.stok_min]);
  });
}

const Stok = z.discriminatedUnion('jenis', [
  z.object({ jenis: z.literal('beli'), produk: id, qty: jumlah('Jumlah').positive('Jumlah harus lebih dari nol.'), modal: uang('Harga beli'), akun: z.enum(['kas', 'bank']) }),
  z.object({ jenis: z.literal('koreksi'), produk: id, stok: jumlah('Stok fisik').min(0, 'Stok fisik tidak boleh negatif.'), catatan }),
]);

export async function ubahStok(biz: string, body: unknown) {
  const s = Stok.parse(body);
  return ubah(biz, async (t) => {
    const p = await kunciBarang(t, biz, s.produk);
    if (s.jenis === 'beli') {
      if (p.lacak !== 'tidak') throw new Galat(`${p.nama} memakai nomor lot atau seri. Terima lewat Pembelian supaya nomornya tercatat.`);
      const { nilai } = await gerak(t, biz, p.id, s.qty, 'beli', { modal: s.modal });
      await kas(t, biz, 'keluar', s.akun, nilai, 'Belanja stok', p.nama, { lawan: '1300' });
      return { xp: await hadiah(t, biz, 'gudang', 'beli', 15, 10) };
    }
    const beda = Number((s.stok - p.stok).toFixed(3));
    if (beda === 0) throw new Galat('Stok fisik sama dengan catatan. Tidak ada yang diubah.');
    const { nilai } = await gerak(t, biz, p.id, beda, 'koreksi', { catatan: s.catatan || null, kedaluwarsa: true });
    await jurnal(t, biz, `Selisih hitung ${p.nama}`, [['1300', Math.sign(beda) * nilai], ['5200', -Math.sign(beda) * nilai]]);
    return { xp: await hadiah(t, biz, 'gudang', 'koreksi', 5, 5) };
  });
}

const Jual = z.object({
  kunci: id, metode: z.enum(['tunai', 'qris', 'transfer', 'utang']), pelanggan: z.string().trim().max(80).optional(), total: uang('Total'),
  isi: z.array(z.object({ produk: id, qty: jumlah('Jumlah').positive('Jumlah harus lebih dari nol.') })).min(1, 'Keranjang masih kosong.').max(200),
}).refine((j) => j.metode !== 'utang' || j.pelanggan, 'Isi nama pelanggan untuk penjualan utang.')
  .refine((j) => new Set(j.isi.map((i) => i.produk)).size === j.isi.length, 'Ada barang ganda di keranjang.');

export async function jual(biz: string, body: unknown) {
  const j = Jual.parse(body);
  return ubah(biz, async (t) => {
    const [ada] = await q<{ nomor: number }>(t, `select nomor from sales where business_id=$1 and kunci=$2`, [biz, j.kunci]);
    if (ada) return { nomor: ada.nomor, xp: 0 };
    const baris = [];
    for (const i of j.isi) {
      const p = await kunciBarang(t, biz, i.produk), bebas = await tersedia(t, p.id);
      if (bebas < i.qty) throw new Galat(`${p.nama} yang bisa dijual tinggal ${Math.max(0, bebas)} ${p.satuan}.`, 409);
      baris.push({ p, qty: i.qty, sub: Math.round(p.harga * i.qty), hpp: Math.round(p.modal * i.qty) });
    }
    const total = baris.reduce((a, b) => a + b.sub, 0);
    if (total !== j.total) throw new Galat('Harga barang berubah. Muat ulang kasir, lalu periksa totalnya.', 409);
    // Harga di kasir sudah termasuk PPN kalau usaha berstatus PKP.
    const st = await setelan(t, biz), ppn = st.pkp ? Math.round(total * st.ppn / (100 + st.ppn)) : 0, hpp = baris.reduce((a, b) => a + b.hpp, 0);
    const [s] = await q<{ id: string; nomor: number }>(t,
      `insert into sales(business_id,nomor,kunci,pelanggan,metode,total,hpp,dibayar,ppn)
       values($1,(select coalesce(max(nomor),0)+1 from sales where business_id=$1),$2,$3,$4,$5,$6,$7,$8) returning id,nomor`,
      [biz, j.kunci, j.pelanggan || null, j.metode, total, hpp, j.metode === 'utang' ? 0 : total, ppn]);
    for (const b of baris) {
      await q(t, `insert into sale_items values($1,$2,$3,$4,$5,$6)`, [s.id, b.p.id, b.p.nama, b.qty, b.p.harga, b.p.modal]);
      await gerak(t, biz, b.p.id, -b.qty, 'jual', { sale: s.id });
    }
    const dompet = j.metode === 'tunai' ? 'kas' : 'bank';
    if (j.metode !== 'utang') await kas(t, biz, 'masuk', dompet, total, 'Penjualan', `Nota ${s.nomor}`, { lawan: null, sale: s.id });
    await jurnal(t, biz, `Penjualan nota ${s.nomor}`, [[j.metode === 'utang' ? '1200' : dompet === 'kas' ? '1100' : '1110', total], ['4100', ppn - total], ['2200', -ppn], ['5100', hpp], ['1300', -hpp]], { sumber: 'kasir', ref: s.id });
    return { nomor: s.nomor, xp: await hadiah(t, biz, 'toko', 'jual', 10, 20) };
  });
}

export async function daftarPenjualan(biz: string) {
  return q(await db(), `select s.id,nomor,pelanggan,metode,total,dibayar,batal_at,s.created_at,
      (select string_agg(i.nama || ' x' || trim_scale(i.qty), ', ') from sale_items i where i.sale_id=s.id) isi
    from sales s where business_id=$1 order by nomor desc limit 50`, [biz]);
}

export async function batalkan(biz: string, sid: string) {
  id.parse(sid);
  return ubah(biz, async (t) => {
    const [s] = await q<{ nomor: number; total: number; dibayar: number; ppn: number; hpp: number }>(t, `update sales set batal_at=now() where id=$1 and business_id=$2 and batal_at is null returning nomor,total,dibayar,ppn,hpp`, [sid, biz]);
    if (!s) throw new Galat('Nota tidak ditemukan atau sudah dibatalkan.', 404);
    for (const i of await q<{ product_id: string; qty: number; modal: number }>(t, `select product_id,qty,modal from sale_items where sale_id=$1`, [sid]))
      await gerak(t, biz, i.product_id, i.qty, 'batal', { modal: i.modal, sale: sid });
    const uangMasuk = await q<{ akun: 'kas' | 'bank'; n: number }>(t, `select akun,sum(jumlah)::bigint n from cash_entries where sale_id=$1 and arah='masuk' group by akun`, [sid]);
    for (const u of uangMasuk) await kas(t, biz, 'keluar', u.akun, u.n, 'Pembatalan nota', `Nota ${s.nomor}`, { lawan: null, sale: sid });
    await jurnal(t, biz, `Batal nota ${s.nomor}`, [...uangMasuk.map((u): [string, number] => [u.akun === 'kas' ? '1100' : '1110', -u.n]),
      ['1200', s.dibayar - s.total], ['4100', s.total - s.ppn], ['2200', s.ppn], ['5100', -s.hpp], ['1300', s.hpp]], { sumber: 'kasir', ref: sid });
  });
}

const Kas = z.object({ arah: z.enum(['masuk', 'keluar']), akun: z.enum(['kas', 'bank']), jumlah: uang('Jumlah', 1), kategori: z.string(), catatan })
  .refine((k) => (k.arah === 'masuk' ? KATEGORI_MASUK : KATEGORI_KELUAR as readonly string[]).includes(k.kategori as never), 'Pilih kategori.');

export async function catatKas(biz: string, body: unknown) {
  const k = Kas.parse(body);
  return ubah(biz, async (t) => {
    await kas(t, biz, k.arah, k.akun, k.jumlah, k.kategori, k.catatan || null, { lawan: LAWAN[k.kategori] });
    return { xp: await hadiah(t, biz, 'bank', 'kas', 10, 10) };
  });
}

const Bayar = z.object({ nota: id, jumlah: uang('Jumlah bayar', 1), akun: z.enum(['kas', 'bank']) });

export async function bayarPiutang(biz: string, body: unknown) {
  const b = Bayar.parse(body);
  return ubah(biz, async (t) => {
    const [s] = await q<{ nomor: number; sisa: number; pelanggan: string }>(t, `select nomor,total-dibayar sisa,pelanggan from sales where id=$1 and business_id=$2 and batal_at is null for update`, [b.nota, biz]);
    if (!s) throw new Galat('Nota tidak ditemukan.', 404);
    if (b.jumlah > s.sisa) throw new Galat('Jumlah bayar melebihi sisa utang.');
    await q(t, `update sales set dibayar=dibayar+$2 where id=$1`, [b.nota, b.jumlah]);
    await kas(t, biz, 'masuk', b.akun, b.jumlah, 'Pelunasan utang', `${s.pelanggan}, nota ${s.nomor}`, { lawan: '1200', sale: b.nota });
    return { xp: await hadiah(t, biz, 'bank', 'pelunasan', 10, 10) };
  });
}

const PIUTANG = `select id,nomor,pelanggan,total-dibayar sisa,created_at from sales where business_id=$1 and batal_at is null and dibayar<total order by created_at`;

/** Total per akun dari buku besar. Pendapatan bernilai negatif karena kredit. */
export async function perAkun(biz: string, dari: string, sampai: string) {
  const r = await q<{ akun: string; n: number }>(await db(), `select l.akun, sum(l.nilai)::bigint n from journal_lines l join journals j on j.id=l.journal_id where l.business_id=$1 and j.tanggal between $2 and $3 group by l.akun`, [biz, dari, sampai]);
  const jml = (awal: string) => r.filter((x) => x.akun.startsWith(awal)).reduce((a, x) => a + x.n, 0);
  return { baris: r, jml };
}
export async function labaBulan(biz: string, bulan: string) {
  const { jml } = await perAkun(biz, bulan + '-01', akhirBulan(bulan));
  const omzet = -jml('41'), pendapatan = -jml('42') - jml('43'), hpp = jml('51'), selisih = -(jml('52') + jml('53') + jml('54')), beban = jml('6');
  return { omzet, hpp, beban, pendapatan, selisih, bersih: omzet - hpp - beban + pendapatan + selisih };
}

export async function bank(biz: string) {
  const d = await db();
  return {
    saldo: await saldoKas(d, biz), piutang: await q(d, PIUTANG, [biz]),
    catatan: await q(d, `select id,arah,akun,jumlah,kategori,catatan,created_at from cash_entries where business_id=$1 order by id desc limit 60`, [biz]),
    laba: await labaBulan(biz, hariIni().slice(0, 7)),
  };
}

export type HariJual = { hari: string; omzet: number; hpp: number; nota: number };
export async function harian(biz: string, n: number) {
  return q<HariJual>(await db(),
    `select to_char(g,'YYYY-MM-DD') hari,
      coalesce((select -sum(l.nilai) from journal_lines l join journals j on j.id=l.journal_id where l.business_id=$1 and j.tanggal=g::date and l.akun like '4%' and l.akun<>'4200'),0)::bigint omzet,
      coalesce((select sum(l.nilai) from journal_lines l join journals j on j.id=l.journal_id where l.business_id=$1 and j.tanggal=g::date and l.akun='5100'),0)::bigint hpp,
      (select count(*)::int from sales s where s.business_id=$1 and s.batal_at is null and (s.created_at at time zone 'Asia/Jakarta')::date=g::date)
        + (select count(*)::int from documents d where d.business_id=$1 and d.jenis='INV' and d.tanggal=g::date) nota
     from generate_series(${HARI_INI} - $2::int, ${HARI_INI}, interval '1 day') g order by g`, [biz, n - 1]);
}

export async function ringkasan(biz: string) {
  const d = await db();
  const [{ produk }] = await q<{ produk: number }>(d, `select count(*)::int produk from products where business_id=$1 and not arsip`, [biz]);
  return {
    hari: await harian(biz, 7), saldo: await saldoKas(d, biz), produk, piutang: await q(d, PIUTANG, [biz]),
    menipis: await q(d, `select id,nama,satuan,stok,stok_min from products where business_id=$1 and not arsip and stok<=stok_min order by stok limit 20`, [biz]),
  };
}

export async function kota(biz: string, peran: Peran = 'pemilik') {
  const d = await db();
  const [b] = await q<{ nama: string; koin: number; cat: KodeCat; cat_dimiliki: KodeCat[] }>(d, `select nama,koin,cat,cat_dimiliki from businesses where id=$1`, [biz]);
  const xp = await q<{ tempat: Tempat; xp: number }>(d, `select tempat, sum(xp)::int xp from game_events where business_id=$1 group by tempat`, [biz]);
  const jenis = (await q<{ jenis: string }>(d, `select distinct jenis from game_events where business_id=$1 and ${HARI}=${HARI_INI}`, [biz])).map((r) => r.jenis);
  const [{ antar }] = await q<{ antar: number }>(d, `select count(*)::int antar from deliveries where business_id=$1 and (selesai at time zone 'Asia/Jakarta')::date=${HARI_INI}`, [biz]);
  const t = (n: Tempat) => tingkat(xp.find((x) => x.tempat === n)?.xp ?? 0);
  return {
    ...b, peran, tingkat: { toko: t('toko'), gudang: t('gudang'), bank: t('bank') },
    tugas: { jual: jenis.includes('jual'), kas: jenis.includes('kas'), antar: antar > 0 }, sisaAntar: Math.max(0, MAKS_ANTAR_PER_HARI - antar),
  };
}
export type Kota = Awaited<ReturnType<typeof kota>>;

const Antar = z.discriminatedUnion('aksi', [
  z.object({ aksi: z.literal('mulai'), tujuan: z.number().int().min(0).max(50) }),
  z.object({ aksi: z.literal('selesai'), id }),
]);

export async function antar(biz: string, body: unknown) {
  const a = Antar.parse(body);
  return ubah(biz, async (t) => {
    if (a.aksi === 'mulai') {
      const [{ n }] = await q<{ n: number }>(t, `select count(*)::int n from deliveries where business_id=$1 and (selesai at time zone 'Asia/Jakarta')::date=${HARI_INI}`, [biz]);
      if (n >= MAKS_ANTAR_PER_HARI) throw new Galat('Paket hari ini sudah habis. Datang lagi besok.', 409);
      await q(t, `delete from deliveries where business_id=$1 and selesai is null`, [biz]);
      const [r] = await q<{ id: string }>(t, `insert into deliveries(business_id,tujuan) values($1,$2) returning id`, [biz, a.tujuan]);
      return r;
    }
    const [r] = await q<{ detik: number }>(t, `update deliveries set selesai=now() where id=$1 and business_id=$2 and selesai is null
      and now()-mulai between interval '2 seconds' and make_interval(secs => $3) returning extract(epoch from now()-mulai)::float8 detik`, [a.id, biz, BATAS_ANTAR_DETIK + 5]);
    if (!r) throw new Galat('Waktu antar habis. Ambil paket baru di Pos.', 409);
    await q(t, `update businesses set koin=koin+$2 where id=$1`, [biz, HADIAH_ANTAR]);
    return { koin: HADIAH_ANTAR };
  });
}

export async function gantiCat(biz: string, body: unknown) {
  const { cat } = z.object({ cat: z.enum(Object.keys(CAT) as [KodeCat, ...KodeCat[]], 'Cat tidak dikenal.') }).parse(body);
  return ubah(biz, async (t) => {
    const [b] = await q<{ koin: number; cat_dimiliki: string[] }>(t, `select koin,cat_dimiliki from businesses where id=$1`, [biz]);
    const punya = b.cat_dimiliki.includes(cat);
    if (!punya && b.koin < CAT[cat].harga) throw new Galat(`Koin kurang ${CAT[cat].harga - b.koin}.`, 409);
    await q(t, `update businesses set cat=$2, koin=koin-$3, cat_dimiliki=$4 where id=$1`, [biz, cat, punya ? 0 : CAT[cat].harga, punya ? b.cat_dimiliki : [...b.cat_dimiliki, cat]]);
  });
}
