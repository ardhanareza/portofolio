# Console admin portofolio

Halaman khusus admin untuk menyesuaikan portofolio dengan lowongan kerja memakai Gemini.
Berjalan di Cloudflare Workers (paket gratis). Portofolio publik tetap di GitHub Pages.

- **Console** (`https://portofolio-console.<subdomain>.workers.dev/`): login dengan password, tempel deskripsi
  lowongan atau unggah posternya, lalu Gemini memberi skor kecocokan (0-100) dengan rincian, kekurangan, dan saran,
  serta draf headline, ringkasan (EN dan ID), dan urutan proyek yang paling relevan.
- Draf bisa disunting dulu. Setelah disimpan, console memberi tautan seperti
  `https://ardhanareza.github.io/portofolio/?untuk=pt-contoh-data-analyst-k3f9`.
  Perekrut yang membuka tautan itu melihat headline, ringkasan, dan urutan proyek versi tersebut.
  Portofolio utama tanpa `?untuk=` tidak berubah.

## Keamanan

- Password tidak disimpan di mana pun. Hash PBKDF2-SHA256-nya dibuat di browser (panel "Pengaturan awal") dan
  disimpan sebagai *secret* Cloudflare.
- Sesi: cookie `HttpOnly; Secure; SameSite=Strict`, bertanda tangan HMAC, berlaku 12 jam.
- Login gagal 8 kali dari satu IP: diblokir 15 menit.
- API key Gemini hanya ada di Worker, tidak pernah sampai ke browser.
- Isi lowongan diperlakukan sebagai data (instruksi di dalamnya diabaikan), AI hanya boleh memakai fakta di
  `src/profil.js`, dan semua jawaban AI divalidasi ulang di server. Yang tampil ke perekrut hanya teks yang Anda simpan.
- Endpoint publik `/p/<kode>` hanya memberi posisi, perusahaan, headline, ringkasan, dan urutan proyek (skor dan analisis tidak).

## Deploy (sekali saja, semuanya lewat browser)

1. **API key Gemini:** buka https://aistudio.google.com/apikey, buat API key, simpan dulu.
2. **Akun Cloudflare:** daftar gratis di https://dash.cloudflare.com/sign-up dan verifikasi email.
3. **Hubungkan repo:** di dashboard Cloudflare buka **Workers & Pages** → **Create application** →
   **Import a repository** → GitHub, izinkan akses ke repo `portofolio`, lalu pilih repo itu. Isi:
   - Project name: `portofolio-console`
   - Build command: kosongkan
   - Deploy command: `npx wrangler deploy` (bawaan)
   - Root directory / Path (di *Advanced settings*): `/worker`

   Klik **Deploy** dan tunggu build selesai (1-2 menit). Penyimpanan KV `PORTO` dibuat otomatis oleh build pertama.
4. **Buat password:** buka alamat Worker yang muncul. Console menampilkan panel **Pengaturan awal**: isi password
   (minimal 12 karakter), klik **Buat secret**, lalu salin `ADMIN_PASSWORD_HASH` dan `SESSION_SECRET`.
5. **Simpan secret:** Worker `portofolio-console` → **Settings** → **Variables and Secrets** → **Add**, Type **Secret**.
   Tambahkan `ADMIN_PASSWORD_HASH`, `SESSION_SECRET`, dan `GEMINI_API_KEY`, lalu **Deploy**.
6. Muat ulang console dan masuk dengan password tadi.
7. Tempel alamat Worker ke `index.html` di root repo, pada baris `const API_PERSONAL = '';`, lalu commit dan push.
   Setelah itu tautan `?untuk=kode` aktif.

Setiap push ke `main` otomatis men-deploy ulang Worker. Opsional: **Settings** → **Build** → *Build watch paths*,
isi `worker/*` agar perubahan halaman portofolio saja tidak memicu build.

**Kalau build gagal karena izin KV:** buat KV sendiri di **Storage & Databases** → **KV** → **Create** (nama bebas),
lalu Worker → **Settings** → **Bindings** → **Add** → *KV namespace*, nama variabel `PORTO`, kemudian ulangi build.

**Alternatif lewat terminal** (butuh Node.js 20+): `cd worker && npm install && npx wrangler login && npm run deploy`,
lalu isi secret dengan `npx wrangler secret put NAMA_SECRET`.

## Perawatan

- **Ganti password:** buka console → **Buat atau ganti password**, lalu ganti nilai `ADMIN_PASSWORD_HASH` di Cloudflare.
  Ganti juga `SESSION_SECRET` untuk mengeluarkan semua sesi yang sedang aktif.
- **Isi portofolio berubah:** samakan `src/profil.js`, karena hanya fakta di file itu yang dipakai AI.
- **Model Gemini:** `GEMINI_MODEL` di `wrangler.toml`. Pesan "Model ... tidak tersedia" berarti Google sudah
  mempensiunkannya; ganti ke model Flash terbaru.
- **Batas paket gratis:** Workers memberi 10 ms CPU per permintaan, jadi hash password memakai 20.000 iterasi dan
  berkas lowongan maksimal 1,5 MB (gambar dikompres otomatis di browser). Kuota Gemini gratis terbatas per menit dan
  per hari; batas proyek Anda terlihat di Google AI Studio.
- **Uji lokal** (tanpa internet dan tanpa API key asli; Gemini diganti respons tiruan): `npm test`.

Catatan privasi: pada kuota gratis Gemini, Google dapat memakai isi permintaan untuk meningkatkan layanannya.
Isi yang dikirim adalah fakta portofolio (sudah publik) dan lowongan yang Anda tempel; jangan menempel data rahasia.
