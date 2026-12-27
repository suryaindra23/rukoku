import { z } from 'zod';
import { Galat } from '../api';
import { q } from '../db';
import { perAkun } from '../erp';
import { akhirBulan, AKUN_KAS, ambilRekam, bulan, daftarDok, daftarRekam, dompet, hariIni, id, jurnal, kas, opsi, opsional, saldoKas, setelan, simpanRekam, tanggal, teks, uang, type Aksi, type Baca, type K } from '../inti';

const blnIni = () => hariIni().slice(0, 7);
const geserBulan = (b: string, n: number) => new Date(Date.UTC(+b.slice(0, 4), +b.slice(5) - 1 + n, 1)).toISOString().slice(0, 7);
const jarak = (a: string, b: string) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7);
const blnParam = (p: URLSearchParams) => { const b = p.get('bulan'); return b && bulan.safeParse(b).success ? b : blnIni(); };

type Aset = { id: string; nama: string; harga: number; residu: number; umur: number; beli: string; susut: number; rawat?: string };
/** Garis lurus, mulai bulan setelah pembelian. Bulan terakhir menghabiskan sisa pembulatan. */
const seharusnya = (a: Aset, b: string) => { const n = Math.max(0, Math.min(a.umur, jarak(a.beli, b))); return n >= a.umur ? a.harga - a.residu : Math.round((a.harga - a.residu) / a.umur * n); };
const nilaiStok = async (k: K) => (await q<{ n: number }>(k.t, `select coalesce(round(sum(stok*modal)),0)::bigint n from products where business_id=$1`, [k.biz]))[0].n;
const nilaiBuku = async (k: K) => (await q<{ n: number }>(k.t, `select coalesce(sum(nilai),0)::bigint n from journal_lines where business_id=$1 and akun in ('1300','1310')`, [k.biz]))[0].n;

