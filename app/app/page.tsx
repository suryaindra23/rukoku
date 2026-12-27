import type { Metadata } from 'next';
import Dasbor from '@/components/erp/Dasbor';
import { sesi } from '@/lib/auth';
export const metadata: Metadata = { title: 'Dashboard' };
export default async function P() { const s = await sesi(); return s && <Dasbor peran={s.peran} />; }
