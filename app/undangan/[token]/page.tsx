import type { Metadata } from 'next';
import Link from 'next/link';
import FormAkun from '@/components/FormAkun';
import { lihatUndangan } from '@/lib/akun';
import { sesi } from '@/lib/auth';
import { NAMA } from '@/lib/brand';
import { PERAN } from '@/lib/modul';
export const metadata: Metadata = { title: 'Undangan tim', robots: { index: false }, referrer: 'no-referrer' };
export default async function P({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, s = await sesi(), u = await lihatUndangan(token).catch((e: Error) => e.message);
  return <div className="gerbang"><main><div className="gerbang-dalam"><Link className="pulang" href="/">{NAMA}</Link>
    {typeof u === 'string' ? <><h1>Undangan tidak berlaku</h1><p>{u}</p></>
      : <><h1>Gabung ke {u.usaha}</h1><p>Anda diundang sebagai {PERAN[u.peran]}.{s && ` Anda masuk sebagai ${s.nama}.`}</p><FormAkun jenis={s ? 'gabung' : 'anggota'} token={token} />{!s && <p>Sudah punya akun? <Link href="/masuk">Masuk dulu</Link>, lalu buka tautan ini lagi.</p>}</>}
  </div></main></div>;
}
