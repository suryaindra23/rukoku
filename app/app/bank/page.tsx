import type { Metadata } from 'next';
import Bank from '@/components/Bank';
export const metadata: Metadata = { title: 'Bank' };
export default function P() { return <Bank />; }
