/** Daftar modul, layar, dan hak akses. Dipakai server dan browser. */
export const PERAN = {
  pemilik: 'Pemilik', manajer: 'Manajer', keuangan: 'Keuangan', penjualan: 'Penjualan', pembelian: 'Pembelian',
  gudang: 'Gudang', produksi: 'Produksi', hr: 'HR', karyawan: 'Karyawan',
} as const;
export type Peran = keyof typeof PERAN;
type Hak = Peran[] | 'semua';
const M: Peran = 'manajer', U: Peran = 'keuangan', J: Peran = 'penjualan', B: Peran = 'pembelian', G: Peran = 'gudang', P: Peran = 'produksi', H: Peran = 'hr';

export const MODUL = [
  { id: 'keuangan', nama: 'Keuangan', kel: 'Uang', layar: [['laporan', 'Laba rugi dan neraca', [M, U]], ['jurnal', 'Buku besar', [M, U]], ['utangpiutang', 'Utang dan piutang', [M, U]], ['rekonsiliasi', 'Rekening koran', [M, U]], ['aset', 'Aset tetap', [M, U]], ['anggaran', 'Anggaran', [M, U]], ['pajak', 'Pajak', [M, U]], ['akun', 'Daftar akun', [M, U]], ['tutupbuku', 'Tutup buku', [M, U]]] },
  { id: 'pengadaan', nama: 'Pembelian', kel: 'Barang', layar: [['pr', 'Permintaan', 'semua'], ['po', 'Pesanan ke pemasok', [M, U, B, G]], ['bill', 'Tagihan pemasok', [M, U, B]], ['vendor', 'Pemasok', [M, U, B]], ['hargavendor', 'Harga pemasok', [M, B]]] },
  { id: 'inventori', nama: 'Gudang', kel: 'Barang', layar: [['stoklokasi', 'Stok per lokasi', [M, U, J, B, G, P]], ['lot', 'Lot dan kedaluwarsa', [M, J, B, G, P]], ['mutasi', 'Riwayat stok', [M, U, B, G, P]], ['lokasi', 'Lokasi dan rak', [M, G, P]], ['katalog', 'Data barang', [M, J, B, G, P]]] },
  { id: 'logistik', nama: 'Logistik', kel: 'Barang', layar: [['ramalan', 'Ramalan kebutuhan', [M, B, G, P]], ['trip', 'Perjalanan kirim', [M, G, J]], ['armada', 'Armada', [M, G]], ['retur', 'Retur', [M, U, J, B, G]]] },
  { id: 'produksi', nama: 'Produksi', kel: 'Barang', layar: [['mo', 'Perintah kerja', [M, G, P]], ['mrp', 'Kebutuhan bahan', [M, B, P]], ['bom', 'Resep', [M, G, P]], ['mutu', 'Kontrol mutu', [M, G, P]]] },
  { id: 'penjualan', nama: 'Penjualan', kel: 'Pelanggan', layar: [['qt', 'Penawaran', [M, U, J]], ['so', 'Pesanan', [M, U, J, G, P]], ['do', 'Surat jalan', [M, U, J, G]], ['inv', 'Faktur', [M, U, J]], ['harga', 'Harga dan promo', [M, J]], ['komisi', 'Komisi', [M, U, H]]] },
  { id: 'pelanggan', nama: 'Pelanggan', kel: 'Pelanggan', layar: [['prospek', 'Prospek', [M, J]], ['pelanggan', 'Data pelanggan', [M, U, J]], ['kampanye', 'Kampanye', [M, J, U]], ['tiket', 'Keluhan', [M, J]]] },
  { id: 'online', nama: 'Toko online', kel: 'Pelanggan', layar: [['tokoonline', 'Katalog dan pesanan', [M, J]], ['portal', 'Portal mitra', [M, J, B]]] },
  { id: 'proyek', nama: 'Proyek', kel: 'Tim', layar: [['proyek', 'Daftar proyek', [M, U, J]], ['jam', 'Jam kerja', 'semua']] },
  { id: 'sdm', nama: 'Karyawan', kel: 'Tim', layar: [['saya', 'Absen dan ajuan saya', 'semua'], ['ajuan', 'Persetujuan', [M, H]], ['absensi', 'Rekap absen', [M, H]], ['karyawan', 'Data karyawan', [M, H]], ['gaji', 'Penggajian', [H, U]], ['lamaran', 'Rekrutmen', [M, H]], ['kinerja', 'Penilaian', [M, H]]] },
  { id: 'analitik', nama: 'Analisis', kel: 'Kendali', layar: [['margin', 'Margin barang', [M, U]], ['simulasi', 'Simulasi', [M, U]], ['anomali', 'Biaya janggal', [M, U]]] },
  { id: 'kendali', nama: 'Akses dan audit', kel: 'Kendali', layar: [['audit', 'Jejak audit', [M]], ['tim', 'Tim', [M, H]], ['hak', 'Hak akses', 'semua'], ['setelan', 'Setelan usaha', [M, U]]] },
] as const satisfies readonly { id: string; nama: string; kel: string; layar: readonly (readonly [string, string, Hak])[] }[];
export type IdLayar = (typeof MODUL)[number]['layar'][number][0];

