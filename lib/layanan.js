import { cfg } from './lingkungan.js';
import { Galat, hariIni, jamWib, tambahHari, tambahBulan, selisihHari, tanggalSah, tglPanjang, rupiah, normalWa, normalNama } from './dasar.js';
import { semua, satu, jalan, transaksi } from './db.js';
import { adaIlustrasi, urlFoto, simpanBerkas, hapusBerkas } from './berkas.js';
import { antrekan, catatTerkirim, otomatis, nomorContoh, riwayatWa } from './wa.js';

const acak = n => [...crypto.getRandomValues(new Uint8Array(n))];
export const TAHAP_KONTAK = ['prospek', 'survei', 'booking', 'penghuni', 'alumni', 'batal'];
const kamarCfg = no => cfg.kamar.find(k => k.no === no);

/* ---------- Pesan ---------- */
const isi = (pola, d) => pola.replace(/\{(\w+)\}/g, (_, k) => String(d[k] ?? ''));
const dataKost = { kost: cfg.kost.nama, alamat: cfg.kost.alamat, rekening: cfg.kost.rekening, jam: cfg.jamTahanBooking };
const dataBooking = b => ({ ...dataKost, ...b, masuk: tglPanjang(b.masuk) });
const dataTagihan = t => ({ ...dataKost, ...t, jumlah: rupiah(t.jumlah), tempo: tglPanjang(t.tempo) });
const kabari = (jenis, nomor, d, x) => antrekan({ nomor, jenis, pesan: isi(cfg.pesanBooking[jenis], d), ...x });

/* ---------- CRM ---------- */
function catat(kontakId, jenis, teks) { jalan('INSERT INTO aktivitas (kontak_id,jenis,isi,dibuat) VALUES (?,?,?,?)', kontakId, jenis, teks, Date.now()); }
function simpanKontak(wa, nama, tahap, sumber, teks) {
  let k = satu('SELECT * FROM kontak WHERE wa=?', wa);
  if (!k) {
    const r = jalan('INSERT INTO kontak (wa,nama,tahap,sumber,dibuat) VALUES (?,?,?,?,?)', wa, nama, tahap, sumber, Date.now());
    k = { id: Number(r.lastInsertRowid), tahap };
  }
  // Penghuni aktif yang booking atau survei kamar lain tetap berstatus penghuni.
  else if (tahap !== k.tahap && !satu("SELECT 1 FROM booking WHERE wa=? AND status='aktif'", wa)) jalan('UPDATE kontak SET tahap=? WHERE id=?', tahap, k.id);
  if (teks) catat(k.id, 'sistem', teks);
  return k.id;
}
export function detailKontak(id) {
  const k = satu('SELECT * FROM kontak WHERE id=?', id);
  if (!k) throw new Galat(404, 'Kontak tidak ditemukan.');
  const riwayat = [
    ...semua('SELECT jenis,isi,dibuat FROM aktivitas WHERE kontak_id=?', id),
    ...semua('SELECT status,galat,pesan AS isi,dibuat FROM wa WHERE nomor=?', k.wa).map(w => ({ ...w, jenis: 'wa' }))
  ].sort((a, b) => b.dibuat - a.dibuat);
  return {
    ...k, riwayat,
    booking: semua('SELECT kode,kamar,masuk,durasi,status FROM booking WHERE wa=? ORDER BY id DESC', k.wa),
    dibayar: satu('SELECT COALESCE(SUM(t.jumlah),0) n FROM tagihan t JOIN booking b ON b.id=t.booking_id WHERE b.wa=? AND t.dibayar IS NOT NULL', k.wa).n,
    tunggakan: satu("SELECT COALESCE(SUM(t.jumlah),0) n FROM tagihan t JOIN booking b ON b.id=t.booking_id WHERE b.wa=? AND t.dibayar IS NULL AND t.tempo<?", k.wa, hariIni()).n
  };
}