export async function pajakBulan(k: K, b: string) {
  const s = await setelan(k.t, k.biz), th = b.slice(0, 4), kini = await perAkun(k.biz, `${b}-01`, akhirBulan(b));
  const sebelum = b.endsWith('-01') ? 0 : -(await perAkun(k.biz, `${th}-01-01`, akhirBulan(geserBulan(b, -1)))).baris.filter((x) => ['4100', '4150', '4300'].includes(x.akun)).reduce((a, x) => a + x.n, 0);
  const omzet = -kini.baris.filter((x) => ['4100', '4150', '4300'].includes(x.akun)).reduce((a, x) => a + x.n, 0), bebas = s.pph_op ? 500_000_000 : 0;
  const kena = Math.max(0, sebelum + omzet - bebas) - Math.max(0, sebelum - bebas);
  const [c] = await q(k.t, `select 1 from journals where business_id=$1 and sumber='pph final' and ref=$2`, [k.biz, b]);
  return { bulan: b, omzet, omzetTahun: sebelum + omzet, kena, pph: Math.max(0, Math.round(kena * .005)), tercatat: !!c, pkp: s.pkp, orangPribadi: s.pph_op, keluaran: -kini.jml('2200'), masukan: kini.jml('1400') };
}
async function periksaTutup(k: K, b: string) {
  const akhir = akhirBulan(b);
  const [koran] = await q<{ belum: number; buku: number }>(k.t, `select (select count(*)::int from bank_lines where business_id=$1 and cash_id is null and tanggal<=$2) belum, (select count(*)::int from cash_entries c where business_id=$1 and akun='bank' and (created_at at time zone 'Asia/Jakarta')::date<=$2 and not exists(select 1 from bank_lines l where l.cash_id=c.id)) buku`, [k.biz, akhir]);
  const [op] = await q<{ n: number }>(k.t, `select ((select count(*) from documents where business_id=$1 and jenis='SOP' and to_char(tanggal,'YYYY-MM')=$2)+(select count(*) from stock_moves where business_id=$1 and jenis='koreksi' and to_char(created_at at time zone 'Asia/Jakarta','YYYY-MM')=$2))::int n`, [k.biz, b]);
  const [br] = await q<{ n: number }>(k.t, `select count(*)::int n from products where business_id=$1 and stok>0`, [k.biz]);
  const aset = (await daftarRekam(k, 'aset', { status: 'aktif' }) as unknown as Aset[]).filter((a) => seharusnya(a, b) > a.susut), selisih = await nilaiStok(k) - await nilaiBuku(k);
  const [g] = await q<{ draf: number; ada: number; orang: number }>(k.t, `select (select count(*)::int from documents where business_id=$1 and jenis='GAJI' and data->>'bulan'=$2 and status='draf') draf,(select count(*)::int from documents where business_id=$1 and jenis='GAJI' and data->>'bulan'=$2) ada,(select count(*)::int from records where business_id=$1 and jenis='karyawan' and status='aktif' and data->>'mulai'<=$3) orang`, [k.biz, b, akhir]);
  const [d] = await q<{ bill: number; tanpa: number }>(k.t, `select (select count(*)::int from documents where business_id=$1 and jenis='BILL' and status in ('diajukan','selisih') and tanggal<=$2) bill,(select count(*)::int from documents where business_id=$1 and jenis='DO' and data->>'inv' is null and tanggal<=$2) tanpa`, [k.biz, akhir]);
  return [
    { apa: 'Rekening koran cocok', ok: koran.belum + koran.buku === 0, wajib: true, ket: koran.belum + koran.buku ? `${koran.belum} baris bank dan ${koran.buku} catatan buku belum berpasangan.` : 'Semua mutasi bank berpasangan.', layar: 'rekonsiliasi' },
    { apa: 'Stok sudah dihitung', ok: br.n === 0 || op.n > 0, wajib: false, ket: op.n ? `${op.n} hasil hitung di bulan ini.` : 'Belum ada stock opname di bulan ini.', layar: 'stoklokasi' },
    { apa: 'Nilai stok sama dengan buku besar', ok: selisih === 0, wajib: true, ket: selisih ? `Beda ${selisih.toLocaleString('id-ID')} rupiah karena pembulatan harga rata-rata.` : 'Nilainya sama.', selisih },
    { apa: 'Penyusutan dijalankan', ok: !aset.length, wajib: true, ket: aset.length ? `${aset.length} aset belum disusutkan.` : 'Tidak ada yang tertinggal.', layar: 'aset' },
    { apa: 'Beban gaji disetujui', ok: g.orang === 0 || (g.ada > 0 && g.draf === 0), wajib: true, ket: g.orang === 0 ? 'Tidak ada karyawan.' : g.draf ? 'Masih draf.' : g.ada ? 'Sudah dijurnal.' : 'Gaji bulan ini belum dihitung.', layar: 'gaji' },
    { apa: 'Dokumen tidak menggantung', ok: d.bill + d.tanpa === 0, wajib: true, ket: d.bill + d.tanpa ? `${d.bill} tagihan belum cocok, ${d.tanpa} surat jalan belum difakturkan.` : 'Semua selesai.', layar: d.tanpa ? 'do' : 'bill' },
  ];
}

