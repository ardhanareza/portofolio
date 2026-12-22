// Uji Worker secara lokal dengan Miniflare. Gemini diganti respons tiruan (tanpa internet/API key asli).
// Pakai: npm test
import { Miniflare } from "miniflare";
import { webcrypto as crypto } from "node:crypto";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const PASSWORD = "password-uji-yang-panjang";
async function hashPw(pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 20000 }, k, 256);
  return `pbkdf2-sha256$20000$${Buffer.from(salt).toString("base64")}$${Buffer.from(new Uint8Array(bits)).toString("base64")}`;
}

let permintaanGemini = null;
const JAWABAN = {
  posisi: "Data Analyst", perusahaan: "PT Contoh", ringkasan_lowongan: "Analis data operasional.", skor: 140,
  rincian: [{ aspek: "Keterampilan teknis", bobot: 35, skor: 80, catatan: "SQL & Python cocok" }],
  kecocokan: [{ syarat: "SQL", bukti: "SQL Server redesign" }], kekurangan: ["Tableau"], saran: ["Sebut Power BI"],
  keterampilan_utama: ["SQL Server", "Python"],
  personalisasi: { headline_en: "Operational Data Analyst", headline_id: "Analis Data Operasional", summary_en: "SQL and Python on 500+ unit fleet data.", summary_id: "SQL dan Python untuk data armada 500+ unit.", urutan_proyek: ["simulation", "database", "hacker", "database"], alasan_urutan: "Simulasi paling relevan." }
};

export async function buatMf(opsi = {}, tanpaSecret = false) {
  const halaman = await readFile(new URL("../public/index.html", import.meta.url));
  return new Miniflare({
    modules: true, scriptPath: new URL("../src/index.js", import.meta.url).pathname, modulesRoot: new URL("..", import.meta.url).pathname,
    compatibilityDate: "2025-09-01", kvNamespaces: ["PORTO"], modulesRules: [{ type: "ESModule", include: ["**/*.js"] }],
    bindings: { ...(tanpaSecret ? {} : { ADMIN_PASSWORD_HASH: await hashPw(PASSWORD), SESSION_SECRET: "rahasia-sesi-uji" }), GEMINI_API_KEY: "kunci-uji", GEMINI_MODEL: "gemini-uji", PORTFOLIO_URL: "https://contoh.github.io/portofolio/" },
    serviceBindings: { ASSETS: () => new Response(halaman, { headers: { "Content-Type": "text/html; charset=utf-8" } }) },
    outboundService: async req => {
      const u = new URL(req.url);
      if (u.hostname === "generativelanguage.googleapis.com") {
        permintaanGemini = { url: u.pathname, key: req.headers.get("x-goog-api-key"), body: await req.json() };
        if (JSON.stringify(permintaanGemini.body).includes("PAKSA-429")) return Response.json({ error: { message: "Resource exhausted" } }, { status: 429 });
        return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(JAWABAN) }] } }] });
      }
      return new Response("diblokir di uji", { status: 599 });
    },
    ...opsi
  });
}
export { PASSWORD };
export const terakhirGemini = () => permintaanGemini;

