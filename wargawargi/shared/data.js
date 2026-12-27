// Katalog isi desa: barang, harga, pekerjaan, game, busana, soal. Ubah di sini untuk menyetel permainan.
(function (root) {
  const D = {
    CAP: 2000, // batas penghasilan koin per hari
    ITEMS: { kangkung: ['Kangkung', 5], cabai: ['Cabai', 14], jagung: ['Jagung', 32], telur: ['Telur', 4], lele: ['Lele', 6], nila: ['Nila', 10], gurame: ['Gurame', 20], patin: ['Patin', 28], arwana: ['Arwana', 90], sandal: ['Sandal hanyut', 1] },
    FISH: ['lele', 'nila', 'gurame', 'patin', 'arwana', 'sandal'],
    CROPS: { kangkung: { name: 'Kangkung', cost: 2, ms: 30e3 }, cabai: { name: 'Cabai', cost: 5, ms: 120e3 }, jagung: { name: 'Jagung', cost: 10, ms: 300e3 } },
    TOOLS: { pancing: ['Alat Pancing', 20, 'Dibutuhkan untuk pekerjaan nelayan. Hasil jual ikan naik 25%.'] },
    UPS: { petak: ['Upgrade petak', 'Tambah 2 petak kebun per tingkat', 3], tumbuh: ['Upgrade kecepatan tumbuh', 'Tanaman tumbuh 15% lebih cepat per tingkat', 3], langka: ['Upgrade peluang ikan langka', 'Ikan langka lebih sering menyambar', 3] },
    upCost: lvl => 50 * (lvl + 1),
    JOBS: { programmer: ['Programmer', 'Jawab soal hitungan, dapat upah per jawaban benar.'], petani: ['Petani', 'Hasil panen terjual 25% lebih mahal.'], nelayan: ['Nelayan', 'Hasil ikan terjual 25% lebih mahal. Perlu alat pancing.'] },
    NEEDS: ['Nutrisi', 'Senang', 'Bugar', 'Rukun', 'Istirahat', 'Wawasan'], NEEDC: ['#ff8a2a', '#e5176e', '#1f8fd6', '#18a05a', '#8b3fd1', '#12a3a3'],
    FOODS: {
      nasgor: ['Nasi Goreng', 12, 35, 5, 'resto'], soto: ['Soto Ayam', 11, 32, 6, 'resto'], sate: ['Sate Ayam', 15, 38, 8, 'resto'], gado: ['Gado-gado', 9, 28, 4, 'resto'], bakso: ['Bakso', 10, 30, 7, 'resto'],
      kopi: ['Kopi Tubruk', 5, 4, 10, 'kafe'], esteh: ['Es Teh', 3, 5, 6, 'kafe'], cendol: ['Es Cendol', 6, 10, 12, 'kafe'], pisgor: ['Pisang Goreng', 4, 12, 6, 'kafe'], roti: ['Roti Bakar', 7, 18, 8, 'kafe']
    }, // nama, harga, nutrisi, senang, tempat
    PETS: { kucing: ['Kucing', 80, '#f2a65a'], anjing: ['Anjing', 90, '#b9794a'], ayam: ['Ayam', 40, '#ffffff'], kelinci: ['Kelinci', 70, '#d9d3e6'], bebek: ['Bebek', 45, '#ffd84a'], kambing: ['Kambing', 120, '#efe6d8'] },
    PETGEAR: { pita: ['Pita', 15, '#e5176e'], syal: ['Syal', 20, '#1f8fd6'], topi: ['Topi mini', 25, '#ffb400'], lonceng: ['Lonceng', 18, '#ffd21f'] },
    RIDES: { motor: ['Motor', 15, 9, 10], mobil: ['Mobil', 30, 11, 10] }, // nama, sewa, laju petak/detik, menit
    // Busana: [bagian, nama, harga, acara?]. Harga 0 = milik semua warga.
    WEAR: {
      b_polos: ['baju', 'Kaos polos', 0], b_belang: ['baju', 'Kaos belang', 20], b_batik: ['baju', 'Batik', 45], b_kemeja: ['baju', 'Kemeja', 30], b_jaket: ['baju', 'Jaket', 40], b_kebaya: ['baju', 'Kebaya', 50], b_jersey: ['baju', 'Jersey', 25], b_overall: ['baju', 'Baju montir', 35], b_musim: ['baju', 'Sweter akhir tahun', 40, 'Akhir tahun'],
      c_panjang: ['celana', 'Celana panjang', 0], c_pendek: ['celana', 'Celana pendek', 10], c_sarung: ['celana', 'Sarung', 20], c_rok: ['celana', 'Rok', 20],
      r_pendek: ['rambut', 'Pendek', 0], r_cepak: ['rambut', 'Cepak', 0], r_botak: ['rambut', 'Botak', 0], r_panjang: ['rambut', 'Panjang', 0], r_kuncir: ['rambut', 'Kuncir', 10], r_kribo: ['rambut', 'Kribo', 15],
      t_none: ['kepala', 'Tanpa', 0], t_peci: ['kepala', 'Peci', 0], t_caping: ['kepala', 'Caping', 0], t_topi: ['kepala', 'Topi', 0], t_kerudung: ['kepala', 'Kerudung', 0], t_helm: ['kepala', 'Helm', 25], t_blangkon: ['kepala', 'Blangkon', 30], t_bunga: ['kepala', 'Mahkota bunga', 25], t_kupluk: ['kepala', 'Kupluk salju', 30, 'Akhir tahun'],
      s_sandal: ['sepatu', 'Sandal jepit', 0], s_nyeker: ['sepatu', 'Tanpa alas kaki', 0], s_sneaker: ['sepatu', 'Sneaker', 20], s_bot: ['sepatu', 'Sepatu bot', 20],
      a_none: ['aksesori', 'Tanpa', 0], a_kacamata: ['aksesori', 'Kacamata', 15], a_hitam: ['aksesori', 'Kacamata hitam', 20], a_ransel: ['aksesori', 'Ransel', 25], a_masker: ['aksesori', 'Masker', 8], a_syal: ['aksesori', 'Syal', 18], a_sayap: ['aksesori', 'Sayap kertas', 60],
      m_ramah: ['mimik', 'Ramah', 0], m_datar: ['mimik', 'Datar', 0], m_senang: ['mimik', 'Bahagia', 0], m_malu: ['mimik', 'Malu', 0], m_merem: ['mimik', 'Merem', 10], m_garang: ['mimik', 'Garang', 10], m_melet: ['mimik', 'Melet', 12],
      e_lambai: ['emote', 'Lambai', 0], e_permisi: ['emote', 'Permisi', 0], e_tepuk: ['emote', 'Tepuk tangan', 0], e_kaget: ['emote', 'Kaget', 0], e_sedih: ['emote', 'Sedih', 0], e_joget: ['emote', 'Joget', 25], e_lompat: ['emote', 'Lompat', 15], e_silat: ['emote', 'Silat', 30], e_putar: ['emote', 'Putar', 15], e_duduk: ['emote', 'Duduk', 10]
    },
    SLOTS: { baju: 'b_polos', celana: 'c_panjang', rambut: 'r_pendek', kepala: 't_none', sepatu: 's_sandal', aksesori: 'a_none', mimik: 'm_ramah' },
    // id: [nama, tempat, detik minimum, skor maks per detik, koin per skor, skor maks, cara main]
    GAMES: {
      hama: ['Usir Hama', 'kebun', 20, 3, 0.5, 40, 'Ketuk hama sebelum memakan tanaman. Jangan ketuk kupu-kupu.'],
      irigasi: ['Atur Irigasi', 'kebun', 5, 1, 1.2, 15, 'Putar pipa sampai air mengalir ke sawah.'],
      klasik: ['Mancing Klasik', 'dermaga', 15, 1.2, 0.8, 24, 'Hentikan jarum di area hijau untuk menarik ikan.'],
      warung: ['Layani Pembeli', 'warung', 20, 1, 1, 30, 'Berikan pesanan yang diminta sebelum pembeli pergi.'],
      ayam: ['Kandang Ayam', 'ternak', 20, 3, 0.5, 45, 'Beri makan ayam yang lapar, lalu ambil telurnya.'],
      logika: ['Kuis Logika', 'lab', 10, 0.8, 2, 10, 'Cari angka berikutnya dalam pola.'],
      koding: ['Tantangan Koding', 'lab', 8, 0.5, 3, 8, 'Susun perintah supaya robot sampai ke bendera.'],
      palet: ['Susun Palet', 'minimarket', 8, 1.6, 1, 25, 'Jatuhkan kardus tepat di atas tumpukan.'],
      kasir: ['Jaga Kasir', 'minimarket', 15, 0.7, 2, 14, 'Berikan uang kembalian yang pas.'],
      klinik: ['Bantu Pasien', 'puskesmas', 15, 0.9, 1.5, 18, 'Pilih penanganan yang cocok untuk keluhan pasien.'],
      masak: ['Masak Pesanan', 'resto', 20, 0.8, 2, 14, 'Masukkan bahan sesuai urutan resep.'],
      pilah: ['Pilah Sampah', 'pilah', 20, 2, 0.6, 40, 'Kirim sampah ke tempat yang benar: organik, anorganik, atau B3.'],
      damkar: ['Padamkan Api', 'damkar', 20, 2, 0.8, 40, 'Hindari rintangan di gang, lalu semprot semua api.'],
      barista: ['Shift Barista', 'kafe', 15, 1, 1.2, 24, 'Tahan untuk menuang, lepas tepat di garis.'],
      mesin: ['Turun Mesin', 'bengkel', 12, 1, 1.5, 20, 'Bongkar mesin, ingat urutannya, lalu pasang terbalik.'],
      turbin: ['Jaga Turbin', 'plta', 30, 1, 0.7, 45, 'Atur bukaan air supaya daya tetap di area hijau.']
    },
    TASKS: [['kunjung', 'Kunjungi 3 tempat berbeda', 3, 15], ['game', 'Selesaikan 3 game', 3, 25], ['chat', 'Sapa warga lewat obrolan', 1, 5], ['panen', 'Panen 2 tanaman', 2, 15], ['makan', 'Makan sesuatu', 1, 10], ['ikan', 'Tangkap 2 ikan', 2, 15], ['pilih', 'Pilih satu usulan', 1, 5]],
    ACH: { kerja: ['Pekerja keras', 'Selesaikan 25 game', 'game', 25], tani: ['Tangan dingin', 'Panen 20 tanaman', 'panen', 20], mancing: ['Raja sungai', 'Tangkap 20 ikan', 'ikan', 20], gotong: ['Gotong royong', 'Sumbang 100 koin', 'sumbang', 100], raket: ['Juara raket', 'Menang badminton 5 kali', 'menang', 5], lari: ['Pelari desa', 'Selesaikan lomba lari', 'lari', 1], sosial: ['Banyak teman', 'Punya 5 teman', 'teman', 5], jelajah: ['Penjelajah', 'Kunjungi 50 kali', 'kunjung', 50] },
    QUIZ: [
      ['Apa ibu kota Provinsi Jawa Barat?', ['Bandung', 'Semarang', 'Serang', 'Bogor']], ['Danau terbesar di Indonesia adalah...', ['Danau Toba', 'Danau Poso', 'Danau Singkarak', 'Danau Batur']],
      ['Hari Kemerdekaan Indonesia diperingati setiap tanggal...', ['17 Agustus', '28 Oktober', '10 November', '1 Juni']], ['Angklung terbuat dari...', ['Bambu', 'Rotan', 'Tembaga', 'Kulit sapi']],
      ['Rendang berasal dari daerah...', ['Minangkabau', 'Betawi', 'Bugis', 'Madura']], ['Selisih penjualan dan seluruh biaya disebut...', ['Laba', 'Modal', 'Omzet', 'Aset']], ['Omzet artinya...', ['Total hasil penjualan', 'Sisa setelah pajak', 'Uang tabungan', 'Jumlah karyawan']],
      ['UMKM singkatan dari Usaha Mikro, Kecil, dan...', ['Menengah', 'Mandiri', 'Modern', 'Masyarakat']], ['Modal Rp50.000, terjual Rp65.000. Berapa labanya?', ['Rp15.000', 'Rp65.000', 'Rp115.000', 'Rp10.000']], ['Candi Borobudur berada di Provinsi...', ['Jawa Tengah', 'Jawa Timur', 'Bali', 'Banten']],
      ['Gunung tertinggi di Pulau Jawa adalah...', ['Semeru', 'Merapi', 'Slamet', 'Bromo']], ['Tari Kecak berasal dari...', ['Bali', 'Aceh', 'Papua', 'Riau']], ['Sumpah Pemuda diikrarkan pada tahun...', ['1928', '1908', '1945', '1955']],
      ['Diskon 20% dari Rp100.000 membuat harganya menjadi...', ['Rp80.000', 'Rp20.000', 'Rp120.000', 'Rp90.000']], ['Koperasi dimiliki oleh...', ['Para anggotanya', 'Satu orang pemodal', 'Bank', 'Pemerintah desa']]
    ],
    REASONS: ['SARA', 'Menyinggung', 'Perundungan', 'Kata kasar', 'Lainnya'], REACT: ['👍', '❤️', '😂', '😮', '🙏'],
    CHANGELOG: [['28 Des 2026', 'Fitur baru', 'Desa diperluas', 'Peta lebih besar dengan 46 tempat, 9 blok RT, dan 12 kavling warga.'], ['28 Des 2026', 'Fitur baru', 'HP Warga', 'Chat, teman, dompet, tugas harian, rumah, dan pengaturan ada di satu HP.'], ['28 Des 2026', 'Fitur baru', 'Game desa dan GOR', 'Game baru di 14 tempat, badminton melawan warga lain, dan lomba lari.'], ['28 Des 2026', 'Fitur baru', 'Busana, peliharaan, kendaraan', 'Butik Warga, Toko Hewan, dan sewa motor atau mobil di Bengkel.']]
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = D; else root.Data = D;
})(globalThis);
