// Console admin portofolio (Cloudflare Worker).
// Publik : GET /p/:kode  -> teks personalisasi yang sudah disetujui admin (dibaca index.html?untuk=kode)
// Admin  : /api/*        -> login, analisis lowongan dengan Gemini, kelola tautan personalisasi
// Lainnya: halaman console dari folder public/ (binding ASSETS)
import { cekPassword, buatSesi, cekSesi, cookieSesi, cookieHapus, terlaluBanyak, catatGagal, resetGagal } from "./auth.js";
import { analisis, MIME_BERKAS } from "./ai.js";
import { ID_PROYEK } from "./profil.js";

// ponytail: batas kecil karena paket gratis Workers hanya memberi 10 ms CPU per permintaan,
// dan JSON.parse + stringify berkas 6 MB saja sudah ±17 ms. Paket berbayar: boleh dinaikkan.
const BATAS_BODY = 2.5 * 1024 * 1024;
const BATAS_BERKAS = 2.1 * 1024 * 1024; // base64 ≈ 1,5 MB berkas asli; gambar sudah dikompres di browser

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } });
const galat = (pesan, status) => json({ galat: pesan }, status);
const CORS_PUBLIK = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" };

async function bacaJson(request) {
  const n = Number(request.headers.get("Content-Length") || 0);
  if (n > BATAS_BODY) throw Object.assign(new Error("Permintaan terlalu besar"), { status: 413 });
  const teks = await request.text();
  if (teks.length > BATAS_BODY) throw Object.assign(new Error("Permintaan terlalu besar"), { status: 413 });
  try { return JSON.parse(teks || "{}"); } catch { throw Object.assign(new Error("JSON tidak valid"), { status: 400 }); }
}

const str = (v, max) => String(v ?? "").trim().slice(0, max);
const slug = s => str(s, 200).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
const acak = () => Math.random().toString(36).slice(2, 6);
const KODE_OK = /^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$/;

