import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import FormAkun from '@/components/FormAkun';
import { sesi } from '@/lib/auth';
import { NAMA } from '@/lib/brand';
export const metadata: Metadata = { title: 'Masuk' };
export default async function P() {
  if (await sesi()) redirect('/kota');
  return <div className="gerbang"><main><div className="gerbang-dalam">
    <Link className="pulang" href="/">{NAMA}</Link><h1>Masuk ke toko</h1><FormAkun jenis="masuk" /><p>Belum punya toko? <Link href="/daftar">Buka toko</Link></p>
  </div></main></div>;
}
