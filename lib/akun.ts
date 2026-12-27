import { z } from 'zod';
import { Galat } from './api';
import { acakSandi, buatSesi, cocok, hash, hapusSesi, sesi } from './auth';
import { db, q } from './db';
import { ubah } from './inti';
import { PERAN, type Peran } from './modul';
import { pelaku } from './pelaku';
import { siapkan } from './siap';

const email = z.string().trim().toLowerCase().pipe(z.email('Alamat email belum benar.'));
const Daftar = z.object({
  nama: z.string().trim().min(1, 'Nama Anda wajib diisi.').max(60, 'Nama terlalu panjang.'),
  usaha: z.string().trim().min(1, 'Nama usaha wajib diisi.').max(40, 'Nama usaha maksimal 40 huruf.'),
  email, sandi: z.string().min(8, 'Kata sandi minimal 8 karakter.').max(200, 'Kata sandi terlalu panjang.'),
});

export async function daftar(body: unknown) {
  const d = Daftar.parse(body);
  const sandi = await acakSandi(d.sandi);
  const r = await (await db()).transaction(async (t) => {
    const [u] = await q<{ id: string }>(t, `insert into users(email,nama,sandi) values($1,$2,$3) on conflict do nothing returning id`, [d.email, d.nama, sandi]);
    if (!u) throw new Galat('Email ini sudah terdaftar. Silakan masuk.', 409);
    const [b] = await q<{ id: string }>(t, `insert into businesses(nama) values($1) returning id`, [d.usaha]);
    await q(t, `insert into memberships(user_id,business_id) values($1,$2)`, [u.id, b.id]);
    await siapkan(t, b.id);
    return { u: u.id, b: b.id };
  });
  await buatSesi(r.u, r.b);
}

/** Batas percobaan per email. Tersimpan di memori, cukup untuk satu server. */
const gagal = new Map<string, { n: number; sampai: number }>();
let contoh: Promise<string> | undefined;

export async function masuk(body: unknown) {
  const d = z.object({ email, sandi: z.string().min(1, 'Kata sandi wajib diisi.').max(200) }).parse(body);
  const g = gagal.get(d.email);
  if (g && g.sampai > Date.now() && g.n >= 8) throw new Galat('Terlalu banyak percobaan. Coba lagi 15 menit lagi.', 429);
  const [u] = await q<{ id: string; sandi: string; biz: string }>(await db(),
    `select u.id, u.sandi, m.business_id biz from users u join memberships m on m.user_id=u.id where u.email=$1
     order by (select max(expires_at) from sessions s where s.user_id=u.id and s.business_id=m.business_id) desc nulls last limit 1`, [d.email]);
  // Hash tetap dihitung untuk email yang tidak ada, agar lama respons tidak membocorkan email terdaftar.
  const benar = await cocok(d.sandi, u?.sandi ?? await (contoh ??= acakSandi('contoh')));
  if (!u || !benar) {
    if (gagal.size > 5000) gagal.clear();
    gagal.set(d.email, { n: (g && g.sampai > Date.now() ? g.n : 0) + 1, sampai: Date.now() + 15 * 60_000 });
    throw new Galat('Email atau kata sandi salah.', 401);
  }
  gagal.delete(d.email);
  await buatSesi(u.id, u.biz);
}

type Undangan = { business_id: string; peran: Peran; karyawan: string | null; usaha: string };
export async function lihatUndangan(token: string) {
  const [u] = await q<Undangan>(await db(), `select i.business_id,i.peran,i.karyawan,b.nama usaha from invites i join businesses b on b.id=i.business_id where token_hash=$1 and expires_at>now()`, [hash(token)]);
  if (!u) throw new Galat('Undangan ini sudah dipakai atau lewat masa berlakunya. Minta tautan baru ke pemilik usaha.', 404);
  return u;
}
/** Anggota baru membuat akun sendiri; pengguna yang sudah masuk langsung bergabung. */
export async function terimaUndangan(token: string, body: unknown) {
  const u = await lihatUndangan(token), s = await sesi();
  const d = s ? null : Daftar.omit({ usaha: true }).parse(body), sandi = d && await acakSandi(d.sandi), nama = s?.nama ?? d!.nama;
  const uid = await pelaku.run({ uid: s?.userId ?? null, nama, peran: u.peran, aksi: 'tim.gabung', data: { peran: PERAN[u.peran] } }, () => ubah(u.business_id, async (t) => {
    if (!(await q(t, `delete from invites where token_hash=$1 returning peran`, [hash(token)])).length) throw new Galat('Undangan ini baru saja dipakai.', 409);
    let id = s?.userId;
    if (d) {
      const [b] = await q<{ id: string }>(t, `insert into users(email,nama,sandi) values($1,$2,$3) on conflict do nothing returning id`, [d.email, d.nama, sandi]);
      if (!b) throw new Galat('Email ini sudah terdaftar. Masuk dulu, lalu buka tautan undangan lagi.', 409);
      id = b.id;
    }
    if (!(await q(t, `insert into memberships(user_id,business_id,peran) values($1,$2,$3) on conflict do nothing returning peran`, [id, u.business_id, u.peran])).length) throw new Galat('Anda sudah menjadi anggota usaha ini.', 409);
    if (u.karyawan) await q(t, `update records set data=data||jsonb_build_object('user_id',$2::text) where id=$1 and business_id=$3 and data->>'user_id' is null`, [u.karyawan, id, u.business_id]);
    return id!;
  }));
  if (s) await hapusSesi();
  await buatSesi(uid, u.business_id);
}
/** Pindah ke usaha lain yang juga diikuti pengguna ini. */
export async function pindahUsaha(uid: string, body: unknown) {
  const { usaha } = z.object({ usaha: z.uuid() }).parse(body);
  if (!(await q(await db(), `select 1 from memberships where user_id=$1 and business_id=$2`, [uid, usaha])).length) throw new Galat('Usaha tidak ditemukan.', 404);
  await hapusSesi(); await buatSesi(uid, usaha);
}
export const daftarUsaha = async (uid: string) => q<{ id: string; nama: string }>(await db(), `select b.id,b.nama from memberships m join businesses b on b.id=m.business_id where m.user_id=$1 order by b.nama`, [uid]);
