import type { Metadata } from 'next';
import TokoOnline from '@/components/TokoOnline';
export const metadata: Metadata = { title: 'Toko online' };
export default async function P({ params }: { params: Promise<{ slug: string }> }) { return <TokoOnline slug={(await params).slug} />; }
