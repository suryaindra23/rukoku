import { privat } from '@/lib/api';
import { ubahProduk } from '@/lib/erp';
export const PATCH = privat(async (s, req, id) => ubahProduk(s.businessId, id, await req.json()), 'barang.ubah');
