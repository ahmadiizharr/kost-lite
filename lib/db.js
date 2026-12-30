import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DATA } from './lingkungan.js';
import { SKEMA } from './skema.js';

const db = new DatabaseSync(path.join(DATA, 'kost.db'));
db.exec(SKEMA);

export const semua = (sql, ...p) => db.prepare(sql).all(...p);
export const satu = (sql, ...p) => db.prepare(sql).get(...p);
export const jalan = (sql, ...p) => db.prepare(sql).run(...p);
export function transaksi(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
