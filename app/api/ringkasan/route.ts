import { privat } from '@/lib/api';
import { ringkasan } from '@/lib/erp';
export const GET = privat((s) => ringkasan(s.businessId), 'ringkasan');
