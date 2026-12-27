import { z } from 'zod';
import { Galat } from '../api';
import { q } from '../db';
import { akhirBulan, ambilDok, ambilRekam, buatDok, bulan, daftarDok, daftarRekam, dompet, hariIni, id, jurnal, kas, opsi, opsional, setDok, simpanRekam, tanggal, teks, uang, type Aksi, type Baca, type K } from '../inti';
import { hitungGaji, PTKP, upahLembur, type DataGaji, type KodePtkp, type SlipLalu } from '../pajak';
import { komisiBulan } from './jual';

const Pegawai = z.object({
  id: id.optional(), nama: teks('Nama'), jabatan: teks('Jabatan', 60), divisi: opsional(40), email: z.email('Email belum benar.').optional(), mulai: tanggal('Mulai kerja'),
  gaji: uang('Gaji pokok'), tunjangan: uang('Tunjangan'), ptkp: z.enum(Object.keys(PTKP) as [KodePtkp, ...KodePtkp[]], 'Pilih status PTKP.'),
  bpjs_kes: z.boolean().default(false), bpjs_tk: z.boolean().default(false), jkk: z.number().min(0).max(2).default(0.24), komisi: z.number().min(0).max(50).default(0), cuti: z.number().int().min(0).max(60).default(12), shift: opsional(40), status: z.enum(['aktif', 'nonaktif']).optional(),
});
/** Data karyawan milik pengguna yang sedang masuk, dihubungkan lewat undangan tim. */
export async function diri(k: K) {
  const [r] = await q<{ id: string; data: Record<string, any> }>(k.t, `select id,data from records where business_id=$1 and jenis='karyawan' and status='aktif' and data->>'user_id'=$2`, [k.biz, k.uid]);
  return r;
}
const wajibDiri = async (k: K) => { const d = await diri(k); if (!d) throw new Galat('Akun Anda belum dihubungkan ke data karyawan. Minta HR menghubungkannya di Data karyawan.', 409); return d; };
const hari = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400e3) + 1;

