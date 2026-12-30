const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const rp = n => 'Rp ' + n.toLocaleString('id-ID');
const tgl = s => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(s + 'T00:00:00Z'));
const jam = ms => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(ms);
let data, bukaKontak = null;
const saring = { booking: 'berjalan', tagihan: 'belum', crm: 'semua' };
const SARING = {
  booking: { berjalan: 'Menunggu dan aktif', lewat: 'Sudah berakhir', semua: 'Semua' },
  tagihan: { belum: 'Belum lunas', telat: 'Lewat jatuh tempo', lunas: 'Lunas', semua: 'Semua' }
};
const TAB = { hari: 'Hari ini', booking: 'Booking', crm: 'CRM', tagihan: 'Tagihan', kamar: 'Kamar', wa: 'WhatsApp' };
const IKON = {
  hari: 'M4 6l2 2 3-4M4 14l2 2 3-4M13 6h7M13 14h7M4 21h16', booking: 'M4 6h16v14H4zM4 11h16M8 3v5M16 3v5M9 15l2 2 4-4',
  crm: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-7 7-7s7 3 7 7M16 3.5a4 4 0 010 7M18 14.5c2.500 1 4 3.500 4 6.500', tagihan: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6',
  kamar: 'M6 21V3h12v18M3 21h18M14.500 12v1', wa: 'M4 20l1.500-4.500A8 8 0 1112 20a8 8 0 01-4-1z'
};
const TAHAP = { prospek: 'Prospek', survei: 'Survei', booking: 'Booking', penghuni: 'Penghuni', alumni: 'Alumni', batal: 'Batal' };
SARING.crm = { semua: 'Semua', ...TAHAP };
const WARNA_TAHAP = { prospek: '', survei: '', booking: '', penghuni: 'baik', alumni: 'netral', batal: 'netral' };
const JENIS_WA = { kodeBaru: 'Kode booking', pemilik: 'Info ke pemilik', disetujui: 'Booking disetujui', ditolak: 'Booking ditolak', kedaluwarsa: 'Booking kedaluwarsa', lunas: 'Bukti bayar', kirimKode: 'Kirim ulang kode', pengingat: 'Pengingat tagihan', survei: 'Jadwal survei', surveiPemilik: 'Info survei ke pemilik', pesan: 'Pesan pribadi' };
const STATUS_WA = { antre: ['Antre', ''], mengirim: ['Mengirim', ''], terkirim: ['Terkirim', 'baik'], gagal: ['Gagal', 'telat'], manual: ['Belum dikirim', ''], contoh: ['Data contoh', 'netral'], batal: ['Dibatalkan', 'netral'] };
const STATUS_BOOKING = { menunggu: ['Menunggu', ''], aktif: ['Aktif', 'baik'], ditolak: ['Ditolak', 'netral'], kedaluwarsa: ['Kedaluwarsa', 'netral'], selesai: ['Selesai', 'netral'] };

async function api(url, isi) {
  let r;
  try {
    r = await fetch(url, isi && (isi instanceof Blob ? { method: 'POST', headers: { 'Content-Type': isi.type }, body: isi } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(isi) }));
  } catch { throw new Error('Tidak tersambung ke server.'); }
  const d = await r.json();
  if (r.status === 401 && url !== '/api/admin/masuk') tampilMasuk();
  if (!r.ok) throw new Error(d.galat);
  return d;
}
function tampilMasuk() { for (const d of ['kontak', 'tambah', 'yakin']) $(d).close(); $('masuk').hidden = false; $('panel').hidden = true; $('password').focus(); }

