import { privat } from '@/lib/api';
import { antar } from '@/lib/erp';
export const POST = privat(async (s, req) => antar(s.businessId, await req.json()), 'kota.antar');
