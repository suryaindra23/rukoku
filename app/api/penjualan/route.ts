import { privat } from '@/lib/api';
import { daftarPenjualan, jual } from '@/lib/erp';
export const GET = privat((s) => daftarPenjualan(s.businessId), 'toko');
export const POST = privat(async (s, req) => jual(s.businessId, await req.json()), 'kasir.jual');
