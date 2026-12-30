// Pengganti lib/berkas.js di browser: foto disimpan di IndexedDB oleh demo/server.js.
import { ILUSTRASI } from './lingkungan.js';

const url = new Map(); // nama berkas -> alamat blob:
export const tunda = []; // perubahan yang belum ditulis: [nama, Blob atau null]

export function pasangFoto(daftar) {
  for (const u of url.values()) URL.revokeObjectURL(u);
  url.clear();
  for (const [nama, blob] of daftar) url.set(nama, URL.createObjectURL(blob));
}
export const adaIlustrasi = u => ILUSTRASI.has(u);
export const urlFoto = nama => url.get(nama) ?? '';
export function simpanBerkas(nama, isi) {
  const blob = new Blob([isi], { type: 'image/' + nama.split('.').pop().replace('jpg', 'jpeg') });
  url.set(nama, URL.createObjectURL(blob));
  tunda.push([nama, blob]);
}
export function hapusBerkas(nama) {
  URL.revokeObjectURL(url.get(nama));
  url.delete(nama);
  tunda.push([nama, null]);
}
