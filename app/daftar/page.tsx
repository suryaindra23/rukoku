import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import FormAkun from '@/components/FormAkun';
import { sesi } from '@/lib/auth';
import { NAMA } from '@/lib/brand';
export const metadata: Metadata = { title: 'Buka toko' };
export default async function P() {
  if (await sesi()) redirect('/kota');
  return <div className="gerbang"><main><div className="gerbang-dalam">
    <Link className="pulang" href="/">{NAMA}</Link><h1>Buka toko</h1><FormAkun jenis="daftar" />
    <p>Sudah punya toko? <Link href="/masuk">Masuk</Link></p><p className="redup">Apa yang kami simpan: <Link href="/privasi">catatan privasi</Link>.</p>
  </div></main></div>;
}
