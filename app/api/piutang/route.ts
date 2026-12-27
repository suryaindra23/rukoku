import { privat } from '@/lib/api';
import { bayarPiutang } from '@/lib/erp';
export const POST = privat(async (s, req) => bayarPiutang(s.businessId, await req.json()), 'kasir.lunas');
