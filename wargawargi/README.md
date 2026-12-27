# Warga Wargi

Desa virtual multiplayer di browser. Warga mengusulkan bangunan, memilih, lalu patungan koin sampai bangunannya berdiri. Sambil itu mereka bekerja, main game, ngobrol, dan menata rumah.

## Menjalankan

Butuh Node.js 20 ke atas.

    npm install
    npm start        # http://localhost:3000
    npm test

Untuk mencoba tanpa server, jalankan `npm run build`, lalu buka `preview/wargawargi.html`. Warga lain di versi itu adalah tokoh contoh.

## Setelan

Semua diatur lewat environment variable.

| Nama | Guna | Bawaan |
| --- | --- | --- |
| `PORT` | Port server | 3000 |
| `DATA_DIR` | Folder penyimpanan data warga | `./data` |
| `VOTES_NEEDED` | Suara agar usulan terpilih | 5 |
| `BUILD_COST` | Koin untuk mendirikan satu bangunan | 100 |
| `ADMIN_KEY` | Kunci masuk pengurus di HP Warga, menu Akun | kosong, fitur mati |
| `ADMIN_EMAILS` | Email Google yang otomatis jadi pengurus, pisahkan dengan koma | kosong |
| `GOOGLE_CLIENT_ID` | Client ID dari Google Cloud untuk login Google | kosong, fitur mati |
| `BLOCKED_WORDS` | Kata yang ditolak di chat dan nama, pisahkan dengan koma | kosong |

Login Google: buat OAuth Client ID tipe Web di Google Cloud Console, lalu isi alamat situsmu di Authorized JavaScript origins.

## Hosting

Jalankan **satu proses saja**, karena keadaan desa disimpan di memori dan ditulis ke `DATA_DIR/desa.json` tiap 5 detik. Hosting harus mendukung WebSocket, dan `DATA_DIR` harus folder yang tidak terhapus saat deploy. Cadangkan `desa.json` secara berkala. Alamat cek kesehatan: `/health`.

## Letak kode

- `shared/map.js` denah, tempat, blok RT, kavling, rute lomba.
- `shared/data.js` harga, barang, busana, game, tugas, soal kuis. Mulai dari sini untuk menyetel permainan.
- `shared/world.js` inti dunia: akun, gerak, usulan, ekonomi.
- `shared/social.js` chat, teman, busana, peliharaan, kendaraan, rumah, pasar malam, pengurus.
- `shared/play.js` skor game, kuis, badminton, lomba lari.
- `server.js` HTTP, WebSocket, penyimpanan. `auth.js` pemeriksaan token Google.
- `public/art.js` semua gambar, dibuat dengan kode. `app.js` mesin peta. `hp.js` layar HP Warga. `games.js` semua game. `sound.js` suara.
- `preview/` pembuat versi coba satu halaman.

Mengganti nama desa: cari "Warga Wargi" di `public/` dan `preview/`.

## Yang perlu diketahui

- Koin hanya berlaku di dalam desa dan tidak bisa diuangkan.
- Mini game berjalan di browser pemain. Server membatasi skor menurut lama main dan membatasi penghasilan 2.000 koin per hari, tetapi pemain yang curang masih bisa mengirim skor sampai batas itu.
- Produk mitra, voucher, berita, siaran, dan akun resmi kosong sampai pengurus mengisinya.
- Galeri foto tersimpan di browser masing-masing warga.
