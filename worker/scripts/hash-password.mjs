// Membuat nilai ADMIN_PASSWORD_HASH. Pakai: npm run hash -- "password-anda"
// lalu: npx wrangler secret put ADMIN_PASSWORD_HASH  (tempel hasilnya)
import { webcrypto as crypto } from "node:crypto";

const password = process.argv[2];
if (!password || password.length < 12) {
  console.error("Pakai password minimal 12 karakter: npm run hash -- \"password-anda\"");
  process.exit(1);
}
const ITERASI = 100000; // batas maksimum PBKDF2 di Cloudflare Workers
const salt = crypto.getRandomValues(new Uint8Array(16));
const kunci = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERASI }, kunci, 256);
const b64 = u => Buffer.from(u).toString("base64");
console.log(`pbkdf2-sha256$${ITERASI}$${b64(salt)}$${b64(new Uint8Array(bits))}`);