/** Aksi: [nama untuk jejak audit, peran yang boleh]. Pemilik selalu boleh. */
export const AKSI: Record<string, [string, Hak]> = {
  'kasir.jual': ['Penjualan kasir', [M, J]], 'kasir.batal': ['Batalkan nota', [M, U]], 'kasir.lunas': ['Terima bayaran utang', [M, U, J]],
  'barang.tambah': ['Tambah barang', [M, G, B]], 'barang.ubah': ['Ubah barang', [M, G, B]], 'stok.ubah': ['Belanja langsung atau hitung ulang', [M, G]],
  'kas.catat': ['Catat uang masuk atau keluar', [M, U]], 'kota.antar': ['Antar paket di kota', 'semua'], 'kota.cat': ['Ganti cat toko', [M]],
  'pr.buat': ['Buat permintaan barang', 'semua'], 'pr.setuju': ['Setujui permintaan', [M]], 'pr.tolak': ['Tolak permintaan', [M]],
  'po.buat': ['Buat pesanan ke pemasok', [M, B]], 'po.batal': ['Batalkan pesanan ke pemasok', [M, B]], 'gr.buat': ['Terima barang', [M, G]],
  'bill.buat': ['Catat tagihan pemasok', [U]], 'bill.periksa': ['Cocokkan tagihan', [U]], 'bill.lepas': ['Terima selisih tagihan', [M]], 'bill.tolak': ['Tolak tagihan', [M, U]], 'bill.bayar': ['Bayar pemasok', [U]],
  'vendor.simpan': ['Simpan pemasok', [M, B]], 'hargavendor.simpan': ['Simpan harga pemasok', [M, B]],
  'lokasi.simpan': ['Simpan lokasi', [M, G]], 'stok.pindah': ['Pindahkan stok', [M, G]], 'opname.catat': ['Catat stock opname', [M, G]], 'katalog.simpan': ['Ubah data induk barang', [M, G, B, P]],
  'pr.ramalan': ['Permintaan dari ramalan', [M, B]], 'armada.simpan': ['Simpan armada', [M, G]], 'trip.buat': ['Berangkatkan kiriman', [M, G]], 'trip.selesai': ['Selesaikan perjalanan', [M, G]],
  'retur.jual': ['Terima retur pelanggan', [M, G]], 'retur.beli': ['Retur ke pemasok', [M, G]],
  'bom.simpan': ['Simpan resep', [M, P]], 'mo.buat': ['Terbitkan perintah kerja', [M, P]], 'mo.bahan': ['Serahkan bahan ke produksi', [M, G]], 'mo.progres': ['Catat progres produksi', [M, P]], 'mo.tutup': ['Tutup perintah kerja', [M, P]], 'mo.batal': ['Batalkan perintah kerja', [M, P]], 'mutu.catat': ['Catat inspeksi mutu', [M, P, G]],
  'qt.buat': ['Buat penawaran', [M, J]], 'qt.batal': ['Batalkan penawaran', [M, J]], 'so.buat': ['Jadikan pesanan', [M, J]], 'so.batal': ['Batalkan sisa pesanan', [M, J]], 'do.buat': ['Kirim barang', [M, G]], 'do.terima': ['Tandai barang diterima', [M, G, J]], 'inv.buat': ['Terbitkan faktur', [U]], 'inv.bayar': ['Terima pelunasan', [U]], 'harga.simpan': ['Simpan aturan harga', [M]],
  'pelanggan.simpan': ['Simpan pelanggan', [M, J]], 'prospek.simpan': ['Simpan prospek', [M, J]], 'prospek.tahap': ['Pindahkan tahap prospek', [M, J]], 'kampanye.simpan': ['Simpan kampanye', [M, J]], 'kampanye.biaya': ['Catat biaya kampanye', [M, U]], 'tiket.buat': ['Buka keluhan', [M, J]], 'tiket.balas': ['Tanggapi keluhan', [M, J]], 'tiket.tutup': ['Tutup keluhan', [M, J]],
  'online.barang': ['Atur barang di toko online', [M, J]], 'online.impor': ['Impor pesanan marketplace', [M, J]], 'portal.buat': ['Buat tautan portal', [M, J, B]], 'portal.cabut': ['Cabut tautan portal', [M, J, B]],
  'online.pesan': ['Pesanan dari toko online', []], 'portal.tagih': ['Tagihan dari portal pemasok', []],
  'proyek.simpan': ['Simpan proyek', [M]], 'proyek.tahap': ['Ubah tahapan proyek', [M]], 'proyek.biaya': ['Catat biaya proyek', [M, U]], 'proyek.tagih': ['Tagih jam proyek', [U]], 'jam.catat': ['Catat jam kerja', 'semua'],
  'absen.masuk': ['Absen masuk', 'semua'], 'absen.pulang': ['Absen pulang', 'semua'], 'ajuan.buat': ['Ajukan cuti atau lembur', 'semua'], 'ajuan.setuju': ['Setujui ajuan', [M, H]], 'ajuan.tolak': ['Tolak ajuan', [M, H]],
  'karyawan.simpan': ['Simpan data karyawan', [H]], 'gaji.hitung': ['Hitung gaji', [H]], 'gaji.hapus': ['Hapus draf gaji', [H]], 'gaji.setuju': ['Setujui beban gaji', [U]], 'gaji.bayar': ['Bayar gaji', [U]], 'lamaran.simpan': ['Simpan pelamar', [H]], 'lamaran.tahap': ['Pindahkan tahap pelamar', [H, M]], 'kinerja.simpan': ['Simpan penilaian', [H, M]],
  'jurnal.manual': ['Jurnal penyesuaian', [U]], 'akun.simpan': ['Simpan akun', [U]], 'koran.impor': ['Impor rekening koran', [U]], 'koran.catat': ['Catat baris rekening koran', [U]], 'koran.hapus': ['Hapus baris rekening koran', [U]], 'aset.simpan': ['Catat aset', [U]], 'aset.rawat': ['Catat perawatan aset', [M, U]], 'aset.susut': ['Jalankan penyusutan', [U]], 'anggaran.simpan': ['Simpan anggaran', [M, U]], 'pajak.pph': ['Catat PPh final', [U]], 'pajak.setor': ['Setor pajak dan BPJS', [U]], 'persediaan.sesuaikan': ['Sesuaikan nilai persediaan', [U]], 'periode.kunci': ['Kunci periode', [U]], 'periode.buka': ['Buka kunci periode', []],
  'tim.undang': ['Undang anggota tim', []], 'tim.peran': ['Ubah peran', []], 'tim.keluar': ['Cabut akses anggota', []], 'tim.gabung': ['Bergabung ke tim', []], 'setelan.simpan': ['Ubah setelan usaha', []],
};
export const cocokHak = (h: Hak | undefined, p: Peran) => p === 'pemilik' || h === 'semua' || !!h?.includes(p);
export const boleh = (aksi: string, p: Peran) => cocokHak(AKSI[aksi]?.[1], p);
const HAK_LAYAR = new Map<string, Hak>(MODUL.flatMap((m) => m.layar.map((l) => [l[0], l[2] as unknown as Hak] as const)));
export const bolehLihat = (layar: string, p: Peran) => HAK_LAYAR.has(layar) && cocokHak(HAK_LAYAR.get(layar), p);
/** Layar kasir cepat yang sudah ada sebelum modul ERP. */
export const CEPAT: Record<string, Hak> = { toko: [M, J], gudang: [M, G, B], bank: [M, U], ringkasan: [M, U, J] };
export const modulUntuk = (p: Peran) => MODUL.map((m) => ({ id: m.id as string, nama: m.nama as string, kel: m.kel as string, layar: m.layar.filter((l) => bolehLihat(l[0], p)).map((l) => ({ id: l[0] as string, nama: l[1] as string })) })).filter((m) => m.layar.length);

export const noDok = (jenis: string, nomor: number) => `${jenis}-${String(nomor).padStart(4, '0')}`;
export const STATUS: Record<string, string> = {
  menunggu: 'Menunggu persetujuan', disetujui: 'Disetujui', ditolak: 'Ditolak', dipesan: 'Dipesan', sebagian: 'Sebagian', selesai: 'Selesai', batal: 'Dibatalkan',
  diajukan: 'Diajukan pemasok', cocok: 'Cocok', selisih: 'Ada selisih', lunas: 'Lunas', penawaran: 'Menunggu jawaban', dikirim: 'Dikirim', jalan: 'Di perjalanan', diterima: 'Diterima', terbit: 'Belum lunas',
  rencana: 'Menunggu bahan', siap: 'Bahan siap', dikerjakan: 'Dikerjakan', draf: 'Draf', dibayar: 'Dibayar', aktif: 'Aktif', nonaktif: 'Nonaktif', buka: 'Terbuka', tutup: 'Tertutup',
};
