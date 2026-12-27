import { privat } from '@/lib/api';
import { gantiCat, kota } from '@/lib/erp';
export const GET = privat((s) => kota(s.businessId, s.peran));
export const POST = privat(async (s, req) => gantiCat(s.businessId, await req.json()), 'kota.cat');
