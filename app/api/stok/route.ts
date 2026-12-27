import { privat } from '@/lib/api';
import { ubahStok } from '@/lib/erp';
export const POST = privat(async (s, req) => ubahStok(s.businessId, await req.json()), 'stok.ubah');
