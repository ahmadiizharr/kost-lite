// Berkas foto di disk. Versi demo memakai demo/berkas.js.
import fs from 'node:fs';
import path from 'node:path';
import { PUBLIC, FOTO } from './lingkungan.js';

export const adaIlustrasi = url => fs.existsSync(path.join(PUBLIC, url));
export const urlFoto = nama => '/foto/' + nama;
export const simpanBerkas = (nama, isi) => fs.writeFileSync(path.join(FOTO, nama), isi);
export const hapusBerkas = nama => fs.rmSync(path.join(FOTO, nama), { force: true });
