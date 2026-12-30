import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

export const ROOT = path.join(import.meta.dirname, '..');
export const PUBLIC = path.join(ROOT, 'public');
export const DATA = process.env.DATA_DIR ?? path.join(ROOT, 'data');
export const FOTO = path.join(DATA, 'foto');
export const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
fs.mkdirSync(FOTO, { recursive: true });

// .env dibuat saat pertama kali jalan. Variabel dari lingkungan tetap menang.
const ENV = path.join(ROOT, '.env');
if (!fs.existsSync(ENV)) fs.writeFileSync(ENV, `ADMIN_PASSWORD=${randomBytes(9).toString('base64url')}\n# Token device dari dashboard Fonnte. Kosong = pesan dikirim manual.\nFONNTE_TOKEN=\n`);
process.loadEnvFile(ENV);
if (!process.env.ADMIN_PASSWORD) throw new Error('ADMIN_PASSWORD belum diisi di file .env');

export const WA = {
  token: (process.env.FONNTE_TOKEN ?? '').trim(),
  url: process.env.FONNTE_URL ?? 'https://api.fonnte.com/send',
  jeda: Number(process.env.WA_JEDA_MS ?? 6000) // jarak antarpesan supaya tidak terkirim beruntun
};