/* ---------- Booking & tagihan ---------- */
const HURUF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 huruf, jadi sisa bagi dari satu byte tetap merata
function simpanBooking({ kamar, nama, wa, masuk, durasi, status }) {
  const kode = 'KL-' + acak(6).map(n => HURUF[n % HURUF.length]).join('');
  const r = jalan('INSERT INTO booking (kode,kamar,nama,wa,masuk,durasi,harga,status,dibuat) VALUES (?,?,?,?,?,?,?,?,?)',
    kode, kamar, nama, wa, masuk, durasi, cfg.tipe[kamarCfg(kamar).tipe].harga, status, Date.now());
  return satu('SELECT * FROM booking WHERE id=?', Number(r.lastInsertRowid));
}
function terbitkanTagihan(b, ke) {
  jalan('INSERT INTO tagihan (booking_id,ke,tempo,jumlah) VALUES (?,?,?,?)', b.id, ke, tambahBulan(b.masuk, ke - 1), b.harga + (ke === 1 ? cfg.deposit : 0));
}
function lepasKedaluwarsa() {
  const batas = Date.now() - cfg.jamTahanBooking * 36e5;
  if (!satu("SELECT 1 FROM booking WHERE status='menunggu' AND dibuat<?", batas)) return;
  transaksi(() => {
    for (const b of semua("SELECT * FROM booking WHERE status='menunggu' AND dibuat<?", batas)) {
      jalan("UPDATE booking SET status='kedaluwarsa' WHERE id=?", b.id);
      simpanKontak(b.wa, b.nama, 'prospek', 'booking', `Booking ${b.kode} kedaluwarsa`);
      kabari('kedaluwarsa', b.wa, dataBooking(b));
    }
  });
}
export function buatBooking(d) {
  const nama = normalNama(d.nama), wa = normalWa(d.wa);
  const durasi = Number(d.durasi), masuk = String(d.masuk ?? ''), kamar = String(d.kamar ?? '');
  if (!kamarCfg(kamar)) throw new Galat(400, 'Pilih kamar dulu.');
  if (![1, 3, 6, 12].includes(durasi)) throw new Galat(400, 'Pilih lama sewa.');
  if (!tanggalSah(masuk) || masuk < hariIni() || masuk > tambahHari(hariIni(), 90)) throw new Galat(400, 'Tanggal masuk harus antara hari ini dan 90 hari ke depan.');
  if (daftarKamar().find(k => k.no === kamar).status !== 'kosong') throw new Galat(409, `Kamar ${kamar} baru saja dipesan orang lain. Pilih kamar lain, ya.`);
  if (satu("SELECT COUNT(*) n FROM booking WHERE wa=? AND status='menunggu'", wa).n >= 2) throw new Galat(409, 'Nomor ini masih punya 2 booking yang menunggu persetujuan.');
  return transaksi(() => {
    const b = simpanBooking({ kamar, nama, wa, masuk, durasi, status: 'menunggu' });
    simpanKontak(wa, nama, 'booking', 'booking', `Booking ${b.kode} untuk kamar ${kamar}`);
    kabari('kodeBaru', wa, dataBooking(b));
    kabari('pemilik', cfg.kost.wa, dataBooking(b));
    return { kode: b.kode, waOtomatis: otomatis };
  });
}
export function mintaSurvei(d) {
  const nama = normalNama(d.nama), wa = normalWa(d.wa), tanggal = String(d.tanggal ?? '');
  if (!tanggalSah(tanggal) || tanggal < hariIni() || tanggal > tambahHari(hariIni(), 30)) throw new Galat(400, 'Tanggal survei harus antara hari ini dan 30 hari ke depan.');
  return transaksi(() => {
    const id = simpanKontak(wa, nama, 'survei', 'survei', `Minta survei ${tglPanjang(tanggal)}`);
    jalan('UPDATE kontak SET tindak_lanjut=? WHERE id=?', tanggal, id);
    const x = { ...dataKost, nama, wa, tanggal: tglPanjang(tanggal) };
    kabari('survei', wa, x); kabari('surveiPemilik', cfg.kost.wa, x);
    return { ok: true };
  });
}
export function kirimLupaKode(nomor) {
  if (!otomatis) throw new Galat(503, 'Pengiriman otomatis belum aktif. Hubungi pemilik kost untuk meminta kodenya.');
  for (const b of semua("SELECT * FROM booking WHERE wa=? AND status IN ('menunggu','aktif')", nomor)) kabari('kirimKode', b.wa, dataBooking(b));
}
export function cekTagihan(d) {
  const b = satu('SELECT * FROM booking WHERE kode=?', String(d.kode ?? '').trim().toUpperCase());
  if (!b || !/^\d{4}$/.test(d.akhirWa ?? '') || !b.wa.endsWith(d.akhirWa)) throw new Galat(404, 'Kode booking dan nomor WhatsApp tidak cocok.');
  return { kode: b.kode, nama: b.nama, kamar: b.kamar, status: b.status, tagihan: semua('SELECT ke,tempo,jumlah,dibayar FROM tagihan WHERE booking_id=? ORDER BY ke', b.id) };
}

