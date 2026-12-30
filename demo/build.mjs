// Membuat folder dist/: versi demo Kost-Lite tanpa server, untuk Cloudflare.
// Logika di lib/ dipakai apa adanya. Yang diganti hanya database, berkas, pengaturan, dan rute API.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const ROOT = path.join(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const D = path.join(DIST, 'demo');
const baca = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');

fs.rmSync(DIST, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'public'), DIST, { recursive: true });
fs.mkdirSync(D);
for (const f of ['layanan.js', 'dasar.js', 'wa.js', 'skema.js']) fs.copyFileSync(path.join(ROOT, 'lib', f), path.join(D, f));
for (const f of ['db.js', 'berkas.js', 'server.js', 'demo.css']) fs.copyFileSync(path.join(ROOT, 'demo', f), path.join(D, f));
for (const f of ['404.html', '_headers']) fs.copyFileSync(path.join(ROOT, 'demo', f), path.join(DIST, f));
for (const f of ['sql-wasm-browser.js', 'sql-wasm-browser.wasm']) fs.copyFileSync(path.join(ROOT, 'node_modules', 'sql.js', 'dist', f), path.join(D, f));

// Nomor dan rekening asli di config.json tidak pernah ikut ke demo.
const cfg = JSON.parse(baca('config.json'));
cfg.dataContoh = true;
cfg.kost.wa = '620000000000';
cfg.kost.rekening = `Bank Lorem 000-000-0000 a.n. ${cfg.kost.nama}`;
const ilustrasi = fs.readdirSync(path.join(DIST, 'img', 'kamar')).map(f => '/img/kamar/' + f);
const sidik = createHash('sha256').update(JSON.stringify(cfg)).update(baca('lib', 'skema.js')).update(baca('lib', 'layanan.js')).digest('hex').slice(0, 12);
fs.writeFileSync(path.join(D, 'lingkungan.js'), `// Dibuat oleh demo/build.mjs
export const VERSI = ${JSON.stringify(sidik)};
export const ILUSTRASI = new Set(${JSON.stringify(ilustrasi)});
export const WA = { token: '', url: '', jeda: 0 };
export const cfg = ${JSON.stringify(cfg)};
`);

const pita = (href, teks) => `<body>
<aside class="pitaDemo" aria-label="Info demo"><p>Ini demo. Isianmu hanya tersimpan di browser ini.</p>
<div><a href="${href}">${teks}</a><button type="button" id="ulangDemo">Ulangi dari awal</button></div></aside>`;
function halaman(nama, ganti) {
  const f = path.join(DIST, nama);
  let t = fs.readFileSync(f, 'utf8');
  for (const [a, b] of ganti) {
    if (t.split(a).length !== 2) throw new Error(`${nama}: teks ini harus ada tepat satu kali: ${a}`);
    t = t.replace(a, () => b);
  }
  fs.writeFileSync(f, t);
}
const umum = [
  ['<link rel="stylesheet" href="/style.css">', '<link rel="stylesheet" href="/style.css">\n<link rel="stylesheet" href="/demo/demo.css">'],
  ['<script type="module" src="/', '<script src="/demo/sql-wasm-browser.js" defer></script>\n<script type="module" src="/demo/server.js"></script>\n<script type="module" src="/']
];
halaman('index.html', [...umum, ['<body>', pita('/admin', 'Lihat halaman pemilik')]]);
halaman('admin.html', [...umum, ['<body>', pita('/', 'Lihat halaman kost')],
  ['<input id="password" type="password"', '<input id="password" type="password" value="demo"'],
  ['Password ada di file .env pada folder proyek.', 'Password demo sudah terisi. Tinggal tekan Masuk.']]);

console.log(`dist/ siap (${fs.readdirSync(DIST, { recursive: true }).length} berkas dan folder, versi ${sidik})`);
