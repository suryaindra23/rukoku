/**
 * Tarif Efektif Rata-rata bulanan PPh 21 (PP 58/2023), [batas atas ribu rupiah, persen].
 * Disalin dari pajakku.com. Baris C 10.950 di sana tertulis 2; dipakai 1,5 sesuai online-pajak.com.
 * Cocokkan dengan lampiran resmi sebelum dipakai menyetor pajak.
 */
const I = Infinity;
const TER: Record<'A' | 'B' | 'C', [number, number][]> = {
  A: [[5400,0],[5650,.25],[5950,.5],[6300,.75],[6750,1],[7500,1.25],[8550,1.5],[9650,1.75],[10050,2],[10350,2.25],[10700,2.5],[11050,3],[11600,3.5],[12500,4],[13750,5],[15100,6],[16950,7],[19750,8],[24150,9],[26450,10],[28000,11],[30050,12],[32400,13],[35400,14],[39100,15],[43850,16],[47800,17],[51400,18],[56300,19],[62200,20],[68600,21],[77500,22],[89000,23],[103000,24],[125000,25],[157000,26],[206000,27],[337000,28],[454000,29],[550000,30],[695000,31],[910000,32],[1400000,33],[I,34]],
  B: [[6200,0],[6500,.25],[6850,.5],[7300,.75],[9200,1],[10750,1.5],[11250,2],[11600,2.5],[12600,3],[13600,4],[14950,5],[16400,6],[18450,7],[21850,8],[26000,9],[27700,10],[29350,11],[31450,12],[33950,13],[37100,14],[41100,15],[45800,16],[49500,17],[53800,18],[58500,19],[64000,20],[71000,21],[80000,22],[93000,23],[109000,24],[129000,25],[163000,26],[211000,27],[374000,28],[459000,29],[555000,30],[704000,31],[957000,32],[1405000,33],[I,34]],
  C: [[6600,0],[6950,.25],[7350,.5],[7800,.75],[8850,1],[9800,1.25],[10950,1.5],[11200,1.75],[12050,2],[12950,3],[14150,4],[15550,5],[17050,6],[19500,7],[22700,8],[26600,9],[28100,10],[30100,11],[32600,12],[35400,13],[38900,14],[43000,15],[47400,16],[51200,17],[55800,18],[60400,19],[66700,20],[74500,21],[83200,22],[95600,23],[110000,24],[134000,25],[169000,26],[221000,27],[390000,28],[463000,29],[561000,30],[709000,31],[965000,32],[1419000,33],[I,34]],
};
export const PTKP = { TK0: 54e6, TK1: 58.5e6, TK2: 63e6, TK3: 67.5e6, K0: 58.5e6, K1: 63e6, K2: 67.5e6, K3: 72e6 } as const;
export type KodePtkp = keyof typeof PTKP;
const golongan = (p: KodePtkp) => (['TK0', 'TK1', 'K0'].includes(p) ? 'A' : p === 'K3' ? 'C' : 'B');
export const ter = (bruto: number, p: KodePtkp) => Math.floor(bruto * TER[golongan(p)].find(([b]) => bruto <= b * 1000)![1] / 100);

/** Tarif Pasal 17 atas penghasilan kena pajak setahun. */
export function pasal17(pkp: number) {
  let sisa = Math.floor(Math.max(0, pkp) / 1000) * 1000, pajak = 0;
  for (const [lebar, t] of [[60e6, .05], [190e6, .15], [250e6, .25], [4.5e9, .3], [I, .35]]) { const x = Math.min(sisa, lebar); pajak += x * t; sisa -= x; }
  return Math.round(pajak);
}

/** Batas upah iuran. JP Rp10.547.400 berlaku sejak Maret 2026; Kesehatan Rp12.000.000. */
export const BATAS_JP = 10_547_400, BATAS_KES = 12_000_000;
export type DataGaji = { gaji: number; tunjangan: number; ptkp: KodePtkp; bpjs_kes: boolean; bpjs_tk: boolean; jkk: number };
export type SlipLalu = { bulan: number; bruto: number; iuran: number; pph: number };

/** Lembur hari kerja: jam pertama 1,5 kali, jam berikutnya 2 kali upah per jam (1/173). */
export const upahLembur = (gaji: number, jam: number) => Math.round((gaji / 173) * (Math.min(jam, 1) * 1.5 + Math.max(0, jam - 1) * 2));

export function hitungGaji(d: DataGaji, x: { lembur: number; komisi: number; potongan: number }, bulan: number, lalu: SlipLalu[]) {
  const r = Math.round, kes = Math.min(d.gaji + d.tunjangan, BATAS_KES), jp = Math.min(d.gaji + d.tunjangan, BATAS_JP), upah = d.gaji + d.tunjangan;
  const tk = d.bpjs_tk ? 1 : 0, ks = d.bpjs_kes ? 1 : 0;
  const pekerja = { kes: r(kes * .01) * ks, jht: r(upah * .02) * tk, jp: r(jp * .01) * tk };
  const kantor = { kes: r(kes * .04) * ks, jht: r(upah * .037) * tk, jp: r(jp * .02) * tk, jkk: r(upah * d.jkk / 100) * tk, jkm: r(upah * .003) * tk };
  const kotor = upah + x.lembur + x.komisi - x.potongan;
  const bruto = kotor + kantor.kes + kantor.jkk + kantor.jkm;
  const iuran = pekerja.jht + pekerja.jp;
  let pph = ter(bruto, d.ptkp);
  if (bulan === 12) {
    const semua = [...lalu, { bulan, bruto, iuran, pph: 0 }];
    const th = semua.reduce((a, s) => a + s.bruto, 0);
    const jabatan = Math.min(th * .05, 500_000 * semua.length);
    pph = pasal17(th - jabatan - semua.reduce((a, s) => a + s.iuran, 0) - PTKP[d.ptkp]) - semua.reduce((a, s) => a + s.pph, 0);
  }
  const potPekerja = pekerja.kes + pekerja.jht + pekerja.jp, bebanKantor = kantor.kes + kantor.jht + kantor.jp + kantor.jkk + kantor.jkm;
  return { ...x, pokok: d.gaji, tunjangan: d.tunjangan, kotor, bruto, iuran, pph, potPekerja, bebanKantor, bersih: kotor - potPekerja - pph };
}
