import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { Galat } from '../api';
import { hash } from '../auth';
import { q } from '../db';
import { ambilDok, ambilRekam, daftarDok, daftarRekam, dompet, hariIni, id, kas, kunciBarang, opsi, opsional, sebelum, setelan, simpanRekam, tanggal, teks, uang, type Aksi, type Baca, type K } from '../inti';
import { PERAN, type Peran } from '../modul';
import { buatQt, faktur, pelangganDari } from './jual';
import { diri } from './sdm';

const TAHAP = ['kontak', 'tertarik', 'penawaran', 'menang', 'kalah'] as const;
export const slugDari = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'toko';

export const aksi: Aksi = {
  'prospek.simpan': async (k, b) => { const { id: i, ...d } = z.object({ id: id.optional(), nama: teks('Nama prospek'), telepon: opsional(30), nilai: uang('Perkiraan nilai'), sumber: opsional(60), lanjut: tanggal('Tindak lanjut').optional(), catatan: opsional(400) }).parse(b); return simpanRekam(k, 'prospek', i, d, i ? undefined : 'kontak'); },
  'prospek.tahap': async (k, b) => {
    const d = z.object({ id, tahap: z.enum(TAHAP), alasan: opsional() }).parse(b), p = await ambilRekam(k, d.id, 'prospek');
    if (['menang', 'kalah'].includes(p.status)) throw new Galat('Prospek ini sudah ditutup.', 409);
    if (d.tahap === 'kalah' && !d.alasan) throw new Galat('Tulis alasan kalah supaya bisa dipelajari.');
    let pelanggan;
    if (d.tahap === 'menang') pelanggan = (await simpanRekam(k, 'pelanggan', undefined, { nama: p.data.nama, telepon: p.data.telepon, sumber: p.data.sumber })).id;
    await simpanRekam(k, 'prospek', p.id, { alasan: d.alasan, pelanggan }, d.tahap);
    if (pelanggan) return { pesan: `${p.data.nama} masuk Data pelanggan. Lanjutkan dengan membuat penawaran.` };
  },
  'kampanye.simpan': async (k, b) => { const { id: i, status, ...d } = z.object({ id: id.optional(), nama: teks('Nama kampanye'), kanal: teks('Kanal', 40), segmen: opsional(40), anggaran: uang('Anggaran'), pesan: opsional(1000), status: z.enum(['aktif', 'nonaktif']).optional() }).parse(b); return simpanRekam(k, 'kampanye', i, d, status); },
  'kampanye.biaya': async (k, b) => { const d = z.object({ id, jumlah: uang('Jumlah', 1), akun: dompet }).parse(b), c = await ambilRekam(k, d.id, 'kampanye'); await kas(k.t, k.biz, 'keluar', d.akun, d.jumlah, 'Pemasaran', c.data.nama, { lawan: '6600', cekSaldo: true }); return simpanRekam(k, 'kampanye', c.id, { biaya: (c.data.biaya ?? 0) + d.jumlah }); },
  'tiket.buat': async (k, b) => { const d = z.object({ pelanggan: id, judul: teks('Masalah', 120), isi: teks('Rincian', 600), prioritas: z.enum(['biasa', 'mendesak'], 'Pilih prioritas.'), garansi: tanggal('Garansi sampai').optional() }).parse(b), c = await ambilRekam(k, d.pelanggan, 'pelanggan'); return simpanRekam(k, 'tiket', undefined, { ...d, nama: c.data.nama, balasan: [] }, 'buka'); },
  'tiket.balas': async (k, b) => { const d = z.object({ id, isi: teks('Tanggapan', 600) }).parse(b), t = await ambilRekam(k, d.id, 'tiket'); if (t.status !== 'buka') throw new Galat('Keluhan sudah ditutup.', 409); return simpanRekam(k, 'tiket', t.id, { balasan: [...t.data.balasan, { oleh: k.nama, isi: d.isi, waktu: new Date().toISOString() }] }); },
  'tiket.tutup': async (k, b) => { const d = z.object({ id, solusi: teks('Penyelesaian', 400) }).parse(b), t = await ambilRekam(k, d.id, 'tiket'); if (t.status !== 'buka') throw new Galat('Keluhan sudah ditutup.', 409); return simpanRekam(k, 'tiket', t.id, { solusi: d.solusi, ditutup: hariIni() }, 'tutup'); },

  'proyek.simpan': async (k, b) => {
    const { id: i, ...d } = z.object({ id: id.optional(), nama: teks('Nama proyek'), pelanggan: id, anggaran: uang('Anggaran biaya'), tarif: uang('Tarif tagih per jam'), mulai: tanggal('Mulai'), selesai: tanggal('Target selesai'), tahap: z.string().max(1000).optional() }).parse(b), c = await ambilRekam(k, d.pelanggan, 'pelanggan');
    if (d.selesai < d.mulai) throw new Galat('Target selesai harus setelah tanggal mulai.');
    const lama = i ? (await ambilRekam(k, i, 'proyek')).data.tahapan as { nama: string; selesai: boolean }[] : [];
    const tahapan = (d.tahap ?? '').split(/\n/).map((x) => x.trim()).filter(Boolean).slice(0, 30).map((nama) => ({ nama, selesai: lama.find((l) => l.nama === nama)?.selesai ?? false }));
    return simpanRekam(k, 'proyek', i, { ...d, tahapan, nama_pelanggan: c.data.nama });
  },
  'proyek.tahap': async (k, b) => { const d = z.object({ id, urut: z.number().int().min(0) }).parse(b), p = await ambilRekam(k, d.id, 'proyek'); const t = p.data.tahapan as { selesai: boolean }[]; if (!t[d.urut]) throw new Galat('Tahap tidak ditemukan.', 404); t[d.urut].selesai = !t[d.urut].selesai; return simpanRekam(k, 'proyek', p.id, { tahapan: t }); },
  'proyek.biaya': async (k, b) => { const d = z.object({ id, jumlah: uang('Jumlah', 1), akun: dompet, ket: teks('Keterangan', 120) }).parse(b), p = await ambilRekam(k, d.id, 'proyek'); await kas(k.t, k.biz, 'keluar', d.akun, d.jumlah, 'Biaya proyek', `${p.data.nama}, ${d.ket}`, { lawan: '6900', cekSaldo: true }); return simpanRekam(k, 'proyek', p.id, { biaya: (p.data.biaya ?? 0) + d.jumlah }); },
  'jam.catat': async (k, b) => {
    const d = z.object({ proyek: id, tanggal: tanggal('Tanggal'), jam: z.number().min(.25, 'Minimal 15 menit.').max(16, 'Maksimal 16 jam sehari.'), ket: teks('Pekerjaan', 200) }).parse(b), p = await ambilRekam(k, d.proyek, 'proyek'), saya = await diri(k);
    if (d.tanggal > hariIni()) throw new Galat('Tanggal tidak boleh di masa depan.');
    return simpanRekam(k, 'jam', undefined, { ...d, nama_proyek: p.data.nama, orang: saya?.data.nama ?? k.nama, biaya: Math.round(d.jam * (saya?.data.gaji ?? 0) / 173) }, 'buka');
  },
  'proyek.tagih': async (k, b) => {
    const d = z.object({ id, jatuh: tanggal('Jatuh tempo') }).parse(b), p = await ambilRekam(k, d.id, 'proyek'), jam = (await daftarRekam(k, 'jam', { status: 'buka' })).filter((j) => j.proyek === p.id), n = jam.reduce((a, j) => a + j.jam, 0);
    if (!n) throw new Galat('Tidak ada jam kerja yang belum ditagih.', 409); if (!p.data.tarif) throw new Galat('Isi tarif per jam di data proyek dulu.');
    const r = await faktur(k, { induk: null as never, kontak: p.data.pelanggan, kontak_nama: p.data.nama_pelanggan, jatuh: d.jatuh, akun: '4300', data: { proyek: p.id }, baris: [{ nama: `Jasa ${p.data.nama}`, satuan: 'jam', qty: Number(n.toFixed(3)), harga: p.data.tarif }] });
    await q(k.t, `update records set status='selesai' where id=any($1)`, [jam.map((j) => j.id)]); return r;
  },

  'online.barang': async (k, b) => { const d = z.object({ id, online: z.boolean() }).parse(b); await kunciBarang(k.t, k.biz, d.id); await q(k.t, `update products set online=$2 where id=$1`, [d.id, d.online]); },
  'online.impor': async (k, b) => {
    const d = z.object({ sumber: teks('Marketplace', 30), teks: teks('Isi pesanan', 100_000) }).parse(b), pesanan = new Map<string, { nama: string; telepon: string; baris: { produk: string; qty: number; harga: number }[] }>();
    for (const [i, l] of d.teks.split(/\r?\n/).filter((x) => x.trim()).entries()) {
      const [no, nama, sku, qty, harga] = l.split(/[;\t]/).map((x) => x.trim()); if (i === 0 && !/\d/.test(qty ?? '')) continue;
      const [p] = await q<{ id: string }>(k.t, `select id from products where business_id=$1 and not arsip and lower(sku)=lower($2)`, [k.biz, sku ?? '']);
      if (!p) throw new Galat(`Baris ${i + 1}: SKU "${sku ?? ''}" tidak ada di Data barang.`); const n = Number(qty), h = Number((harga ?? '').replace(/\./g, '')); if (!(n > 0) || !Number.isInteger(h)) throw new Galat(`Baris ${i + 1}: jumlah atau harga belum terbaca.`);
      const o = pesanan.get(no) ?? { nama: nama || 'Pembeli', telepon: `${d.sumber}:${no}`, baris: [] }; o.baris.push({ produk: p.id, qty: n, harga: h }); pesanan.set(no, o);
    }
    let baru = 0; for (const [no, o] of pesanan) { if ((await q(k.t, `select 1 from documents where business_id=$1 and jenis='QT' and data->>'ref'=$2`, [k.biz, `${d.sumber}:${no}`])).length) continue; await buatQt(k, { pelanggan: await pelangganDari(k, o.nama, o.telepon, d.sumber), baris: o.baris, sumber: d.sumber, ref: `${d.sumber}:${no}` }); baru++; }
    return { pesan: `${baru} pesanan baru masuk Penawaran. ${pesanan.size - baru} sudah pernah diimpor.` };
  },
  'portal.buat': async (k, b) => { const d = z.object({ id, jenis: z.enum(['pelanggan', 'vendor']) }).parse(b), r = await ambilRekam(k, d.id, d.jenis); return simpanRekam(k, d.jenis, r.id, { token: randomBytes(24).toString('base64url') }); },
  'portal.cabut': async (k, b) => { const d = z.object({ id, jenis: z.enum(['pelanggan', 'vendor']) }).parse(b), r = await ambilRekam(k, d.id, d.jenis); await q(k.t, `update records set data=data-'token' where id=$1`, [r.id]); },

  'tim.undang': async (k, b) => {
    const d = z.object({ peran: z.enum(Object.keys(PERAN).filter((p) => p !== 'pemilik') as [Peran, ...Peran[]], 'Pilih peran.'), karyawan: id.optional() }).parse(b); if (d.karyawan) await ambilRekam(k, d.karyawan, 'karyawan');
    const token = randomBytes(24).toString('base64url'); await q(k.t, `insert into invites values($1,$2,$3,$4,now()+interval '3 days')`, [hash(token), k.biz, d.peran, d.karyawan ?? null]);
    return { tautan: `/undangan/${token}`, pesan: 'Tautan undangan dibuat. Berlaku 3 hari dan hanya bisa dipakai sekali.' };
  },
  'tim.peran': async (k, b) => { const d = z.object({ id, peran: z.enum(Object.keys(PERAN) as [Peran, ...Peran[]]) }).parse(b); if (d.id === k.uid) throw new Galat('Peran sendiri tidak bisa diubah.'); const [l] = await q(k.t, `select peran from memberships where user_id=$1 and business_id=$2`, [d.id, k.biz]); if (!l) throw new Galat('Anggota tidak ditemukan.', 404); sebelum(l); await q(k.t, `update memberships set peran=$3 where user_id=$1 and business_id=$2`, [d.id, k.biz, d.peran]); },
  'tim.keluar': async (k, b) => { const { id: i } = z.object({ id }).parse(b); if (i === k.uid) throw new Galat('Akses sendiri tidak bisa dicabut.'); await q(k.t, `delete from sessions where user_id=$1 and business_id=$2`, [i, k.biz]); if (!(await q(k.t, `delete from memberships where user_id=$1 and business_id=$2 returning user_id`, [i, k.biz])).length) throw new Galat('Anggota tidak ditemukan.', 404); },
  'setelan.simpan': async (k, b) => {
    const d = z.object({ pkp: z.boolean(), ppn: z.number().min(0).max(30), batas_setuju: uang('Batas persetujuan'), pph_op: z.boolean(), online: z.boolean() }).parse(b); sebelum(await setelan(k.t, k.biz));
    await q(k.t, `update businesses set setelan=setelan||$2::jsonb where id=$1`, [k.biz, JSON.stringify(d)]);
    if (d.online) { const [u] = await q<{ nama: string; slug: string | null }>(k.t, `select nama,slug from businesses where id=$1`, [k.biz]); if (!u.slug) { const s = slugDari(u.nama), ada = (await q(k.t, `select 1 from businesses where slug=$1`, [s])).length; await q(k.t, `update businesses set slug=$2 where id=$1`, [k.biz, ada ? `${s}-${randomBytes(3).toString('hex')}` : s]); } }
  },
};