const kosong = t => `<p class="kosong">${t}</p>`;
const sel = (label, isi) => `<td data-l="${label}">${isi}</td>`;
const tabel = (kepala, baris) => `<table><thead><tr>${kepala.map(k => `<th>${k}</th>`).join('')}</tr></thead><tbody>${baris.join('')}</tbody></table>`;
const cap = ([teks, kelas]) => `<span class="cap ${kelas}">${teks}</span>`;
const tombol = (teks, aksi, id, x = '', polos = true) => `<button class="tombol ${polos ? 'polos' : ''}" data-aksi="${aksi}" data-id="${id}" ${x}>${teks}</button>`;
const tanya = t => `data-tanya="${esc(t)}"`;
const linkWa = (nomor, pesan) => `https://wa.me/${encodeURIComponent(nomor)}?text=${encodeURIComponent(pesan)}`;
const bukaWa = (teks, nomor, pesan, aksi, id, x = '', polos = false) => `<a class="tombol ${polos ? 'polos' : ''}" target="_blank" rel="noopener" href="${esc(linkWa(nomor, pesan))}" data-aksi="${aksi}" data-id="${id}" ${x}>${teks}</a>`;
const sisaTeks = n => n > 0 ? `${n} hari lagi` : n === 0 ? 'Hari ini' : `Telat ${-n} hari`;
const tanyaLunas = t => data.waOtomatis ? tanya(`Tandai ${rp(t.jumlah)} dari ${t.nama} lunas? Bukti bayar akan dikirim ke WhatsApp penghuni.`) : '';
const tanyaTolak = b => tanya(`Tolak booking ${b.nama} untuk kamar ${b.kamar}?`);
const perluKirim = p => !p.dikirim && !['antre', 'mengirim'].includes(p.waStatus);

/* ---------- Pemberitahuan & konfirmasi ---------- */
let waktuToast;
function toast(teks, { gagal = false, urung } = {}) {
  const t = $('toast');
  clearTimeout(waktuToast);
  t.className = 'toast' + (gagal ? ' gagal' : '');
  t.innerHTML = `<span>${esc(teks)}</span>${urung ? '<button type="button">Urungkan</button>' : ''}`;
  if (urung) t.querySelector('button').addEventListener('click', urung);
  t.hidden = false;
  waktuToast = setTimeout(() => { t.hidden = true; }, gagal || urung ? 8000 : 4000);
}
const tampilGalat = err => toast(err.message, { gagal: true });
let jawab = () => {};
function yakin(teks, label = 'Lanjutkan') {
  jawab(false);
  $('yakinTeks').textContent = teks; $('yakinYa').textContent = label;
  $('yakin').showModal();
  return new Promise(r => { jawab = r; });
}
$('yakinYa').addEventListener('click', () => { jawab(true); $('yakin').close(); });
$('yakinTidak').addEventListener('click', () => $('yakin').close());
$('yakin').addEventListener('close', () => jawab(false));
const LABEL_YAKIN = { tolak: 'Tolak booking', keluar: 'Kosongkan kamar', lunas: 'Tandai lunas', fotoHapus: 'Hapus foto' };
const SUKSES = {
  setujui: 'Booking disetujui. Tagihannya sudah terbit.', tolak: 'Booking ditolak. Kamar dibuka lagi.', perpanjang: 'Sewa ditambah 1 bulan.', keluar: 'Kamar sudah dikosongkan.',
  kirimKode: 'Pesan kode booking dibuat.', lunas: 'Tagihan ditandai lunas.', batalLunas: 'Status lunas dibatalkan.', kirimPengingat: 'Pengingat masuk antrean kirim.',
  pengingatManual: 'WhatsApp dibuka. Pengingat dicatat sudah dikirim.', waManual: 'WhatsApp dibuka. Pesan dicatat sudah dikirim.', waUlang: 'Pesan masuk antrean lagi.', fotoUtama: 'Foto sampul diganti.', fotoHapus: 'Foto dihapus.'
};
async function lakukan(isi) {
  data = await api('/api/admin/aksi', isi);
  gambar();
  toast(SUKSES[isi.aksi] ?? 'Tersimpan.', isi.aksi === 'lunas' && !data.waOtomatis ? { urung: () => lakukan({ aksi: 'batalLunas', id: isi.id }).catch(tampilGalat) } : {});
}