/* ---------- Kamar & foto ---------- */
function fotoKamar(k) {
  const unggahan = semua('SELECT id,berkas FROM foto WHERE kamar=? ORDER BY urutan,id', k.no);
  if (unggahan.length) return unggahan.map((f, i) => ({ id: f.id, src: urlFoto(f.berkas), ket: `Kamar ${k.no}, foto ${i + 1}` }));
  const khusus = `/img/kamar/${k.no}.svg`;
  return [
    { src: adaIlustrasi(khusus) ? khusus : `/img/kamar-${k.tipe}.svg`, ket: `Ilustrasi kamar ${k.no}` },
    { src: '/img/mandi.svg', ket: k.tipe === 'standar' ? 'Ilustrasi kamar mandi luar' : 'Ilustrasi kamar mandi dalam' }
  ];
}
export function daftarKamar() {
  lepasKedaluwarsa();
  const terpakai = new Map(semua("SELECT kamar,status,masuk,durasi FROM booking WHERE status IN ('menunggu','aktif')").map(b => [b.kamar, b]));
  return cfg.kamar.map(k => {
    const b = terpakai.get(k.no);
    return {
      ...k, lantai: Number(k.no[0]), foto: fotoKamar(k),
      status: !b ? 'kosong' : b.status === 'aktif' ? 'terisi' : 'dipesan',
      sampai: b?.status === 'aktif' ? tambahBulan(b.masuk, b.durasi) : null
    };
  });
}
export function simpanFoto(no, buf) {
  if (!kamarCfg(no)) throw new Galat(400, 'Kamar tidak ditemukan.');
  const awal = String.fromCharCode(...buf.subarray(0, 12));
  const jenis = awal.startsWith('\xff\xd8\xff') ? 'jpg' : awal.startsWith('\x89PNG') ? 'png' : /^RIFF[^]{4}WEBP$/.test(awal) ? 'webp' : null;
  if (!jenis) throw new Galat(415, 'Foto harus berformat JPG, PNG, atau WebP.');
  const { n, u } = satu('SELECT COUNT(*) n, COALESCE(MAX(urutan),0) u FROM foto WHERE kamar=?', no);
  if (n >= 8) throw new Galat(409, 'Maksimal 8 foto per kamar.');
  const berkas = `${no}-${acak(6).map(n => n.toString(16).padStart(2, '0')).join('')}.${jenis}`;
  simpanBerkas(berkas, buf);
  jalan('INSERT INTO foto (kamar,berkas,urutan) VALUES (?,?,?)', no, berkas, u + 1);
}

