import type { Metadata } from 'next';
import { Passion_One, Public_Sans } from 'next/font/google';
import { NAMA } from '@/lib/brand';
import './globals.css';

const judul = Passion_One({ weight: ['400', '700'], subsets: ['latin'], variable: '--f-judul' });
const isi = Public_Sans({ subsets: ['latin'], variable: '--f-isi' });

export const metadata: Metadata = {
  title: { default: `${NAMA}: kasir, stok, dan kas dalam satu kota`, template: `%s | ${NAMA}` },
  description: 'Aplikasi kasir, stok, dan kas untuk toko kecil, dalam bentuk kota yang bisa dijelajahi.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="id" className={`${judul.variable} ${isi.variable}`}><body>{children}</body></html>;
}