async function main() {
  const mf = await buatMf();
  const B = "https://console.contoh";
  const f = (p, o = {}) => mf.dispatchFetch(B + p, o);
  const post = (p, body, cookie, extra = {}) => f(p, { method: "POST", headers: { "Content-Type": "application/json", Origin: B, ...(cookie ? { Cookie: cookie } : {}), ...extra }, body: JSON.stringify(body) });
  let ok = 0; const uji = async (nama, fn) => { await fn(); ok++; console.log("  lulus:", nama); };

  await uji("sesi.siap false bila secret belum diatur, login ditolak jelas", async () => {
    const kosong = await buatMf({}, true);
    const s = await (await kosong.dispatchFetch(B + "/api/sesi")).json(); assert.equal(s.siap, false);
    const r = await kosong.dispatchFetch(B + "/api/login", { method: "POST", headers: { "Content-Type": "application/json", Origin: B }, body: JSON.stringify({ password: PASSWORD }) });
    assert.equal(r.status, 500); assert.match((await r.json()).galat, /belum dikonfigurasi/);
    await kosong.dispose();
  });
  await uji("halaman console disajikan", async () => { const r = await f("/"); assert.equal(r.status, 200); assert.match(await r.text(), /<html/i); });
  await uji("API admin menolak tanpa login", async () => {
    assert.equal((await post("/api/analisis", { teks: "x" })).status, 401);
    assert.equal((await f("/api/profil")).status, 401);
    const s = await (await f("/api/sesi")).json(); assert.equal(s.masuk, false); assert.equal(s.siap, true);
  });
  await uji("password salah ditolak", async () => { assert.equal((await post("/api/login", { password: "salah" })).status, 401); });
  let cookie;
  await uji("password benar memberi cookie HttpOnly Secure SameSite=Strict", async () => {
    const r = await post("/api/login", { password: PASSWORD });
    assert.equal(r.status, 200);
    const sc = r.headers.get("Set-Cookie"); assert.match(sc, /HttpOnly/); assert.match(sc, /Secure/); assert.match(sc, /SameSite=Strict/);
    cookie = sc.split(";")[0];
    assert.equal((await (await f("/api/sesi", { headers: { Cookie: cookie } })).json()).masuk, true);
  });
  await uji("cookie palsu ditolak", async () => {
    const palsu = cookie.replace(/\.[^.]+$/, ".tandaPalsu");
    assert.equal((await f("/api/profil", { headers: { Cookie: palsu } })).status, 401);
  });
  await uji("permintaan dari asal lain ditolak", async () => {
    assert.equal((await post("/api/analisis", { teks: "x" }, cookie, { Origin: "https://jahat.contoh" })).status, 403);
  });
  await uji("analisis: Gemini dipanggil dengan benar dan jawaban dirapikan", async () => {
    const r = await post("/api/analisis", { teks: "Dicari Data Analyst: SQL, Python, Tableau." }, cookie);
    assert.equal(r.status, 200); const h = await r.json();
    assert.equal(permintaanGemini.key, "kunci-uji"); assert.match(permintaanGemini.url, /gemini-uji:generateContent$/);
    assert.equal(permintaanGemini.body.generationConfig.responseMimeType, "application/json");
    assert.match(JSON.stringify(permintaanGemini.body.contents), /Tableau/);
    assert.equal(h.skor, 100, "skor dibatasi 0-100");
    assert.deepEqual(h.personalisasi.urutan_proyek, ["simulation", "database", "dispatcher", "shift", "mttr"], "id asing dibuang, sisanya dilengkapi");
  });
  await uji("kuota Gemini habis -> 429 dengan pesan yang jelas", async () => {
    const r = await post("/api/analisis", { teks: "PAKSA-429" }, cookie);
    assert.equal(r.status, 429); assert.match((await r.json()).galat, /Kuota Gemini/);
  });
  await uji("analisis dengan poster: format dan ukuran divalidasi", async () => {
    assert.equal((await post("/api/analisis", { berkas: { mime: "text/html", data: "PGgxPg==" } }, cookie)).status, 400);
    assert.equal((await post("/api/analisis", {}, cookie)).status, 400);
    assert.equal((await post("/api/analisis", { berkas: { mime: "application/pdf", data: "A".repeat(2.2 * 1024 * 1024) } }, cookie)).status, 413);
    const r = await post("/api/analisis", { berkas: { mime: "image/png", data: "iVBORw0KGgo=" } }, cookie);
    assert.equal(r.status, 200); assert.equal(permintaanGemini.body.contents[0].parts.at(-1).inlineData.mimeType, "image/png");
  });
  let kode;
  await uji("simpan profil lalu terbaca publik tanpa data rahasia", async () => {
    const r = await post("/api/profil", { posisi: "Data Analyst", perusahaan: "PT Contoh", tampilkanUntuk: true, skor: 82,
      en: { headline: "Operational Data Analyst", summary: "SQL and Python on fleet data." }, id: { headline: "Analis Data Operasional", summary: "SQL dan Python untuk data armada." },
      urutan: ["simulation", "database"] }, cookie);
    assert.equal(r.status, 200); kode = (await r.json()).kode; assert.match(kode, /^pt-contoh-data-analyst-[a-z0-9]{4}$/);
    const p = await f(`/p/${kode}`); assert.equal(p.status, 200); assert.equal(p.headers.get("Access-Control-Allow-Origin"), "*");
    const d = await p.json(); assert.equal(d.en.headline, "Operational Data Analyst"); assert.equal(d.skor, undefined, "skor tidak bocor ke publik");
    assert.deepEqual(d.urutan, ["simulation", "database", "dispatcher", "shift", "mttr"]);
    const l = await (await f("/api/profil", { headers: { Cookie: cookie } })).json(); assert.equal(l.profil[0].kode, kode); assert.equal(l.profil[0].skor, 82);
  });
  await uji("kode tidak valid / tidak ada", async () => {
    assert.equal((await f("/p/..%2Fadmin")).status, 404); assert.equal((await f("/p/tidak-ada-1234")).status, 404);
    assert.equal((await post("/api/profil", { kode: "Ada Spasi!", en: { summary: "a" }, id: { summary: "b" } }, cookie)).status, 400);
  });
  await uji("hapus profil", async () => {
    assert.equal((await f(`/api/profil/${kode}`, { method: "DELETE", headers: { Cookie: cookie, Origin: B } })).status, 200);
    assert.equal((await f(`/p/${kode}`)).status, 404);
  });
  await uji("batas percobaan login (8 gagal -> 429)", async () => {
    const h = { "CF-Connecting-IP": "203.0.113.9" };
    for (let i = 0; i < 8; i++) await post("/api/login", { password: "salah" }, null, h);
    assert.equal((await post("/api/login", { password: PASSWORD }, null, h)).status, 429);
  });
  await uji("logout menghapus cookie", async () => { const r = await post("/api/logout", {}, cookie); assert.match(r.headers.get("Set-Cookie"), /Max-Age=0/); });
  await mf.dispose();
  console.log(`\n${ok} uji lulus`);
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error("GAGAL:", e); process.exit(1); });
