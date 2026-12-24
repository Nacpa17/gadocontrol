// ══════════════════════════════════════════════════════════════════════════════
// O PEDAÇO DO NODE QUE O PROGRAMA USA, PARA O NAVEGADOR DO CELULAR (7.0)
// ══════════════════════════════════════════════════════════════════════════════
// licenca.js, ajuda.js e tempo.js são os MESMOS arquivos do programa do computador. Eles pedem "crypto", "fs" e
// "Buffer" ao Node. Aqui fica o que eles usam, escrito em JavaScript puro:
//   SHA-256, SHA-512, HMAC, conferência de assinatura Ed25519 e scrypt (a senha do Escritório).
// O navegador tem parte disso pronto, mas só com resposta demorada (promessa) e nem todos têm Ed25519.
// Os testes comparam cada função com a do Node.
'use strict';
(function (raiz) {
  const enc = new TextEncoder(), dec = new TextDecoder('utf-8');
  const bytes = v => (v instanceof Uint8Array ? v : ArrayBuffer.isView(v) ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : enc.encode(String(v)));
  const junta = l => { let n = 0; l.forEach(x => { n += x.length; }); const r = new Uint8Array(n); let p = 0; l.forEach(x => { r.set(x, p); p += x.length; }); return r; };
  const hex = b => { let s = ''; for (let i = 0; i < b.length; i++) s += (b[i] < 16 ? '0' : '') + b[i].toString(16); return s; };
  const deHex = s => { const r = new Uint8Array(s.length >> 1); for (let i = 0; i < r.length; i++) r[i] = parseInt(s.substr(i * 2, 2), 16); return r; };
  const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); };
  const deB64 = s => { const t = atob(String(s).replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/]/g, '')), r = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) r[i] = t.charCodeAt(i); return r; };

  // ── Buffer: só o que os módulos usam ────────────────────────────────────────
  class Buf extends Uint8Array {
    toString(como) { return como === 'hex' ? hex(this) : como === 'base64' ? b64(this) : como === 'base64url' ? b64(this).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : dec.decode(this); }
  }
  const faz = b => { const r = new Buf(b.length); r.set(b); return r; };
  const Buffer = { from: (v, como) => faz(typeof v !== 'string' ? bytes(v) : como === 'hex' ? deHex(v) : como === 'base64' || como === 'base64url' ? deB64(v) : enc.encode(v)), concat: l => faz(junta(l)) };

  // ── SHA-256 ─────────────────────────────────────────────────────────────────
  const K = new Uint32Array(64), INICIO = new Uint32Array(8);
  { const primos = []; for (let n = 2; primos.length < 64; n++) if (primos.every(p => n % p)) primos.push(n); const f = x => Math.floor((x - Math.floor(x)) * 4294967296) >>> 0; primos.forEach((p, i) => { K[i] = f(Math.cbrt(p)); if (i < 8) INICIO[i] = f(Math.sqrt(p)); }); }
  const W = new Uint32Array(64);
  function sha256(dado) {
    const b = bytes(dado), n = b.length, fim = ((n + 72) >> 6) << 6, m = new Uint8Array(fim); m.set(b); m[n] = 128; const v = new DataView(m.buffer); v.setUint32(fim - 8, Math.floor(n / 536870912)); v.setUint32(fim - 4, (n << 3) >>> 0);
    const H = INICIO.slice();
    for (let o = 0; o < fim; o += 64) {
      for (let t = 0; t < 16; t++) W[t] = v.getUint32(o + t * 4);
      for (let t = 16; t < 64; t++) { const x = W[t - 15], y = W[t - 2]; W[t] = (W[t - 16] + W[t - 7] + ((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ (x >>> 3)) + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ (y >>> 10))) >>> 0; }
      let [a, c, d, e, f, g, h, i] = H;
      for (let t = 0; t < 64; t++) {
        const t1 = (i + ((f >>> 6 | f << 26) ^ (f >>> 11 | f << 21) ^ (f >>> 25 | f << 7)) + ((f & g) ^ (~f & h)) + K[t] + W[t]) | 0, t2 = (((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + ((a & c) ^ (a & d) ^ (c & d))) | 0;
        i = h; h = g; g = f; f = (e + t1) >>> 0; e = d; d = c; c = a; a = (t1 + t2) >>> 0;
      }
      H[0] += a; H[1] += c; H[2] += d; H[3] += e; H[4] += f; H[5] += g; H[6] += h; H[7] += i;
    }
    const r = new Uint8Array(32), rv = new DataView(r.buffer); H.forEach((x, k) => rv.setUint32(k * 4, x)); return r;
  }
  function hmac256(chave, dado) {
    let k = bytes(chave); if (k.length > 64) k = sha256(k); const a = new Uint8Array(64).fill(0x36), b = new Uint8Array(64).fill(0x5c); for (let i = 0; i < k.length; i++) { a[i] ^= k[i]; b[i] ^= k[i]; }
    return sha256(junta([b, sha256(junta([a, bytes(dado)]))]));
  }

  // ── SHA-512 (só para textos curtos: a conferência da licença) ───────────────
  const M64 = (1n << 64n) - 1n; let K512 = null, H512 = null;
  function raizInteira(x, grau) { let a = 0n, b = 1n << 80n; const e = BigInt(grau); while (b - a > 1n) { const m = (a + b) >> 1n; if (m ** e <= x) a = m; else b = m; } return a; }   // parte inteira da raiz
  function sha512(dado) {
    if (!K512) { const primos = []; for (let n = 2; primos.length < 80; n++) if (primos.every(p => n % p)) primos.push(n); K512 = primos.map(p => raizInteira(BigInt(p) << 192n, 3) & M64); H512 = primos.slice(0, 8).map(p => raizInteira(BigInt(p) << 128n, 2) & M64); }
    const b = bytes(dado), n = b.length, fim = ((n + 144) >> 7) << 7, m = new Uint8Array(fim); m.set(b); m[n] = 128; const v = new DataView(m.buffer); v.setBigUint64(fim - 8, BigInt(n) * 8n);
    const H = H512.slice(), w = new Array(80), g = (x, k) => ((x >> BigInt(k)) | (x << BigInt(64 - k))) & M64;
    for (let o = 0; o < fim; o += 128) {
      for (let t = 0; t < 16; t++) w[t] = v.getBigUint64(o + t * 8);
      for (let t = 16; t < 80; t++) { const x = w[t - 15], y = w[t - 2]; w[t] = (w[t - 16] + w[t - 7] + (g(x, 1) ^ g(x, 8) ^ (x >> 7n)) + (g(y, 19) ^ g(y, 61) ^ (y >> 6n))) & M64; }
      let [a, c, d, e, f, h, i, j] = H;
      for (let t = 0; t < 80; t++) { const t1 = (j + (g(f, 14) ^ g(f, 18) ^ g(f, 41)) + ((f & h) ^ (~f & M64 & i)) + K512[t] + w[t]) & M64, t2 = ((g(a, 28) ^ g(a, 34) ^ g(a, 39)) + ((a & c) ^ (a & d) ^ (c & d))) & M64; j = i; i = h; h = f; f = (e + t1) & M64; e = d; d = c; c = a; a = (t1 + t2) & M64; }
      [a, c, d, e, f, h, i, j].forEach((x, k) => { H[k] = (H[k] + x) & M64; });
    }
    const r = new Uint8Array(64), rv = new DataView(r.buffer); H.forEach((x, k) => rv.setBigUint64(k * 8, x)); return r;
  }

  // ── Ed25519: só conferir. Quem assina é a planilha do dono. ─────────────────
  const P = (1n << 255n) - 19n, L = (1n << 252n) + 27742317777372353535851937790883648493n;
  const mod = (x, m = P) => { const r = x % m; return r < 0n ? r + m : r; };
  const pot = (x, e) => { let r = 1n; x = mod(x); while (e > 0n) { if (e & 1n) r = r * x % P; x = x * x % P; e >>= 1n; } return r; };
  const inv = x => pot(x, P - 2n), D = mod(-121665n * inv(121666n)), I = pot(2n, (P - 1n) / 4n);
  const numero = b => { let r = 0n; for (let i = b.length - 1; i >= 0; i--) r = (r << 8n) | BigInt(b[i]); return r; };
  function ponto(b) {   // 32 bytes -> ponto da curva; null quando não é um ponto
    const c = Uint8Array.from(b), sinal = c[31] >> 7; c[31] &= 127; const y = numero(c); if (y >= P) return null;
    const y2 = y * y % P, u = mod(y2 - 1n), v = mod(D * y2 + 1n); let x = u * pot(v, 3n) % P * pot(u * pot(v, 7n), (P - 5n) / 8n) % P; const t = v * x % P * x % P;
    if (t !== u) { if (t === mod(-u)) x = x * I % P; else return null; } if (x === 0n && sinal) return null; if (Number(x & 1n) !== sinal) x = P - x; return [x, y, 1n, x * y % P];
  }
  const soma = (p, q) => { const a = mod((p[1] - p[0]) * (q[1] - q[0])), b = (p[1] + p[0]) * (q[1] + q[0]) % P, c = 2n * p[3] * q[3] % P * D % P, d = 2n * p[2] * q[2] % P, e = b - a, f = d - c, g = d + c, h = b + a; return [mod(e * f), mod(g * h), mod(f * g), mod(e * h)]; };
  const vezes = (p, n) => { let r = [0n, 1n, 1n, 0n]; while (n > 0n) { if (n & 1n) r = soma(r, p); p = soma(p, p); n >>= 1n; } return r; };
  const BASE = ponto(deHex('5866666666666666666666666666666666666666666666666666666666666666'));
  function confere(msg, publica, assinatura) {
    if (publica.length !== 32 || assinatura.length !== 64) return false; const A = ponto(publica), R = ponto(assinatura.subarray(0, 32)), s = numero(assinatura.subarray(32)); if (!A || !R || s >= L) return false;
    const h = numero(sha512(junta([assinatura.subarray(0, 32), publica, bytes(msg)]))) % L, e = vezes(BASE, s), d = soma(R, vezes(A, h)); return mod(e[0] * d[2] - d[0] * e[2]) === 0n && mod(e[1] * d[2] - d[1] * e[2]) === 0n;
  }

  // ── scrypt: a senha do Escritório vale no computador e no celular ───────────
  function pbkdf2(senha, sal, tam) { const r = new Uint8Array(tam); for (let i = 1, p = 0; p < tam; i++) { const u = hmac256(senha, junta([sal, new Uint8Array([i >>> 24, i >>> 16, i >>> 8, i])])); r.set(u.subarray(0, Math.min(32, tam - p)), p); p += 32; } return r; }
  function salsa(B) {   // variáveis soltas em vez de laço: é o que mais demora na senha
    let t, x0 = B[0], x1 = B[1], x2 = B[2], x3 = B[3], x4 = B[4], x5 = B[5], x6 = B[6], x7 = B[7], x8 = B[8], x9 = B[9], x10 = B[10], x11 = B[11], x12 = B[12], x13 = B[13], x14 = B[14], x15 = B[15];
    for (let i = 0; i < 4; i++) { t = (x0 + x12) | 0; x4 ^= t << 7 | t >>> 25; t = (x4 + x0) | 0; x8 ^= t << 9 | t >>> 23; t = (x8 + x4) | 0; x12 ^= t << 13 | t >>> 19; t = (x12 + x8) | 0; x0 ^= t << 18 | t >>> 14; t = (x5 + x1) | 0; x9 ^= t << 7 | t >>> 25; t = (x9 + x5) | 0; x13 ^= t << 9 | t >>> 23; t = (x13 + x9) | 0; x1 ^= t << 13 | t >>> 19; t = (x1 + x13) | 0; x5 ^= t << 18 | t >>> 14; t = (x10 + x6) | 0; x14 ^= t << 7 | t >>> 25; t = (x14 + x10) | 0; x2 ^= t << 9 | t >>> 23; t = (x2 + x14) | 0; x6 ^= t << 13 | t >>> 19; t = (x6 + x2) | 0; x10 ^= t << 18 | t >>> 14; t = (x15 + x11) | 0; x3 ^= t << 7 | t >>> 25; t = (x3 + x15) | 0; x7 ^= t << 9 | t >>> 23; t = (x7 + x3) | 0; x11 ^= t << 13 | t >>> 19; t = (x11 + x7) | 0; x15 ^= t << 18 | t >>> 14; t = (x0 + x3) | 0; x1 ^= t << 7 | t >>> 25; t = (x1 + x0) | 0; x2 ^= t << 9 | t >>> 23; t = (x2 + x1) | 0; x3 ^= t << 13 | t >>> 19; t = (x3 + x2) | 0; x0 ^= t << 18 | t >>> 14; t = (x5 + x4) | 0; x6 ^= t << 7 | t >>> 25; t = (x6 + x5) | 0; x7 ^= t << 9 | t >>> 23; t = (x7 + x6) | 0; x4 ^= t << 13 | t >>> 19; t = (x4 + x7) | 0; x5 ^= t << 18 | t >>> 14; t = (x10 + x9) | 0; x11 ^= t << 7 | t >>> 25; t = (x11 + x10) | 0; x8 ^= t << 9 | t >>> 23; t = (x8 + x11) | 0; x9 ^= t << 13 | t >>> 19; t = (x9 + x8) | 0; x10 ^= t << 18 | t >>> 14; t = (x15 + x14) | 0; x12 ^= t << 7 | t >>> 25; t = (x12 + x15) | 0; x13 ^= t << 9 | t >>> 23; t = (x13 + x12) | 0; x14 ^= t << 13 | t >>> 19; t = (x14 + x13) | 0; x15 ^= t << 18 | t >>> 14; }
    B[0] = (B[0] + x0) | 0; B[1] = (B[1] + x1) | 0; B[2] = (B[2] + x2) | 0; B[3] = (B[3] + x3) | 0; B[4] = (B[4] + x4) | 0; B[5] = (B[5] + x5) | 0; B[6] = (B[6] + x6) | 0; B[7] = (B[7] + x7) | 0; B[8] = (B[8] + x8) | 0; B[9] = (B[9] + x9) | 0; B[10] = (B[10] + x10) | 0; B[11] = (B[11] + x11) | 0; B[12] = (B[12] + x12) | 0; B[13] = (B[13] + x13) | 0; B[14] = (B[14] + x14) | 0; B[15] = (B[15] + x15) | 0;
  }
  function scrypt(senha, sal, tam, { N, r, p }) {
    const t = 32 * r, B = pbkdf2(bytes(senha), bytes(sal), p * t * 4), dv = new DataView(B.buffer), V = new Int32Array(N * t), X = new Int32Array(t), Y = new Int32Array(t), T = new Int32Array(16);
    const mistura = () => { for (let i = 0; i < 16; i++) T[i] = X[t - 16 + i]; for (let i = 0; i < 2 * r; i++) { for (let j = 0; j < 16; j++) T[j] ^= X[i * 16 + j]; salsa(T); Y.set(T, ((i & 1) * r + (i >> 1)) * 16); } X.set(Y); };
    for (let q = 0; q < p; q++) {
      const o = q * t * 4; for (let i = 0; i < t; i++) X[i] = dv.getInt32(o + i * 4, true); for (let i = 0; i < N; i++) { V.set(X, i * t); mistura(); }
      for (let i = 0; i < N; i++) { const j = (X[t - 16] >>> 0) % N * t; for (let k = 0; k < t; k++) X[k] ^= V[j + k]; mistura(); } for (let i = 0; i < t; i++) dv.setInt32(o + i * 4, X[i], true);
    }
    return pbkdf2(bytes(senha), B, tam);
  }

  // ── a mesma cara do "crypto" do Node ────────────────────────────────────────
  const acumula = fn => { const l = []; const o = { update: x => { l.push(bytes(x)); return o; }, digest: como => { const r = faz(fn(junta(l))); return como ? r.toString(como) : r; } }; return o; };
  const vistas = new Map();   // a mesma licença é conferida várias vezes por tela: guarda a resposta
  const crypto = {
    createHash: () => acumula(sha256), createHmac: (_, k) => acumula(d => hmac256(k, d)),
    createPublicKey: o => { const k = bytes(o.key); if (k.length !== 44) throw new Error('chave pública inválida'); return k.slice(12); },
    verify: (_, msg, publica, ass) => { const c = hex(bytes(msg)) + '.' + hex(bytes(ass)) + '.' + hex(publica); if (!vistas.has(c)) { if (vistas.size > 40) vistas.clear(); vistas.set(c, confere(bytes(msg), publica, bytes(ass))); } return vistas.get(c); },
    randomBytes: n => faz(raiz.crypto.getRandomValues(new Uint8Array(n))), scryptSync: (senha, sal, tam, o) => faz(scrypt(senha, sal, tam, o)),
  };
  raiz.GC_NODE = { crypto, Buffer, sha256, sha512, confere, scrypt, hex, bytes };
})(typeof window !== 'undefined' ? window : globalThis);
