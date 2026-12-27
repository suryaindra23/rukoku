import { z } from 'zod';
import { Galat } from './api';
import { db, q, type Tx } from './db';
import type { Peran } from './modul';
import { pelaku } from './pelaku';

export const uang = (nama: string, min = 0) => z.number({ error: `${nama} harus berupa angka.` }).int(`${nama} harus bilangan bulat.`)
  .min(min, min ? `${nama} harus lebih dari nol.` : `${nama} tidak boleh negatif.`).max(1e11, `${nama} terlalu besar.`);
export const jumlah = (nama: string) => z.number({ error: `${nama} harus berupa angka.` }).max(1e7, `${nama} terlalu besar.`)
  .refine((n) => Math.abs(n * 1000 - Math.round(n * 1000)) < 1e-6, `${nama} maksimal tiga angka di belakang koma.`);
export const teks = (nama: string, maks = 80) => z.string({ error: `${nama} wajib diisi.` }).trim().min(1, `${nama} wajib diisi.`).max(maks, `${nama} terlalu panjang.`);
export const opsional = (maks = 200) => z.string().trim().max(maks, 'Isian terlalu panjang.').optional();
export const id = z.uuid('Data tidak dikenal.');
export const tanggal = (nama: string) => z.iso.date(`${nama} belum benar.`);
export const bulan = z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/, 'Pilih bulan.');
export const dompet = z.enum(['kas', 'bank'], 'Pilih kas atau bank.');

export type K = { t: Tx; biz: string; uid: string | null; nama: string; peran: Peran };
export type Isi = Record<string, unknown>;
export type Baca = Record<string, (k: K, p: URLSearchParams) => Promise<unknown>>;
export type Aksi = Record<string, (k: K, b: unknown) => Promise<unknown>>;

/** Tanggal di Jakarta. */
export const hariIni = (geser = 0) => new Date(Date.now() + 7 * 3600e3 + geser * 86400e3).toISOString().slice(0, 10);
export const HARI = `(created_at at time zone 'Asia/Jakarta')::date`;
export const HARI_INI = `(now() at time zone 'Asia/Jakarta')::date`;
export const akhirBulan = (b: string) => new Date(Date.UTC(+b.slice(0, 4), +b.slice(5, 7), 0)).toISOString().slice(0, 10);

/** Semua perubahan satu usaha berjalan berurutan, dan jejak auditnya tersimpan dalam transaksi yang sama. */
export async function ubah<T>(biz: string, fn: (t: Tx) => Promise<T>) {
  return (await db()).transaction(async (t) => {
    await q(t, `select 1 from businesses where id=$1 for update`, [biz]);
    const r = await fn(t);
    const p = pelaku.getStore();
    if (p) await q(t, `insert into audit_logs(business_id,user_id,nama,peran,aksi,data) values($1,$2,$3,$4,$5,$6)`,
      [biz, p.uid, p.nama, p.peran, p.aksi, JSON.stringify({ isi: p.data ?? {}, ...(p.sebelum ? { sebelum: p.sebelum } : {}), ...((r as { nomor?: unknown })?.nomor ? { nomor: (r as { nomor: unknown }).nomor } : {}) })]);
    return r;
  });
}
export const sebelum = (x: unknown) => { const p = pelaku.getStore(); if (p) p.sebelum = x; };

export type Setelan = { pkp: boolean; ppn: number; batas_setuju: number; online: boolean; pph_op: boolean };
export async function setelan(t: Tx, biz: string): Promise<Setelan> {
  const [b] = await q<{ setelan: Partial<Setelan> }>(t, `select setelan from businesses where id=$1`, [biz]);
  return { pkp: false, ppn: 11, batas_setuju: 10_000_000, online: false, pph_op: true, ...b.setelan };
}

