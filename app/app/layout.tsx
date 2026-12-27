import { redirect } from 'next/navigation';
import Kerangka from '@/components/Kerangka';
import { daftarUsaha } from '@/lib/akun';
import { sesi } from '@/lib/auth';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const s = await sesi();
  if (!s) redirect('/masuk');
  return <Kerangka usaha={s.usaha} usahaId={s.businessId} nama={s.nama} peran={s.peran} lain={await daftarUsaha(s.userId)}>{children}</Kerangka>;
}
