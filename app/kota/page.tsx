import type { Metadata } from 'next';
import Kota from '@/components/Kota';
import { sesi } from '@/lib/auth';
import { kota } from '@/lib/erp';
export const metadata: Metadata = { title: 'Kota' };
export default async function P() {
  const s = await sesi();
  return <Kota awal={s ? await kota(s.businessId, s.peran) : null} />;
}