/* ---------- Pengingat ---------- */
// Tahap yang berlaku hari ini = tahap terakhir yang sudah dilewati, misalnya sisa 2 hari -> tahap H-3.
function tahapSekarang(tempo) {
  const sisa = selisihHari(tempo, hariIni());
  const lewat = cfg.tahapPengingat.filter(t => sisa <= t);
  return lewat.length ? Math.min(...lewat) : null;
}
const SQL_TAGIHAN = `SELECT t.id,t.ke,t.tempo,t.jumlah,t.dibayar,b.kode,b.kamar,b.nama,b.wa,b.durasi
  FROM tagihan t JOIN booking b ON b.id=t.booking_id WHERE b.status IN ('aktif','selesai')`;
function daftarPengingat(tagihan) {
  const terkirim = new Map(semua('SELECT * FROM pengingat').map(p => [p.tagihan_id + ':' + p.tahap, p.dikirim]));
  const antrean = new Map(semua('SELECT tagihan_id,tahap,status,galat FROM wa WHERE tagihan_id IS NOT NULL AND tahap IS NOT NULL ORDER BY id').map(w => [w.tagihan_id + ':' + w.tahap, w]));
  return tagihan.filter(t => !t.dibayar).flatMap(t => {
    const tahap = tahapSekarang(t.tempo);
    if (tahap === null) return [];
    const kunci = t.id + ':' + tahap, w = antrean.get(kunci);
    return [{
      ...t, tahap, sisa: selisihHari(t.tempo, hariIni()), pesan: isi(cfg.pesan[tahap], { ...dataTagihan(t), sisa: Math.abs(selisihHari(t.tempo, hariIni())) }),
      dikirim: terkirim.get(kunci) ?? null, waStatus: w?.status ?? null, waGalat: w?.galat ?? null, contoh: nomorContoh(t.wa)
    }];
  });
}
const antrekanPengingat = p => antrekan({ nomor: p.wa, jenis: 'pengingat', pesan: p.pesan, tagihanId: p.id, tahap: p.tahap });
export function kerjaBerkala() {
  lepasKedaluwarsa();
  const { pengingatOtomatis, jamMulai, jamSelesai } = cfg.whatsapp, jam = jamWib();
  if (!otomatis || !pengingatOtomatis || jam < jamMulai || jam >= jamSelesai) return;
  for (const p of daftarPengingat(semua(SQL_TAGIHAN))) if (!p.dikirim && !p.waStatus && !p.contoh) antrekanPengingat(p);
}

/* ---------- Halaman depan ---------- */
export const infoKost = () => ({
  kost: cfg.kost, deposit: cfg.deposit, jamTahan: cfg.jamTahanBooking, tipe: cfg.tipe, tahap: cfg.tahapPengingat,
  pesan: cfg.pesan, kamar: daftarKamar(), hariIni: hariIni(), contoh: cfg.dataContoh, waOtomatis: otomatis
});

/* ---------- Halaman pemilik ---------- */
export function dataAdmin() {
  const kamar = daftarKamar();
  const tagihan = semua(SQL_TAGIHAN + ' ORDER BY t.tempo, b.kamar');
  return {
    hariIni: hariIni(), kamar, tipe: cfg.tipe, tagihan, pengingat: daftarPengingat(tagihan),
    booking: semua('SELECT * FROM booking ORDER BY id DESC').map(b => ({ ...b, selesai: tambahBulan(b.masuk, b.durasi) })),
    kontak: semua(`SELECT k.*, (SELECT isi FROM aktivitas a WHERE a.kontak_id=k.id ORDER BY a.id DESC LIMIT 1) terakhir FROM kontak k ORDER BY k.tindak_lanjut IS NULL, k.tindak_lanjut, k.id DESC`),
    wa: riwayatWa(), waOtomatis: otomatis, waSetelan: cfg.whatsapp, tahapKontak: TAHAP_KONTAK
  };
}

