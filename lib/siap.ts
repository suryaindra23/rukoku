import type { PGlite } from '@electric-sql/pglite';
import { q, type Tx } from './db';
import { AKUN_KAS, jurnal } from './inti';

const AKUN: [string, string][] = [
  ['1100', 'Kas'], ['1110', 'Bank'], ['1200', 'Piutang usaha'], ['1300', 'Persediaan'], ['1310', 'Barang dalam proses'], ['1400', 'PPN masukan'], ['1500', 'Aset tetap'], ['1590', 'Akumulasi penyusutan'],
  ['2100', 'Utang usaha'], ['2150', 'Barang diterima belum ditagih'], ['2200', 'PPN keluaran'], ['2300', 'Utang gaji'], ['2310', 'Utang PPh 21'], ['2320', 'Utang BPJS'], ['2330', 'Utang PPh final'],
  ['3100', 'Modal pemilik'], ['3200', 'Ambil pribadi'],
  ['4100', 'Penjualan'], ['4150', 'Retur penjualan'], ['4200', 'Pendapatan lain'], ['4300', 'Pendapatan jasa'],
  ['5100', 'Harga pokok penjualan'], ['5200', 'Selisih stok'], ['5300', 'Selisih harga beli'], ['5400', 'Upah dibebankan ke produksi'],
  ['6100', 'Gaji'], ['6110', 'BPJS ditanggung usaha'], ['6200', 'Sewa'], ['6300', 'Listrik dan air'], ['6400', 'Transportasi'], ['6500', 'Penyusutan'], ['6600', 'Pemasaran'], ['6700', 'Pajak penghasilan'], ['6900', 'Biaya lain'],
];
export const LAWAN: Record<string, string> = {
  Modal: '3100', 'Pendapatan lain': '4200', Sewa: '6200', Gaji: '6100', 'Listrik dan air': '6300', Transportasi: '6400', 'Biaya lain': '6900', 'Ambil pribadi': '3200', Pemasaran: '6600', 'Belanja stok': '1300',
};

/** Akun, lokasi, dan setelan awal untuk satu usaha. */
export async function siapkan(t: Tx, biz: string) {
  for (const [k, n] of AKUN) await q(t, `insert into accounts values($1,$2,$3) on conflict do nothing`, [biz, k, n]);
  for (const [n, j] of [['Gudang utama', 'gudang'], ['Area produksi', 'produksi'], ['Karantina', 'karantina']])
    await q(t, `insert into locations(business_id,nama,jenis) values($1,$2,$3) on conflict do nothing`, [biz, n, j]);
}

/** Usaha yang dibuat sebelum ada buku besar: catatan lamanya dijurnalkan sekali. */
export async function siapkanSemua(db: PGlite) {
  const lama = await q<{ id: string }>(db, `select id from businesses b where not exists (select 1 from accounts a where a.business_id=b.id)`);
  for (const { id: biz } of lama) await db.transaction(async (t) => {
    await siapkan(t, biz);
    const T = `(created_at at time zone 'Asia/Jakarta')::date::text tgl`;
    const [{ id: lok }] = await q<{ id: string }>(t, `select id from locations where business_id=$1 and jenis='gudang'`, [biz]);
    await q(t, `insert into stock_lots(business_id,product_id,location_id,qty) select business_id,id,$2,stok from products where business_id=$1 and stok>0`, [biz, lok]);
    for (const m of await q<{ jenis: string; nilai: number; tgl: string }>(t, `select jenis, round(qty*modal)::bigint nilai, ${T} from stock_moves where business_id=$1 and jenis in ('awal','koreksi') order by id`, [biz]))
      await jurnal(t, biz, m.jenis === 'awal' ? 'Stok awal' : 'Selisih hitung stok', [['1300', m.nilai], [m.jenis === 'awal' ? '3100' : '5200', -m.nilai]], { tanggal: m.tgl });
    for (const s of await q<{ nomor: number; total: number; hpp: number; tgl: string }>(t, `select nomor,total,hpp,${T} from sales where business_id=$1 and batal_at is null order by nomor`, [biz]))
      await jurnal(t, biz, `Penjualan nota ${s.nomor}`, [['1200', s.total], ['4100', -s.total], ['5100', s.hpp], ['1300', -s.hpp]], { tanggal: s.tgl });
    for (const c of await q<{ arah: string; akun: 'kas' | 'bank'; jumlah: number; kategori: string; catatan: string | null; nota: boolean; tgl: string }>(t,
      `select arah,akun,jumlah,kategori,catatan,sale_id is not null nota,${T} from cash_entries where business_id=$1 and not exists (select 1 from sales s where s.id=sale_id and s.batal_at is not null) order by id`, [biz])) {
      const n = c.arah === 'masuk' ? c.jumlah : -c.jumlah;
      await jurnal(t, biz, c.catatan ? `${c.kategori}, ${c.catatan}` : c.kategori, [[AKUN_KAS[c.akun], n], [c.nota ? '1200' : LAWAN[c.kategori] ?? '6900', -n]], { tanggal: c.tgl, sumber: 'kas' });
    }
  });
}