/** Mencatat jurnal. Nilai positif = debit, negatif = kredit. */
export async function jurnal(t: Tx, biz: string, ket: string, baris: [string, number][], o: { tanggal?: string; sumber?: string; ref?: string } = {}) {
  const isi = baris.map(([a, n]) => [a, Math.round(n)] as const).filter(([, n]) => n !== 0);
  if (!isi.length) return;
  if (isi.reduce((a, [, n]) => a + n, 0) !== 0) throw new Error(`Jurnal tidak seimbang: ${ket}`);
  const tgl = o.tanggal ?? hariIni();
  if ((await q(t, `select 1 from period_locks where business_id=$1 and bulan=$2`, [biz, tgl.slice(0, 7)])).length)
    throw new Galat(`Periode ${tgl.slice(0, 7)} sudah dikunci. Pakai tanggal di bulan yang masih terbuka.`, 409);
  const [j] = await q<{ id: number }>(t, `insert into journals(business_id,nomor,tanggal,ket,sumber,ref,user_nama)
    values($1,(select coalesce(max(nomor),0)+1 from journals where business_id=$1),$2,$3,$4,$5,$6) returning id`,
    [biz, tgl, ket, o.sumber ?? 'otomatis', o.ref ?? null, pelaku.getStore()?.nama ?? 'Sistem']);
  for (const [a, n] of isi) await q(t, `insert into journal_lines values($1,$2,$3,$4)`, [j.id, biz, a, n]);
}