const ambilBooking = (id, ...status) => {
  const b = satu('SELECT * FROM booking WHERE id=?', id);
  if (!b || !status.includes(b.status)) throw new Galat(409, 'Status booking sudah berubah. Muat ulang halaman.');
  return b;
};
const ambil = (tabel, id) => satu(`SELECT * FROM ${tabel} WHERE id=?`, id) ?? (() => { throw new Galat(404, 'Data tidak ditemukan.'); })();
const teks = (s, maks) => {
  const t = String(s ?? '').trim();
  if (!t || t.length > maks) throw new Galat(400, `Tulisan harus 1 sampai ${maks} karakter.`);
  return t;
};

const AKSI = {
  setujui({ id }) {
    const b = ambilBooking(id, 'menunggu');
    jalan("UPDATE booking SET status='aktif' WHERE id=?", id);
    for (let ke = 1; ke <= b.durasi; ke++) terbitkanTagihan(b, ke);
    const kid = simpanKontak(b.wa, b.nama, 'penghuni', 'booking', `Booking ${b.kode} disetujui, kamar ${b.kamar}`);
    jalan("UPDATE kontak SET tahap='penghuni', tindak_lanjut=NULL WHERE id=?", kid);
    const t = satu('SELECT * FROM tagihan WHERE booking_id=? AND ke=1', id);
    kabari('disetujui', b.wa, { ...dataBooking(b), jumlah: rupiah(t.jumlah), tempo: tglPanjang(t.tempo) });
  },
  tolak({ id }) {
    const b = ambilBooking(id, 'menunggu');
    jalan("UPDATE booking SET status='ditolak' WHERE id=?", id);
    simpanKontak(b.wa, b.nama, 'prospek', 'booking', `Booking ${b.kode} ditolak`);
    kabari('ditolak', b.wa, dataBooking(b));
  },
  perpanjang({ id }) {
    const b = ambilBooking(id, 'aktif');
    jalan('UPDATE booking SET durasi=durasi+1 WHERE id=?', id);
    terbitkanTagihan(b, b.durasi + 1);
    simpanKontak(b.wa, b.nama, 'penghuni', 'booking', `Sewa ${b.kode} ditambah 1 bulan`);
  },
  keluar({ id }) { // tagihan yang belum jatuh tempo dihapus, tunggakan tetap tercatat
    const b = ambilBooking(id, 'aktif');
    jalan('DELETE FROM pengingat WHERE tagihan_id IN (SELECT id FROM tagihan WHERE booking_id=? AND dibayar IS NULL AND tempo>?)', id, hariIni());
    jalan("UPDATE wa SET status='batal', galat='Sewa selesai' WHERE status IN ('antre','manual') AND tagihan_id IN (SELECT id FROM tagihan WHERE booking_id=? AND dibayar IS NULL AND tempo>?)", id, hariIni());
    jalan('DELETE FROM tagihan WHERE booking_id=? AND dibayar IS NULL AND tempo>?', id, hariIni());
    jalan("UPDATE booking SET status='selesai' WHERE id=?", id);
    simpanKontak(b.wa, b.nama, 'alumni', 'booking', `Keluar dari kamar ${b.kamar}`);
  },
  kirimKode({ id }) { const b = ambilBooking(id, 'menunggu', 'aktif'); kabari('kirimKode', b.wa, dataBooking(b)); },
  lunas({ id }) {
    if (!jalan('UPDATE tagihan SET dibayar=? WHERE id=? AND dibayar IS NULL', hariIni(), id).changes) throw new Galat(409, 'Tagihan ini sudah lunas.');
    const t = satu('SELECT b.kode,b.kamar,b.nama,b.wa,t.jumlah,t.tempo FROM tagihan t JOIN booking b ON b.id=t.booking_id WHERE t.id=?', id);
    catat(satu('SELECT id FROM kontak WHERE wa=?', t.wa).id, 'sistem', `Bayar ${rupiah(t.jumlah)} untuk tempo ${tglPanjang(t.tempo)}`);
    kabari('lunas', t.wa, dataTagihan(t), { tagihanId: id });
  },
  batalLunas({ id }) {
    if (!jalan('UPDATE tagihan SET dibayar=NULL WHERE id=? AND dibayar IS NOT NULL', id).changes) throw new Galat(409, 'Tagihan ini belum lunas.');
    jalan("UPDATE wa SET status='batal', galat='Status lunas dibatalkan' WHERE tagihan_id=? AND jenis='lunas' AND status IN ('antre','manual')", id);
    const t = satu('SELECT b.wa,t.jumlah,t.tempo FROM tagihan t JOIN booking b ON b.id=t.booking_id WHERE t.id=?', id);
    catat(satu('SELECT id FROM kontak WHERE wa=?', t.wa).id, 'sistem', `Status lunas ${rupiah(t.jumlah)} untuk tempo ${tglPanjang(t.tempo)} dibatalkan`);
  },
  kirimPengingat({ id }) {
    const p = daftarPengingat(semua(SQL_TAGIHAN + ' AND t.id=?', id))[0];
    if (!p) throw new Galat(409, 'Tagihan ini belum perlu diingatkan.');
    if (['antre', 'mengirim'].includes(p.waStatus)) throw new Galat(409, 'Pengingat ini sedang dikirim.');
    antrekanPengingat(p);
  },
  pengingatManual({ id, tahap }) {
    if (!cfg.tahapPengingat.includes(tahap)) throw new Galat(400, 'Tahap tidak dikenal.');
    ambil('tagihan', id);
    jalan('INSERT OR REPLACE INTO pengingat VALUES (?,?,?)', id, tahap, Date.now());
  },
  waManual({ id }) { const p = ambil('wa', id); if (['manual', 'gagal'].includes(p.status)) catatTerkirim(p); },
  waUlang({ id }) {
    if (!otomatis) throw new Galat(409, 'Token Fonnte belum diisi.');
    if (!jalan("UPDATE wa SET status='antre', galat=NULL WHERE id=? AND status IN ('gagal','manual')", id).changes) throw new Galat(409, 'Pesan ini tidak bisa dikirim ulang.');
  },
  kontakBaru(d) {
    const wa = normalWa(d.wa), nama = normalNama(d.nama);
    if (satu('SELECT 1 FROM kontak WHERE wa=?', wa)) throw new Galat(409, 'Nomor ini sudah ada di CRM.');
    const id = simpanKontak(wa, nama, 'prospek', 'manual', 'Ditambahkan pemilik');
    if (String(d.catatan ?? '').trim()) catat(id, 'catatan', teks(d.catatan, 1000));
  },
  kontakUbah({ id, tahap, tindakLanjut }) {
    ambil('kontak', id);
    if (tahap !== undefined) {
      if (!TAHAP_KONTAK.includes(tahap)) throw new Galat(400, 'Tahap tidak dikenal.');
      jalan('UPDATE kontak SET tahap=? WHERE id=?', tahap, id);
      catat(id, 'sistem', `Pindah ke tahap ${tahap}`);
    }
    if (tindakLanjut !== undefined) {
      if (tindakLanjut && !tanggalSah(tindakLanjut)) throw new Galat(400, 'Tanggal belum benar.');
      jalan('UPDATE kontak SET tindak_lanjut=? WHERE id=?', tindakLanjut || null, id);
    }
  },
  kontakCatat({ id, isi: t }) { ambil('kontak', id); catat(id, 'catatan', teks(t, 1000)); },
  kontakPesan({ id, isi: t }) { antrekan({ nomor: ambil('kontak', id).wa, jenis: 'pesan', pesan: teks(t, 2000) }); },
  kontakHapus({ id }) {
    const k = ambil('kontak', id);
    if (satu('SELECT 1 FROM booking WHERE wa=?', k.wa)) throw new Galat(409, 'Kontak yang pernah booking tidak bisa dihapus.');
    jalan('DELETE FROM wa WHERE nomor=?', k.wa);
    jalan('DELETE FROM kontak WHERE id=?', id);
  },
  fotoUtama({ id }) { const f = ambil('foto', id); jalan('UPDATE foto SET urutan=(SELECT MIN(urutan)-1 FROM foto WHERE kamar=?) WHERE id=?', f.kamar, id); },
  fotoHapus({ id }) { const f = ambil('foto', id); jalan('DELETE FROM foto WHERE id=?', id); hapusBerkas(f.berkas); }
};
export function jalankanAksi(d) {
  if (!Object.hasOwn(AKSI, d.aksi)) throw new Galat(400, 'Aksi tidak dikenal.');
  if (d.aksi !== 'kontakBaru' && !Number.isInteger(d.id)) throw new Galat(400, 'Data tidak lengkap.');
  lepasKedaluwarsa();
  transaksi(() => AKSI[d.aksi](d));
}