/* ---------- Beranda ---------- */
const total = a => a.reduce((n, t) => n + t.jumlah, 0);
const juta = n => (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' jt';
const kontakWa = wa => data.kontak.find(k => k.wa === wa);
const bulanGeser = (s, n) => { const [y, m] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };
const namaBulan = (b, month = 'long') => new Intl.DateTimeFormat('id-ID', { month, timeZone: 'UTC' }).format(new Date(b + '-01T00:00:00Z'));
const uangBulan = b => total(data.tagihan.filter(t => t.dibayar?.startsWith(b)));
const tindakLanjut = () => data.kontak.filter(k => k.tindak_lanjut && k.tindak_lanjut <= data.hariIni);
const jumlahTugas = () => data.booking.filter(b => b.status === 'menunggu').length + data.pengingat.filter(perluKirim).length + tindakLanjut().length;

function gambarRingkas() {
  const n = jumlahTugas();
  $('tanggal').textContent = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(data.hariIni + 'T00:00:00Z'));
  $('judulHari').textContent = n ? `${n} hal perlu dikerjakan` : 'Semua beres hari ini';
  $('kabelWa').textContent = data.waOtomatis ? 'WhatsApp otomatis aktif' : 'WhatsApp masih manual';
  $('kabelWa').classList.toggle('nyala', data.waOtomatis);
  const belum = data.tagihan.filter(t => !t.dibayar), telat = belum.filter(t => t.tempo < data.hariIni);
  const batas = new Date(Date.parse(data.hariIni + 'T00:00:00Z') + 7 * 864e5).toISOString().slice(0, 10);
  const dekat = belum.filter(t => t.tempo >= data.hariIni && t.tempo <= batas);
  const ini = data.hariIni.slice(0, 7), lalu = bulanGeser(data.hariIni, -1);
  const terisi = data.kamar.filter(k => k.status === 'terisi').length;
  $('ringkas').innerHTML = [
    ['tagihan:telat', 'Lewat jatuh tempo', rp(total(telat)), telat.length ? `${telat.length} tagihan` : 'Tidak ada tunggakan', telat.length ? 'bahaya' : ''],
    ['tagihan:belum', 'Jatuh tempo 7 hari ini', rp(total(dekat)), `${dekat.length} tagihan`, ''],
    ['tagihan:lunas', `Uang masuk ${namaBulan(ini)}`, rp(uangBulan(ini)), `${namaBulan(lalu)} ${rp(uangBulan(lalu))}`, ''],
    ['kamar', 'Kamar terisi', `${terisi} dari ${data.kamar.length}`, `${data.kamar.filter(k => k.status === 'kosong').length} kamar kosong`, '']
  ].map(([ke, l, v, k, c]) => `<a class="${c}" href="#${ke.split(':')[0]}" data-lompat="${ke}"><span>${l}</span><b>${v}</b><small>${k}</small></a>`).join('');
}

