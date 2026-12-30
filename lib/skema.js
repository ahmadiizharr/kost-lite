// Dipakai server dan versi demo.
export const SKEMA = `
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS booking (
    id INTEGER PRIMARY KEY, kode TEXT UNIQUE NOT NULL, kamar TEXT NOT NULL,
    nama TEXT NOT NULL, wa TEXT NOT NULL, masuk TEXT NOT NULL, durasi INTEGER NOT NULL,
    harga INTEGER NOT NULL, status TEXT NOT NULL, dibuat INTEGER NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS satu_penghuni ON booking(kamar) WHERE status IN ('menunggu','aktif');
  CREATE TABLE IF NOT EXISTS tagihan (
    id INTEGER PRIMARY KEY, booking_id INTEGER NOT NULL REFERENCES booking(id),
    ke INTEGER NOT NULL, tempo TEXT NOT NULL, jumlah INTEGER NOT NULL, dibayar TEXT,
    UNIQUE(booking_id, ke)
  );
  CREATE TABLE IF NOT EXISTS pengingat (
    tagihan_id INTEGER NOT NULL REFERENCES tagihan(id), tahap INTEGER NOT NULL, dikirim INTEGER NOT NULL,
    PRIMARY KEY (tagihan_id, tahap)
  );
  CREATE TABLE IF NOT EXISTS kontak (
    id INTEGER PRIMARY KEY, wa TEXT UNIQUE NOT NULL, nama TEXT NOT NULL, tahap TEXT NOT NULL,
    sumber TEXT NOT NULL, tindak_lanjut TEXT, dibuat INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS aktivitas (
    id INTEGER PRIMARY KEY, kontak_id INTEGER NOT NULL REFERENCES kontak(id) ON DELETE CASCADE,
    jenis TEXT NOT NULL, isi TEXT NOT NULL, dibuat INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS wa (
    id INTEGER PRIMARY KEY, nomor TEXT NOT NULL, jenis TEXT NOT NULL, pesan TEXT NOT NULL,
    tagihan_id INTEGER, tahap INTEGER, status TEXT NOT NULL, galat TEXT, fonnte_id TEXT,
    dibuat INTEGER NOT NULL, dikirim INTEGER
  );
  CREATE INDEX IF NOT EXISTS wa_status ON wa(status);
  CREATE INDEX IF NOT EXISTS wa_nomor ON wa(nomor);
  CREATE TABLE IF NOT EXISTS foto (
    id INTEGER PRIMARY KEY, kamar TEXT NOT NULL, berkas TEXT NOT NULL, urutan INTEGER NOT NULL
  );
`;
