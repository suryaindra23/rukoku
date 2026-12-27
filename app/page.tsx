import Link from 'next/link';
import { GambarToko, PotretKota } from '@/components/Gambar';
import { sesi } from '@/lib/auth';
import { AMBANG_XP } from '@/lib/aturan';
import { NAMA } from '@/lib/brand';
import './depan.css';

const TINGKAT = ['Kios kayu', 'Kios tembok', 'Ruko satu lantai', 'Ruko dua lantai', 'Ruko tiga lantai'];

const ALUR: [string, ...[string, string][]][] = [
  ['Membeli', ['Permintaan', 'Siapa saja'], ['Persetujuan', 'Manajer'], ['Pesanan', 'Pembelian'], ['Barang diterima', 'Gudang'], ['Tagihan dicocokkan', 'Keuangan'], ['Dibayar', 'Keuangan']],
  ['Menjual', ['Penawaran', 'Penjualan'], ['Pesanan', 'Penjualan'], ['Surat jalan', 'Gudang'], ['Faktur', 'Keuangan'], ['Lunas', 'Keuangan']],
  ['Memproduksi', ['Perintah kerja', 'Produksi'], ['Bahan diserahkan', 'Gudang'], ['Mutu diperiksa', 'Produksi'], ['Harga pokok dihitung', 'Otomatis']],
];

export default async function Depan() {
  const s = await sesi();
  const utama = s ? { href: '/kota', teks: `Kembali ke ${s.usaha}` } : { href: '/daftar', teks: 'Buka toko' };
  return (
    <div className="depan">
      <a href="#isi" className="lompat">Lewati ke isi</a>
      <header className="depan-kepala"><Link href="/" className="merek">{NAMA}</Link>
        <nav aria-label="Akun">{s ? <Link href="/kota">Kota</Link> : <Link href="/masuk">Masuk</Link>}</nav></header>
      <main id="isi">
        <section className="muka">
          <PotretKota label="Potongan peta: gudang, toko kuning tiga lantai bernama Toko Anda, dan bank di tepi jalan." />
          <div className="plakat">
            <h1>Catat jualan hari ini, bangun ruko Anda di kota</h1>
            <p>Dari kasir sampai pembelian, produksi, gaji, dan tutup buku. Setiap pekerjaan yang Anda catat ikut membesarkan toko Anda di peta.</p>
            <div className="ajakan"><Link className="btn utama" href={utama.href}>{utama.teks}</Link>{s ? <Link className="btn" href="/app">Buka dashboard</Link> : <Link className="btn" href="/kota">Keliling kota tanpa daftar</Link>}</div>
          </div>
        </section>

        <section className="jejak">
          <div><h2>Satu nota, empat catatan selesai</h2>
            <p>Misalnya Anda menjual dua kopi seharga Rp5.000. Modalnya Rp3.500 per bungkus dan pembeli membayar tunai. Kasir cukup menekan barangnya, lalu Terima pembayaran.</p></div>
          <table><caption className="sr">Contoh perubahan setelah satu nota</caption><tbody>
            <tr><th scope="row">Gudang</th><td>Stok kopi</td><td>-2 bungkus</td></tr>
            <tr><th scope="row">Bank</th><td>Uang tunai</td><td>+Rp10.000</td></tr>
            <tr><th scope="row">Laba</th><td>Untung kotor</td><td>+Rp3.000</td></tr>
            <tr><th scope="row">Kota</th><td>Toko Anda</td><td>+10 XP</td></tr>
          </tbody></table>
        </section>

        <section className="urutan">
          <h2>Tidak ada barang keluar tanpa surat</h2>
          <p>Setiap tahap dibuka oleh tahap sebelumnya, dan setiap orang masuk dengan akunnya sendiri. Faktur, misalnya, hanya bisa terbit dari surat jalan.</p>
          <dl>{ALUR.map(([n, ...t]) => <div key={n}><dt>{n}</dt><dd><ol>{t.map(([apa, siapa]) => <li key={apa}><b>{apa}</b><span>{siapa}</span></li>)}</ol></dd></div>)}</dl>
        </section>

        <section className="tumbuh">
          <h2>Dari kios kayu sampai ruko tiga lantai</h2>
          <p>Toko, Gudang, dan Bank punya tingkat masing-masing. XP datang dari jumlah pencatatan dan dibatasi per hari. Besar kecilnya omzet tidak berpengaruh.</p>
          <ol>{TINGKAT.map((n, i) => <li key={n}><GambarToko level={i + 1} /><div><b>{n}</b><span>{i ? `${AMBANG_XP[i]} XP` : 'Saat mulai'}</span></div></li>)}</ol>
        </section>

        <section className="terus-terang">
          <div><h2>Lagi ramai pembeli?</h2><p>Mode cepat membuka kasir langsung, tanpa peta dan tanpa berjalan. Datanya sama dengan yang di kota.</p></div>
          <div><h2>Koin tetap koin</h2><p>Koin dari Pos Paket hanya untuk membeli cat toko. Koin tidak bisa dibeli, dicairkan, atau tercampur dengan uang usaha.</p></div>
          <div><h2>Yang belum ada</h2><p>Ini versi uji coba. Sambungan otomatis ke marketplace dan rekening bank, pengiriman email, lupa kata sandi, serta bermain bersama orang lain belum tersedia. Pesanan marketplace dan mutasi bank masih ditempel sendiri.</p></div>
        </section>
      </main>
      <footer className="depan-kaki"><p>{NAMA}, versi uji coba.</p><Link href="/privasi">Catatan privasi</Link></footer>
    </div>
  );
}
