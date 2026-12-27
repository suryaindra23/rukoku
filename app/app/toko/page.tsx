import type { Metadata } from 'next';
import Link from 'next/link';
import Toko from '@/components/Toko';
export const metadata: Metadata = { title: 'Toko' };
export default function P() { return <Toko keGudang={<Link className="btn utama" href="/app/gudang">Isi gudang</Link>} />; }
