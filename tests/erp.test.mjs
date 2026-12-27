// Alur ERP dari ujung ke ujung. Pakai: npm run build && npm test
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const PORT = 3297, URL_ = `http://localhost:${PORT}`, dir = mkdtempSync(path.join(tmpdir(), 'erp-'));
let server;
before(async () => {
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', PORT], { env: { ...process.env, DATA_DIR: dir, HTTP_LOKAL: '1' }, stdio: 'inherit' });
  for (let i = 0; i < 60; i++) { try { await fetch(URL_ + '/api/kota'); return; } catch { await new Promise((r) => setTimeout(r, 500)); } }
  throw new Error('server tidak menyala');
});
after(() => { server.kill(); rmSync(dir, { recursive: true, force: true }); });

function klien() {
  let cookie = '';
  const minta = async (url, body) => {
    const r = await fetch(URL_ + '/api/' + url, { method: body ? 'POST' : 'GET', headers: { cookie, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0];
    return { status: r.status, d: await r.json() };
  };
  /** Aksi yang harus berhasil. */
  const ok = async (a, b = {}) => { const r = await minta('erp/' + a, b); assert.equal(r.status, 200, `${a}: ${r.d.pesan}`); return r.d; };
  /** Aksi yang harus ditolak. */
  const tolak = async (a, b, status) => { const r = await minta('erp/' + a, b); assert.equal(r.status, status, `${a} seharusnya ${status}: ${JSON.stringify(r.d)}`); return r.d.pesan; };
  const baca = async (l, q = '') => { const r = await minta(`erp/${l}${q}`); assert.equal(r.status, 200, `${l}: ${r.d.pesan}`); return r.d; };
  const halaman = (url) => fetch(URL_ + url, { headers: { cookie }, redirect: 'manual' });
  return { minta, ok, tolak, baca, halaman };
}
const hari = (n = 0) => new Date(Date.now() + 7 * 3600e3 + n * 86400e3).toISOString().slice(0, 10), bulan = hari().slice(0, 7);
const lalu = (() => { const [y, m] = bulan.split('-').map(Number); return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7); })();
async function usaha() { const a = klien(); assert.equal((await a.minta('daftar', { nama: 'Pemilik', usaha: 'Uji ' + randomUUID().slice(0, 6), email: `${randomUUID()}@contoh.test`, sandi: randomUUID() })).status, 200); return a; }
async function anggota(a, peran, karyawan) {
  const { tautan } = await a.ok('tim.undang', { peran, ...(karyawan ? { karyawan } : {}) }), b = klien(), token = tautan.split('/').pop();
  const data = { nama: 'Orang ' + peran, email: `${randomUUID()}@contoh.test`, sandi: randomUUID() };
  assert.equal((await b.minta('undangan/' + token, data)).status, 200);
  assert.equal((await klien().minta('undangan/' + token, { ...data, email: `${randomUUID()}@contoh.test` })).status, 404, 'undangan sekali pakai');
  return b;
}
const barang = async (a, x) => (await a.minta('produk', { satuan: 'pcs', harga: 10000, modal: 0, stok: 0, stok_min: 0, ...x })).d.id;
const akun = async (a, k) => (await a.baca('akun')).rows.find((x) => x.kode === k).saldo;
const stok = async (a, id) => (await a.minta('produk')).d.find((p) => p.id === id);
async function seimbang(a) {
  const { rows } = await a.baca('akun'), n = (k) => rows.find((r) => r.kode === k).saldo;
  assert.equal(rows.reduce((x, r) => x + r.saldo, 0), 0, 'buku besar seimbang');
  const b = (await a.minta('bank')).d.saldo; assert.equal(n('1100'), b.kas); assert.equal(n('1110'), b.bank);
  const up = await a.baca('utangpiutang'), jml = (x) => x.reduce((s, r) => s + r.sisa, 0);
  assert.equal(n('1200'), jml(up.piutang), 'piutang = buku pembantu'); assert.equal(0 - n('2100'), jml(up.utang), 'utang = buku pembantu');
  const nilai = (await a.minta('produk')).d.reduce((s, p) => s + p.stok * p.modal, 0);
  assert.ok(Math.abs(n('1300') + n('1310') - nilai) <= 3, `persediaan ${n('1300') + n('1310')} vs ${nilai}`);
}
const modal = (a, akun = 'bank', jumlah = 50_000_000) => a.minta('bank', { arah: 'masuk', akun, jumlah, kategori: 'Modal' });

describe('erp', { concurrency: true }, () => {
test('beli: PR, setuju, PO, GR, tagihan 3 arah, bayar', async () => {
  const a = await usaha(); await modal(a);
  const [mgr, beli, gud, keu, kar] = [await anggota(a, 'manajer'), await anggota(a, 'pembelian'), await anggota(a, 'gudang'), await anggota(a, 'keuangan'), await anggota(a, 'karyawan')];
  const id = await barang(a, { nama: 'Gula', modal: 9000 });
  const vendor = (await beli.ok('vendor.simpan', { nama: 'Pemasok A' })).id;
  const pr = (await kar.ok('pr.buat', { baris: [{ produk: id, qty: 10 }], alasan: 'rak kosong' })).id;
  await kar.tolak('pr.setuju', { id: pr }, 403); await beli.tolak('pr.setuju', { id: pr }, 403);
  const isiPr = (await beli.baca('pr')).rows[0], b = isiPr.baris[0].id;
  await beli.tolak('po.buat', { id: pr, vendor, jatuh: hari(3), baris: [{ baris: b, qty: 10, harga: 9000 }] }, 409);
  await mgr.ok('pr.setuju', { id: pr });
  await beli.tolak('po.buat', { id: pr, vendor, jatuh: hari(3), baris: [{ baris: b, qty: 11, harga: 9000 }] }, 400);
  const po = (await beli.ok('po.buat', { id: pr, vendor, jatuh: hari(3), baris: [{ baris: b, qty: 10, harga: 9000 }] })).id;
  const { rows: [p], opsi: { lokasi } } = await gud.baca('po'), pb = p.baris[0].id;
  await keu.tolak('gr.buat', { id: po }, 403);
  await gud.tolak('gr.buat', { id: po, surat_jalan: 'SJ1', lokasi: lokasi[0].id, baris: [{ baris: pb, qty: 12 }] }, 400);
  await gud.ok('gr.buat', { id: po, surat_jalan: 'SJ1', lokasi: lokasi[0].id, baris: [{ baris: pb, qty: 6 }] });
  assert.equal((await stok(a, id)).stok, 6); assert.equal(await akun(a, '2150'), -54000);
  // Tagihan melebihi barang diterima dan harga berbeda: ditahan.
  const t = await keu.ok('bill.buat', { id: po, nomor_vendor: 'T-1', baris: [{ baris: pb, qty: 10, harga: 9500 }] }); assert.match(t.pesan, /ditahan/);
  let bill = (await keu.baca('bill')).rows[0]; assert.equal(bill.status, 'selisih'); assert.equal(bill.data.beda.length, 2); assert.equal(await akun(a, '2100'), 0);
  await keu.tolak('bill.bayar', { id: bill.id, jumlah: 1000, akun: 'bank', bukti: 'x' }, 409);
  await mgr.tolak('bill.lepas', { id: bill.id }, 409); await mgr.ok('bill.tolak', { id: bill.id, alasan: 'jumlah salah' });
  await keu.ok('bill.buat', { id: po, nomor_vendor: 'T-2', baris: [{ baris: pb, qty: 6, harga: 9500 }] });
  bill = (await keu.baca('bill')).rows[0]; await keu.tolak('bill.lepas', { id: bill.id }, 403); await mgr.ok('bill.lepas', { id: bill.id });
  assert.equal(await akun(a, '2100'), -57000); assert.equal(await akun(a, '5300'), 3000); assert.equal(await akun(a, '2150'), 0);
  await keu.tolak('bill.buat', { id: po, nomor_vendor: 'T-2', baris: [{ baris: pb, qty: 1, harga: 9000 }] }, 409);
  await seimbang(a);
  await keu.tolak('bill.bayar', { id: bill.id, jumlah: 57001, akun: 'bank', bukti: 'B1' }, 400);
  await keu.ok('bill.bayar', { id: bill.id, jumlah: 57000, akun: 'bank', bukti: 'B1' });
  bill = (await keu.baca('bill')).rows[0]; assert.equal(bill.status, 'lunas');
  await a.ok('retur.beli', { id: bill.id, baris: [{ baris: bill.baris[0].id, qty: 1 }], alasan: 'basah', lokasi: lokasi[0].id, akun: 'bank' });
  assert.equal((await stok(a, id)).stok, 5); await seimbang(a);
  // Batas persetujuan manajer
  await a.ok('setelan.simpan', { pkp: false, ppn: 11, batas_setuju: 10000, pph_op: true, online: false });
  const besar = (await kar.ok('pr.buat', { baris: [{ produk: id, qty: 100 }] })).id; await mgr.tolak('pr.setuju', { id: besar }, 403); await a.ok('pr.setuju', { id: besar });
  await kar.tolak('audit', undefined, 403); const { rows: log } = await mgr.baca('audit'); assert.ok(log.some((l) => l.aksi === 'bill.bayar' && l.nama === 'Orang keuangan'));
  assert.equal((await kar.baca('pr')).rows.length, 2, 'karyawan hanya melihat permintaannya'); assert.equal((await kar.baca('dasbor')).angka, null);
});

test('jual: QT, SO mengunci stok, DO, INV, lunas, retur, PPN, komisi', async () => {
  const a = await usaha(); await modal(a, 'kas');
  await a.ok('setelan.simpan', { pkp: true, ppn: 11, batas_setuju: 1e7, pph_op: true, online: false });
  const id = await barang(a, { nama: 'Kopi', modal: 6000, stok: 10 }), sales = (await a.ok('karyawan.simpan', { nama: 'Sales', jabatan: 'Sales', mulai: lalu + '-01', gaji: 3e6, tunjangan: 0, ptkp: 'TK0', komisi: 5 })).id;
  const c = (await a.ok('pelanggan.simpan', { nama: 'Warung B', segmen: 'grosir' })).id;
  await a.ok('harga.simpan', { nama: 'Grosir', segmen: 'grosir', minimal: 5, diskon: 10 });
  const qt = (await a.ok('qt.buat', { pelanggan: c, sales, baris: [{ produk: id, qty: 8 }] })).id;
  assert.equal((await a.baca('qt')).rows[0].total, 72000, 'harga grosir');
  await a.tolak('do.buat', { id: qt, baris: [{ baris: 1, qty: 1 }] }, 404); await a.tolak('inv.buat', { id: qt, jatuh: hari(30) }, 404);
  await a.ok('so.buat', { id: qt }); await a.tolak('so.buat', { id: qt }, 409);
  assert.equal((await stok(a, id)).stok, 10); assert.equal((await stok(a, id)).bebas, 2, 'stok dikunci');
  assert.equal((await a.minta('penjualan', { kunci: randomUUID(), metode: 'tunai', total: 30000, isi: [{ produk: id, qty: 3 }] })).status, 409, 'kasir tidak boleh menjual stok yang dikunci');
  const so = (await a.baca('so')).rows[0], sb = so.baris[0].id;
  await a.tolak('inv.buat', { id: so.id, jatuh: hari(30) }, 404);
  await a.tolak('do.buat', { id: so.id, baris: [{ baris: sb, qty: 9 }] }, 400);
  await a.ok('do.buat', { id: so.id, baris: [{ baris: sb, qty: 8 }] });
  assert.equal((await stok(a, id)).stok, 2); assert.equal(await akun(a, '5100'), 48000); assert.equal(await akun(a, '4100'), 0, 'pendapatan belum diakui');
  const dok = (await a.baca('do')).rows[0]; await a.ok('inv.buat', { id: dok.id, jatuh: hari(30) }); await a.tolak('inv.buat', { id: dok.id, jatuh: hari(30) }, 409);
  let inv = (await a.baca('inv')).rows[0]; assert.equal(inv.total, 79920); assert.equal(await akun(a, '2200'), -7920); await seimbang(a);
  assert.equal((await a.baca('komisi')).rows[0].komisi, 3600);
  await a.ok('inv.bayar', { id: inv.id, jumlah: 70000, akun: 'bank' });
  await a.ok('retur.jual', { id: inv.id, baris: [{ baris: inv.baris[0].id, qty: 2 }], alasan: 'rusak', kondisi: 'rusak', akun: 'kas' });
  inv = (await a.baca('inv')).rows[0]; assert.equal(inv.status, 'lunas'); assert.equal((await stok(a, id)).bebas, 2, 'barang karantina tidak bisa dijual'); await seimbang(a);
  const trip = await a.ok('trip.buat', { kiriman: [dok.id], ekspedisi: 'Kurir', rute: 'Pasar', biaya: 15000, akun: 'kas' }); await a.ok('trip.selesai', { id: trip.id }); assert.equal((await a.baca('do')).rows[0].status, 'diterima');
  // Kasir PKP: harga termasuk PPN
  assert.equal((await a.minta('penjualan', { kunci: randomUUID(), metode: 'tunai', total: 10000, isi: [{ produk: id, qty: 1 }] })).status, 200);
  const nota = (await a.minta('penjualan')).d[0].id; await seimbang(a); await a.minta(`penjualan/${nota}/batal`, {}); await seimbang(a);
  assert.ok((await a.baca('margin')).rows[0].untung > 0); assert.ok((await a.baca('simulasi')).omzet > 0);
});

test('produksi: MRP bertingkat, bahan, mutu, tutup, HPP', async () => {
  const a = await usaha(); await modal(a);
  const tepung = await barang(a, { nama: 'Tepung', modal: 1000, stok: 100 }), adonan = await barang(a, { nama: 'Adonan' }), roti = await barang(a, { nama: 'Roti', harga: 5000 });
  const r = { menit: 60, tarif: 10000, mesin: 'Oven', kapasitas: 8 };
  await a.ok('bom.simpan', { ...r, produk: adonan, hasil: 1, bahan: [{ produk: tepung, qty: 2 }] }); const bom = (await a.ok('bom.simpan', { ...r, produk: roti, hasil: 10, bahan: [{ produk: adonan, qty: 1 }] })).id;
  assert.match(await a.tolak('bom.simpan', { ...r, produk: tepung, hasil: 1, bahan: [{ produk: roti, qty: 1 }] }, 400), /dirinya/);
  const c = (await a.ok('pelanggan.simpan', { nama: 'C' })).id, qt = (await a.ok('qt.buat', { pelanggan: c, baris: [{ produk: roti, qty: 600 }] })).id; await a.ok('so.buat', { id: qt });
  const mrp = Object.fromEntries((await a.baca('mrp')).rows.map((x) => [x.nama, [x.cara, x.kurang]])); assert.deepEqual(mrp, { Adonan: ['buat', 60], Roti: ['buat', 600], Tepung: ['beli', 20] });
  const bomA = (await a.baca('bom')).rows.find((x) => x.produk === adonan).id, m1 = (await a.ok('mo.buat', { bom: bomA, qty: 5, jadwal: hari() })).id;
  await a.tolak('mo.progres', { id: m1, jam: 1, jadi: 5 }, 409); await a.tolak('mo.tutup', { id: m1 }, 409);
  await a.ok('mo.bahan', { id: m1 }); assert.equal(await akun(a, '1310'), 10000); assert.equal((await stok(a, tepung)).bebas, 90); await seimbang(a);
  await a.ok('mo.progres', { id: m1, jam: 1, jadi: 5 }); await a.tolak('mo.tutup', { id: m1 }, 409);
  await a.ok('mutu.catat', { dok: m1, tahap: 'akhir', baik: 4, gagal: 1 }); await a.ok('mo.tutup', { id: m1 });
  assert.equal((await stok(a, adonan)).stok, 4); assert.equal((await stok(a, adonan)).modal, 5000); assert.equal(await akun(a, '1310'), 0); assert.equal((await stok(a, tepung)).stok, 90); await seimbang(a);
  const m2 = (await a.ok('mo.buat', { bom, qty: 10, jadwal: hari() })).id; await a.ok('mo.bahan', { id: m2 }); await a.ok('mo.batal', { id: m2 }); assert.equal((await stok(a, adonan)).bebas, 4); await seimbang(a);
});

test('gaji: absen, ajuan, hitung, setuju, bayar', async () => {
  const a = await usaha(); await modal(a);
  const k = (await a.ok('karyawan.simpan', { nama: 'Budi', jabatan: 'Kasir', mulai: '2020-01-01', gaji: 6e6, tunjangan: 0, ptkp: 'TK0', bpjs_kes: true, bpjs_tk: true })).id, kar = await anggota(a, 'karyawan', k), hr = await anggota(a, 'hr'), keu = await anggota(a, 'keuangan');
  await kar.ok('absen.masuk'); await kar.tolak('absen.masuk', {}, 409); await kar.ok('absen.pulang');
  await kar.ok('ajuan.buat', { jenis: 'lembur', mulai: hari(), jam: 2, alasan: 'stok' }); await kar.tolak('ajuan.buat', { jenis: 'cuti', mulai: bulan + '-01', sampai: bulan + '-20', alasan: 'x' }, 409);
  const aj = (await hr.baca('ajuan')).rows[0]; await kar.tolak('ajuan.setuju', { id: aj.id }, 403); await hr.ok('ajuan.setuju', { id: aj.id });
  await keu.tolak('gaji.hitung', { bulan }, 403); await hr.ok('gaji.hitung', { bulan });
  const g = (await keu.baca('gaji')).rows[0], s = g.data.slip[0]; assert.ok(s.lembur > 0 && s.potPekerja > 0); assert.equal(s.bersih, s.kotor - s.potPekerja - s.pph);
  await hr.tolak('gaji.setuju', { id: g.id }, 403); await keu.tolak('gaji.bayar', { id: g.id, akun: 'bank' }, 409); await keu.ok('gaji.setuju', { id: g.id }); assert.equal(await akun(a, '2300'), -s.bersih);
  await keu.ok('gaji.bayar', { id: g.id, akun: 'bank' }); assert.equal(await akun(a, '2300'), 0); await seimbang(a); assert.equal((await kar.baca('saya')).slip.length, 1);
  const l = (await hr.ok('lamaran.simpan', { nama: 'Ani', posisi: 'Admin' })).id; await hr.ok('lamaran.tahap', { id: l, tahap: 'diterima' }); assert.equal((await hr.baca('karyawan')).rows.length, 2);
  await hr.ok('kinerja.simpan', { karyawan: k, tahun: 2026, target: 'x', capaian: 100, sikap: 5 }); assert.equal((await hr.baca('kinerja')).rows[0].nilai, 100);
});

test('tutup buku: koran, aset, kunci, tidak bisa mundur', async () => {
  const a = await usaha(), keu = await anggota(a, 'keuangan'); await modal(a);
  assert.match((await keu.ok('koran.impor', { teks: `tanggal;ket;jumlah\n${hari().split('-').reverse().join('/')};Setoran;50.000.000\n${hari()};Admin;-15000` })).pesan, /2 baris dibaca, 1 langsung/);
  const x = (await keu.baca('rekonsiliasi')).rows.find((r) => !r.cash_id); await keu.ok('koran.catat', { id: x.id, akun: '6900' });
  const rk = await keu.baca('rekonsiliasi'); assert.equal(rk.saldo, rk.koran); assert.equal(rk.buku.length, 0);
  await keu.ok('aset.simpan', { nama: 'Kulkas', harga: 4_800_000, residu: 0, umur: 48, beli: lalu + '-01', dari: 'modal' });
  assert.match(await keu.tolak('periode.kunci', { bulan }, 409), /berjalan/);
  await keu.ok('aset.susut', { bulan }); assert.equal(await akun(a, '6500'), 100_000);
  const manual = { ket: 'Sewa dibayar pemilik', debit: '6200', kredit: '3100', jumlah: 1000 };
  await keu.ok('jurnal.manual', { ...manual, tanggal: lalu + '-15' }); await keu.tolak('jurnal.manual', { ...manual, debit: '1300', tanggal: hari() }, 400);
  await keu.ok('periode.kunci', { bulan: lalu }); await keu.tolak('jurnal.manual', { ...manual, tanggal: lalu + '-15' }, 409); await keu.tolak('periode.buka', { bulan: lalu, alasan: 'x' }, 403);
  await a.ok('periode.buka', { bulan: lalu, alasan: 'koreksi' }); await keu.ok('jurnal.manual', { ...manual, tanggal: lalu + '-15' });
  await keu.ok('anggaran.simpan', { bulan, akun: '6900', jumlah: 20000 }); assert.equal((await keu.baca('anggaran')).rows[0].pakai, 15000);
  const lap = await keu.baca('laporan'); assert.equal(lap.neraca.reduce((s, r) => s + r.n, 0), 0); await seimbang(a);
});

test('gudang: lot, kedaluwarsa, opname, pindah', async () => {
  const a = await usaha(); await modal(a); const id = await barang(a, { nama: 'Susu', modal: 1000 }), vendor = (await a.ok('vendor.simpan', { nama: 'V' })).id;
  await a.ok('katalog.simpan', { id, sku: 'SUSU', jenis: 'barang', lacak: 'lot', tunggu: 3 });
  const terima = async (lot, exp, qty) => { const pr = (await a.ok('pr.buat', { baris: [{ produk: id, qty }] })).id; await a.ok('pr.setuju', { id: pr }); const p = (await a.baca('pr')).rows[0]; const po = (await a.ok('po.buat', { id: pr, vendor, jatuh: hari(1), baris: [{ baris: p.baris[0].id, qty, harga: 1000 }] })).id, d = await a.baca('po'), isi = { id: po, surat_jalan: 'S', lokasi: d.opsi.lokasi[0].id, baris: [{ baris: d.rows[0].baris[0].id, qty }] }; await a.tolak('gr.buat', isi, 400); await a.ok('gr.buat', { ...isi, lot, exp }); };
  await terima('B', hari(60), 5); await terima('A', hari(10), 5);
  assert.equal((await a.minta('penjualan', { kunci: randomUUID(), metode: 'tunai', total: 60000, isi: [{ produk: id, qty: 6 }] })).status, 200);
  const lot = (await a.baca('lot')).rows; assert.deepEqual(lot.map((l) => [l.lot, l.qty]), [['B', 4]], 'yang cepat kedaluwarsa keluar dulu');
  await a.ok('lokasi.simpan', { nama: 'Rak 2', jenis: 'gudang' }); const rak = (await a.baca('lokasi')).rows.find((l) => l.nama === 'Rak 2').id;
  await a.ok('stok.pindah', { lot: lot[0].id, ke: rak, qty: 1 }); await a.tolak('stok.pindah', { lot: lot[0].id, ke: rak, qty: 9 }, 400);
  await a.ok('opname.catat', { lot: lot[0].id, fisik: 2 }); assert.equal((await stok(a, id)).stok, 3); assert.equal(await akun(a, '5200'), 1000); await seimbang(a);
  assert.ok((await a.baca('ramalan')).rows[0].saran >= 0);
});

test('online, portal, pelanggan, proyek, isolasi usaha', async () => {
  const a = await usaha(), z = await usaha(), umum = klien(); await modal(a, 'kas');
  const id = await barang(a, { nama: 'Teh', modal: 2000, stok: 5 }), rahasia = await barang(a, { nama: 'Rahasia', stok: 1 }); await a.ok('katalog.simpan', { id, sku: 'TEH', jenis: 'barang', lacak: 'tidak', tunggu: 1 });
  await a.ok('setelan.simpan', { pkp: false, ppn: 11, batas_setuju: 1e7, pph_op: true, online: true }); const { slug } = await a.baca('setelan'); await a.ok('online.barang', { id, online: true });
  const kat = (await umum.minta('toko/' + slug)).d; assert.deepEqual(kat.barang.map((b) => b.nama), ['Teh']); assert.ok(!('modal' in kat.barang[0]) && !('stok' in kat.barang[0]));
  assert.equal((await umum.minta('toko/' + slug, { nama: 'P', telepon: '08123456789', isi: [{ produk: rahasia, qty: 1 }] })).status, 409);
  assert.equal((await umum.minta('toko/' + slug, { nama: 'P', telepon: '08123456789', isi: [{ produk: id, qty: 2 }] })).status, 200); assert.equal((await a.baca('tokoonline')).pesanan.length, 1);
  const teks = 'X1;Sari;TEH;1;9.000'; await a.ok('online.impor', { sumber: 'Shopee', teks }); assert.match((await a.ok('online.impor', { sumber: 'Shopee', teks })).pesan, /^0 pesanan baru/);
  const c = (await a.baca('pelanggan')).rows.find((r) => r.nama === 'P').id; await a.ok('portal.buat', { id: c, jenis: 'pelanggan' }); const token = (await a.baca('portal')).rows.find((r) => r.id === c).token;
  assert.equal((await umum.minta('mitra/' + token)).d.dok.length, 1); await a.ok('portal.cabut', { id: c, jenis: 'pelanggan' }); assert.equal((await umum.minta('mitra/' + token)).status, 404);
  const p = (await a.ok('prospek.simpan', { nama: 'Calon', nilai: 1000 })).id; await a.tolak('prospek.tahap', { id: p, tahap: 'kalah' }, 400); await a.ok('prospek.tahap', { id: p, tahap: 'menang' });
  const kp = (await a.ok('kampanye.simpan', { nama: 'K', kanal: 'email', anggaran: 1000 })).id; await a.ok('kampanye.biaya', { id: kp, jumlah: 500, akun: 'kas' });
  const tk = (await a.ok('tiket.buat', { pelanggan: c, judul: 'Rusak', isi: 'x', prioritas: 'biasa' })).id; await a.ok('tiket.balas', { id: tk, isi: 'ok' }); await a.ok('tiket.tutup', { id: tk, solusi: 'ganti' });
  const pj = (await a.ok('proyek.simpan', { nama: 'Pasang', pelanggan: c, anggaran: 1e6, tarif: 50000, mulai: hari(), selesai: hari(9), tahap: 'Ukur\nPasang' })).id; await a.ok('proyek.tahap', { id: pj, urut: 0 }); await a.ok('jam.catat', { proyek: pj, tanggal: hari(), jam: 2, ket: 'ukur' });
  await a.ok('proyek.tagih', { id: pj, jatuh: hari(9) }); assert.equal(await akun(a, '4300'), -100000); await a.tolak('proyek.tagih', { id: pj, jatuh: hari(9) }, 409); await seimbang(a);
  // Usaha lain tidak bisa menyentuh data ini.
  const qt = (await a.baca('qt')).rows[0]; await z.tolak('so.buat', { id: qt.id }, 404); await z.tolak('pelanggan.simpan', { id: c, nama: 'x' }, 404); await z.tolak('stok.pindah', { lot: (await a.baca('stoklokasi')).rows[0].id, ke: c, qty: 1 }, 404); await z.tolak('qt.buat', { pelanggan: c, baris: [{ produk: id, qty: 1 }] }, 404); assert.equal((await z.baca('qt')).rows.length, 0);
  // Semua layar terbuka untuk pemilik.
  for (const l of ['dasbor', 'laporan', 'jurnal', 'pajak', 'tutupbuku', 'hargavendor', 'mutasi', 'armada', 'retur', 'mo', 'mutu', 'harga', 'absensi', 'anomali', 'audit', 'tim', 'hak', 'jam', 'aset']) await a.baca(l);
  assert.equal((await a.minta('erp/constructor')).status, 404); assert.equal((await klien().minta('erp/dasbor')).status, 401);
});

test('semua halaman terbuka, peran dibatasi', async () => {
  const a = await usaha(), kar = await anggota(a, 'karyawan');
  const html = await (await a.halaman('/app')).text(); assert.match(html, /Pembelian/);
  const { MODUL } = await import('../lib/modul.ts');
  for (const m of MODUL) for (const l of m.layar) assert.equal((await a.halaman(`/app/${m.id}/${l[0]}`)).status, 200, `${m.id}/${l[0]}`);
  for (const u of ['/', '/kota', '/app/toko', '/app/gudang', '/app/bank', '/privasi', '/t/tidak-ada', '/mitra/tidak-ada', '/undangan/tidak-ada']) assert.equal((await a.halaman(u)).status, 200, u);
  assert.equal((await a.halaman('/app/pengadaan/ngawur')).status, 404);
  assert.match(await (await kar.halaman('/app/keuangan/laporan')).text(), /tidak punya akses/);
  assert.equal((await klien().halaman('/app/keuangan/laporan')).status, 307);
});
});
