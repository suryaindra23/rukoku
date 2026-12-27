import type { Metadata } from 'next';
import Link from 'next/link';
import { NAMA } from '@/lib/brand';
export const metadata: Metadata = { title: 'Catatan privasi' };
export default function P() {
  return <main className="isi" style={{ maxWidth: 680, display: 'grid', gap: 18 }}>
    <Link className="pulang" href="/">{NAMA}</Link><h1 style={{ fontSize: '2.6rem' }}>Catatan privasi</h1>
    <p>Ini versi uji coba. Halaman ini menjelaskan cara kerja aplikasinya, dan belum diperiksa ahli hukum.</p>
    <h2>Yang disimpan</h2><p>Nama, email, nama usaha, dan semua yang Anda masukkan: barang, dokumen, catatan uang, data pelanggan dan pemasok, serta data karyawan termasuk gaji, status pajak, dan absen. Kata sandi disimpan dalam bentuk teracak, sehingga tidak bisa dibaca kembali.</p>
    <h2>Siapa yang bisa melihat</h2><p>Lewat aplikasi, hanya akun yang diundang ke usaha Anda, sesuai perannya. Barang yang ditampilkan di toko online terlihat oleh siapa saja. Tautan portal mitra bisa dibuka siapa pun yang memegangnya, sampai Anda mencabutnya. Pengelola server secara teknis bisa membuka databasenya. Aplikasi tidak memasang iklan atau pelacak.</p>
    <h2>Jejak audit</h2><p>Setiap perubahan dicatat dengan nama pelaku, waktu, dan isiannya. Catatan ini tidak bisa dihapus dari aplikasi. Pemilik dan manajer bisa membacanya.</p>
    <h2>Cookie</h2><p>Satu cookie bernama &quot;sesi&quot; dipakai supaya Anda tetap masuk selama 30 hari. Tombol Keluar menghapusnya.</p>
    <h2>Menghapus data</h2><p>Tombol hapus akun belum tersedia di versi ini.</p>
  </main>;
}