export const aksi: Aksi = {
  'karyawan.simpan': async (k, b) => {
    const { id: i, status, ...d } = Pegawai.parse(b);
    const [u] = d.email ? await q<{ id: string }>(k.t, `select u.id from users u join memberships m on m.user_id=u.id where m.business_id=$1 and u.email=lower($2)`, [k.biz, d.email]) : [];
    if (u && (await q(k.t, `select 1 from records where business_id=$1 and jenis='karyawan' and data->>'user_id'=$2 and ($3::uuid is null or id<>$3)`, [k.biz, u.id, i ?? null])).length) throw new Galat('Email ini sudah dipakai data karyawan lain.', 409);
    return simpanRekam(k, 'karyawan', i, { ...d, ...(u ? { user_id: u.id } : {}) }, status);
  },
  'absen.masuk': async (k) => { const d = await wajibDiri(k); if (!(await q(k.t, `insert into attendance(business_id,karyawan,tanggal) values($1,$2,$3) on conflict do nothing returning tanggal`, [k.biz, d.id, hariIni()])).length) throw new Galat('Anda sudah absen masuk hari ini.', 409); },
  'absen.pulang': async (k) => { const d = await wajibDiri(k); if (!(await q(k.t, `update attendance set pulang=now() where karyawan=$1 and tanggal=$2 and pulang is null returning tanggal`, [d.id, hariIni()])).length) throw new Galat('Belum absen masuk, atau sudah absen pulang.', 409); },
  'ajuan.buat': async (k, b) => {
    const a = z.object({ jenis: z.enum(['cuti', 'izin', 'lembur'], 'Pilih jenis ajuan.'), mulai: tanggal('Tanggal'), sampai: tanggal('Sampai tanggal').optional(), jam: z.number().min(0.5, 'Lembur minimal setengah jam.').max(4, 'Lembur maksimal 4 jam sehari.').optional(), alasan: teks('Alasan', 200) }).parse(b), d = await wajibDiri(k);
    if (a.jenis === 'lembur' && !a.jam) throw new Galat('Isi jumlah jam lembur.');
    const sampai = a.jenis === 'lembur' ? a.mulai : a.sampai ?? a.mulai, n = a.jenis === 'lembur' ? 0 : hari(a.mulai, sampai);
    if (a.jenis !== 'lembur' && (n < 1 || n > 90)) throw new Galat('Rentang tanggal belum benar.');
    if (sampai.slice(0, 7) !== a.mulai.slice(0, 7)) throw new Galat('Ajuan harus dalam bulan yang sama. Pecah menjadi dua ajuan.');
    if (a.jenis === 'cuti') { const [p] = await q<{ n: number }>(k.t, `select coalesce(sum((data->>'hari')::int),0)::int n from records where business_id=$1 and jenis='ajuan' and status in ('menunggu','disetujui') and data->>'jenis'='cuti' and data->>'karyawan'=$2 and left(data->>'mulai',4)=$3`, [k.biz, d.id, a.mulai.slice(0, 4)]); if (p.n + n > d.data.cuti) throw new Galat(`Sisa cuti Anda ${d.data.cuti - p.n} hari.`, 409); }
    return simpanRekam(k, 'ajuan', undefined, { ...a, sampai, hari: n, karyawan: d.id, nama: d.data.nama }, 'menunggu');
  },
  ...Object.fromEntries((['setuju', 'tolak'] as const).map((x) => [`ajuan.${x}`, async (k: K, b: unknown) => {
    const a = await ambilRekam(k, (b as { id: string }).id, 'ajuan');
    if (a.status !== 'menunggu') throw new Galat('Ajuan ini sudah diputuskan.', 409);
    if (a.user_id === k.uid && k.peran !== 'pemilik') throw new Galat('Ajuan sendiri harus disetujui orang lain.', 403);
    return simpanRekam(k, 'ajuan', a.id, { penyetuju: k.nama }, x === 'setuju' ? 'disetujui' : 'ditolak');
  }])),
  'gaji.hitung': async (k, b) => {
    const { bulan: bl } = z.object({ bulan }).parse(b), no = +bl.slice(5);
    if (bl > hariIni().slice(0, 7)) throw new Galat('Bulan ini belum berjalan.');
    if ((await q(k.t, `select 1 from documents where business_id=$1 and jenis='GAJI' and data->>'bulan'=$2`, [k.biz, bl])).length) throw new Galat('Gaji bulan ini sudah dihitung. Hapus drafnya kalau ingin menghitung ulang.', 409);
    const akhir = akhirBulan(bl), orang = (await daftarRekam(k, 'karyawan', { status: 'aktif' })).filter((o) => o.mulai <= akhir);
    if (!orang.length) throw new Galat('Belum ada karyawan aktif di bulan ini.');
    const ajuan = (await daftarRekam(k, 'ajuan', { status: 'disetujui' })).filter((a) => a.mulai.startsWith(bl)), komisi = await komisiBulan(k, bl);
    const lalu = (await daftarDok(k, 'GAJI', { status: ['disetujui', 'dibayar'] })).filter((d) => d.data.bulan.startsWith(bl.slice(0, 4)) && d.data.bulan < bl);
    const absen = await q<{ karyawan: string; n: number }>(k.t, `select karyawan,count(*)::int n from attendance where business_id=$1 and to_char(tanggal,'YYYY-MM')=$2 group by karyawan`, [k.biz, bl]);
    const slip = orang.map((o) => {
      const milik = ajuan.filter((a) => a.karyawan === o.id), jam = milik.filter((a) => a.jenis === 'lembur'), izin = milik.filter((a) => a.jenis === 'izin').reduce((a, x) => a + x.hari, 0);
      // Izin tanpa upah dan bulan pertama yang tidak penuh dihitung per hari kalender.
      const hariBulan = +akhir.slice(8), belum = o.mulai.startsWith(bl) ? +o.mulai.slice(8) - 1 : 0, potongan = Math.round((o.gaji + o.tunjangan) * Math.min(hariBulan, izin + belum) / hariBulan);
      const riwayat: SlipLalu[] = lalu.flatMap((d) => d.data.slip.filter((s: any) => s.id === o.id).map((s: any) => ({ bulan: +d.data.bulan.slice(5), bruto: s.bruto, iuran: s.iuran, pph: s.pph })));
      const h = hitungGaji(o as unknown as DataGaji, { lembur: jam.reduce((a, x) => a + upahLembur(o.gaji, x.jam), 0), komisi: komisi.find((c) => c.sales === o.id)?.komisi ?? 0, potongan }, no, riwayat);
      const mulaiTahun = o.mulai.slice(0, 4) === bl.slice(0, 4) ? +o.mulai.slice(5, 7) : 1;
      return { id: o.id, nama: o.nama, ptkp: o.ptkp, hadir: absen.find((a) => a.karyawan === o.id)?.n ?? 0, ...h, kurangRiwayat: no === 12 && riwayat.length < 12 - mulaiTahun };
    });
    if (slip.some((s) => s.bersih < 0)) throw new Galat(`Gaji bersih ${slip.find((s) => s.bersih < 0)!.nama} jadi negatif. Periksa potongannya.`);
    return buatDok(k, 'GAJI', { status: 'draf', total: slip.reduce((a, s) => a + s.bersih, 0), data: { bulan: bl, slip } });
  },
  'gaji.hapus': async (k, b) => { const d = await ambilDok(k, (b as { id: string }).id, 'GAJI', ['draf']); await q(k.t, `delete from documents where id=$1`, [d.id]); },
  'gaji.setuju': async (k, b) => {
    const d = await ambilDok(k, (b as { id: string }).id, 'GAJI', ['draf']), j = (f: string) => d.data.slip.reduce((a: number, s: any) => a + s[f], 0);
    if (d.user_id === k.uid && k.peran !== 'pemilik') throw new Galat('Yang menghitung gaji tidak boleh menyetujuinya sendiri.', 403);
    const akhir = akhirBulan(d.data.bulan), tgl = akhir < hariIni() ? akhir : hariIni();
    await jurnal(k.t, k.biz, `Beban gaji ${d.data.bulan}`, [['6100', j('kotor')], ['6110', j('bebanKantor')], ['2300', -j('bersih')], ['2310', -j('pph')], ['2320', -j('potPekerja') - j('bebanKantor')]], { tanggal: tgl, sumber: 'gaji', ref: d.id });
    await setDok(k, d.id, 'disetujui', { penyetuju: k.nama });
  },
  'gaji.bayar': async (k, b) => {
    const { id: i, akun } = z.object({ id, akun: dompet }).parse(b), d = await ambilDok(k, i, 'GAJI', ['disetujui']);
    await kas(k.t, k.biz, 'keluar', akun, d.total, 'Bayar gaji', d.data.bulan, { lawan: '2300', doc: d.id, cekSaldo: true });
    await q(k.t, `update documents set status='dibayar', dibayar=total where id=$1`, [d.id]);
  },
  'lamaran.simpan': async (k, b) => { const { id: i, ...d } = z.object({ id: id.optional(), nama: teks('Nama pelamar'), posisi: teks('Posisi', 60), telepon: opsional(30), email: opsional(80), catatan: opsional() }).parse(b); return simpanRekam(k, 'lamaran', i, d, i ? undefined : 'lamaran'); },
  'lamaran.tahap': async (k, b) => {
    const d = z.object({ id, tahap: z.enum(['lamaran', 'wawancara', 'tawaran', 'diterima', 'ditolak']) }).parse(b), l = await ambilRekam(k, d.id, 'lamaran');
    if (['diterima', 'ditolak'].includes(l.status)) throw new Galat('Lamaran ini sudah selesai diproses.', 409);
    await simpanRekam(k, 'lamaran', l.id, {}, d.tahap);
    if (d.tahap === 'diterima') { await simpanRekam(k, 'karyawan', undefined, { nama: l.data.nama, jabatan: l.data.posisi, email: l.data.email, mulai: hariIni(), gaji: 0, tunjangan: 0, ptkp: 'TK0', bpjs_kes: false, bpjs_tk: false, jkk: .24, komisi: 0, cuti: 12, baru: true }); return { pesan: 'Data karyawan dibuat. Lengkapi gaji dan status pajaknya di Data karyawan.' }; }
  },
  'kinerja.simpan': async (k, b) => {
    const d = z.object({ karyawan: id, tahun: z.number().int().min(2020).max(2100), target: teks('Target utama', 200), capaian: z.number().min(0).max(150), sikap: z.number().int().min(1).max(5), catatan: opsional(400) }).parse(b), o = await ambilRekam(k, d.karyawan, 'karyawan');
    const [ada] = await q<{ id: string }>(k.t, `select id from records where business_id=$1 and jenis='kinerja' and data->>'karyawan'=$2 and data->>'tahun'=$3`, [k.biz, d.karyawan, String(d.tahun)]);
    return simpanRekam(k, 'kinerja', ada?.id, { ...d, nama: o.data.nama, nilai: Math.round(Math.min(100, d.capaian) * .7 + d.sikap * 20 * .3) });
  },
};

