export const ITERATIONS = 600_000;

const enc = new TextEncoder();
const dec = new TextDecoder();
const AES = { name: 'AES-GCM', length: 256 };
const MIN_PAD = 4096;

const ENTROPY_LIMIT = 65536;

export function randomBytes(n) {
  const bytes = new Uint8Array(n);
  for (let i = 0; i < n; i += ENTROPY_LIMIT) {
    crypto.getRandomValues(bytes.subarray(i, i + ENTROPY_LIMIT));
  }
  return bytes;
}

export function toB64(bytes) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (let i = 0; i < view.length; i += 0x8000) {
    s += String.fromCharCode(...view.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

export function fromB64(str) {
  return Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
}

export async function deriveKek(secret, salt, iterations = ITERATIONS) {
  const base = await crypto.subtle.importKey('raw', enc.encode(secret.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    AES,
    false,
    ['wrapKey', 'unwrapKey']
  );
}

export function randomKek() {
  return crypto.subtle.generateKey(AES, false, ['wrapKey', 'unwrapKey']);
}

export function newMasterKey() {
  return crypto.subtle.generateKey(AES, true, ['encrypt', 'decrypt']);
}

export async function wrapKey(mk, kek) {
  const iv = randomBytes(12);
  const key = await crypto.subtle.wrapKey('raw', mk, kek, { name: 'AES-GCM', iv });
  return { iv: toB64(iv), key: toB64(key) };
}

export function unwrapKey(wrapped, kek) {
  return crypto.subtle.unwrapKey(
    'raw',
    fromB64(wrapped.key),
    kek,
    { name: 'AES-GCM', iv: fromB64(wrapped.iv) },
    AES,
    true,
    ['encrypt', 'decrypt']
  );
}

export async function exportKey(mk) {
  return toB64(await crypto.subtle.exportKey('raw', mk));
}

export function importKey(b64) {
  return crypto.subtle.importKey('raw', fromB64(b64), AES, true, ['encrypt', 'decrypt']);
}

// Padded sizes go 4, 6, 8, 12, 16, 24, 32 KB…: never more than half padding.
function bucket(n) {
  let size = MIN_PAD;
  while (size < n) size = size & (size - 1) ? (size / 3) * 4 : size * 1.5;
  return size;
}

// Vaults are compressed before encryption. The top bit of the stored length
// marks it, so vaults saved before compression still open.
const COMPRESSED = 0x80000000;

async function transform(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

export async function seal(mk, value, minBytes = 0) {
  const body = await transform(enc.encode(JSON.stringify(value)), new CompressionStream('deflate-raw'));
  const size = bucket(Math.max(body.length + 4, minBytes));
  const padded = randomBytes(size);
  new DataView(padded.buffer).setUint32(0, body.length + COMPRESSED);
  padded.set(body, 4);
  const iv = randomBytes(12);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, mk, padded);
  return { iv: toB64(iv), data: toB64(data) };
}

export async function open(mk, box) {
  const plain = new Uint8Array(
    await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(box.iv) }, mk, fromB64(box.data))
  );
  const head = new DataView(plain.buffer).getUint32(0);
  const body = plain.subarray(4, 4 + (head % COMPRESSED));
  return JSON.parse(dec.decode(head >= COMPRESSED ? await transform(body, new DecompressionStream('deflate-raw')) : body));
}

export function boxSize(box) {
  return fromB64(box.data).length - 16;
}

export function noiseBox(size) {
  return { iv: toB64(randomBytes(12)), data: toB64(randomBytes(size + 16)) };
}

const ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ0123456789';

export function recoveryCode() {
  const bytes = randomBytes(20);
  const chars = Array.from(bytes, (b) => ALPHABET[b % 32]).join('');
  return chars.match(/.{5}/g).join('-');
}

export function normalizeRecoveryCode(input) {
  const raw = String(input).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return (raw.match(/.{1,5}/g) || []).join('-');
}

export function strength(passphrase) {
  const p = passphrase || '';
  const words = p.trim().split(/\s+/).filter((w) => w.length >= 3).length;
  let pool = 0;
  if (/[a-z]/.test(p)) pool += 26;
  if (/[A-Z]/.test(p)) pool += 26;
  if (/[0-9]/.test(p)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(p)) pool += 33;
  const repeats = p.length - new Set(p).size;
  const bits = Math.max(0, p.length - repeats / 2) * Math.log2(Math.max(pool, 1));
  const score = bits < 35 ? 0 : bits < 50 ? 1 : bits < 65 ? 2 : bits < 85 ? 3 : 4;
  const label = ['Too weak', 'Weak', 'Fair', 'Strong', 'Very strong'][score];
  return { score, label, words };
}

export function similar(a, b) {
  const x = a.toLowerCase().replace(/\s+/g, '');
  const y = b.toLowerCase().replace(/\s+/g, '');
  if (!x || !y) return false;
  if (x.includes(y) || y.includes(x)) return true;
  return distance(x, y) <= Math.max(2, Math.floor(Math.min(x.length, y.length) / 4));
}

function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}
