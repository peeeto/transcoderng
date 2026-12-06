/**
 * Pure, typed ports of the legacy `assets/js/functions.js` helpers.
 * Every function is synchronous except the KDFs (bcrypt / scrypt), and none touch the DOM:
 * errors are thrown and presented by the UI layer instead of `alert()`.
 */
import bcrypt from 'bcryptjs';
import cronstrue from 'cronstrue';
import type { lib } from 'crypto-js';
import Base64 from 'crypto-js/enc-base64';
import Hex from 'crypto-js/enc-hex';
import HmacMD5 from 'crypto-js/hmac-md5';
import HmacSHA1 from 'crypto-js/hmac-sha1';
import HmacSHA256 from 'crypto-js/hmac-sha256';
import HmacSHA384 from 'crypto-js/hmac-sha384';
import HmacSHA512 from 'crypto-js/hmac-sha512';
import MD5 from 'crypto-js/md5';
import RIPEMD160 from 'crypto-js/ripemd160';
import SHA1 from 'crypto-js/sha1';
import SHA256 from 'crypto-js/sha256';
import SHA384 from 'crypto-js/sha384';
import SHA512 from 'crypto-js/sha512';
import * as he from 'he';
import { dump, load } from 'js-yaml';
import { scrypt as scryptKdf } from 'scrypt-js';
import formatXml from 'xml-formatter';

export type Transform = (input: string) => string;
export type HashAlgorithm = 'MD5' | 'SHA1' | 'SHA256' | 'SHA384' | 'SHA512' | 'RIPEMD160';
export type Encoding = 'Hex' | 'Base64';

const HASHES: Record<HashAlgorithm, (msg: string) => lib.WordArray> = {
  MD5: (m) => MD5(m),
  SHA1: (m) => SHA1(m),
  SHA256: (m) => SHA256(m),
  SHA384: (m) => SHA384(m),
  SHA512: (m) => SHA512(m),
  RIPEMD160: (m) => RIPEMD160(m),
};

const HMACS: Record<Exclude<HashAlgorithm, 'RIPEMD160'>, (m: string, k: string) => lib.WordArray> = {
  MD5: (m, k) => HmacMD5(m, k),
  SHA1: (m, k) => HmacSHA1(m, k),
  SHA256: (m, k) => HmacSHA256(m, k),
  SHA384: (m, k) => HmacSHA384(m, k),
  SHA512: (m, k) => HmacSHA512(m, k),
};
export type HmacAlgorithm = keyof typeof HMACS;

const enc = (e: Encoding) => (e === 'Hex' ? Hex : Base64);

export const hash = (algo: HashAlgorithm, encoding: Encoding, input: string): string =>
  HASHES[algo](input).toString(enc(encoding));

export const hmac = (algo: HmacAlgorithm, encoding: Encoding, input: string, secret: string): string =>
  HMACS[algo](input, secret).toString(enc(encoding));

// ---- Encode / decode -------------------------------------------------------------------------

const utf8 = new TextEncoder();
const utf8Decoder = new TextDecoder('utf-8', { fatal: true });

const bytesToBinary = (bytes: Uint8Array): string => Array.from(bytes, (b) => String.fromCharCode(b)).join('');
const binaryToBytes = (bin: string): Uint8Array => Uint8Array.from(bin, (c) => c.charCodeAt(0));

export const urlEncode: Transform = (s) => encodeURIComponent(s);
export const urlDecode: Transform = (s) => decodeURIComponent(s);
export const base64Encode: Transform = (s) => btoa(bytesToBinary(utf8.encode(s)));
export const base64Decode: Transform = (s) => utf8Decoder.decode(binaryToBytes(atob(s.trim())));

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export const base32Encode: Transform = (s) => {
  const bytes = utf8.encode(s);
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  while (out.length % 8 !== 0) out += '=';
  return out;
};

export const base32Decode: Transform = (s) => {
  const clean = s.trim().replace(/=+$/, '').toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = B32.indexOf(ch);
    if (idx < 0) throw new Error(`Invalid base32 character: "${ch}"`);
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return utf8Decoder.decode(Uint8Array.from(out));
};

export const hexToBase64: Transform = (s) => Hex.parse(s.trim()).toString(Base64);
export const base64ToHex: Transform = (s) => Base64.parse(s.trim()).toString(Hex);

export const toUpperCase: Transform = (s) => s.toUpperCase();
export const toLowerCase: Transform = (s) => s.toLowerCase();

// ---- UUID / time -----------------------------------------------------------------------------