export const baca: Baca = {
  prospek: async (k) => ({ rows: await daftarRekam(k, 'prospek') }),
  kampanye: async (k) => {
    const n = await q<{ id: string; hasil: number; order: number }>(k.t, `select data->>'kampanye' id,sum(total-(data->>'ppn')::bigint)::bigint hasil,count(*)::int "order" from documents where business_id=$1 and jenis='INV' and data->>'kampanye' is not null group by 1`, [k.biz]), orang = await daftarRekam(k, 'pelanggan', { status: 'aktif' });
    return { rows: (await daftarRekam(k, 'kampanye')).map((c) => ({ ...c, ...n.find((x) => x.id === c.id), penerima: orang.filter((o) => o.email && (!c.segmen || o.segmen?.toLowerCase() === c.segmen.toLowerCase())).map((o) => o.email) })) };
  },
  tiket: async (k) => ({ rows: await daftarRekam(k, 'tiket'), opsi: await opsi(k, 'pelanggan') }),
  proyek: async (k) => {
    const jam = await daftarRekam(k, 'jam'), inv = await daftarDok(k, 'INV');
    return { rows: (await daftarRekam(k, 'proyek')).map((p) => { const j = jam.filter((x) => x.proyek === p.id); return { ...p, jam: j.reduce((a, x) => a + x.jam, 0), belum: j.filter((x) => x.status === 'buka').reduce((a, x) => a + x.jam, 0), pakai: (p.biaya ?? 0) + j.reduce((a, x) => a + x.biaya, 0), ditagih: inv.filter((d) => d.data.proyek === p.id).reduce((a, d) => a + d.total, 0) }; }), opsi: await opsi(k, 'pelanggan') };
  },
  jam: async (k) => ({ rows: (await daftarRekam(k, 'jam', { uid: ['pemilik', 'manajer', 'keuangan'].includes(k.peran) ? null : k.uid })).map(({ biaya, ...x }) => x), opsi: await opsi(k, 'proyek') }),
  tokoonline: async (k) => { const [b] = await q<{ slug: string | null }>(k.t, `select slug from businesses where id=$1`, [k.biz]); return { slug: b.slug, aktif: (await setelan(k.t, k.biz)).online, rows: await q(k.t, `select id,nama,satuan,harga,stok,sku,online from products where business_id=$1 and not arsip and jenis<>'bahan' order by online desc,lower(nama)`, [k.biz]), pesanan: (await daftarDok(k, 'QT')).filter((d) => d.data.sumber).slice(0, 30) }; },
  portal: async (k) => ({ rows: (await Promise.all((['pelanggan', 'vendor'] as const).filter((j) => k.peran !== (j === 'vendor' ? 'penjualan' : 'pembelian')).map(async (j) => (await daftarRekam(k, j, { status: 'aktif' })).map((r) => ({ id: r.id, nama: r.nama, jenis: j, token: r.token }))))).flat() }),
  audit: async (k, p) => ({ rows: await q(k.t, `select id,nama,peran,aksi,data,created_at from audit_logs where business_id=$1 and ($2::text is null or aksi like $2||'%') order by id desc limit 200`, [k.biz, p.get('q') || null]) }),
  tim: async (k) => ({ saya: k.uid, rows: await q(k.t, `select u.id,u.nama,u.email,m.peran,(select data->>'nama' from records r where r.business_id=m.business_id and r.jenis='karyawan' and r.data->>'user_id'=u.id::text limit 1) karyawan from memberships m join users u on u.id=m.user_id where m.business_id=$1 order by u.created_at`, [k.biz]), opsi: { karyawan: (await daftarRekam(k, 'karyawan', { status: 'aktif' })).filter((x) => !x.user_id).map((x) => ({ id: x.id, nama: x.nama })) } }),
  hak: async (k) => ({ peran: k.peran }),
  setelan: async (k) => ({ ...await setelan(k.t, k.biz), slug: (await q<{ slug: string }>(k.t, `select slug from businesses where id=$1`, [k.biz]))[0].slug }),
};
export { ambilDok };