export const AKUN_KAS = { kas: '1100', bank: '1110' } as const;
export async function saldoKas(t: Tx, biz: string) {
  const [s] = await q<{ kas: number; bank: number }>(t, `select coalesce(sum(case when arah='masuk' then jumlah else -jumlah end) filter (where akun='kas'),0) kas,
    coalesce(sum(case when arah='masuk' then jumlah else -jumlah end) filter (where akun='bank'),0) bank from cash_entries where business_id=$1`, [biz]);
  return s;
}
/** Mencatat uang masuk atau keluar beserta jurnalnya. lawan: akun pasangan, atau null bila jurnal dibuat pemanggil. */
export async function kas(t: Tx, biz: string, arah: 'masuk' | 'keluar', akun: 'kas' | 'bank', n: number, kategori: string, ket: string | null, o: { lawan: string | null; sale?: string; doc?: string; cekSaldo?: boolean }) {
  if (n <= 0) return 0;
  if (o.cekSaldo && (await saldoKas(t, biz))[akun] < n) throw new Galat(`Saldo ${akun === 'kas' ? 'tunai' : 'rekening'} tidak cukup untuk Rp${n.toLocaleString('id-ID')}. Catat modal atau pilih dompet lain.`, 409);
  const [e] = await q<{ id: number }>(t, `insert into cash_entries(business_id,arah,akun,jumlah,kategori,catatan,sale_id,doc_id) values($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
    [biz, arah, akun, n, kategori, ket, o.sale ?? null, o.doc ?? null]);
  const tanda = arah === 'masuk' ? 1 : -1;
  if (o.lawan) await jurnal(t, biz, ket ? `${kategori}, ${ket}` : kategori, [[AKUN_KAS[akun], tanda * n], [o.lawan, -tanda * n]], { sumber: 'kas' });
  return e.id;
}

export type Barang = { id: string; nama: string; satuan: string; harga: number; modal: number; stok: number; stok_min: number; lacak: string; jenis: string };
export async function kunciBarang(t: Tx, biz: string, pid: string) {
  const [p] = await q<Barang>(t, `select * from products where id=$1 and business_id=$2 and not arsip for update`, [pid, biz]);
  if (!p) throw new Galat('Barang tidak ditemukan.', 404);
  return p;
}
export async function lokasiUtama(t: Tx, biz: string, jenis = 'gudang') {
  const [l] = await q<{ id: string }>(t, `select id from locations where business_id=$1 and jenis=$2 order by created_at limit 1`, [biz, jenis]);
  return l.id;
}
/** Stok di gudang yang belum dijanjikan ke pesanan pelanggan. sebelum: hanya hitung pesanan yang lebih dulu. */
export async function tersedia(t: Tx, pid: string, sebelumNomor?: number) {
  const [r] = await q<{ ada: number; janji: number }>(t, `select
    coalesce((select sum(l.qty) from stock_lots l join locations o on o.id=l.location_id where l.product_id=$1 and o.jenis='gudang' and (l.exp is null or l.exp >= ${HARI_INI})),0) ada,
    coalesce((select sum(l.qty-l.selesai) from document_lines l join documents d on d.id=l.doc_id where l.product_id=$1 and d.jenis='SO' and d.status in ('dipesan','sebagian') and ($2::int is null or d.nomor<$2)),0) janji`, [pid, sebelumNomor ?? null]);
  return Number((r.ada - r.janji).toFixed(3));
}

/**
 * Satu-satunya jalan mengubah jumlah stok. Barang keluar diambil dari yang paling cepat kedaluwarsa.
 * modal pada barang masuk ikut membentuk harga pokok rata-rata.
 */
export async function gerak(t: Tx, biz: string, pid: string, qty: number, jenis: string, o: { modal?: number; lokasi?: string; lot?: string; exp?: string | null; catatan?: string | null; sale?: string; doc?: string; kedaluwarsa?: boolean } = {}) {
  const p = await kunciBarang(t, biz, pid);
  const ambil: { lokasi: string; lot: string; exp: string | null; qty: number }[] = [];
  let modal = p.modal;
  if (qty > 0) {
    const lokasi = o.lokasi ?? await lokasiUtama(t, biz);
    if (o.lokasi && !(await q(t, `select 1 from locations where id=$1 and business_id=$2`, [lokasi, biz])).length) throw new Galat('Lokasi tidak ditemukan.', 404);
    if (o.modal !== undefined) modal = (p.stok * p.modal + qty * o.modal) / (p.stok + qty);
    const nomor = p.lacak === 'seri' && o.lot ? o.lot.split(/[,\n]/).map((x) => x.trim()).filter(Boolean) : [o.lot?.trim() ?? ''];
    if (p.lacak === 'seri' && o.lot && (nomor.length !== qty || new Set(nomor).size !== qty)) throw new Galat(`${p.nama}: jumlah nomor seri harus sama dengan jumlah barang, tanpa nomor ganda.`);
    for (const lot of nomor) {
      if (p.lacak === 'seri' && lot && (await q(t, `select 1 from stock_lots where product_id=$1 and lot=$2 and qty>0`, [pid, lot])).length) throw new Galat(`Nomor seri ${lot} sudah ada di stok.`, 409);
      await q(t, `insert into stock_lots(business_id,product_id,location_id,lot,exp,qty) values($1,$2,$3,$4,$5,$6)
        on conflict (product_id,location_id,lot) do update set qty=stock_lots.qty+excluded.qty, exp=coalesce(excluded.exp,stock_lots.exp)`, [biz, pid, lokasi, lot, o.exp || null, qty / nomor.length]);
      ambil.push({ lokasi, lot, exp: o.exp || null, qty: qty / nomor.length });
    }
  } else {
    let sisa = -qty;
    const lots = await q<{ id: number; lokasi: string; lot: string; exp: string | null; qty: number }>(t, `select l.id,l.location_id lokasi,l.lot,l.exp,l.qty from stock_lots l join locations o on o.id=l.location_id
      where l.product_id=$1 and l.qty>0 and ($2::uuid is null and o.jenis='gudang' or l.location_id=$2) and ($3::text is null or l.lot=$3) and ($4 or l.exp is null or l.exp >= ${HARI_INI})
      order by l.exp nulls last, l.id`, [pid, o.lokasi ?? null, o.lot || null, !!o.kedaluwarsa]);
    for (const l of lots) {
      if (sisa <= 0) break;
      const n = Math.min(sisa, l.qty); sisa = Number((sisa - n).toFixed(3));
      await q(t, `update stock_lots set qty=qty-$2 where id=$1`, [l.id, n]);
      ambil.push({ lokasi: l.lokasi, lot: l.lot, exp: l.exp, qty: n });
    }
    if (sisa > 0) throw new Galat(`Stok ${p.nama} di lokasi ini kurang ${sisa} ${p.satuan}.`, 409);
  }
  await q(t, `update products set stok=stok+$2, modal=$3 where id=$1`, [pid, qty, modal.toFixed(2)]);
  await q(t, `insert into stock_moves(business_id,product_id,jenis,qty,modal,catatan,sale_id,doc_id) values($1,$2,$3,$4,$5,$6,$7,$8)`,
    [biz, pid, jenis, qty, o.modal ?? p.modal, o.catatan ?? null, o.sale ?? null, o.doc ?? null]);
  return { p, nilai: Math.round(Math.abs(qty) * (o.modal ?? p.modal)), ambil };
}

/* Dokumen dan catatan */
export type BarisDok = { id: number; product_id: string | null; nama: string; satuan: string; qty: number; harga: number; modal: number; selesai: number; tagih: number; retur: number; asal: number | null };
export type Dok = { id: string; jenis: string; nomor: number; status: string; kontak: string | null; kontak_nama: string | null; induk: string | null; tanggal: string; jatuh: string | null; total: number; dibayar: number; data: Record<string, any>; user_id: string | null; user_nama: string; baris: BarisDok[] };
type BarisBaru = Partial<BarisDok> & { nama: string; qty: number };

export async function buatDok(k: K, jenis: string, d: { status: string; kontak?: string | null; kontak_nama?: string | null; induk?: string; jatuh?: string | null; total?: number; data?: Isi; baris?: BarisBaru[] }) {
  const [r] = await q<{ id: string; nomor: number }>(k.t, `insert into documents(business_id,jenis,nomor,status,kontak,kontak_nama,induk,tanggal,jatuh,total,data,user_id,user_nama)
    values($1,$2,(select coalesce(max(nomor),0)+1 from documents where business_id=$1 and jenis=$2),$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id,nomor`,
    [k.biz, jenis, d.status, d.kontak ?? null, d.kontak_nama ?? null, d.induk ?? null, hariIni(), d.jatuh || null, d.total ?? 0, JSON.stringify(d.data ?? {}), k.uid, k.nama]);
  for (const b of d.baris ?? []) await q(k.t, `insert into document_lines(doc_id,product_id,nama,satuan,qty,harga,modal,asal) values($1,$2,$3,$4,$5,$6,$7,$8)`,
    [r.id, b.product_id ?? null, b.nama, b.satuan ?? '', b.qty, b.harga ?? 0, b.modal ?? 0, b.asal ?? null]);
  return r;
}
export async function ambilDok(k: K, did: unknown, jenis: string | string[], status?: string[]): Promise<Dok> {
  const [d] = await q<Dok>(k.t, `select * from documents where id=$1 and business_id=$2 and jenis=any($3) for update`, [id.parse(did), k.biz, [jenis].flat()]);
  if (!d) throw new Galat('Dokumen tidak ditemukan.', 404);
  if (status && !status.includes(d.status)) throw new Galat('Tahap dokumen ini sudah lewat atau belum sampai. Muat ulang untuk melihat status terbaru.', 409);
  d.baris = await q<BarisDok>(k.t, `select * from document_lines where doc_id=$1 order by id`, [d.id]);
  return d;
}
export const setDok = (k: K, did: string, status: string, data: Isi = {}) => q(k.t, `update documents set status=$2, data=data||$3::jsonb where id=$1`, [did, status, JSON.stringify(data)]);

export async function daftarDok(k: K, jenis: string | string[], o: { status?: string[]; uid?: string | null; batas?: number } = {}) {
  return q<Dok & { induk_no: string | null; ditagih?: boolean }>(k.t, `select d.id,d.jenis,d.nomor,d.status,d.kontak,d.kontak_nama,d.induk,d.tanggal,d.jatuh,d.total,d.dibayar,d.data,d.user_id,d.user_nama,
      (select i.jenis||'-'||lpad(i.nomor::text,4,'0') from documents i where i.id=d.induk) induk_no,
      coalesce((select json_agg(json_build_object('id',l.id,'product_id',l.product_id,'nama',l.nama,'satuan',l.satuan,'qty',l.qty,'harga',l.harga,'selesai',l.selesai,'tagih',l.tagih,'retur',l.retur) order by l.id) from document_lines l where l.doc_id=d.id),'[]') baris
    from documents d where d.business_id=$1 and d.jenis=any($2) and ($3::text[] is null or d.status=any($3)) and ($4::uuid is null or d.user_id=$4) order by d.created_at desc limit $5`,
    [k.biz, [jenis].flat(), o.status ?? null, o.uid ?? null, o.batas ?? 200]);
}

export type Rekam = { id: string; jenis: string; status: string; data: Record<string, any>; user_id: string | null; user_nama: string; created_at: string };
export async function simpanRekam(k: K, jenis: string, rid: string | undefined, data: Isi, status?: string) {
  if (rid) {
    const lama = await ambilRekam(k, rid, jenis); sebelum(lama.data);
    await q(k.t, `update records set data=data||$2::jsonb, status=coalesce($3,status) where id=$1`, [rid, JSON.stringify(data), status ?? null]);
    return { id: rid };
  }
  const [r] = await q<{ id: string }>(k.t, `insert into records(business_id,jenis,status,data,user_id,user_nama) values($1,$2,$3,$4,$5,$6) returning id`, [k.biz, jenis, status ?? 'aktif', JSON.stringify(data), k.uid, k.nama]);
  return r;
}
export async function ambilRekam(k: K, rid: unknown, jenis: string): Promise<Rekam> {
  const [r] = await q<Rekam>(k.t, `select * from records where id=$1 and business_id=$2 and jenis=$3`, [id.parse(rid), k.biz, jenis]);
  if (!r) throw new Galat('Data tidak ditemukan.', 404);
  return r;
}
/** Isi JSON diratakan ke baris supaya mudah dipakai layar. */
export async function daftarRekam(k: K, jenis: string, o: { status?: string; uid?: string | null } = {}) {
  const r = await q<Rekam>(k.t, `select * from records where business_id=$1 and jenis=$2 and ($3::text is null or status=$3) and ($4::uuid is null or user_id=$4) order by created_at desc limit 500`, [k.biz, jenis, o.status ?? null, o.uid ?? null]);
  return r.map((x) => ({ ...x.data, id: x.id, status: x.status, oleh: x.user_nama, dibuat: x.created_at }) as Record<string, any> & { id: string; status: string });
}

/** Pilihan untuk formulir. */
export async function opsi(k: K, ...apa: string[]) {
  const h: Record<string, unknown> = {};
  for (const a of apa) h[a] = a === 'barang'
    ? await q(k.t, `select id,nama,satuan,harga,round(modal)::bigint modal,stok,lacak,jenis from products where business_id=$1 and not arsip order by lower(nama)`, [k.biz])
    : a === 'lokasi' ? await q(k.t, `select id,nama,jenis from locations where business_id=$1 order by created_at`, [k.biz])
    : a === 'akun' ? await q(k.t, `select kode id, kode||' '||nama nama from accounts where business_id=$1 order by kode`, [k.biz])
    : await q(k.t, `select id, data->>'nama' nama from records where business_id=$1 and jenis=$2 and status='aktif' order by lower(data->>'nama')`, [k.biz, a]);
  return h;
}
/** XP dibatasi per hari supaya transaksi palsu tidak berguna. Nilai rupiah tidak memengaruhi XP. */
export async function hadiah(t: Tx, biz: string, tempat: 'toko' | 'gudang' | 'bank', jenis: string, xp: number, batas: number) {
  const [{ n }] = await q<{ n: number }>(t, `select count(*)::int n from game_events where business_id=$1 and jenis=$2 and ${HARI}=${HARI_INI}`, [biz, jenis]);
  if (n >= batas) return 0;
  await q(t, `insert into game_events(business_id,tempat,jenis,xp) values($1,$2,$3,$4)`, [biz, tempat, jenis, xp]);
  await q(t, `update businesses set koin=koin+2 where id=$1`, [biz]);
  return xp;
}