/** RFC 4122 v4 UUID (legacy used Math.random; this uses the Web Crypto CSPRNG). */
export const uuid = (): string => crypto.randomUUID();

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** Legacy `millisToString`: UTC ISO-8601 with an explicit `+00:00` offset. Non-integers → now. */
export const millisToString = (input: string): string => {
  const trimmed = input.trim();
  const ms = /^-?\d+$/.test(trimmed) ? Number(trimmed) : Date.now();
  const d = new Date(ms);
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}` +
    `.${pad(d.getUTCMilliseconds(), 3)}+00:00`
  );
};

/** Legacy `stringToMillis`: parse an ISO-8601 date; invalid/empty → now. */
export const stringToMillis = (input: string): string => {
  const parsed = Date.parse(input.trim());
  return String(Number.isNaN(parsed) ? Date.now() : parsed);
};

// ---- Formatting ------------------------------------------------------------------------------

/** Pretty-print JSON with 4 spaces; single-quoted pseudo-JSON round-trips with single quotes. */
export const jsonFormat: Transform = (input) => {
  const singleQuoted = input.includes("'");
  const src = singleQuoted ? input.replace(/'/g, '"') : input;
  const out = JSON.stringify(JSON.parse(src), null, 4);
  return singleQuoted ? out.replace(/"/g, "'") : out;
};

export const xmlFormat: Transform = (input) =>
  formatXml(input, { indentation: '    ', collapseContent: true, lineSeparator: '\n' });

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };

function flatten(prefix: string, value: unknown, out: string[]): void {
  if (Array.isArray(value)) {
    value.forEach((v, i) => flatten(`${prefix}.${i}`, v, out));
  } else if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) flatten(prefix ? `${prefix}.${k}` : k, v, out);
  } else {
    out.push(`${prefix}=${String(value)}`);
  }
}

export const yamlToProperties: Transform = (input) => {
  const out: string[] = [];
  flatten('', load(input), out);
  return out.join('\n');
};

/**
 * Properties → YAML. The legacy implementation was an unfinished TODO that returned
 * `[object Object]`; this is a complete implementation (numeric segments become arrays).
 */
export const propertiesToYaml: Transform = (input) => {
  const root: Record<string, Json> = {};
  for (const raw of input.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('!')) continue;
    const eq = line.search(/[=:]/);
    if (eq < 0) throw new Error(`Not a property line: "${line}"`);
    const keys = line.slice(0, eq).trim().split('.');
    const rawValue = line.slice(eq + 1).trim();
    const value: Json = rawValue === '' || rawValue === 'null' ? null : rawValue;
    let node: Record<string, Json> = root;
    keys.forEach((key, i) => {
      if (i === keys.length - 1) {
        node[key] = value;
        return;
      }
      const next = node[key];
      if (next === null || typeof next !== 'object') node[key] = {};
      node = node[key] as Record<string, Json>;
    });
  }
  return dump(arraysFromIndexes(root)).trimEnd();
};

function arraysFromIndexes(node: Json): Json {
  if (node === null || typeof node !== 'object' || Array.isArray(node)) return node;
  const entries = Object.entries(node).map(([k, v]) => [k, arraysFromIndexes(v)] as const);
  const isArray = entries.length > 0 && entries.every(([k], i) => k === String(i));
  return isArray ? entries.map(([, v]) => v) : Object.fromEntries(entries);
}

// ---- HTML entities ---------------------------------------------------------------------------

export interface HtmlEntityOptions {
  named?: boolean;
  decimal?: boolean;
  everything?: boolean;
}

export const htmlEntityEncode = (input: string, o: HtmlEntityOptions = {}): string =>
  he.encode(input, {
    useNamedReferences: !!o.named,
    decimal: !!o.decimal,
    encodeEverything: !!o.everything,
  });

export const htmlEntityDecode: Transform = (input) => he.decode(input);

// ---- JWT / cron ------------------------------------------------------------------------------

const base64Url = (s: string) => s.replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

/** HS256-signed JWT (legacy `jwtPrapare`). */
export const jwtSign = (header: string, payload: string, secret: string): string => {
  const signingInput = `${base64Url(base64Encode(header))}.${base64Url(base64Encode(payload))}`;
  const signature = HmacSHA256(signingInput, secret).toString(Base64);
  return `${signingInput}.${base64Url(signature)}`;
};

export const cronDescribe: Transform = (expr) => cronstrue.toString(expr, { locale: 'en' });

// ---- Password hashing ------------------------------------------------------------------------

export const bcryptHash = (password: string, roundsOrSalt: number | string): Promise<string> =>
  bcrypt.hash(password, roundsOrSalt);

export const bcryptCheck = (password: string, hashed: string): Promise<boolean> =>
  bcrypt.compare(password, hashed);

export interface ScryptParams {
  salt: string;
  N: number;
  r: number;
  p: number;
  keyLength: number;
}

const toBase64 = (bytes: Uint8Array) => btoa(bytesToBinary(bytes));

/**
 * scrypt in the legacy "$<params>$<b64 salt>$<b64 key>" format
 * (params = hex of log2(N)<<16 | r<<8 | p — same as Java's lambdaworks SCryptUtil).
 */
export const scryptHash = async (password: string, { salt, N, r, p, keyLength }: ScryptParams): Promise<string> => {
  if (!Number.isInteger(Math.log2(N)) || N < 2) throw new Error('N must be a power of two > 1');
  const key = await scryptKdf(utf8.encode(password), utf8.encode(salt), N, r, p, keyLength);
  const params = ((Math.log2(N) << 16) | (r << 8) | p).toString(16);
  return `$${params}$${btoa(salt)}$${toBase64(key)}`;
};

export const scryptCheck = async (password: string, hashed: string): Promise<boolean> => {
  const parts = hashed.trim().split('$');
  if (parts.length !== 4) throw new Error('Invalid scrypt hash format, expected $params$salt$key');
  const params = parseInt(parts[1], 16);
  const expected = parts[3];
  const keyLength = binaryToBytes(atob(expected)).length;
  const actual = await scryptHash(password, {
    salt: atob(parts[2]),
    N: 2 ** ((params >> 16) & 0xffff),
    r: (params >> 8) & 0xff,
    p: params & 0xff,
    keyLength,
  });
  return actual.split('$')[3] === expected;
};