const pesanTerbuka = new Set();
const baris = (no, judul, ket, tanda, aksi, bawah = '') => `<li class="tugas"><span class="nomor">${no}</span><div class="isiTugas"><p class="namaTugas">${judul}${tanda}</p><p class="redup">${ket}</p>${bawah}</div><div class="aksi">${aksi}</div></li>`;
const grup = (judul, isi, ket = '') => isi.length ? `<h3>${judul} <span>${isi.length}</span></h3>${ket}<ul>${isi.join('')}</ul>` : '';
function barisTagihan(p) {
  const jalan = ['antre', 'mengirim'].includes(p.waStatus);
  const kirim = jalan ? cap(STATUS_WA[p.waStatus])
    : data.waOtomatis && !p.contoh ? tombol(p.dikirim ? 'Kirim ulang' : 'Ingatkan', 'kirimPengingat', p.id, '', !!p.dikirim)
      : bukaWa(p.dikirim ? 'Kirim ulang' : 'Ingatkan', p.wa, p.pesan, 'pengingatManual', p.id, `data-tahap="${p.tahap}"`, !!p.dikirim);
  return baris(esc(p.kamar), esc(p.nama), `${rp(p.jumlah)}, jatuh tempo ${tgl(p.tempo)}`, cap([sisaTeks(p.sisa), p.sisa < 0 ? 'telat' : p.sisa ? 'netral' : '']),
    kirim + tombol('Lunas', 'lunas', p.id, tanyaLunas(p)),
    `${p.dikirim ? `<p class="redup">Diingatkan ${jam(p.dikirim)}</p>` : p.waStatus === 'gagal' ? `<p class="telat">${esc(p.waGalat)}</p>` : ''}<details data-pesan="${p.id}" ${pesanTerbuka.has(p.id) ? 'open' : ''}><summary>Lihat pesan</summary><p class="kutip">${esc(p.pesan)}</p></details>`);
}
function gambarHariIni() {
  const urut = [...data.pengingat].sort((a, b) => a.sisa - b.sisa);
  const booking = data.booking.filter(b => b.status === 'menunggu').map(b => {
    const sisa = Math.max(0, Math.ceil((b.dibuat + jamTahan * 36e5 - Date.now()) / 36e5));
    return baris(esc(b.kamar), esc(b.nama), `Masuk ${tgl(b.masuk)}, ${b.durasi} bulan, ${rp(b.harga)}/bulan`, cap([`Sisa ${sisa} jam`, sisa <= 6 ? 'telat' : '']),
      tombol('Setujui', 'setujui', b.id, '', false) + tombol('Tolak', 'tolak', b.id, tanyaTolak(b)), `<p class="redup">${esc(b.kode)}</p>`);
  });
  const kontak = tindakLanjut().map(k => baris(esc(k.nama.split(' ').map(x => x[0]).slice(0, 2).join('')), esc(k.nama), `${TAHAP[k.tahap]}. ${esc(k.terakhir ?? '')}`,
    cap(k.tindak_lanjut < data.hariIni ? [`Sejak ${tgl(k.tindak_lanjut)}`, 'telat'] : ['Hari ini', '']), `<button class="tombol polos" data-kontak="${k.id}">Buka</button>`));
  const sudah = urut.filter(p => !perluKirim(p)).map(barisTagihan);
  $('tugas').innerHTML = (grup('Booking menunggu persetujuan', booking) + grup('Tagihan yang perlu diingatkan', urut.filter(perluKirim).map(barisTagihan),
    data.waOtomatis && data.waSetelan.pengingatOtomatis ? `<p class="redup">Terkirim sendiri antara jam ${data.waSetelan.jamMulai}.00 dan ${data.waSetelan.jamSelesai}.00 WIB.</p>` : '')
    + grup('Kontak yang perlu dihubungi', kontak) || kosong('Tidak ada booking, tagihan, atau kontak yang menunggu.'))
    + (sudah.length ? `<details class="sudah" data-pesan="sudah" ${pesanTerbuka.has('sudah') ? 'open' : ''}><summary>Sudah diingatkan, belum lunas (${sudah.length})</summary><ul>${sudah.join('')}</ul></details>` : '');

  const hitung = s => data.kamar.filter(k => k.status === s).length;
  $('ketDenah').textContent = `${hitung('terisi')} terisi, ${hitung('dipesan')} dipesan, ${hitung('kosong')} kosong`;
  const lantai = [...new Set(data.kamar.map(k => k.lantai))].sort((a, b) => b - a);
  $('denah').innerHTML = lantai.map(l => `<div>${data.kamar.filter(k => k.lantai === l).map(k => {
    const b = data.booking.find(x => x.kamar === k.no && ['aktif', 'menunggu'].includes(x.status)), id = b && kontakWa(b.wa)?.id;
    const nunggak = b && data.tagihan.some(t => t.kode === b.kode && !t.dibayar && t.tempo < data.hariIni);
    const ket = nunggak ? 'Telat' : { terisi: 'Terisi', dipesan: 'Dipesan', kosong: 'Kosong' }[k.status];
    return `<button class="${nunggak ? 'nunggak' : k.status}" ${id ? `data-kontak="${id}"` : 'data-lompat="kamar"'} title="${esc(b ? b.nama : 'Belum ada penghuni')}"><b>${esc(k.no)}</b>${ket}</button>`;
  }).join('')}</div>`).join('');

  const bulan = [-5, -4, -3, -2, -1, 0].map(n => bulanGeser(data.hariIni, n)), nilai = bulan.map(uangBulan), maks = Math.max(...nilai, 1);
  $('batang').innerHTML = bulan.map((b, i) => `<li tabindex="0" aria-label="${namaBulan(b)} ${b.slice(0, 4)}: ${rp(nilai[i])}"><div class="ruangBatang"><i style="height:${nilai[i] / maks * 100}%"><em>${juta(nilai[i])}</em></i></div><span>${namaBulan(b, 'short')}</span></li>`).join('');
}
function gambarBooking() {
  const q = $('cariBooking').value.trim().toLowerCase();
  const berjalan = b => ['menunggu', 'aktif'].includes(b.status);
  const daftar = data.booking.filter(b => (saring.booking === 'semua' || (saring.booking === 'berjalan') === berjalan(b)) && (!q || `${b.kode} ${b.nama} ${b.kamar} ${b.wa}`.toLowerCase().includes(q)));
  $('booking').innerHTML = daftar.length ? tabel(['Kode', 'Kamar', 'Pemesan', 'Masuk', 'Sampai', 'Status', 'Aksi'], daftar.map(b => {
    const k = data.kontak.find(x => x.wa === b.wa);
    return `<tr>${sel('Kode', `<b>${esc(b.kode)}</b>`)}${sel('Kamar', esc(b.kamar))}${sel('Pemesan', k ? `<button class="tautan" data-kontak="${k.id}">${esc(b.nama)}</button>` : esc(b.nama))}${sel('Masuk', tgl(b.masuk))}
      ${sel('Sampai', b.status === 'aktif' && b.selesai < data.hariIni ? `<span class="telat">${tgl(b.selesai)}</span>` : tgl(b.selesai))}${sel('Status', cap(STATUS_BOOKING[b.status]))}
      ${sel('Aksi', `<span class="aksi">${b.status === 'menunggu' ? tombol('Setujui', 'setujui', b.id, '', false) + tombol('Tolak', 'tolak', b.id, tanyaTolak(b)) : ''}${b.status === 'aktif' ? tombol('Tambah 1 bulan', 'perpanjang', b.id) + tombol('Kosongkan', 'keluar', b.id, tanya(`Kosongkan kamar ${b.kamar}? Tagihan ${b.nama} yang belum jatuh tempo akan dihapus.`)) : ''}${berjalan(b) ? tombol('Kirim kode', 'kirimKode', b.id, 'data-ke="wa"') : ''}</span>`)}</tr>`;
  })) : kosong('Tidak ada booking yang cocok.');
}
function gambarCrm() {
  const q = $('cariKontak').value.trim().toLowerCase();
  const daftar = data.kontak.filter(k => (saring.crm === 'semua' || k.tahap === saring.crm) && (!q || `${k.nama} ${k.wa}`.toLowerCase().includes(q)));
  $('daftarKontak').innerHTML = daftar.length ? tabel(['Nama', 'Tahap', 'Hubungi lagi', 'Aktivitas terakhir', 'Aksi'], daftar.map(k => `<tr>
    ${sel('Nama', `<span><b>${esc(k.nama)}</b><br><span class="redup">+${esc(k.wa)}</span></span>`)}${sel('Tahap', cap([TAHAP[k.tahap], WARNA_TAHAP[k.tahap]]))}
    ${sel('Hubungi lagi', !k.tindak_lanjut ? '<span class="redup">Tidak ada</span>' : k.tindak_lanjut < data.hariIni ? `<span class="telat">${tgl(k.tindak_lanjut)}</span>` : k.tindak_lanjut === data.hariIni ? '<b>Hari ini</b>' : tgl(k.tindak_lanjut))}
    ${sel('Aktivitas terakhir', `<span class="redup">${esc(k.terakhir ?? '')}</span>`)}${sel('Aksi', `<button class="tombol polos" data-kontak="${k.id}" aria-label="Buka ${esc(k.nama)}">Buka</button>`)}</tr>`))
    : kosong(q ? 'Tidak ada kontak yang cocok.' : 'Belum ada kontak di tahap ini.');
}
function gambarTagihan() {
  const daftar = data.tagihan.filter(t => saring.tagihan === 'semua' || (saring.tagihan === 'lunas' ? t.dibayar : !t.dibayar && (saring.tagihan === 'belum' || t.tempo < data.hariIni)));
  $('tagihan').innerHTML = daftar.length ? tabel(['Jatuh tempo', 'Kamar', 'Penghuni', 'Bulan ke', 'Jumlah', 'Status', 'Aksi'], daftar.map(t => `<tr>
    ${sel('Jatuh tempo', tgl(t.tempo))}${sel('Kamar', esc(t.kamar))}${sel('Penghuni', esc(t.nama))}${sel('Bulan ke', `${t.ke} dari ${t.durasi}`)}${sel('Jumlah', rp(t.jumlah))}
    ${sel('Status', t.dibayar ? `<span class="lunas">Lunas ${tgl(t.dibayar)}</span>` : t.tempo < data.hariIni ? '<span class="telat">Lewat jatuh tempo</span>' : 'Belum dibayar')}
    ${sel('Aksi', t.dibayar ? tombol('Batalkan lunas', 'batalLunas', t.id) : tombol('Tandai lunas', 'lunas', t.id, tanyaLunas(t)))}</tr>`)) : kosong('Tidak ada tagihan di sini.');
}
function gambarKamar() {
  $('kamar').innerHTML = data.kamar.map(k => `<article class="barisKamar"><div><h3>Kamar ${esc(k.no)}</h3><p class="redup">${esc(data.tipe[k.tipe].nama)}, ${rp(data.tipe[k.tipe].harga)}</p>
    ${k.status === 'kosong' ? cap(['Kosong', 'baik']) : k.status === 'dipesan' ? cap(['Dipesan', '']) : cap([`Terisi sampai ${tgl(k.sampai)}`, 'netral'])}</div>
    <div class="fotoBaris">${k.foto.map((f, i) => `<figure><img src="${esc(f.src)}" alt="${esc(f.ket)}" loading="lazy">${f.id ? `${i ? `<button class="tautan" data-aksi="fotoUtama" data-id="${f.id}">Jadikan sampul</button>` : ''}<button class="tautan" data-aksi="fotoHapus" data-id="${f.id}" ${tanya(`Hapus foto ini dari kamar ${k.no}? Foto tidak bisa dikembalikan.`)}>Hapus</button>` : '<span class="redup">Ilustrasi</span>'}</figure>`).join('')}
    <button class="unggah" data-unggah="${esc(k.no)}">Unggah foto</button></div></article>`).join('');
}
function gambarWa() {
  $('statusWa').innerHTML = data.waOtomatis
    ? `<div class="statusWa"><p><b>Kirim otomatis lewat Fonnte aktif.</b></p><p>Status Terkirim berarti Fonnte sudah menerima pesannya. Status sampai atau dibaca ada di dashboard Fonnte.</p></div>`
    : `<div class="statusWa"><p><b>Kirim otomatis belum aktif.</b></p><p>Isi <code>FONNTE_TOKEN</code> di file <code>.env</code> dengan token device dari dashboard Fonnte, lalu jalankan ulang server.</p></div>`;
  $('wa').innerHTML = data.wa.map(w => `<article class="butir"><div><h3>${JENIS_WA[w.jenis] ?? esc(w.jenis)}</h3><span class="redup">+${esc(w.nomor)}, ${jam(w.dikirim ?? w.dibuat)}</span></div>${cap(STATUS_WA[w.status])}
    <p class="kutip">${esc(w.pesan)}</p>${w.galat ? `<p class="${w.status === 'gagal' ? 'telat' : 'redup'}">${esc(w.galat)}</p>` : ''}
    ${['manual', 'gagal'].includes(w.status) ? `<div class="aksi">${data.waOtomatis ? tombol('Kirim ulang', 'waUlang', w.id, '', false) : ''}${bukaWa('Buka WhatsApp', w.nomor, w.pesan, 'waManual', w.id, '', data.waOtomatis)}</div>` : ''}</article>`).join('') || kosong('Belum ada pesan.');
}
function gambarSaring() {
  document.querySelectorAll('[data-saring]').forEach(el => {
    const s = el.dataset.saring;
    el.innerHTML = Object.entries(SARING[s]).map(([k, l]) => `<button data-pilih="${k}" aria-pressed="${saring[s] === k}">${l}${s === 'crm' ? ` <span>${k === 'semua' ? data.kontak.length : data.kontak.filter(x => x.tahap === k).length}</span>` : ''}</button>`).join('');
  });
}
function gambarTab() {
  const aktif = TAB[location.hash.slice(1)] ? location.hash.slice(1) : 'hari';
  const lencana = { hari: jumlahTugas(), wa: data.wa.filter(w => ['manual', 'gagal'].includes(w.status)).length };
  $('tab').innerHTML = Object.entries(TAB).map(([k, l]) => `<a href="#${k}" ${k === aktif ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${IKON[k]}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${l}</span>${lencana[k] ? `<b>${lencana[k]}</b>` : ''}</a>`).join('');
  document.querySelectorAll('[data-tab]').forEach(s => { s.hidden = s.dataset.tab !== aktif; });
}
function gambar() { gambarRingkas(); gambarTab(); gambarSaring(); gambarHariIni(); gambarBooking(); gambarCrm(); gambarTagihan(); gambarKamar(); gambarWa(); }

