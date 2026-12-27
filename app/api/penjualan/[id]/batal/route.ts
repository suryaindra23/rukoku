import { privat } from '@/lib/api';
import { batalkan } from '@/lib/erp';
export const POST = privat((s, _req, id) => batalkan(s.businessId, id), 'kasir.batal');
