import type { Metadata } from 'next';
import Mitra from '@/components/Mitra';
export const metadata: Metadata = { title: 'Portal mitra', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default async function P({ params }: { params: Promise<{ token: string }> }) { return <Mitra token={(await params).token} />; }
