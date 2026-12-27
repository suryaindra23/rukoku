import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { db, q } from './db';
import type { Peran } from './modul';

const scrypt = promisify(scryptCb) as (p: string, s: Buffer, n: number) => Promise<Buffer>;
const COOKIE = 'sesi';
const UMUR_HARI = 30;
export const hash = (t: string) => createHash('sha256').update(t).digest('hex');

export async function acakSandi(sandi: string) {
  const garam = randomBytes(16);
  return `${garam.toString('hex')}:${(await scrypt(sandi, garam, 64)).toString('hex')}`;
}

export async function cocok(sandi: string, simpan: string) {
  const [garam, kunci] = simpan.split(':');
  return timingSafeEqual(await scrypt(sandi, Buffer.from(garam, 'hex'), 64), Buffer.from(kunci, 'hex'));
}

export async function buatSesi(userId: string, businessId: string) {
  const token = randomBytes(32).toString('base64url');
  await q(await db(), `insert into sessions values ($1,$2,$3, now() + make_interval(days => $4))`, [hash(token), userId, businessId, UMUR_HARI]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: UMUR_HARI * 86400,
    secure: process.env.NODE_ENV === 'production' && process.env.HTTP_LOKAL !== '1',
  });
}

export async function hapusSesi() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await q(await db(), `delete from sessions where token_hash=$1`, [hash(token)]);
  jar.delete(COOKIE);
}

export type Sesi = { userId: string; nama: string; businessId: string; usaha: string; peran: Peran };

export const sesi = cache(async (): Promise<Sesi | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [s] = await q<Sesi>(await db(),
    `select u.id "userId", u.nama, b.id "businessId", b.nama usaha, m.peran
     from sessions s join users u on u.id=s.user_id join businesses b on b.id=s.business_id
     join memberships m on m.user_id=u.id and m.business_id=b.id
     where s.token_hash=$1 and s.expires_at > now()`, [hash(token)]);
  return s ?? null;
});