function publik(r) {
  return { posisi: r.posisi, perusahaan: r.perusahaan, tampilkanUntuk: r.tampilkanUntuk, en: r.en, id: r.id, urutan: r.urutan };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const jalur = url.pathname;
    try {
      // ---------- publik ----------
      if (jalur.startsWith("/p/")) {
        if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_PUBLIK });
        if (request.method !== "GET") return galat("Metode tidak didukung", 405);
        const kode = decodeURIComponent(jalur.slice(3));
        if (!KODE_OK.test(kode)) return json({ galat: "Tidak ditemukan" }, 404, CORS_PUBLIK);
        const r = await env.PORTO.get(`p:${kode}`, "json");
        if (!r) return json({ galat: "Tidak ditemukan" }, 404, CORS_PUBLIK);
        return json(publik(r), 200, { ...CORS_PUBLIK, "Cache-Control": "public, max-age=60" });
      }

      if (!jalur.startsWith("/api/")) return env.ASSETS.fetch(request);

      // ---------- admin ----------
      // permintaan yang mengubah data harus dari halaman console sendiri
      if (request.method !== "GET") {
        const asal = request.headers.get("Origin");
        if (asal && asal !== url.origin) return galat("Asal permintaan ditolak", 403);
      }

      if (jalur === "/api/sesi" && request.method === "GET")
        return json({ masuk: await cekSesi(request, env.SESSION_SECRET), siap: !!(env.ADMIN_PASSWORD_HASH && env.SESSION_SECRET), portofolio: env.PORTFOLIO_URL || "" });

      if (jalur === "/api/login" && request.method === "POST") {
        if (!env.ADMIN_PASSWORD_HASH || !env.SESSION_SECRET) return galat("Server belum dikonfigurasi (ADMIN_PASSWORD_HASH / SESSION_SECRET)", 500);
        const ip = request.headers.get("CF-Connecting-IP") || "lokal";
        if (await terlaluBanyak(env.PORTO, ip)) return galat("Terlalu banyak percobaan. Coba lagi 15 menit lagi.", 429);
        const { password } = await bacaJson(request);
        if (typeof password !== "string" || !password || !(await cekPassword(password, env.ADMIN_PASSWORD_HASH))) {
          await catatGagal(env.PORTO, ip);
          return galat("Password salah", 401);
        }
        await resetGagal(env.PORTO, ip);
        return json({ masuk: true }, 200, { "Set-Cookie": cookieSesi(await buatSesi(env.SESSION_SECRET)) });
      }

      if (jalur === "/api/logout" && request.method === "POST")
        return json({ masuk: false }, 200, { "Set-Cookie": cookieHapus });

      if (!(await cekSesi(request, env.SESSION_SECRET))) return galat("Belum masuk", 401);

      if (jalur === "/api/analisis" && request.method === "POST") {
        const b = await bacaJson(request);
        const teks = str(b.teks, 20000);
        let berkas = null;
        if (b.berkas) {
          if (!MIME_BERKAS.includes(b.berkas.mime)) return galat("Format berkas harus PNG, JPG, WEBP, atau PDF", 400);
          if (typeof b.berkas.data !== "string" || b.berkas.data.length > BATAS_BERKAS) return galat("Berkas terlalu besar (maks 1,5 MB). Untuk PDF besar, unggah tangkapan layarnya.", 413);
          berkas = { mime: b.berkas.mime, data: b.berkas.data };
        }
        if (!teks && !berkas) return galat("Isi deskripsi lowongan atau unggah posternya", 400);
        return json(await analisis(env, { teks, berkas }));
      }

      if (jalur === "/api/profil" && request.method === "GET") {
        const daftar = await env.PORTO.list({ prefix: "p:" });
        const isi = daftar.keys.map(k => ({ kode: k.name.slice(2), ...(k.metadata || {}) }))
          .sort((a, b) => String(b.dibuat || "").localeCompare(String(a.dibuat || "")));
        return json({ profil: isi, portofolio: env.PORTFOLIO_URL || "" });
      }

      if (jalur === "/api/profil" && request.method === "POST") {
        const b = await bacaJson(request);
        let kode = str(b.kode, 60).toLowerCase();
        if (kode && !KODE_OK.test(kode)) return galat("Kode hanya huruf kecil, angka, dan tanda hubung (3-60 karakter)", 400);
        if (!kode) kode = `${slug(`${b.perusahaan || ""} ${b.posisi || ""}`) || "lowongan"}-${acak()}`;
        const urut = [...new Set((Array.isArray(b.urutan) ? b.urutan : []).filter(x => ID_PROYEK.includes(x)))];
        for (const id of ID_PROYEK) if (!urut.includes(id)) urut.push(id);
        const r = {
          posisi: str(b.posisi, 120), perusahaan: str(b.perusahaan, 120), tampilkanUntuk: !!b.tampilkanUntuk,
          en: { headline: str(b.en?.headline, 60), summary: str(b.en?.summary, 240) },
          id: { headline: str(b.id?.headline, 60), summary: str(b.id?.summary, 240) },
          urutan: urut, skor: Math.max(0, Math.min(100, Math.round(Number(b.skor) || 0))),
          dibuat: new Date().toISOString()
        };
        if (!r.en.summary || !r.id.summary) return galat("Ringkasan EN dan ID wajib diisi", 400);
        await env.PORTO.put(`p:${kode}`, JSON.stringify(r), { metadata: { posisi: r.posisi, perusahaan: r.perusahaan, skor: r.skor, dibuat: r.dibuat } });
        return json({ kode });
      }

      const hapus = /^\/api\/profil\/([^/]+)$/.exec(jalur);
      if (hapus && request.method === "DELETE") {
        const kode = decodeURIComponent(hapus[1]);
        if (!KODE_OK.test(kode)) return galat("Kode tidak valid", 400);
        await env.PORTO.delete(`p:${kode}`);
        return json({ dihapus: kode });
      }

      return galat("Tidak ditemukan", 404);
    } catch (e) {
      return galat(e.message || "Terjadi kesalahan", e.status || 500);
    }
  }
};
