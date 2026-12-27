import { q } from '../db';
import { harian, labaBulan } from '../erp';
import { hariIni, saldoKas, type K } from '../inti';
import { boleh, bolehLihat } from '../modul';

type Tahap = { nama: string; n: number; layar: string; aksi: string; giliran: boolean };
/** Isi dashboard: angka utama, antrean kerja per alur, dan peringatan, sesuai peran. */
export async function dasbor(k: K) {
  const h = hariIni(), b = h.slice(0, 7), lalu = new Date(Date.UTC(+b.slice(0, 4), +b.slice(5) - 1, 0)).toISOString().slice(0, 7);
  const [n] = await q<Record<string, number>>(k.t, `with d as (select * from documents where business_id=$1), r as (select * from records where business_id=$1) select
    (select count(*) from d where jenis='PR' and status='menunggu')::int pr, (select count(*) from d where jenis='PR' and status in ('disetujui','sebagian'))::int po, (select count(*) from d where jenis='PO' and status in ('dipesan','sebagian'))::int gr,
    (select count(*) from d where jenis='PO' and status<>'batal' and exists(select 1 from document_lines l where l.doc_id=d.id and l.selesai-l.retur>l.tagih) and not exists(select 1 from documents x where x.induk=d.id and x.jenis='BILL' and x.status in ('diajukan','selisih')))::int bill,
    (select count(*) from d where jenis='BILL' and status in ('diajukan','selisih'))::int cek, (select count(*) from d where jenis='BILL' and status='cocok')::int bayar,
    (select count(*) from d where jenis='QT' and status='penawaran')::int qt, (select count(*) from d where jenis='SO' and status in ('dipesan','sebagian'))::int so, (select count(*) from d where jenis='DO' and data->>'inv' is null)::int inv, (select count(*) from d where jenis='INV' and status='terbit')::int lunas,
    (select count(*) from d where jenis='MO' and status='rencana')::int bahan, (select count(*) from d where jenis='MO' and status in ('siap','dikerjakan') and data->'qc' is null)::int kerja, (select count(*) from d where jenis='MO' and status='dikerjakan' and data->'qc' is not null)::int tutup,
    (select count(*) from r where jenis='ajuan' and status='menunggu')::int ajuan, (select count(*) from r where jenis='karyawan' and status='aktif')::int orang, (select count(*) from d where jenis='GAJI' and data->>'bulan'=$2)::int gaji, (select count(*) from d where jenis='GAJI' and status='draf')::int setuju, (select count(*) from d where jenis='GAJI' and status='disetujui')::int gajian,
    (select count(*) from bank_lines where business_id=$1 and cash_id is null)::int koran, (select count(*) from period_locks where business_id=$1 and bulan=$3)::int kunci, (select count(*) from journals where business_id=$1 and to_char(tanggal,'YYYY-MM')=$3)::int ada,
    (select count(*) from products where business_id=$1 and not arsip)::int barang, (select count(*) from r where jenis='vendor')::int vendor, (select count(*) from r where jenis='pelanggan')::int pelanggan, (select count(*) from memberships where business_id=$1)::int tim`, [k.biz, b, lalu]);
  const t = (nama: string, x: number, layar: string, aksi: string): Tahap => ({ nama, n: x, layar, aksi, giliran: x > 0 && boleh(aksi, k.peran) });
  const alur = [
    { nama: 'Beli', tahap: [t('Setujui permintaan', n.pr, 'pr', 'pr.setuju'), t('Buat pesanan', n.po, 'pr', 'po.buat'), t('Terima barang', n.gr, 'po', 'gr.buat'), t('Catat tagihan', n.bill, 'po', 'bill.buat'), t('Bereskan selisih', n.cek, 'bill', 'bill.lepas'), t('Bayar pemasok', n.bayar, 'bill', 'bill.bayar')] },
    { nama: 'Jual', tahap: [t('Tindak lanjuti penawaran', n.qt, 'qt', 'so.buat'), t('Kirim barang', n.so, 'so', 'do.buat'), t('Terbitkan faktur', n.inv, 'do', 'inv.buat'), t('Tagih pelunasan', n.lunas, 'inv', 'inv.bayar')] },
    { nama: 'Produksi', tahap: [t('Serahkan bahan', n.bahan, 'mo', 'mo.bahan'), t('Kerjakan dan periksa', n.kerja, 'mo', 'mo.progres'), t('Tutup perintah kerja', n.tutup, 'mo', 'mo.tutup')] },
    { nama: 'Gaji', tahap: [t('Putuskan ajuan', n.ajuan, 'ajuan', 'ajuan.setuju'), t('Hitung gaji bulan ini', n.orang && !n.gaji ? 1 : 0, 'gaji', 'gaji.hitung'), t('Setujui beban gaji', n.setuju, 'gaji', 'gaji.setuju'), t('Bayar gaji', n.gajian, 'gaji', 'gaji.bayar')] },
    { nama: 'Tutup buku', tahap: [t('Cocokkan rekening koran', n.koran, 'rekonsiliasi', 'koran.catat'), t('Kunci bulan lalu', n.ada && !n.kunci ? 1 : 0, 'tutupbuku', 'periode.kunci')] },
  ].map((a) => ({ ...a, tahap: a.tahap.filter((x) => bolehLihat(x.layar, k.peran)) })).filter((a) => a.tahap.length);
  const uang = bolehLihat('laporan', k.peran);
  const [w] = await q<{ menipis: number; exp: number; telat_inv: number; telat_bill: number; servis: number }>(k.t, `select (select count(*) from products where business_id=$1 and not arsip and stok<=stok_min and stok_min>0)::int menipis,(select count(*) from stock_lots where business_id=$1 and qty>0 and exp<=$2::date+30)::int exp,
    (select count(*) from documents where business_id=$1 and jenis='INV' and status='terbit' and jatuh<$2)::int telat_inv,(select count(*) from documents where business_id=$1 and jenis='BILL' and status='cocok' and jatuh<$2)::int telat_bill,
    (select count(*) from records where business_id=$1 and (jenis='armada' and data->>'servis'<=$2::date::text or jenis='aset' and data->>'rawat'<=$2::date::text))::int servis`, [k.biz, h]);
  const awas = [
    [w.menipis, 'barang di bawah batas stok', 'ramalan'], [w.exp, 'lot kedaluwarsa dalam 30 hari', 'lot'], [w.telat_inv, 'faktur lewat jatuh tempo', 'inv'], [w.telat_bill, 'tagihan pemasok lewat jatuh tempo', 'bill'], [w.servis, 'kendaraan atau aset perlu dirawat', bolehLihat('aset', k.peran) ? 'aset' : 'armada'],
  ].filter((x) => x[0] && bolehLihat(x[2] as string, k.peran)).map(([x, teks, layar]) => ({ n: x as number, teks: teks as string, layar: layar as string }));
  let angka = null;
  if (uang) {
    const [s] = await q<{ piutang: number; utang: number; stok: number }>(k.t, `select coalesce(sum(nilai) filter (where akun='1200'),0)::bigint piutang,coalesce(-sum(nilai) filter (where akun in ('2100','2150')),0)::bigint utang,coalesce(sum(nilai) filter (where akun in ('1300','1310')),0)::bigint stok from journal_lines where business_id=$1`, [k.biz]), kini = await saldoKas(k.t, k.biz);
    angka = { laba: await labaBulan(k.biz, b), labaLalu: n.ada ? (await labaBulan(k.biz, lalu)).bersih : null, uang: kini.kas + kini.bank, ...s, hari: await harian(k.biz, 30) };
  }
  return { nama: k.nama, peran: k.peran, bulan: b, angka, alur, awas, siap: [
    { teks: 'Isi data barang', ok: n.barang > 0, layar: 'katalog', tautan: '/app/gudang' }, { teks: 'Daftarkan pemasok', ok: n.vendor > 0, layar: 'vendor' }, { teks: 'Daftarkan pelanggan', ok: n.pelanggan > 0, layar: 'pelanggan' }, { teks: 'Periksa setelan pajak dan persetujuan', ok: n.vendor + n.pelanggan > 0 || n.tim > 1, layar: 'setelan' }, { teks: 'Undang tim dengan akun masing-masing', ok: n.tim > 1, layar: 'tim' },
  ].filter((x) => bolehLihat(x.layar, k.peran)) };
}
export type Dasbor = Awaited<ReturnType<typeof dasbor>>;
