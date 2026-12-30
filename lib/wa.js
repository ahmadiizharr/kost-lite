// Antrean pesan WhatsApp lewat Fonnte (https://docs.fonnte.com/api-send-message/).
// Status: antre -> mengirim -> terkirim | gagal | batal.
//         manual = token belum diisi, contoh = nomor data contoh (tidak pernah dikirim).
import { WA } from './lingkungan.js';
import { semua, satu, jalan } from './db.js';

export const otomatis = WA.token !== '';
export const nomorContoh = n => n.startsWith('620');

export function antrekan({ nomor, jenis, pesan, tagihanId = null, tahap = null }) {
  const status = nomorContoh(nomor) ? 'contoh' : otomatis ? 'antre' : 'manual';
  jalan('INSERT INTO wa (nomor,jenis,pesan,tagihan_id,tahap,status,dibuat) VALUES (?,?,?,?,?,?,?)', nomor, jenis, pesan, tagihanId, tahap, status, Date.now());
}
export function catatTerkirim(p, fonnteId = null) {
  jalan("UPDATE wa SET status='terkirim', galat=NULL, fonnte_id=?, dikirim=? WHERE id=?", fonnteId, Date.now(), p.id);
  if (p.tagihan_id !== null && p.tahap !== null) jalan('INSERT OR REPLACE INTO pengingat VALUES (?,?,?)', p.tagihan_id, p.tahap, Date.now());
}

const ALASAN = {
  'token invalid': 'Token Fonnte salah', 'insufficient quota': 'Kuota Fonnte habis',
  'target invalid': 'Nomor tujuan tidak valid', 'input invalid': 'Data pesan tidak valid'
};
async function kirimFonnte(nomor, pesan) {
  const body = new FormData();
  body.set('target', nomor);
  body.set('message', pesan);
  body.set('countryCode', '62');
  const r = await fetch(WA.url, { method: 'POST', headers: { Authorization: WA.token }, body, redirect: 'error', signal: AbortSignal.timeout(20_000) });
  const d = await r.json().catch(() => null);
  // Dokumentasi memakai "status" dan "Status" untuk balasan gagal, jadi hanya status:true yang dianggap berhasil.
  if (d?.status === true) return Array.isArray(d.id) ? String(d.id[0]) : null;
  const alasan = String(d?.reason ?? `balasan tidak dikenal (HTTP ${r.status})`);
  throw new Error(ALASAN[alasan] ?? 'Fonnte: ' + alasan.slice(0, 200));
}

let sibuk = false;
async function proses() {
  if (sibuk || !otomatis) return;
  const p = satu("SELECT * FROM wa WHERE status='antre' ORDER BY id LIMIT 1");
  if (!p) return;
  if (p.jenis === 'pengingat' && satu('SELECT 1 FROM tagihan WHERE id=? AND dibayar IS NOT NULL', p.tagihan_id)) {
    return void jalan("UPDATE wa SET status='batal', galat='Tagihan sudah lunas' WHERE id=?", p.id);
  }
  sibuk = true;
  jalan("UPDATE wa SET status='mengirim' WHERE id=?", p.id);
  try {
    catatTerkirim(p, await kirimFonnte(p.nomor, p.pesan));
  } catch (e) {
    // Tidak dicoba ulang otomatis: saat waktu habis, pesan bisa saja sudah masuk dan akan terkirim dua kali.
    const teks = e.name === 'TimeoutError' ? 'Fonnte tidak menjawab. Cek WhatsApp sebelum mengirim ulang.' : e instanceof TypeError ? 'Tidak tersambung ke Fonnte' : e.message;
    jalan("UPDATE wa SET status='gagal', galat=? WHERE id=?", teks, p.id);
  } finally { sibuk = false; }
}

export function mulaiAntrean() {
  jalan("UPDATE wa SET status='gagal', galat='Server berhenti saat mengirim. Cek WhatsApp sebelum mengirim ulang.' WHERE status='mengirim'");
  setInterval(() => proses().catch(console.error), WA.jeda);
}
export const riwayatWa = () => semua('SELECT * FROM wa ORDER BY id DESC LIMIT 200');
