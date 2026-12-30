// Pengganti server.js di browser: permintaan ke /api/ dijawab di halaman ini, tidak ada yang keluar ke internet.
import { VERSI } from './lingkungan.js';
import { Galat, normalWa } from './dasar.js';
import { pakai, salinan, adaPerubahan } from './db.js';
import { pasangFoto, tunda } from './berkas.js';
import * as L from './layanan.js';

const UMUR = 24 * 36e5;

/* ---------- Penyimpanan: satu tabel di IndexedDB, isinya 'db' dan 'foto/<nama>' ---------- */
const janji = r => new Promise((ok, gagal) => { r.onsuccess = () => ok(r.result); r.onerror = () => gagal(r.error); });
const gudang = (() => {
  const r = indexedDB.open('kost-lite-demo', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('isi');
  return janji(r);
})();
const rak = async mode => (await gudang).transaction('isi', mode).objectStore('isi');
const FOTO = IDBKeyRange.bound('foto/', 'foto/\uffff');

let cap = null, dibuat = 0; // cap = tanda salinan yang sedang dibuka di tab ini
async function muat() {
  const s = await janji((await rak('readonly')).get('db'));
  if (s && s.versi === VERSI && Date.now() - s.dibuat < UMUR) {
    if (s.cap === cap) return;
    const r = await rak('readonly');
    const [nama, blob] = await Promise.all([janji(r.getAllKeys(FOTO)), janji(r.getAll(FOTO))]);
    pasangFoto(nama.map((n, i) => [n.slice(5), blob[i]]));
    await pakai(s.isi);
    ({ cap, dibuat } = s);
    return;
  }
  await janji((await rak('readwrite')).clear());
  pasangFoto([]);
  await pakai();
  L.siapkanData();
  dibuat = Date.now();
}
async function simpan() {
  if (!adaPerubahan() && !tunda.length) return;
  const capBaru = crypto.randomUUID(), isi = salinan(), r = await rak('readwrite');
  for (const [nama, blob] of tunda.splice(0)) if (blob) r.put(blob, 'foto/' + nama); else r.delete('foto/' + nama);
  await janji(r.put({ versi: VERSI, dibuat, cap: capBaru, isi }, 'db'));
  cap = capBaru;
}

/* ---------- Rute, sama seperti server.js ---------- */
const wajibAdmin = () => { if (!localStorage.getItem('demoMasuk')) throw new Galat(401, 'Silakan masuk dulu.'); };
const rute = {
  'GET /api/kost': () => L.infoKost(),
  'POST /api/booking': d => L.buatBooking(d),
  'POST /api/survei': d => L.mintaSurvei(d),
  'POST /api/tagihan': d => L.cekTagihan(d),
  'POST /api/lupa-kode': d => { L.kirimLupaKode(normalWa(d.wa)); return { ok: true }; },
  'POST /api/admin/masuk': d => {
    if (d.password !== 'demo') throw new Galat(401, 'Password salah. Untuk demo, isi: demo');
    localStorage.setItem('demoMasuk', '1');
    return { ok: true };
  },
  'POST /api/admin/keluar': () => { localStorage.removeItem('demoMasuk'); return { ok: true }; },
  'GET /api/admin/data': () => { wajibAdmin(); return L.dataAdmin(); },
  'GET /api/admin/kontak': (d, q) => { wajibAdmin(); return L.detailKontak(Number(q.get('id'))); },
  'POST /api/admin/aksi': d => { wajibAdmin(); L.jalankanAksi(d); return L.dataAdmin(); },
  'POST /api/admin/foto': (d, q) => {
    wajibAdmin();
    if (d.length > 6_000_000) throw new Galat(413, 'Data terlalu besar.');
    L.simpanFoto(q.get('kamar'), d);
    return L.dataAdmin();
  }
};

async function jawab(url, opsi) {
  let kode = 200, hasil;
  try {
    const h = rute[(opsi?.method ?? 'GET') + ' ' + url.pathname];
    if (!h) throw new Galat(404, 'Tidak ditemukan.');
    const b = opsi?.body;
    const d = b instanceof Blob ? new Uint8Array(await b.arrayBuffer()) : JSON.parse(b || '{}');
    // Kunci ini menjaga dua tab demo tidak saling menimpa.
    hasil = await navigator.locks.request('kost-lite-demo', async () => {
      await muat();
      try { return h(d, url.searchParams); } finally { await simpan(); }
    });
  } catch (e) {
    kode = e instanceof Galat ? e.kode : 500;
    if (kode === 500) console.error(e);
    hasil = { galat: kode === 500 ? 'Demo bermasalah di browser ini. Coba tekan Ulangi dari awal.' : e.message };
  }
  return new Response(JSON.stringify(hasil), { status: kode, headers: { 'Content-Type': 'application/json' } });
}

const fetchAsli = window.fetch.bind(window);
window.fetch = (tujuan, opsi) => {
  const url = new URL(tujuan instanceof Request ? tujuan.url : tujuan, location.href);
  return url.origin === location.origin && url.pathname.startsWith('/api/') ? jawab(url, opsi) : fetchAsli(tujuan, opsi);
};

document.getElementById('ulangDemo').addEventListener('click', async () => {
  await navigator.locks.request('kost-lite-demo', async () => janji((await rak('readwrite')).clear()));
  location.reload();
});