/* ---------- Detail kontak ---------- */
async function lihatKontak(id) {
  const k = await api('/api/admin/kontak?id=' + id);
  bukaKontak = id;
  const NAMA = { catatan: 'Catatan', sistem: 'Otomatis', wa: 'WhatsApp' };
  $('kontakIsi').innerHTML = `<div class="kepalaKontak"><div><h3 id="kontakNama">${esc(k.nama)}</h3><p class="redup">+${esc(k.wa)}, dari ${esc(k.sumber)}</p></div>
      <button class="ikon" data-tutup aria-label="Tutup"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg></button></div>
    <div class="angka"><div><b>${rp(k.dibayar)}</b>sudah dibayar</div><div><b>${rp(k.tunggakan)}</b>tunggakan</div><div><b>${k.booking.length}</b>booking</div></div>
    <p class="galat" id="galatKontak" role="alert"></p>
    <div class="atur"><div><label for="kTahap">Tahap</label><select id="kTahap">${data.tahapKontak.map(t => `<option value="${t}" ${t === k.tahap ? 'selected' : ''}>${TAHAP[t]}</option>`).join('')}</select></div>
      <div><label for="kTindak">Hubungi lagi tanggal</label><input id="kTindak" type="date" value="${esc(k.tindak_lanjut ?? '')}"></div></div>
    <label for="kIsi">Tulis catatan atau pesan</label><textarea id="kIsi" maxlength="1000"></textarea>
    <div class="aksi" style="margin-top:10px"><button class="tombol" data-kirim="kontakCatat">Simpan catatan</button>
      ${data.waOtomatis ? '<button class="tombol polos" data-kirim="kontakPesan">Kirim WhatsApp</button>' : `<button class="tombol polos" data-manual="${esc(k.wa)}">Buka WhatsApp</button>`}
      ${k.booking.length ? '' : '<button class="tautan" data-kirim="kontakHapus">Hapus kontak</button>'}</div>
    ${k.booking.length ? `<h4>Booking</h4><ul class="jejak">${k.booking.map(b => `<li><b>${esc(b.kode)}</b>, kamar ${esc(b.kamar)}, ${tgl(b.masuk)}, ${b.durasi} bulan ${cap(STATUS_BOOKING[b.status])}</li>`).join('')}</ul>` : ''}
    <h4>Riwayat</h4><ul class="jejak">${k.riwayat.map(r => `<li><small>${NAMA[r.jenis]}${r.status ? `, ${STATUS_WA[r.status][0].toLowerCase()}` : ''}, ${jam(r.dibuat)}</small>${esc(r.isi)}</li>`).join('')}</ul>`;
  if (!$('kontak').open) $('kontak').showModal();
}
async function aksiKontak(isi) {
  $('galatKontak').textContent = '';
  try {
    data = await api('/api/admin/aksi', { id: bukaKontak, ...isi });
    gambar();
    if (isi.aksi === 'kontakHapus') $('kontak').close(); else await lihatKontak(bukaKontak);
  } catch (err) { $('galatKontak').textContent = err.message; }
}
$('kontak').addEventListener('click', async e => {
  if (e.target === $('kontak') || e.target.closest('[data-tutup]')) return $('kontak').close();
  const b = e.target.closest('[data-kirim]'), m = e.target.closest('[data-manual]');
  if (m) window.open(linkWa(m.dataset.manual, $('kIsi').value), '_blank', 'noopener');
  if (b && (b.dataset.kirim !== 'kontakHapus' || await yakin('Hapus kontak ini beserta catatannya? Tidak bisa dikembalikan.', 'Hapus kontak'))) aksiKontak({ aksi: b.dataset.kirim, isi: $('kIsi').value });
});
$('kontak').addEventListener('change', e => {
  if (e.target.id === 'kTahap') aksiKontak({ aksi: 'kontakUbah', tahap: e.target.value });
  if (e.target.id === 'kTindak') aksiKontak({ aksi: 'kontakUbah', tindakLanjut: e.target.value });
});

