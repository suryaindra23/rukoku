import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Layar from '@/components/erp/Layar';
import { sesi } from '@/lib/auth';
import { MODUL, modulUntuk, PERAN } from '@/lib/modul';

type Props = { params: Promise<{ modul: string; layar: string }> };
const cari = async (p: Props) => { const { modul, layar } = await p.params, m = MODUL.find((x) => x.id === modul), l = m?.layar.find((x) => x[0] === layar); return m && l ? { m, id: l[0] as string, nama: l[1] as string } : null; };
export async function generateMetadata(p: Props): Promise<Metadata> { return { title: (await cari(p))?.nama ?? 'Tidak ditemukan' }; }

export default async function P(p: Props) {
  const x = await cari(p), s = await sesi();
  if (!x) notFound();
  if (!s) return null;
  const boleh = modulUntuk(s.peran).find((m) => m.id === x.m.id)?.layar ?? [];
  if (!boleh.some((l) => l.id === x.id)) return <div className="modul"><h1>{x.nama}</h1><div className="kosong"><p>Peran {PERAN[s.peran]} tidak punya akses ke layar ini. Pemilik usaha bisa mengubah peran Anda di layar Tim.</p><Link className="btn" href="/app">Ke dashboard</Link></div></div>;
  return <><nav className="tab" aria-label={`Layar ${x.m.nama}`}>{boleh.map((l) => <Link key={l.id} href={`/app/${x.m.id}/${l.id}`} aria-current={l.id === x.id ? 'page' : undefined}>{l.nama}</Link>)}</nav><Layar key={x.id} id={x.id} nama={x.nama} peran={s.peran} /></>;
}
