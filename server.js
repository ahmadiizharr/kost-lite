import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { PUBLIC, FOTO } from './lib/lingkungan.js';
import { Galat, normalWa } from './lib/dasar.js';
import * as L from './lib/layanan.js';
import { mulaiAntrean, otomatis } from './lib/wa.js';

/* ---------- Sesi & pembatasan ---------- */
const sesi = new Map();
const hitungan = new Map();
function batasi(kunci, maks, menit) {
  const kini = Date.now();
  if (hitungan.size > 5000) hitungan.clear();
  const h = hitungan.get(kunci);
  if (!h || h.habis < kini) return void hitungan.set(kunci, { n: 1, habis: kini + menit * 6e4 });
  if (++h.n > maks) throw new Galat(429, `Terlalu banyak percobaan. Coba lagi dalam ${menit} menit.`);
}
const ip = req => req.socket.remoteAddress;
const sidik = s => createHash('sha256').update(String(s)).digest();
const tokenDari = req => /(?:^|;\s*)sesi=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
function wajibAdmin(req) {
  const t = tokenDari(req);
  if (!t || !(sesi.get(t) > Date.now())) throw new Galat(401, 'Silakan masuk dulu.');
}

async function bacaIsi(req, maks) {
  const potongan = [];
  let n = 0;
  for await (const c of req) { n += c.length; if (n > maks) throw new Galat(413, 'Data terlalu besar.'); potongan.push(c); }
  return Buffer.concat(potongan);
}
async function bacaJson(req) {
  if (!/^application\/json/.test(req.headers['content-type'] ?? '')) throw new Galat(415, 'Format data harus JSON.');
  let isi;
  try { isi = JSON.parse((await bacaIsi(req, 20_000)).toString() || '{}'); } catch (e) { throw e instanceof Galat ? e : new Galat(400, 'Data tidak terbaca.'); }
  if (!isi || typeof isi !== 'object') throw new Galat(400, 'Data tidak terbaca.');
  return isi;
}

const rute = {
  'GET /api/kost': () => L.infoKost(),
  'POST /api/booking': async req => { const d = await bacaJson(req); batasi('booking:' + ip(req), 15, 60); return L.buatBooking(d); },
  'POST /api/survei': async req => { const d = await bacaJson(req); batasi('survei:' + ip(req), 5, 60); batasi('survei:' + normalWa(d.wa), 2, 60); return L.mintaSurvei(d); },
  'POST /api/tagihan': async req => { batasi('cek:' + ip(req), 20, 15); return L.cekTagihan(await bacaJson(req)); },
  'POST /api/lupa-kode': async req => {
    const nomor = normalWa((await bacaJson(req)).wa);
    batasi('lupa:' + ip(req), 5, 60); batasi('lupa:' + nomor, 1, 10);
    L.kirimLupaKode(nomor);
    return { ok: true }; // jawaban sama untuk nomor yang tidak terdaftar
  },
  'POST /api/admin/masuk': async (req, res) => {
    batasi('masuk:' + ip(req), 10, 15);
    const { password } = await bacaJson(req);
    if (!timingSafeEqual(sidik(password), sidik(process.env.ADMIN_PASSWORD))) throw new Galat(401, 'Password salah.');
    const t = randomBytes(24).toString('base64url');
    sesi.set(t, Date.now() + 12 * 36e5);
    res.setHeader('Set-Cookie', `sesi=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`);
    return { ok: true };
  },
  'POST /api/admin/keluar': (req, res) => {
    sesi.delete(tokenDari(req));
    res.setHeader('Set-Cookie', 'sesi=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
    return { ok: true };
  },
  'GET /api/admin/data': req => { wajibAdmin(req); return L.dataAdmin(); },
  'GET /api/admin/kontak': (req, res, q) => { wajibAdmin(req); return L.detailKontak(Number(q.get('id'))); },
  'POST /api/admin/aksi': async req => { wajibAdmin(req); L.jalankanAksi(await bacaJson(req)); return L.dataAdmin(); },
  'POST /api/admin/foto': async (req, res, q) => {
    wajibAdmin(req);
    if (!/^image\/(jpeg|png|webp)$/.test(req.headers['content-type'] ?? '')) throw new Galat(415, 'Foto harus berformat JPG, PNG, atau WebP.');
    L.simpanFoto(q.get('kamar'), await bacaIsi(req, 6_000_000));
    return L.dataAdmin();
  }
};

const JENIS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
function kirimBerkas(url, res) {
  const nama = url === '/' ? '/index.html' : url === '/admin' ? '/admin.html' : decodeURIComponent(url);
  const [akar, sisa] = nama.startsWith('/foto/') ? [FOTO, nama.slice(6)] : [PUBLIC, nama.slice(1)];
  const berkas = path.resolve(akar, sisa);
  if (!berkas.startsWith(path.resolve(akar) + path.sep) || !fs.statSync(berkas, { throwIfNoEntry: false })?.isFile()) throw new Galat(404, 'Halaman tidak ditemukan.');
  res.writeHead(200, { 'Content-Type': JENIS[path.extname(berkas)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(berkas).pipe(res);
}

L.siapkanData();
mulaiAntrean();
const berkala = () => { try { L.kerjaBerkala(); } catch (e) { console.error(e); } };
berkala();
setInterval(berkala, 60_000);

const PORT = Number(process.env.PORT) || 4321;
http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  try {
    const [url, q] = req.url.split('?');
    const h = rute[req.method + ' ' + url];
    if (!h) {
      if (req.method === 'GET' && !url.startsWith('/api/')) return kirimBerkas(url, res);
      throw new Galat(404, 'Tidak ditemukan.');
    }
    const hasil = await h(req, res, new URLSearchParams(q));
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(hasil));
  } catch (e) {
    const kode = e instanceof Galat ? e.kode : e instanceof URIError ? 400 : 500;
    if (kode === 500) console.error(e);
    if (res.headersSent) return res.destroy();
    res.writeHead(kode, { 'Content-Type': 'application/json; charset=utf-8', ...(kode === 413 && { Connection: 'close' }) });
    res.end(JSON.stringify({ galat: kode === 500 ? 'Ada masalah di server. Coba lagi.' : e.message }));
  }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Kost-Lite  : http://localhost:${PORT}`);
  console.log(`Admin      : http://localhost:${PORT}/admin (password ada di file .env)`);
  console.log(`WhatsApp   : ${otomatis ? 'otomatis lewat Fonnte' : 'manual, FONNTE_TOKEN di .env belum diisi'}`);
});