export const aksi: Aksi = {
  'jurnal.manual': async (k, b) => {
    const d = z.object({ tanggal: tanggal('Tanggal'), ket: teks('Keterangan', 160), debit: teks('Akun debit', 10), kredit: teks('Akun kredit', 10), jumlah: uang('Jumlah', 1) }).parse(b);
    if (d.tanggal > hariIni()) throw new Galat('Tanggal jurnal tidak boleh di masa depan.');
    if (d.debit === d.kredit) throw new Galat('Akun debit dan kredit harus berbeda.');
    // Akun ini punya buku pembantu sendiri; mengubahnya lewat jurnal membuat saldonya tidak cocok.
    if ([d.debit, d.kredit].some((a) => ['1100', '1110', '1300', '1310'].includes(a))) throw new Galat('Kas, bank, dan persediaan diubah lewat layarnya sendiri supaya catatannya tetap cocok.');
    if ((await q(k.t, `select 1 from accounts where business_id=$1 and kode=any($2)`, [k.biz, [d.debit, d.kredit]])).length !== 2) throw new Galat('Akun tidak dikenal.');
    await jurnal(k.t, k.biz, d.ket, [[d.debit, d.jumlah], [d.kredit, -d.jumlah]], { tanggal: d.tanggal, sumber: 'penyesuaian' });
  },
  'akun.simpan': async (k, b) => {
    const d = z.object({ kode: z.string().regex(/^[1-6]\d{3}$/, 'Kode akun empat angka, diawali 1 sampai 6.'), nama: teks('Nama akun', 60) }).parse(b);
    await q(k.t, `insert into accounts values($1,$2,$3) on conflict (business_id,kode) do update set nama=excluded.nama`, [k.biz, d.kode, d.nama]);
  },
  'koran.impor': async (k, b) => {
    const { teks: t } = z.object({ teks: teks('Isi rekening koran', 100_000) }).parse(b); let n = 0, cocok = 0;
    for (const [i, baris] of t.split(/\r?\n/).filter((x) => x.trim()).entries()) {
      const s = baris.split(/[;\t]/).map((x) => x.trim()), m = s[0]?.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/), tgl = m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : s[0];
      const j = Number((s[2] ?? '').replace(/^\+/, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
      if (i === 0 && !tanggal('x').safeParse(tgl).success) continue;
      if (s.length < 3 || !tanggal('x').safeParse(tgl).success || !Number.isInteger(j) || !j) throw new Galat(`Baris ${i + 1} belum terbaca: "${baris.slice(0, 60)}". Bentuknya tanggal;keterangan;jumlah.`);
      const [c] = await q<{ id: number }>(k.t, `select id from cash_entries c where business_id=$1 and akun='bank' and (case when arah='masuk' then jumlah else -jumlah end)=$2 and abs((created_at at time zone 'Asia/Jakarta')::date-$3::date)<=5 and not exists(select 1 from bank_lines l where l.cash_id=c.id) order by abs((created_at at time zone 'Asia/Jakarta')::date-$3::date),id limit 1`, [k.biz, j, tgl]);
      await q(k.t, `insert into bank_lines(business_id,tanggal,ket,jumlah,cash_id) values($1,$2,$3,$4,$5)`, [k.biz, tgl, s[1].slice(0, 200), j, c?.id ?? null]); n++; if (c) cocok++;
    }
    return { pesan: `${n} baris dibaca, ${cocok} langsung berpasangan.` };
  },
  'koran.catat': async (k, b) => {
    const d = z.object({ id: z.number().int(), akun: teks('Akun', 10) }).parse(b), [l] = await q<{ jumlah: number; ket: string }>(k.t, `select jumlah,ket from bank_lines where id=$1 and business_id=$2 and cash_id is null`, [d.id, k.biz]);
    if (!l) throw new Galat('Baris ini sudah berpasangan.', 409);
    if (!/^[3-6]/.test(d.akun)) throw new Galat('Pilih akun modal, pendapatan, atau biaya.');
    const c = await kas(k.t, k.biz, l.jumlah > 0 ? 'masuk' : 'keluar', 'bank', Math.abs(l.jumlah), 'Rekening koran', l.ket, { lawan: d.akun });
    await q(k.t, `update bank_lines set cash_id=$2 where id=$1`, [d.id, c]);
  },
  'koran.hapus': async (k, b) => { if (!(await q(k.t, `delete from bank_lines where id=$1 and business_id=$2 and cash_id is null returning id`, [z.object({ id: z.number().int() }).parse(b).id, k.biz])).length) throw new Galat('Hanya baris yang belum berpasangan yang bisa dihapus.', 409); },
  'aset.simpan': async (k, b) => {
    const d = z.object({ nama: teks('Nama aset'), harga: uang('Harga beli', 1), residu: uang('Nilai sisa'), umur: z.number().int('Umur dalam bulan utuh.').min(1, 'Umur minimal 1 bulan.').max(600), beli: tanggal('Tanggal beli'), dari: z.enum(['kas', 'bank', 'modal'], 'Pilih sumber uang.'), rawat: tanggal('Perawatan berikutnya').optional() }).parse(b);
    if (d.residu >= d.harga) throw new Galat('Nilai sisa harus lebih kecil dari harga beli.');
    if (d.beli > hariIni()) throw new Galat('Tanggal beli tidak boleh di masa depan.');
    const r = await simpanRekam(k, 'aset', undefined, { ...d, susut: 0 });
    if (d.dari === 'modal') await jurnal(k.t, k.biz, `Aset ${d.nama}`, [['1500', d.harga], ['3100', -d.harga]], { sumber: 'aset', ref: r.id });
    else await kas(k.t, k.biz, 'keluar', d.dari, d.harga, 'Beli aset', d.nama, { lawan: '1500', cekSaldo: true });
    return r;
  },
  'aset.rawat': async (k, b) => { const d = z.object({ id, rawat: tanggal('Perawatan berikutnya'), catatan: opsional() }).parse(b); await ambilRekam(k, d.id, 'aset'); return simpanRekam(k, 'aset', d.id, { rawat: d.rawat, rawat_terakhir: hariIni(), catatan_rawat: d.catatan }); },
  'aset.susut': async (k, b) => {
    const { bulan: bl } = z.object({ bulan }).parse(b); if (bl > blnIni()) throw new Galat('Bulan ini belum berjalan.');
    let total = 0;
    for (const a of await daftarRekam(k, 'aset', { status: 'aktif' }) as unknown as Aset[]) { const n = seharusnya(a, bl) - a.susut; if (n > 0) { total += n; await simpanRekam(k, 'aset', a.id, { susut: a.susut + n }); } }
    if (!total) throw new Galat('Semua aset sudah disusutkan sampai bulan ini.', 409);
    const akhir = akhirBulan(bl);
    await jurnal(k.t, k.biz, `Penyusutan sampai ${bl}`, [['6500', total], ['1590', -total]], { tanggal: akhir < hariIni() ? akhir : hariIni(), sumber: 'aset' });
    return { pesan: `Penyusutan Rp${total.toLocaleString('id-ID')} dijurnal.` };
  },
  'anggaran.simpan': async (k, b) => {
    const d = z.object({ bulan, akun: teks('Akun', 10), jumlah: uang('Anggaran', 1) }).parse(b), [a] = await q<{ nama: string }>(k.t, `select nama from accounts where business_id=$1 and kode=$2`, [k.biz, d.akun]);
    if (!a || !(d.akun === '1300' || d.akun.startsWith('6'))) throw new Galat('Pilih akun biaya atau Persediaan.');
    const [ada] = await q<{ id: string }>(k.t, `select id from records where business_id=$1 and jenis='anggaran' and data->>'akun'=$2 and data->>'bulan'=$3`, [k.biz, d.akun, d.bulan]);
    return simpanRekam(k, 'anggaran', ada?.id, { ...d, nama: a.nama });
  },
  'pajak.pph': async (k, b) => {
    const { bulan: bl } = z.object({ bulan }).parse(b), p = await pajakBulan(k, bl);
    if (bl >= blnIni()) throw new Galat('PPh final dicatat setelah bulannya selesai, supaya omzetnya sudah lengkap.', 409);
    if (p.tercatat) throw new Galat('PPh final bulan ini sudah dicatat.', 409); if (!p.pph) throw new Galat('Tidak ada PPh final terutang di bulan ini.', 409);
    await jurnal(k.t, k.biz, `PPh final ${bl}`, [['6700', p.pph], ['2330', -p.pph]], { tanggal: akhirBulan(bl), sumber: 'pph final', ref: bl });
  },
  'pajak.setor': async (k, b) => {
    const d = z.object({ jenis: z.enum(['2310', '2320', '2330', '2200'], 'Pilih yang disetor.'), jumlah: uang('Jumlah', 1), akun: dompet, bukti: teks('Nomor bukti setor', 60) }).parse(b);
    const [s] = await q<{ n: number; m: number }>(k.t, `select coalesce(-sum(nilai) filter (where akun=$2),0)::bigint n, coalesce(sum(nilai) filter (where akun='1400'),0)::bigint m from journal_lines where business_id=$1`, [k.biz, d.jenis]);
    const masukan = d.jenis === '2200' ? Math.min(s.m, s.n) : 0;
    if (d.jumlah > s.n - masukan) throw new Galat(`Yang terutang hanya Rp${Math.max(0, s.n - masukan).toLocaleString('id-ID')}.`);
    if (masukan) await jurnal(k.t, k.biz, 'Kompensasi PPN masukan', [['2200', masukan], ['1400', -masukan]], { sumber: 'pajak' });
    await kas(k.t, k.biz, 'keluar', d.akun, d.jumlah, 'Setor pajak dan iuran', `bukti ${d.bukti}`, { lawan: d.jenis, cekSaldo: true });
  },
  'persediaan.sesuaikan': async (k) => { const n = await nilaiStok(k) - await nilaiBuku(k); if (!n) throw new Galat('Nilainya sudah sama.', 409); await jurnal(k.t, k.biz, 'Penyesuaian pembulatan persediaan', [['1300', n], ['5200', -n]], { sumber: 'penyesuaian' }); },
  'periode.kunci': async (k, b) => {
    const { bulan: bl } = z.object({ bulan }).parse(b); if (bl >= blnIni()) throw new Galat('Bulan yang masih berjalan belum bisa dikunci.', 409);
    const belum = (await periksaTutup(k, bl)).filter((x) => x.wajib && !x.ok); if (belum.length) throw new Galat(`Selesaikan dulu: ${belum.map((x) => x.apa.toLowerCase()).join(', ')}.`, 409);
    if (!(await q(k.t, `insert into period_locks values($1,$2,$3) on conflict do nothing returning bulan`, [k.biz, bl, k.nama])).length) throw new Galat('Periode ini sudah dikunci.', 409);
  },
  'periode.buka': async (k, b) => { const d = z.object({ bulan, alasan: teks('Alasan', 200) }).parse(b); if (!(await q(k.t, `delete from period_locks where business_id=$1 and bulan=$2 returning bulan`, [k.biz, d.bulan])).length) throw new Galat('Periode ini tidak terkunci.', 409); },
};

export const baca: Baca = {
  laporan: async (k, p) => {
    const b = blnParam(p), akun = new Map((await q<{ kode: string; nama: string }>(k.t, `select kode,nama from accounts where business_id=$1`, [k.biz])).map((a) => [a.kode, a.nama]));
    const isi = async (dari: string, ke: string) => (await perAkun(k.biz, dari, ke)).baris.map((x) => ({ kode: x.akun, nama: akun.get(x.akun)!, n: x.n })).sort((a, z) => a.kode.localeCompare(z.kode));
    return { bulan: b, laba: (await isi(`${b}-01`, akhirBulan(b))).filter((x) => x.kode >= '4'), neraca: await isi('2000-01-01', akhirBulan(b)) };
  },
  jurnal: async (k, p) => { const b = blnParam(p); return { bulan: b, rows: await q(k.t, `select j.id,j.nomor,j.tanggal,j.ket,j.sumber,j.user_nama,(select json_agg(json_build_object('akun',l.akun,'nama',a.nama,'nilai',l.nilai) order by l.nilai desc) from journal_lines l join accounts a on a.business_id=l.business_id and a.kode=l.akun where l.journal_id=j.id) baris from journals j where business_id=$1 and to_char(tanggal,'YYYY-MM')=$2 order by nomor desc limit 500`, [k.biz, b]), opsi: await opsi(k, 'akun') }; },
  utangpiutang: async (k) => ({ hari: hariIni(), piutang: [...(await daftarDok(k, 'INV', { status: ['terbit'] })).map((d) => ({ id: d.id, dok: true, no: `INV-${String(d.nomor).padStart(4, '0')}`, nama: d.kontak_nama, jatuh: d.jatuh, sisa: d.total - d.dibayar })), ...(await q<any>(k.t, `select id,'Nota '||nomor no,pelanggan nama,((created_at at time zone 'Asia/Jakarta')::date+30)::text jatuh,total-dibayar sisa from sales where business_id=$1 and batal_at is null and dibayar<total`, [k.biz]))].sort((a, z) => (a.jatuh ?? '9').localeCompare(z.jatuh ?? '9')), utang: (await daftarDok(k, 'BILL', { status: ['cocok'] })).map((d) => ({ id: d.id, no: d.data.nomor_vendor, nama: d.kontak_nama, jatuh: d.jatuh, sisa: d.total - d.dibayar })).sort((a, z) => (a.jatuh ?? '9').localeCompare(z.jatuh ?? '9')) }),
  rekonsiliasi: async (k) => ({ saldo: (await saldoKas(k.t, k.biz)).bank, koran: (await q<{ n: number }>(k.t, `select coalesce(sum(jumlah),0)::bigint n from bank_lines where business_id=$1`, [k.biz]))[0].n, rows: await q(k.t, `select l.id,l.tanggal,l.ket,l.jumlah,l.cash_id,c.kategori,c.catatan from bank_lines l left join cash_entries c on c.id=l.cash_id where l.business_id=$1 order by (l.cash_id is null) desc,l.tanggal desc limit 200`, [k.biz]), buku: await q(k.t, `select id,kategori,catatan,created_at,case when arah='masuk' then jumlah else -jumlah end jumlah from cash_entries c where business_id=$1 and akun='bank' and not exists(select 1 from bank_lines l where l.cash_id=c.id) order by id desc limit 100`, [k.biz]), opsi: { akun: (await opsi(k, 'akun') as { akun: { id: string }[] }).akun.filter((a) => /^[3-6]/.test(a.id)) } }),
  aset: async (k) => ({ rows: (await daftarRekam(k, 'aset') as unknown as Aset[]).map((a) => ({ ...a, buku: a.harga - a.susut, bulanan: Math.round((a.harga - a.residu) / a.umur), telat: seharusnya(a, blnIni()) - a.susut })) }),
  anggaran: async (k, p) => {
    const b = blnParam(p), { baris } = await perAkun(k.biz, `${b}-01`, akhirBulan(b)), [po] = await q<{ n: number }>(k.t, `select coalesce(sum(total),0)::bigint n from documents where business_id=$1 and jenis='PO' and status<>'batal' and to_char(tanggal,'YYYY-MM')=$2`, [k.biz, b]);
    return { bulan: b, rows: (await daftarRekam(k, 'anggaran')).filter((a) => a.bulan === b).map((a) => ({ ...a, pakai: a.akun === '1300' ? po.n : baris.find((x) => x.akun === a.akun)?.n ?? 0 })), opsi: { akun: (await opsi(k, 'akun') as { akun: { id: string }[] }).akun.filter((a) => a.id === '1300' || a.id.startsWith('6')) } };
  },
  pajak: async (k, p) => ({ ...await pajakBulan(k, blnParam(p)), terutang: await q(k.t, `select a.kode id,a.nama,coalesce(-sum(l.nilai),0)::bigint n from accounts a left join journal_lines l on l.business_id=a.business_id and l.akun=a.kode where a.business_id=$1 and a.kode in ('2200','2310','2320','2330') group by a.kode,a.nama order by a.kode`, [k.biz]) }),
  akun: async (k) => ({ rows: await q(k.t, `select a.kode id,a.kode,a.nama,coalesce(sum(l.nilai),0)::bigint saldo from accounts a left join journal_lines l on l.business_id=a.business_id and l.akun=a.kode where a.business_id=$1 group by a.kode,a.nama order by a.kode`, [k.biz]) }),
  tutupbuku: async (k, p) => { const b = p.get('bulan') && bulan.safeParse(p.get('bulan')).success ? p.get('bulan')! : geserBulan(blnIni(), -1); const kunci = await q<{ bulan: string; user_nama: string; created_at: string }>(k.t, `select bulan,user_nama,created_at from period_locks where business_id=$1 order by bulan desc`, [k.biz]); return { bulan: b, periksa: await periksaTutup(k, b), kunci, terkunci: kunci.some((x) => x.bulan === b), berjalan: b >= blnIni() }; },
  anomali: async (k) => {
    const b = blnIni(), kini = await perAkun(k.biz, `${b}-01`, akhirBulan(b)), lalu = await perAkun(k.biz, `${geserBulan(b, -3)}-01`, akhirBulan(geserBulan(b, -1))), akun = new Map((await q<{ kode: string; nama: string }>(k.t, `select kode,nama from accounts where business_id=$1`, [k.biz])).map((a) => [a.kode, a.nama]));
    const [{ awal }] = await q<{ awal: string | null }>(k.t, `select to_char(min(tanggal),'YYYY-MM') awal from journals where business_id=$1`, [k.biz]), n = awal ? Math.min(3, jarak(awal, b)) : 0;
    return { bulanBanding: n, rows: n < 1 ? [] : kini.baris.filter((x) => /^(6|52|53)/.test(x.akun)).map((x) => ({ id: x.akun, nama: akun.get(x.akun), kini: x.n, rata: Math.round((lalu.baris.find((y) => y.akun === x.akun)?.n ?? 0) / n) })).filter((x) => x.kini > 100_000 && x.kini > x.rata * 1.5) };
  },
  margin: async (k) => ({ rows: (await q<any>(k.t, `select x.pid id,p.nama,p.satuan,sum(x.qty) qty,round(sum(x.jual))::bigint jual,round(sum(x.modal))::bigint modal from (
      select i.product_id pid,i.qty,i.qty*i.harga*(1-s.ppn::numeric/nullif(s.total,0)) jual,i.qty*i.modal modal from sale_items i join sales s on s.id=i.sale_id where s.business_id=$1 and s.batal_at is null and s.created_at>now()-interval '90 days'
      union all select l.product_id,l.qty-l.retur,(l.qty-l.retur)*l.harga,(l.qty-l.retur)*(select a.modal from document_lines a where a.id=l.asal) from document_lines l join documents d on d.id=l.doc_id where d.business_id=$1 and d.jenis='INV' and l.product_id is not null and d.created_at>now()-interval '90 days') x
      join products p on p.id=x.pid group by x.pid,p.nama,p.satuan`, [k.biz])).map((r) => ({ ...r, untung: r.jual - r.modal, margin: r.jual ? (r.jual - r.modal) / r.jual : 0 })).sort((a, z) => z.untung - a.untung) }),
  simulasi: async (k) => {
    // Bulan terakhir yang punya penjualan jadi titik awal simulasi.
    for (const b of [blnIni(), geserBulan(blnIni(), -1)]) { const { jml } = await perAkun(k.biz, `${b}-01`, akhirBulan(b)); const omzet = -jml('41') - jml('43'); if (omzet > 0) return { bulan: b, omzet, hpp: jml('5'), beban: jml('6'), lain: -jml('42') }; }
    return { bulan: blnIni(), omzet: 0, hpp: 0, beban: 0, lain: 0 };
  },
};
