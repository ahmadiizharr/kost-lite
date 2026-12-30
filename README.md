# Kost-Lite

Landing page kost, booking kamar, CRM, dan pengingat pembayaran lewat WhatsApp. Butuh Node.js 24 ke atas, tanpa paket tambahan.

```powershell
npm start
```

- Situs: http://localhost:4321
- Pemilik: http://localhost:4321/admin (password dibuat otomatis di file `.env`)

## Alur

1. Calon penghuni melihat foto kamar kosong, lalu mengajukan booking atau survei. Keduanya otomatis masuk CRM.
2. Kode booking dikirim ke WhatsApp pemesan, dan pemilik mendapat pemberitahuan. Kamar ditahan 24 jam.
3. Pemilik menyetujui. Tagihan bulanan terbit, tagihan pertama sudah termasuk deposit.
4. Pengingat dikirim di H-7, H-3, hari H, H+3, dan H+7. Tagihan yang sudah lunas tidak diingatkan.
5. Penghuni mengecek tagihan dengan kode booking dan 4 angka terakhir WhatsApp.

## Mengaktifkan WhatsApp otomatis (Fonnte)

1. Di dashboard Fonnte, hubungkan nomor WhatsApp dan salin token device.
2. Buka file `.env` dan isi `FONNTE_TOKEN=token-kamu`. Jangan bagikan token ini.
3. Di `config.json`, ganti `kost.wa` dengan nomor pemilik (contoh `6281234567890`) dan `kost.rekening`.
4. Jalankan ulang server. Tab WhatsApp di halaman pemilik akan menampilkan status aktif.

Selama token kosong, pesan tetap dibuat dan dikirim manual dengan tombol Buka WhatsApp. Nomor data contoh (`620...`) tidak pernah dikirimi.

Pengingat otomatis hanya jalan antara `jamMulai` dan `jamSelesai` (WIB), dan bisa dimatikan lewat `pengingatOtomatis` di `config.json`. Server harus menyala supaya pesan terkirim. Pesan yang gagal tidak dicoba ulang sendiri, supaya penghuni tidak menerima pesan ganda. Kirim ulang dari tab WhatsApp.

## Mengubah isi

| Yang diubah | Tempatnya |
|---|---|
| Foto kamar | Halaman pemilik, tab Kamar |
| Nama, alamat, rekening, harga, kamar, isi pesan | `config.json`, lalu jalankan ulang |
| Teks halaman | `public/index.html` |
| Ilustrasi | `public/img/` |
| Warna | baris pertama `public/style.css` |

Nomor kamar diawali angka lantai (1 sampai 3), dengan maksimal 4 kamar per lantai. Lebih dari itu, gambar gedung di `public/app.js` perlu disesuaikan.

## Menghapus data contoh

Matikan server, ubah `dataContoh` menjadi `false` di `config.json`, hapus folder `data` (termasuk foto yang sudah diunggah), lalu jalankan lagi.

## Situs demo di Cloudflare

`npm run build` membuat folder `dist/`: versi demo tanpa server. Logikanya sama dengan aplikasi asli (folder `lib/`), tetapi database-nya berjalan di browser pengunjung. Setiap pengunjung punya datanya sendiri, tidak ada pesan WhatsApp yang terkirim otomatis, dan data diatur ulang setelah 24 jam. Demo ini bukan untuk menerima booking sungguhan.

Mencoba di komputer sendiri: `npm install`, lalu `npm run demo`, dan buka http://localhost:4322.

Menghubungkan ke Cloudflare lewat GitHub (sekali saja):

1. Di dashboard Cloudflare, buka Workers & Pages, lalu Create application, pilih GitHub, dan pilih repo ini.
2. Isi nama proyek `kost-lite` (harus sama dengan `name` di `wrangler.jsonc`) dan Deploy command `npx wrangler deploy`. Build command boleh kosong, karena build dijalankan dari `wrangler.jsonc`.
3. Klik Save and Deploy. Setelah itu, setiap push ke cabang `main` memperbarui demo.

File `.env` dan folder `data/` tidak ikut ke GitHub. `config.json` ikut, jadi simpan repo sebagai private kalau sudah berisi nomor dan rekening asli. Demo selalu memakai nomor dan rekening contoh.

## Sebelum online

- Server hanya bisa dibuka dari komputer ini (127.0.0.1). Pasang di belakang HTTPS dan tambahkan `Secure` pada cookie sesi.
- Batas percobaan dihitung per alamat IP koneksi, jadi perlu disesuaikan di balik proxy.
- Cadangkan folder `data` secara rutin. Isinya database dan foto.
