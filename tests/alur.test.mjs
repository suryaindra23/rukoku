// Menjalankan server sendiri dengan database sementara. Pakai: npm run build && npm test
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const PORT = 3299, URL_ = `http://localhost:${PORT}`;
const dir = mkdtempSync(path.join(tmpdir(), 'kota-'));
let server;

before(async () => {
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', PORT], { env: { ...process.env, DATA_DIR: dir, HTTP_LOKAL: '1' }, stdio: 'inherit' });
  for (let i = 0; i < 60; i++) {
    try { await fetch(URL_ + '/api/kota'); return; } catch { await new Promise((r) => setTimeout(r, 500)); }
  }
  throw new Error('server tidak menyala');
});
after(() => { server.kill(); rmSync(dir, { recursive: true, force: true }); });

function klien() {
  let cookie = '';
  return async (url, body, method = body ? 'POST' : 'GET', headers = {}) => {
    const r = await fetch(URL_ + '/api/' + url, { method, headers: { cookie, 'content-type': 'application/json', ...headers }, body: body && JSON.stringify(body) });
    const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0];
    return { status: r.status, d: await r.json() };
  };
}
const akun = (n) => ({ nama: 'Uji', usaha: 'Toko ' + n, email: `${n}@contoh.test`, sandi: randomUUID() });

describe('api', { concurrency: true }, () => {
test('alur jual, stok, utang, batal, laba', async () => {
  const a = klien();
  assert.equal((await a('produk')).status, 401);
  assert.equal((await a('daftar', akun('a'))).status, 200);
  const { d: { id } } = await a('produk', { nama: 'Kopi', satuan: 'pcs', harga: 5000, modal: 3000, stok: 10, stok_min: 2 });
  assert.equal((await a('stok', { jenis: 'beli', produk: id, qty: 10, modal: 4000, akun: 'kas' })).status, 200);
  let [p] = (await a('produk')).d;
  assert.equal(p.stok, 20); assert.equal(p.modal, 3500);

  const kunci = randomUUID(), jual = { kunci, metode: 'tunai', total: 10000, isi: [{ produk: id, qty: 2 }] };
  assert.equal((await a('penjualan', jual)).d.nomor, 1);
  assert.equal((await a('penjualan', jual)).d.nomor, 1, 'kiriman ganda tidak membuat nota kedua');
  assert.equal((await a('penjualan', { ...jual, kunci: randomUUID(), total: 1 })).status, 409, 'total tidak cocok');
  assert.equal((await a('penjualan', { ...jual, kunci: randomUUID(), total: 5000 * 99, isi: [{ produk: id, qty: 99 }] })).status, 409, 'stok kurang');
  assert.equal((await a('penjualan', { ...jual, kunci: randomUUID(), metode: 'utang' })).status, 400, 'utang butuh nama');
  assert.equal((await a('penjualan', { ...jual, kunci: randomUUID(), metode: 'utang', pelanggan: 'Pelanggan A' })).d.nomor, 2);

  let b = (await a('bank')).d;
  assert.deepEqual(b.saldo, { kas: -30000, bank: 0 });
  assert.equal(b.piutang[0].sisa, 10000);
  assert.equal(b.laba.bersih, 6000);
  assert.equal((await a('piutang', { nota: b.piutang[0].id, jumlah: 10001, akun: 'bank' })).status, 400);
  assert.equal((await a('piutang', { nota: b.piutang[0].id, jumlah: 4000, akun: 'bank' })).status, 200);
  await a('bank', { arah: 'keluar', akun: 'kas', jumlah: 1000, kategori: 'Sewa' });
  await a('bank', { arah: 'keluar', akun: 'kas', jumlah: 500, kategori: 'Ambil pribadi' });
  await a('stok', { jenis: 'koreksi', produk: id, stok: 15 });
  b = (await a('bank')).d;
  assert.equal(b.laba.bersih, 6000 - 1000 - 3500, 'ambil pribadi bukan beban, stok hilang mengurangi laba');

  const nota = (await a('penjualan')).d;
  assert.equal((await a(`penjualan/${nota[0].id}/batal`, {})).status, 200);
  assert.equal((await a(`penjualan/${nota[0].id}/batal`, {})).status, 404);
  b = (await a('bank')).d;
  assert.equal(b.saldo.bank, 0); assert.equal(b.piutang.length, 0);
  assert.equal((await a('produk')).d[0].stok, 17);
  assert.equal((await a('ringkasan')).d.hari.at(-1).omzet, 10000);
  assert.equal((await a('kota')).d.tingkat.toko.xp, 20);
});

test('usaha lain tidak bisa membaca atau mengubah', async () => {
  const a = klien(), b = klien();
  await a('daftar', akun('c')); await b('daftar', akun('d'));
  const { d: { id } } = await a('produk', { nama: 'Teh', satuan: 'pcs', harga: 1000, modal: 500, stok: 5, stok_min: 0 });
  await a('penjualan', { kunci: randomUUID(), metode: 'utang', pelanggan: 'Pelanggan B', total: 1000, isi: [{ produk: id, qty: 1 }] });
  const nota = (await a('penjualan')).d[0].id;
  assert.equal((await b('produk')).d.length, 0);
  assert.equal((await b(`produk/${id}`, { arsip: true }, 'PATCH')).status, 404);
  assert.equal((await b('stok', { jenis: 'koreksi', produk: id, stok: 0 })).status, 404);
  assert.equal((await b('penjualan', { kunci: randomUUID(), metode: 'tunai', total: 1000, isi: [{ produk: id, qty: 1 }] })).status, 404);
  assert.equal((await b(`penjualan/${nota}/batal`, {})).status, 404);
  assert.equal((await b('piutang', { nota, jumlah: 1000, akun: 'kas' })).status, 404);
});

test('koin, antar paket, asal luar, batas masuk', async () => {
  const a = klien(), saya = akun('e');
  await a('daftar', saya);
  assert.equal((await a('kota', { cat: 'bata' })).status, 409);
  const { d } = await a('kota/antar', { aksi: 'mulai', tujuan: 1 });
  assert.equal((await a('kota/antar', { aksi: 'selesai', id: d.id })).status, 409, 'terlalu cepat');
  await new Promise((r) => setTimeout(r, 2300));
  assert.equal((await a('kota/antar', { aksi: 'selesai', id: d.id })).d.koin, 10);
  assert.equal((await a('kota/antar', { aksi: 'selesai', id: d.id })).status, 409, 'tidak bisa dobel');
  assert.equal((await a('kota')).d.koin, 10);
  assert.equal((await a('keluar', {}, 'POST', { origin: 'https://jahat.test' })).status, 403);
  const b = klien();
  for (let i = 0; i < 8; i++) assert.equal((await b('masuk', { email: saya.email, sandi: 'salah' })).status, 401);
  assert.equal((await b('masuk', { email: saya.email, sandi: saya.sandi })).status, 429);
});
});
