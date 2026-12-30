export class Galat extends Error { constructor(kode, pesan) { super(pesan); this.kode = kode; } }

/* Tanggal: selalu tanggal kalender WIB, format YYYY-MM-DD */
export const hariIni = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
export const jamWib = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
const keMs = s => Date.parse(s + 'T00:00:00Z');
const keIso = ms => new Date(ms).toISOString().slice(0, 10);
export const tambahHari = (s, n) => keIso(keMs(s) + n * 864e5);
export const selisihHari = (a, b) => Math.round((keMs(a) - keMs(b)) / 864e5);
export function tambahBulan(s, n) {
  const [y, m, d] = s.split('-').map(Number);
  const akhir = new Date(Date.UTC(y, m + n, 0)).getUTCDate(); // 31 Jan + 1 bulan = 28/29 Feb
  return keIso(Date.UTC(y, m - 1 + n, Math.min(d, akhir)));
}
export const tanggalSah = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(keMs(s)) && keIso(keMs(s)) === s;
export const tglPanjang = s => new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' }).format(keMs(s));
export const rupiah = n => 'Rp ' + n.toLocaleString('id-ID');

export function normalWa(s) {
  const d = String(s ?? '').replace(/\D/g, '').replace(/^0/, '62');
  if (!/^62\d{8,13}$/.test(d)) throw new Galat(400, 'Nomor WhatsApp belum benar. Contoh: 0812 3456 7890.');
  return d;
}
// Nama ikut terkirim di pesan WhatsApp, jadi tautan dan simbol tidak boleh lolos.
export function normalNama(s) {
  const n = String(s ?? '').trim().replace(/\s+/g, ' ').replace(/\.(?=\S)/g, '. ');
  if (n.length < 2 || n.length > 80 || !/^[\p{L}\p{M} .'’-]+$/u.test(n)) throw new Galat(400, 'Isi nama lengkap dengan huruf saja.');
  return n;
}
