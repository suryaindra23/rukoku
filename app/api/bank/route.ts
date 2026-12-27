import { privat } from '@/lib/api';
import { bank, catatKas } from '@/lib/erp';
export const GET = privat((s) => bank(s.businessId), 'bank');
export const POST = privat(async (s, req) => catatKas(s.businessId, await req.json()), 'kas.catat');