export const baca: Baca = {
  saya: async (k) => {
    const d = await diri(k); if (!d) return { rows: [], tanpa: true };
    const [a] = await q(k.t, `select masuk,pulang from attendance where karyawan=$1 and tanggal=$2`, [d.id, hariIni()]);
    const rows = (await daftarRekam(k, 'ajuan')).filter((x) => x.karyawan === d.id), slip = (await daftarDok(k, 'GAJI', { status: ['disetujui', 'dibayar'] })).slice(0, 12).flatMap((g) => g.data.slip.filter((s: any) => s.id === d.id).map((s: any) => ({ ...s, bulan: g.data.bulan })));
    return { rows, absen: a ?? null, nama: d.data.nama, shift: d.data.shift, sisaCuti: d.data.cuti - rows.filter((x) => x.jenis === 'cuti' && ['menunggu', 'disetujui'].includes(x.status) && x.mulai.startsWith(hariIni().slice(0, 4))).reduce((s, x) => s + x.hari, 0), slip };
  },
  ajuan: async (k) => ({ rows: await daftarRekam(k, 'ajuan') }),
  absensi: async (k, p) => { const b = p.get('bulan') ?? hariIni().slice(0, 7); return { bulan: b, rows: await q(k.t, `select r.id,r.data->>'nama' nama,r.data->>'shift' shift,count(a.tanggal)::int hadir,count(*) filter (where a.pulang is null and a.tanggal<$3)::int lupa,coalesce(round(sum(extract(epoch from a.pulang-a.masuk))/3600,1),0) jam,max(a.masuk) filter (where a.tanggal=$3) hari_ini from records r left join attendance a on a.karyawan=r.id and to_char(a.tanggal,'YYYY-MM')=$2 where r.business_id=$1 and r.jenis='karyawan' and r.status='aktif' group by r.id order by nama`, [k.biz, b, hariIni()]) }; },
  karyawan: async (k) => ({ rows: k.peran === 'manajer' ? (await daftarRekam(k, 'karyawan')).map(({ gaji, tunjangan, ...x }) => x) : await daftarRekam(k, 'karyawan') }),
  gaji: async (k) => ({ rows: await daftarDok(k, 'GAJI') }),
  lamaran: async (k) => ({ rows: await daftarRekam(k, 'lamaran') }),
  kinerja: async (k) => ({ rows: await daftarRekam(k, 'kinerja'), opsi: await opsi(k, 'karyawan') }),
};
