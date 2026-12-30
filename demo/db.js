// Pengganti lib/db.js di browser: SQLite (WebAssembly) dengan fungsi yang sama seperti node:sqlite.
import { SKEMA } from './skema.js';

const SQL = window.initSqlJs({ locateFile: f => '/demo/' + f });
let db, berubah = false;

// Membuka salinan yang tersimpan, atau database kosong kalau isi tidak diberikan.
export async function pakai(isi) {
  const { Database } = await SQL;
  db?.close();
  db = new Database(isi);
  db.exec(SKEMA);
  berubah = !isi;
}
export const adaPerubahan = () => berubah;
export function salinan() {
  const isi = db.export();
  db.exec('PRAGMA foreign_keys = ON'); // export() membuka ulang database, jadi setelan ini kembali mati
  berubah = false;
  return isi;
}

export function semua(sql, ...p) {
  const q = db.prepare(sql), baris = [];
  try { q.bind(p); while (q.step()) baris.push(q.getAsObject()); return baris; } finally { q.free(); }
}
export const satu = (sql, ...p) => semua(sql, ...p)[0];
export function jalan(sql, ...p) {
  db.run(sql, p);
  berubah = true;
  return { changes: db.getRowsModified(), lastInsertRowid: satu('SELECT last_insert_rowid() id').id };
}
export function transaksi(fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
