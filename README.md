# Ajarka Studio

Editor Scratch resmi ([`@scratch/scratch-gui`](https://www.npmjs.com/package/@scratch/scratch-gui), Scratch Foundation) yang disematkan di platform belajar [Ajarka](https://ajarka.com). Anak menyusun program blok di dalam Ajarka; karya tersimpan otomatis ke akunnya dan bisa dilihat gurunya.

Studio **tidak mengubah kode Scratch**. Studio hanya:
- memuat bundle standalone resmi (versi dikunci di [`scratch.lock.json`](scratch.lock.json), integritas sha512 diverifikasi saat build),
- memasang editor lewat API resmi `createStandaloneRoot` dengan bahasa Indonesia,
- menambahkan jembatan `postMessage` ([`src/bridge.js`](src/bridge.js)) untuk memuat dan menyimpan proyek dari halaman induk Ajarka,
- menyamakan teks blok tertentu dengan materi Ajarka saat berjalan, lewat `blockText` di [`src/config.js`](src/config.js) (saat ini hanya "jika ..." menjadi "jika ... maka"),
- mematikan ekstensi kamera dan ekstensi yang mengirim data ke server luar ([`src/config.js`](src/config.js)).

## Arsitektur singkat

Studio berjalan di origin sendiri (`studio.ajarka.com`) sebagai iframe di halaman Ajarka. Studio **tidak pernah memegang token atau cookie Ajarka**: halaman induk yang memanggil API Ajarka, lalu mengirim/menerima file `.sb3` lewat pesan.

| Pesan | Arah | Isi |
|---|---|---|
| `studio:siap` | Studio -> induk | editor siap (`mode: edit/lihat`) |
| `studio:halo` | induk -> Studio | dikirim saat listener induk terpasang; Studio menjawab `studio:siap` bila editor sudah siap (mencegah `siap` terlewat sebelum hidrasi halaman induk) |
| `studio:muat` | induk -> Studio | `{id, sb3: ArrayBuffer}` |
| `studio:termuat` | Studio -> induk | proyek selesai dimuat |
| `studio:berubah` | Studio -> induk | ada perubahan oleh pengguna sejak muat/simpan terakhir |
| `studio:minta-simpan` | induk -> Studio | `{id}` |
| `studio:simpan` | Studio -> induk | `{id, sb3: ArrayBuffer, projectJson, thumbnail: ArrayBuffer PNG 240x180 atau null}` |
| `studio:galat` | Studio -> induk | `{id, pesan}` |

Pesan hanya diterima dari origin di `parentOrigins` (`src/config.js`), yang boleh berisi pola subdomain satu tingkat seperti `https://*.ajarka.com` (halaman mitra di `<sub>.ajarka.com`; domain induk tetap harus didaftarkan sendiri). Pola itu tidak mencakup `reservedSubdomains` (`cdn`, `api`, `hub`, dan lainnya, sama dengan `SUBDOMAIN_CADANGAN` di ajarka-web). Mode lihat untuk guru: `?mode=lihat`.

## Build & uji

```bash
node scripts/build.mjs        # unduh + verifikasi @scratch/scratch-gui, susun build/
node test/serve.mjs           # Studio :4101, induk tiruan :4102/induk.html
node test/f0-spike.mjs        # uji otomatis (Playwright)
node test/label-blok.mjs      # teks blok di palet + skrip sama dengan materi
```

Variabel build opsional: `STUDIO_OUT` (folder hasil), `STUDIO_PARENT_ORIGINS` (origin induk dipisah koma, menimpa `parentOrigins`), `STUDIO_PRECOMPRESS=1` (salinan `.br` + `.gz` untuk nginx). Build membuang peta sumber dan model MediaPipe (hanya dipakai ekstensi kamera yang diblokir).

Aset inti yang dirujuk `index.html` (bundle `scratch-gui-standalone`, `config.js`, `bridge.js`, `studio.css`) diberi nama ber-hash isi, mis. `scratch-gui-standalone.<16 hex>.js`; peta nama ada di `versi.json` (`aset`). Build juga membuat `prefetch.html`: daftar `<link rel="prefetch">` ke aset itu, dimuat tersembunyi oleh halaman Ajarka (iframe sandbox tanpa skrip) supaya editor sudah ada di cache browser saat siswa membukanya.

## Deploy (studio.ajarka.com)

```bash
docker build --network host -t ajarka/ajarka-studio:latest .
docker run -d --name ajarka-studio --restart always -p 127.0.0.1:8190:8080 ajarka/ajarka-studio:latest
```

- Image = nginx Alpine + modul brotli resmi Alpine ([`deploy/default.conf.template`](deploy/default.conf.template), [`deploy/entrypoint.sh`](deploy/entrypoint.sh)), port 8080, health `/versi.json`. Klien yang menerima brotli mendapat `.br` (bundle 4,3 MB vs 5,7 MB gzip).
- `parentOrigins` produksi dikunci saat build: `https://ajarka.com`, `https://www.ajarka.com`, `https://*.ajarka.com` (tanpa localhost). Ubah lewat build arg `STUDIO_PARENT_ORIGINS`.
- Header `Content-Security-Policy: frame-ancestors` (env `STUDIO_FRAME_ANCESTORS`, bawaan `https://ajarka.com https://www.ajarka.com https://*.ajarka.com`) mencegah Studio disematkan situs selain Ajarka.
- CSP yang sama membatasi skrip ke berkas Studio sendiri, karena `.sb3` berasal dari siswa. `'unsafe-eval'` wajib (Scratch memakai `new Function`), dan `assets.scratch.mit.edu` + `cdn.assets.scratch.mit.edu` wajib untuk galeri sprite, kostum, suara, dan latar. Saat naik versi Scratch, uji ulang galeri, ekstensi, editor gambar, perekam suara, simpan, muat, dan `prefetch.html`.
- Cache: aset inti ber-hash dan `chunks/` `immutable` 1 tahun; `static/` 1 tahun; `index.html`, `prefetch.html`, `versi.json` dan berkas bernama tetap lain `no-cache` (ETag -> 304).
- Reverse proxy (nginx VPS) cukup meneruskan ke `127.0.0.1:8190` dengan TLS untuk `studio.ajarka.com`.

## Lisensi

Kode di repo ini dilisensikan **GNU AGPL-3.0** ([LICENSE](LICENSE)), sama dengan Scratch editor yang dibungkusnya ([SCRATCH-LICENSE.txt](build/SCRATCH-LICENSE.txt) ikut disajikan bersama build). Scratch adalah proyek Scratch Foundation; "Scratch" dan logo Scratch adalah merek Scratch Foundation. Ajarka Studio tidak berafiliasi dengan maupun didukung oleh Scratch Foundation.
