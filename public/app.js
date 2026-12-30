const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const rp = n => 'Rp ' + n.toLocaleString('id-ID');
const tgl = s => new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(s + 'T00:00:00Z'));
const geser = (s, hari) => new Date(Date.parse(s + 'T00:00:00Z') + hari * 864e5).toISOString().slice(0, 10);
async function api(url, isi) {
  let r;
  try {
    r = await fetch(url, isi && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(isi) });
  } catch { throw new Error('Tidak tersambung ke server. Cek koneksi lalu coba lagi.'); }
  const d = await r.json();
  if (!r.ok) throw new Error(d.galat);
  return d;
}

let data, terpilih, tahap = 3, saringTipe = '';
const kamarNo = no => data.kamar.find(k => k.no === no);
const STATUS = { kosong: 'Kosong', terisi: 'Terisi', dipesan: 'Dipesan' };

/* ---------- Gambar gedung ---------- */
const KOLOM = [40, 163, 354, 477], LANTAI = { 3: 118, 2: 244, 1: 370 };
function gambarKamar(k) {
  const x = KOLOM[(Number(k.no.slice(1)) - 1) % 4], y = LANTAI[k.lantai], w = 123, h = 120;
  let isi;
  if (k.status === 'kosong') {
    const dinding = { standar: '#fff6da', plus: '#e3f1f3', studio: '#fbdfd5' }[k.tipe];
    isi = `<rect width="${w}" height="${h}" fill="${dinding}"/><rect y="100" width="${w}" height="20" fill="#d9a873"/>
      <rect x="70" y="14" width="40" height="36" fill="#8fcbe6" stroke="#fff" stroke-width="4"/><path d="M90 14v36" stroke="#fff" stroke-width="3"/>
      <path d="M66 52h40l-26 48h-46z" fill="#fff" opacity=".55"/>
      <rect x="44" y="70" width="6" height="36" rx="2" fill="#a8713f"/><rect x="48" y="86" width="64" height="12" fill="#a8713f"/><path d="M108 96h6v12h-6zM48 96h6v12h-6z" fill="#7f522c"/>
      <rect x="49" y="78" width="64" height="11" rx="4" fill="#fff"/><path d="M70 76h38q6 0 6 6v12H70z" fill="#c43419"/><rect x="51" y="72" width="17" height="9" rx="4" fill="#fff"/>`;
  } else if (k.status === 'terisi') {
    isi = `<rect width="${w}" height="${h}" fill="#3b7f98"/>${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${i * 20.5} 8h9q-3 56 0 112h-9z" fill="#2f6b82"/>`).join('')}<rect width="${w}" height="8" fill="#2a211b"/>`;
  } else {
    isi = `<rect width="${w}" height="${h}" fill="#f3e6c8"/><rect y="100" width="${w}" height="20" fill="#d9a873"/><rect x="68" y="58" width="42" height="50" fill="#a8713f"/><rect x="72" y="62" width="34" height="46" fill="#c08a55"/><circle cx="100" cy="86" r="3" fill="#2a211b"/>`;
  }
  const gelap = k.status === 'terisi';
  return `<g class="ruang" data-no="${esc(k.no)}" transform="translate(${x} ${y})" role="button" tabindex="0" aria-pressed="false" aria-label="Kamar ${esc(k.no)}, ${esc(data.tipe[k.tipe].nama)}, ${STATUS[k.status].toLowerCase()}">
    ${isi}<text x="9" y="${gelap ? 34 : 30}" font-size="25" fill="${gelap ? '#fff' : '#2a211b'}">${esc(k.no)}</text>
    <text x="9" y="${gelap ? 56 : 51}" font-size="17" fill="${gelap ? '#fff' : k.status === 'kosong' ? '#a42a13' : '#5c4a1c'}">${STATUS[k.status]}</text>
    <rect class="bingkai" x="3" y="3" width="${w - 6}" height="${h - 6}"/></g>`;
}
function gambarGedung() {
  const genteng = [0, 1, 2, 3].map(b => {
    const y = 30 + b * 20, kiri = 92 - b * 24, n = Math.round((640 - 2 * kiri) / 24), l = (640 - 2 * kiri) / n;
    return `<g fill="${b % 2 ? '#c43419' : '#d8492d'}"><path d="M${kiri} ${y}H${640 - kiri}l24 20H${kiri - 24}z"/>${Array.from({ length: n }, (_, i) => `<path d="M${kiri - 10 + i * (l + 20 / n)} ${y + 18}a${l / 2} 9 0 0 0 ${l + 20 / n} 0z"/>`).join('')}</g>`;
  }).join('');
  const tangga = [118, 244, 370].map((y, i) => `<rect x="292" y="${y}" width="56" height="120" fill="${i % 2 ? '#fbf4e8' : '#f6ecdc'}"/>` +
    (i < 2 ? `<path d="M${i % 2 ? 292 : 348} ${y + 120}${Array.from({ length: 7 }, () => `v-17h${i % 2 ? 8 : -8}`).join('')}V${y + 120}z" fill="#e0ac2b"/>`
      : `<rect x="298" y="${y + 28}" width="44" height="92" rx="3" fill="#2f6b3a"/><rect x="304" y="${y + 36}" width="32" height="34" fill="#8fcbe6"/><circle cx="334" cy="${y + 82}" r="3" fill="#ffd35c"/>`)).join('');
  $('gedung').innerHTML = `
    <g fill="#e9b93c"><path d="M-900 540V400h90v-60h120v80h70V300h110v90h90v-50h130v70h100V540zM640 540V390h90v-70h130v60h90v-90h140v110h200v140z"/></g>
    <g><rect x="-74" y="380" width="14" height="160" fill="#7f522c"/><circle cx="-68" cy="330" r="66" fill="#4f8a52"/><circle cx="-104" cy="368" r="44" fill="#4f8a52"/><circle cx="-34" cy="372" r="38" fill="#3f7544"/><circle cx="-84" cy="312" r="36" fill="#6fa56a"/></g>
    <rect x="28" y="106" width="584" height="394" fill="#fff"/><path d="M600 106h12v394h-12z" fill="#eadfce"/>
    <path d="M34 110h572v9H34z" fill="#00000018"/>${tangga}
    <rect x="14" y="496" width="612" height="24" fill="#eadfce"/><rect x="0" y="518" width="640" height="24" fill="#d8c8b0"/>
    ${genteng}<rect x="446" y="4" width="42" height="40" fill="#fff"/><rect x="440" y="0" width="54" height="9" fill="#2a211b"/>
    ${data.kamar.map(gambarKamar).join('')}
    <g transform="translate(214 36)"><path d="M24 50h8v22h-8zM180 50h8v22h-8z" fill="#2a211b"/><rect width="212" height="54" rx="5" fill="#fff"/><text x="106" y="38" font-size="32" text-anchor="middle" fill="#a42a13" font-family="Gabarito,sans-serif" font-weight="700">Terima kost</text></g>`;
}

function pilih(no) {
  terpilih = no;
  const k = kamarNo(no), t = data.tipe[k.tipe];
  document.querySelectorAll('.ruang').forEach(g => g.setAttribute('aria-pressed', g.dataset.no === no));
  $('pilihan').innerHTML = `<div class="baris"><h3>Kamar ${esc(no)}</h3><span>${esc(t.nama)}, lantai ${k.lantai}, ${esc(t.ukuran)}</span></div>
    ${k.status === 'kosong'
      ? `<ul>${t.isi.map(i => `<li>${esc(i)}</li>`).join('')}</ul><p class="harga">${rp(t.harga)} <small>per bulan</small></p><div class="aksiPilih"><a class="tombol" href="#booking">Booking kamar ini</a><button type="button" class="tombol polos" data-galeri="${esc(no)}">Lihat foto</button></div>`
      : `<p class="info">${k.status === 'terisi' ? `Terisi sampai ${tgl(k.sampai)}.` : 'Sedang dipesan dan menunggu persetujuan pemilik.'} Kamar bertanda Kosong bisa langsung dibooking.</p>`}`;
  if (k.status === 'kosong') { $('bKamar').value = no; hitung(); }
}

/* ---------- Tipe & booking ---------- */
function gambarTipe() {
  $('tipe').innerHTML = Object.entries(data.tipe).map(([id, t]) => {
    const kosong = data.kamar.filter(k => k.tipe === id && k.status === 'kosong');
    return `<article><img src="/img/kamar-${esc(id)}.svg" alt="Ilustrasi kamar ${esc(t.nama)}" width="800" height="560" loading="lazy">
      <div class="baris"><h3>${esc(t.nama)}</h3><span class="ukuran">${esc(t.ukuran)}</span></div>
      <ul>${t.isi.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
      <p class="harga">${rp(t.harga)} <small>per bulan</small></p>
      ${kosong.length ? `<a class="tombol polos" href="#siap" data-saring="${esc(id)}">Lihat ${kosong.length} kamar kosong</a>` : '<span class="ukuran">Sedang penuh</span>'}</article>`;
  }).join('');
}
function isiPilihanKamar() {
  const kosong = data.kamar.filter(k => k.status === 'kosong');
  $('bKamar').innerHTML = kosong.length
    ? kosong.map(k => `<option value="${esc(k.no)}">${esc(k.no)}, ${esc(data.tipe[k.tipe].nama)}, ${rp(data.tipe[k.tipe].harga)}</option>`).join('')
    : '<option value="">Semua kamar penuh</option>';
  $('kirimBooking').disabled = !kosong.length;
}

/* ---------- Kamar kosong & galeri ---------- */
function gambarEtalase() {
  const kosong = data.kamar.filter(k => k.status === 'kosong');
  const tipeAda = Object.keys(data.tipe).filter(t => kosong.some(k => k.tipe === t));
  if (!tipeAda.includes(saringTipe)) saringTipe = '';
  $('judulSiap').textContent = kosong.length ? `${kosong.length} kamar siap ditempati` : 'Semua kamar sedang terisi';
  $('saringTipe').innerHTML = tipeAda.length > 1 ? ['', ...tipeAda].map(t => `<button type="button" data-t="${esc(t)}" aria-pressed="${t === saringTipe}">${t ? esc(data.tipe[t].nama) : 'Semua'}</button>`).join('') : '';
  $('etalase').innerHTML = kosong.filter(k => !saringTipe || k.tipe === saringTipe).map(k => {
    const t = data.tipe[k.tipe];
    return `<article><button type="button" class="intip" data-galeri="${esc(k.no)}"><img src="${esc(k.foto[0].src)}" alt="${esc(k.foto[0].ket)}" width="800" height="560" loading="lazy"><span>Lihat ${k.foto.length} foto</span></button>
      <div class="baris"><h3>Kamar ${esc(k.no)}</h3><span>${esc(t.nama)}, lantai ${k.lantai}</span></div>
      <div class="baris"><span class="harga">${rp(t.harga)} <small>per bulan</small></span><a class="tombol" href="#booking" data-pilih="${esc(k.no)}">Booking</a></div></article>`;
  }).join('') || '<p>Lorem ipsum dolor sit amet. Jadwalkan survei di bawah supaya kami kabari saat ada kamar kosong.</p>';
}
let gal = { no: '', i: 0 };
function gambarGaleri() {
  const k = kamarNo(gal.no), f = k.foto[gal.i];
  $('galJudul').textContent = `Kamar ${k.no}, ${data.tipe[k.tipe].nama}`;
  $('galGambar').src = f.src; $('galGambar').alt = f.ket;
  $('galKet').textContent = `${gal.i + 1} dari ${k.foto.length}. ${f.ket}`;
  $('galMundur').hidden = $('galMaju').hidden = $('galKecil').hidden = k.foto.length < 2;
  $('galKecil').innerHTML = k.foto.map((x, i) => `<button type="button" data-i="${i}" aria-label="Foto ${i + 1}" aria-pressed="${i === gal.i}"><img src="${esc(x.src)}" alt=""></button>`).join('');
}
const geserFoto = n => { const j = kamarNo(gal.no).foto.length; gal.i = (gal.i + n + j) % j; gambarGaleri(); };
function bukaGaleri(no) { gal = { no, i: 0 }; gambarGaleri(); $('galeri').showModal(); }
document.addEventListener('click', e => { const b = e.target.closest('[data-galeri]'); if (b) bukaGaleri(b.dataset.galeri); });
$('galMundur').addEventListener('click', () => geserFoto(-1));
$('galMaju').addEventListener('click', () => geserFoto(1));
$('galTutup').addEventListener('click', () => $('galeri').close());
$('galKecil').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { gal.i = Number(b.dataset.i); gambarGaleri(); } });
$('galeri').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') geserFoto(-1); if (e.key === 'ArrowRight') geserFoto(1); });
$('galeri').addEventListener('click', e => { if (e.target === $('galeri')) $('galeri').close(); });
$('galBooking').addEventListener('click', () => { $('galeri').close(); pilih(gal.no); $('booking').scrollIntoView(); $('bNama').focus({ preventScroll: true }); });
$('saringTipe').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) { saringTipe = b.dataset.t; gambarEtalase(); $('saringTipe').querySelector('[aria-pressed=true]')?.focus(); } });
const durasi = () => Number(document.querySelector('[name=durasi]:checked').value);
function hitung() {
  const k = kamarNo($('bKamar').value);
  if (!k) { $('nota').innerHTML = '<h3>Semua kamar sedang penuh</h3>'; return; }
  const h = data.tipe[k.tipe].harga, n = durasi();
  $('nota').innerHTML = `<h3>Perkiraan biaya</h3><dl>
    <div><dt>Kamar</dt><dd>${esc(k.no)}, ${esc(data.tipe[k.tipe].nama)}</dd></div>
    <div><dt>Mulai</dt><dd>${$('bMasuk').value ? tgl($('bMasuk').value) : 'Belum dipilih'}</dd></div>
    <div><dt>Sewa bulan pertama</dt><dd>${rp(h)}</dd></div>
    <div><dt>Deposit</dt><dd>${rp(data.deposit)}</dd></div>
    <div class="total"><dt>Dibayar saat masuk</dt><dd>${rp(h + data.deposit)}</dd></div>
    ${n > 1 ? `<div><dt>Bulan berikutnya</dt><dd>${rp(h)} x ${n - 1}</dd></div>` : ''}</dl>`;
}
async function muat() {
  data = await api('/api/kost');
  gambarGedung(); gambarTipe(); gambarEtalase(); isiPilihanKamar();
}

$('gedung').addEventListener('click', e => { const g = e.target.closest('.ruang'); if (g) pilih(g.dataset.no); });
$('gedung').addEventListener('keydown', e => {
  const g = e.target.closest('.ruang');
  if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pilih(g.dataset.no); }
});
$('tipe').addEventListener('click', e => { const a = e.target.closest('[data-saring]'); if (a) { saringTipe = a.dataset.saring; gambarEtalase(); } });
$('etalase').addEventListener('click', e => { const a = e.target.closest('[data-pilih]'); if (a) pilih(a.dataset.pilih); });
$('bKamar').addEventListener('change', e => pilih(e.target.value));
$('formBooking').addEventListener('change', hitung);
$('formBooking').addEventListener('submit', async e => {
  e.preventDefault();
  $('galatBooking').textContent = '';
  $('kirimBooking').disabled = true;
  const kamar = $('bKamar').value, nama = $('bNama').value.trim();
  try {
    const { kode, waOtomatis } = await api('/api/booking', { kamar, masuk: $('bMasuk').value, durasi: durasi(), nama, wa: $('bWa').value });
    const pesan = encodeURIComponent(`Halo, saya ${nama}. Saya sudah booking kamar ${kamar} dengan kode ${kode}.`);
    $('bNama').value = $('bWa').value = '';
    await muat(); pilih(kamar);
    $('nota').innerHTML = `<h3>Kamar ${esc(kamar)} ditahan untukmu</h3><p class="kode">${esc(kode)}</p>
      <p>${waOtomatis ? 'Kode ini juga kami kirim ke WhatsApp-mu.' : 'Simpan kode ini untuk mengecek tagihan.'}</p><p>Pemilik punya waktu ${data.jamTahan} jam untuk menyetujui. Setelah itu kamar dibuka lagi.</p>
      <div class="aksi"><a class="tombol" target="_blank" rel="noopener" href="https://wa.me/${encodeURIComponent(data.kost.wa)}?text=${pesan}">Kabari pemilik</a></div>`;
    $('cKode').value = kode;
    $('nota').scrollIntoView({ block: 'center' });
  } catch (err) {
    $('galatBooking').textContent = err.message;
  }
  $('kirimBooking').disabled = !$('bKamar').value;
});

/* ---------- Pengingat ---------- */
const namaTahap = t => t > 0 ? `H-${t}` : t === 0 ? 'Hari H' : `H+${-t}`;
function gambarTahap() {
  $('tahap').innerHTML = data.tahap.map(t => `<button type="button" data-t="${t}" aria-pressed="${t === tahap}">${namaTahap(t)}</button>`).join('');
  const c = { nama: 'Lorem', kamar: '203', jumlah: rp(data.tipe.plus.harga), tempo: tgl(geser(data.hariIni, tahap)), kode: 'KL-XXXXXX', rekening: data.kost.rekening, sisa: Math.abs(tahap) };
  $('contohPesan').textContent = data.pesan[tahap].replace(/\{(\w+)\}/g, (_, k) => c[k] ?? '');
}
$('tahap').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  tahap = Number(b.dataset.t); gambarTahap();
  $('tahap').querySelector('[aria-pressed=true]').focus();
});

// Kalender HP akan mengingatkan 3 hari sebelum dan pada hari jatuh tempo, jam 09.00.
function unduhKalender(d) {
  const cap = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const acara = d.tagihan.filter(t => !t.dibayar).flatMap(t => ['BEGIN:VEVENT', `UID:${d.kode}-${t.ke}@kost-lite`, `DTSTAMP:${cap}`,
    `DTSTART;VALUE=DATE:${t.tempo.replaceAll('-', '')}`, `SUMMARY:Bayar kost kamar ${d.kamar} ${rp(t.jumlah)}`, `DESCRIPTION:Kode ${d.kode}`,
    ...['-P2DT15H', 'PT9H'].flatMap(w => ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Bayar kost', `TRIGGER:${w}`, 'END:VALARM']), 'END:VEVENT']);
  const url = URL.createObjectURL(new Blob([['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kost-Lite//ID', ...acara, 'END:VCALENDAR', ''].join('\r\n')], { type: 'text/calendar' }));
  Object.assign(document.createElement('a'), { href: url, download: `tagihan-${d.kode}.ics` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('formCek').addEventListener('submit', async e => {
  e.preventDefault();
  $('galatCek').textContent = ''; $('hasilCek').innerHTML = '';
  try {
    const d = await api('/api/tagihan', { kode: $('cKode').value, akhirWa: $('cWa').value.trim() });
    const ket = { menunggu: 'Booking menunggu persetujuan pemilik. Tagihan muncul setelah disetujui.', ditolak: 'Booking ini tidak disetujui pemilik.', kedaluwarsa: 'Waktu tunggu booking sudah habis. Silakan booking ulang.', selesai: 'Sewa sudah selesai.', aktif: '' }[d.status];
    const belum = d.tagihan.some(t => !t.dibayar);
    $('hasilCek').innerHTML = `<h3>Kamar ${esc(d.kamar)}, ${esc(d.nama)}</h3>${ket ? `<p>${ket}</p>` : ''}
      ${d.tagihan.length ? `<ul>${d.tagihan.map(t => `<li><span><b>${tgl(t.tempo)}</b><br>${rp(t.jumlah)}</span>${t.dibayar ? '<span class="lunas">Lunas</span>' : t.tempo < data.hariIni ? '<span class="telat">Lewat jatuh tempo</span>' : '<span>Belum dibayar</span>'}</li>`).join('')}</ul>` : ''}
      ${belum ? `<p>Transfer ke ${esc(data.kost.rekening)}</p><br><button class="tombol polos" type="button" id="keKalender">Simpan ke kalender HP</button>` : ''}`;
    $('keKalender')?.addEventListener('click', () => unduhKalender(d));
  } catch (err) { $('galatCek').textContent = err.message; }
});

async function kirimForm(e, info, url, isi, sukses) {
  e.preventDefault();
  const el = $(info), tombol = e.target.querySelector('button');
  el.className = ''; el.textContent = ''; tombol.disabled = true;
  try { await api(url, isi); el.textContent = sukses; el.className = 'lunas'; } catch (err) { el.textContent = err.message; el.className = 'galat'; }
  tombol.disabled = false;
}
$('formLupa').addEventListener('submit', e => kirimForm(e, 'infoLupa', '/api/lupa-kode', { wa: $('lWa').value }, 'Kalau nomor ini punya booking aktif, kodenya sedang dikirim ke WhatsApp.'));
$('formSurvei').addEventListener('submit', e => kirimForm(e, 'infoSurvei', '/api/survei', { nama: $('sNama').value, wa: $('sWa').value, tanggal: $('sTanggal').value }, `Jadwal survei tercatat untuk ${$('sTanggal').value ? tgl($('sTanggal').value) : ''}.`));

/* ---------- Mulai ---------- */
try {
  await muat();
  $('bMasuk').min = data.hariIni; $('bMasuk').max = geser(data.hariIni, 90); $('bMasuk').value = geser(data.hariIni, 3);
  $('sTanggal').min = data.hariIni; $('sTanggal').max = geser(data.hariIni, 30); $('sTanggal').value = geser(data.hariIni, 1);
  $('alamat').textContent = data.kost.alamat;
  $('infoTahan').textContent = `Kamar ditahan ${data.jamTahan} jam sambil menunggu persetujuan pemilik. Belum ada pembayaran di tahap ini.`;
  if (data.contoh) $('catatan').textContent = 'Nama, harga, alamat, nomor, dan status kamar di halaman ini adalah data contoh.';
  gambarTahap(); hitung();
  const awal = data.kamar.find(k => k.status === 'kosong' && k.tipe === 'plus') ?? data.kamar.find(k => k.status === 'kosong') ?? data.kamar[0];
  pilih(awal.no);
} catch (err) {
  $('pilihan').innerHTML = `<h3>Denah belum bisa dimuat</h3><p class="info">${esc(err.message)}</p>`;
}
