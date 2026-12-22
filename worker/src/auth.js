// Autentikasi admin: hash PBKDF2, sesi cookie bertanda tangan HMAC, batas percobaan login.
const enc = new TextEncoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const b64url = buf => b64(buf).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

function samaPersis(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

// format: pbkdf2-sha256$<iterasi>$<salt base64>$<hash base64>  (dibuat oleh panel "Pengaturan awal" di console)
export async function cekPassword(password, tersimpan) {
  const [algo, iter, salt, hash] = String(tersimpan || "").split("$");
  if (algo !== "pbkdf2-sha256" || !iter || !salt || !hash) return false;
  const kunci = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: unb64(salt), iterations: Number(iter) }, kunci, 256);
  return samaPersis(new Uint8Array(bits), unb64(hash));
}

async function hmac(rahasia, data) {
  const k = await crypto.subtle.importKey("raw", enc.encode(rahasia), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
}

export const LAMA_SESI = 12 * 3600; // detik

export async function buatSesi(rahasia) {
  const isi = b64url(enc.encode(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + LAMA_SESI })));
  return `${isi}.${await hmac(rahasia, isi)}`;
}

export async function cekSesi(request, rahasia) {
  if (!rahasia) return false;
  const m = /(?:^|;\s*)sesi=([^;]+)/.exec(request.headers.get("Cookie") || "");
  if (!m) return false;
  const [isi, tanda] = m[1].split(".");
  if (!isi || !tanda) return false;
  if (!samaPersis(enc.encode(await hmac(rahasia, isi)), enc.encode(tanda))) return false;
  try {
    const { exp } = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(isi.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0))));
    return typeof exp === "number" && exp > Date.now() / 1000;
  } catch { return false; }
}

export const cookieSesi = token => `sesi=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${LAMA_SESI}`;
export const cookieHapus = "sesi=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0";

// maksimal 8 percobaan gagal per IP per 15 menit (KV, cukup untuk satu admin)
const BATAS = 8;
export async function terlaluBanyak(kv, ip) { return Number(await kv.get(`rl:${ip}`)) >= BATAS; }
export async function catatGagal(kv, ip) {
  const n = Number(await kv.get(`rl:${ip}`)) || 0;
  await kv.put(`rl:${ip}`, String(n + 1), { expirationTtl: 900 });
}
export async function resetGagal(kv, ip) { await kv.delete(`rl:${ip}`); }
