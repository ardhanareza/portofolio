# Console admin portofolio

Halaman khusus admin untuk menyesuaikan portofolio dengan lowongan kerja memakai Gemini.
Berjalan di Cloudflare Workers (gratis). Portofolio publik tetap di GitHub Pages.

- **Console** (`https://portofolio-console.<akun>.workers.dev/`): login dengan password, tempel deskripsi lowongan
  atau unggah posternya, lalu Gemini memberi skor kecocokan (0-100) dengan rincian, kekurangan, dan saran,
  serta draf headline, ringkasan (EN dan ID), dan urutan proyek yang paling relevan.
- Draf bisa disunting dulu. Setelah disimpan, console memberi tautan seperti
  `https://ardhanareza.github.io/portofolio/?untuk=pt-contoh-data-analyst-k3f9`.
  Perekrut yang membuka tautan itu melihat headline, ringkasan, dan urutan proyek versi tersebut.
  Portofolio utama tanpa `?untuk=` tidak berubah.

## Keamanan

- Password tidak disimpan di mana pun; yang disimpan hanya hash PBKDF2-SHA256 sebagai *secret* Cloudflare.
- Sesi: cookie `HttpOnly; Secure; SameSite=Strict`, bertanda tangan HMAC, berlaku 12 jam.
- Login gagal 8 kali dari satu IP: diblokir 15 menit.
- API key Gemini hanya ada di Worker, tidak pernah sampai ke browser.
- Isi lowongan diperlakukan sebagai data (instruksi di dalamnya diabaikan), AI hanya boleh memakai fakta di
  `src/profil.js`, dan semua jawaban AI divalidasi ulang di server. Yang tampil ke perekrut hanya teks yang Anda simpan.
- Endpoint publik `/p/<kode>` hanya memberi posisi, perusahaan, headline, ringkasan, dan urutan proyek (skor dan analisis tidak).

## Deploy (sekali saja)

Butuh: akun Cloudflare (gratis), Node.js 18+, dan API key Gemini dari https://aistudio.google.com/apikey

```bash
cd worker && npm install
```

```bash
npx wrangler login
```

Buat penyimpanan KV, lalu salin `id` yang muncul ke `wrangler.toml` (ganti `GANTI_DENGAN_ID_KV`):

```bash
npx wrangler kv namespace create PORTO
```

Atur tiga secret. Untuk password, buat hash-nya dulu (minimal 12 karakter), lalu tempel hasilnya saat diminta:

```bash
npm run hash -- "password-anda-yang-panjang"
```

```bash
npx wrangler secret put ADMIN_PASSWORD_HASH
```

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

```bash
npx wrangler secret put SESSION_SECRET
```

```bash
npx wrangler secret put GEMINI_API_KEY
```

Deploy:

```bash
npm run deploy
```

Wrangler menampilkan alamat Worker, misalnya `https://portofolio-console.nama-akun.workers.dev`.
Tempel alamat itu ke `index.html` di root repo, pada baris `const API_PERSONAL = '';`, lalu commit dan push.

## Perawatan

- **Ganti password:** jalankan `npm run hash -- "password-baru"` lalu `npx wrangler secret put ADMIN_PASSWORD_HASH`.
  Untuk mengeluarkan semua sesi yang sedang aktif, ganti juga `SESSION_SECRET`.
- **Isi portofolio berubah:** samakan `src/profil.js`, karena hanya fakta di file itu yang dipakai AI. Lalu `npm run deploy`.
- **Model Gemini:** atur `GEMINI_MODEL` di `wrangler.toml` bila Google merilis versi baru atau mempensiunkan yang dipakai.
- **Uji lokal** (tanpa internet dan tanpa API key asli; Gemini diganti respons tiruan): `npm test`.

Catatan privasi: pada kuota gratis Gemini, Google dapat memakai isi permintaan untuk meningkatkan layanannya.
Isi yang dikirim adalah fakta portofolio (sudah publik) dan lowongan yang Anda tempel; jangan menempel data rahasia.