/* ---------- Data awal ---------- */
export function siapkanData() {
  if (cfg.dataContoh && !satu('SELECT 1 FROM booking')) transaksi(() => {
    // [kamar, nama, selisih hari ke jatuh tempo berikutnya, bulan yang sudah lunas, durasi]
    const contoh = [['102', 'Lorem Pratama', 6, 3, 6], ['103', 'Ipsum Lestari', 0, 2, 6], ['201', 'Dolor Wijaya', -4, 4, 12],
      ['204', 'Amet Saputra', 3, 1, 3], ['301', 'Elit Ramadhani', 18, 5, 12], ['303', 'Tempor Hidayat', -9, 2, 6]];
    contoh.forEach(([kamar, nama, off, lunas, durasi], i) => {
      const b = simpanBooking({ kamar, nama, wa: '62000000000' + (i + 1), masuk: tambahBulan(tambahHari(hariIni(), off), -lunas), durasi, status: 'aktif' });
      for (let ke = 1; ke <= durasi; ke++) terbitkanTagihan(b, ke);
      jalan('UPDATE tagihan SET dibayar=tempo WHERE booking_id=? AND ke<=?', b.id, lunas);
    });
    simpanBooking({ kamar: '202', nama: 'Magna Kusuma', wa: '620000000009', masuk: tambahHari(hariIni(), 5), durasi: 3, status: 'menunggu' });
  });
  // Booking yang belum punya kontak (data lama atau data contoh) dimasukkan ke CRM.
  const TAHAP = { menunggu: 'booking', aktif: 'penghuni', selesai: 'alumni' };
  for (const b of semua('SELECT * FROM booking WHERE wa NOT IN (SELECT wa FROM kontak) ORDER BY id'))
    simpanKontak(b.wa, b.nama, TAHAP[b.status] ?? 'prospek', 'booking', `Booking ${b.kode} untuk kamar ${b.kamar}`);
  if (cfg.dataContoh && !satu("SELECT 1 FROM kontak WHERE wa LIKE '62000000001%'")) transaksi(() => {
    const a = simpanKontak('620000000011', 'Aliqua Santoso', 'survei', 'survei', 'Minta survei');
    jalan('UPDATE kontak SET tindak_lanjut=? WHERE id=?', hariIni(), a);
    catat(a, 'catatan', 'Lorem ipsum, mencari kamar Plus di lantai 2.');
    const b = simpanKontak('620000000012', 'Veniam Putri', 'prospek', 'manual', 'Ditambahkan pemilik');
    jalan('UPDATE kontak SET tindak_lanjut=? WHERE id=?', tambahHari(hariIni(), 2), b);
    simpanKontak('620000000013', 'Nostrud Akbar', 'alumni', 'manual', 'Ditambahkan pemilik');
  });
}