/* ---------- Unggah foto ---------- */
// Foto diperkecil di browser. Data lokasi (EXIF) dari HP ikut terbuang.
async function perkecil(file) {
  let g;
  try { g = await createImageBitmap(file); } catch { throw new Error(`${file.name} tidak bisa dibaca sebagai foto.`); }
  const s = Math.min(1, 1600 / Math.max(g.width, g.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(g.width * s), height: Math.round(g.height * s) });
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(g, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
}
let kamarUnggah;
$('berkas').addEventListener('change', async e => {
  const files = [...e.target.files];
  e.target.value = '';
  try {
    for (const f of files) data = await api('/api/admin/foto?kamar=' + encodeURIComponent(kamarUnggah), await perkecil(f));
    toast(files.length > 1 ? `${files.length} foto diunggah.` : 'Foto diunggah.');
  } catch (err) { tampilGalat(err); }
  gambar();
});

/* ---------- Kejadian ---------- */
$('panel').addEventListener('click', async e => {
  const l = e.target.closest('[data-lompat]');
  if (l) {
    const [ke, pilih] = l.dataset.lompat.split(':');
    e.preventDefault();
    if (pilih) { saring[ke] = pilih; gambarSaring(); gambarTagihan(); }
    location.hash = ke; return;
  }
  const s = e.target.closest('[data-pilih]');
  if (s) { saring[s.parentElement.dataset.saring] = s.dataset.pilih; gambarSaring(); gambarBooking(); gambarCrm(); return gambarTagihan(); }
  const k = e.target.closest('[data-kontak]');
  if (k) return lihatKontak(Number(k.dataset.kontak)).catch(tampilGalat);
  const u = e.target.closest('[data-unggah]');
  if (u) { kamarUnggah = u.dataset.unggah; return $('berkas').click(); }
  const b = e.target.closest('[data-aksi]');
  if (!b || (b.dataset.tanya && !await yakin(b.dataset.tanya, LABEL_YAKIN[b.dataset.aksi]))) return;
  if (b.tagName === 'BUTTON') b.disabled = true;
  try {
    await lakukan({ aksi: b.dataset.aksi, id: Number(b.dataset.id), tahap: Number(b.dataset.tahap) });
    if (b.dataset.ke) location.hash = b.dataset.ke;
  } catch (err) { b.disabled = false; tampilGalat(err); }
});
// Pesan yang sedang dibuka tetap terbuka saat data disegarkan.
$('tugas').addEventListener('toggle', e => {
  const id = e.target.dataset.pesan === 'sudah' ? 'sudah' : Number(e.target.dataset.pesan);
  if (e.target.open) pesanTerbuka.add(id); else pesanTerbuka.delete(id);
}, true);
$('bukaTambah').addEventListener('click', () => { $('formKontak').reset(); $('galatTambah').textContent = ''; $('tambah').showModal(); $('kNama').focus(); });
for (const id of ['tutupTambah', 'batalTambah']) $(id).addEventListener('click', () => $('tambah').close());
$('formKontak').addEventListener('submit', async e => {
  e.preventDefault(); $('galatTambah').textContent = '';
  try {
    data = await api('/api/admin/aksi', { aksi: 'kontakBaru', nama: $('kNama').value, wa: $('kWa').value, catatan: $('kCatatan').value });
    saring.crm = 'semua'; $('cariKontak').value = '';
    $('tambah').close(); gambar(); toast('Prospek ditambahkan.');
  } catch (err) { $('galatTambah').textContent = err.message; }
});
$('cariBooking').addEventListener('input', gambarBooking);
$('cariKontak').addEventListener('input', gambarCrm);
addEventListener('hashchange', () => { if (data) { gambarTab(); scrollTo(0, 0); } });

let jamTahan = 24, cap0 = '';
async function buka() {
  const baru = await api('/api/admin/data'), sidik = JSON.stringify(baru);
  const tampil = !$('panel').hidden;
  if (!tampil) jamTahan = (await api('/api/kost')).jamTahan;
  data = baru;
  $('masuk').hidden = true; $('panel').hidden = false;
  if (!tampil || sidik !== cap0) gambar(); // tidak digambar ulang kalau tidak ada yang berubah
  cap0 = sidik;
}
$('formMasuk').addEventListener('submit', async e => {
  e.preventDefault(); $('galatMasuk').textContent = '';
  try { await api('/api/admin/masuk', { password: $('password').value }); $('password').value = ''; await buka(); }
  catch (err) { $('galatMasuk').textContent = err.message; }
});
$('keluar').addEventListener('click', async () => { await api('/api/admin/keluar', {}).catch(() => {}); tampilMasuk(); });
const segarkan = () => { if (!document.hidden && !$('panel').hidden) buka().catch(() => {}); };
document.addEventListener('visibilitychange', segarkan);
setInterval(segarkan, 20_000); // status antrean WhatsApp dan booking baru

buka().catch(err => { if ($('masuk').hidden) { tampilMasuk(); $('galatMasuk').textContent = err.message; } });
