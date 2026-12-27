# Rukoku

Landing page, game kota isometrik, dan ERP 12 modul untuk usaha kecil.

- `/` halaman depan
- `/kota` game. Tanpa akun bisa jalan-jalan dan antar paket.
- `/app` dashboard, 12 modul (`/app/<modul>/<layar>`), dan mode cepat: Kasir, Stok, Kas
- `/t/<slug>` toko online, `/mitra/<token>` portal pelanggan dan pemasok, `/undangan/<token>` undangan tim

## Menjalankan

    npm install
    npm run dev        # http://localhost:3210
    npm run build && npm test

Data tersimpan di `.data/pg` (PostgreSQL tertanam, PGlite). Cadangkan folder itu saat aplikasi mati.

## Letak kode

- `lib/modul.ts` daftar modul, layar, peran, dan hak setiap aksi. Mulai dari sini.
- `lib/srv/*` aturan tiap alur: `beli`, `jual`, `gudang` (stok, logistik, produksi), `sdm`, `keuangan`, `lain`, `umum` (tanpa akun).
- `lib/inti.ts` jurnal, gerak stok, dokumen. Stok hanya berubah lewat `gerak()`, buku besar hanya lewat `jurnal()`.
- `lib/pajak.ts` PPh 21 dan BPJS. Tarif perlu dicocokkan tiap tahun.
- `components/erp/daftar.tsx` isi semua layar; `Layar.tsx` kerangkanya.
- `lib/erp.ts` mode cepat dan kota. Setiap kueri dibatasi `business_id` dari sesi.
- `lib/aturan.ts` XP, koin, kategori. `lib/brand.ts` nama produk.
- `game/peta.ts` denah, `game/gambar.ts` semua gambar, `game/adegan.ts` mesin game.
- `DESIGN.md` arah visual.

## Urutan memakai ERP

1. Data dasar: Setelan usaha, Daftar akun, Data barang, Lokasi, Pemasok, Pelanggan, Harga, Resep. Undang tim dengan akun masing-masing.
2. Beli: Permintaan, disetujui, Pesanan, Terima barang, Tagihan dicocokkan, Bayar.
3. Produksi: Kebutuhan bahan, Perintah kerja, Serahkan bahan, Progres, Mutu akhir, Tutup.
4. Jual: Penawaran, Pesanan (stok dikunci), Surat jalan, Faktur, Pelunasan.
5. Gaji: Absen dan ajuan, disetujui, Hitung gaji, disetujui keuangan, Bayar.
6. Akhir bulan: Rekening koran, Penyusutan, Tutup buku, Kunci.

## Sebelum dipakai umum

- Cocokkan tabel TER PPh 21, batas BPJS, dan PPh final di `lib/pajak.ts` dan `lib/srv/keuangan.ts` dengan aturan resmi.

- Pindah dari PGlite ke PostgreSQL terkelola. PGlite hanya untuk satu proses server.
- Pasang HTTPS, reset sandi, verifikasi email, hapus akun, cadangan otomatis.
- Pembatas percobaan masuk masih di memori, per server.
