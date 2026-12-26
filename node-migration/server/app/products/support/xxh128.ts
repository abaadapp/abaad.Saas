/** C14 — XXH3 ‏128 بت بلا بذرة (hash('xxh128') في PHP): البصمةُ التي يكتبها Laravel في فهرس الصور، وليست في node:crypto. لما طولُه 17 بايتًا فأكثر (أصغرُ PNG أطولُ منها) */
const SECRET = Buffer.from(
  'b8fe6c3923a44bbe7c01812cf721ad1cded46de9839097db7240a4a4b7b3671fcb79e64eccc0e578825ad07dccff7221b8084674f743248ee03590e6813a264c3c2852bb91c300cb88d0658b1b532ea371644897a20df94e3819ef46a9deacd8a8fa763fe39c343ff9dcbbc7c70b4f1d8a51e04bcdb45931c89f7ec9d9787364eac5ac8334d3ebc3c581a0fffa1363eb170ddd51b7f0da49d316552629d4689e2b16be587d47a1fc8ff8b8d17ad031ce45cb3a8f95160428afd7fbcabb4b407e',
  'hex'
)
const M = (1n << 64n) - 1n, u = (x: bigint) => x & M, key = (at: number) => SECRET.readBigUInt64LE(at)
const P1 = 0x9e3779b185ebca87n, P2 = 0xc2b2ae3d27d4eb4fn, P3 = 0x165667b19e3779f9n, P4 = 0x85ebca77c2b2ae63n, P5 = 0x27d4eb2f165667c5n, Q1 = 0x9e3779b1, Q2 = 0x85ebca77n, Q3 = 0xc2b2ae3dn
const fold = (a: bigint, b: bigint) => { const p = a * b; return (p & M) ^ (p >> 64n) }
const avalanche = (h: bigint) => { h ^= h >> 37n; h = u(h * 0x165667919e3779f9n); return h ^ (h >> 32n) }
const hex = (lo: bigint, hi: bigint) => hi.toString(16).padStart(16, '0') + lo.toString(16).padStart(16, '0')

export function xxh128(b: Buffer): string {
  const n = b.length
  if (n < 17) throw new Error('xxh128: input shorter than 17 bytes')
  return n <= 240 ? short(b, n) : long(b, n)
}
function short(b: Buffer, n: number): string {
  const r = (at: number) => b.readBigUInt64LE(at), mix = (at: number, s: number) => fold(r(at) ^ key(s), r(at + 8) ^ key(s + 8))
  let lo = u(BigInt(n) * P1), hi = 0n
  const pair = (x: number, y: number, s: number) => { lo = u(lo + mix(x, s)) ^ u(r(y) + r(y + 8)); hi = u(hi + mix(y, s + 16)) ^ u(r(x) + r(x + 8)) }
  if (n <= 128) for (let i = n > 96 ? 3 : n > 64 ? 2 : n > 32 ? 1 : 0; i >= 0; i--) pair(16 * i, n - 16 * (i + 1), 32 * i)
  else {
    for (let i = 32; i < 160; i += 32) pair(i - 32, i - 16, i - 32)
    lo = avalanche(lo); hi = avalanche(hi)
    for (let i = 160; i <= n; i += 32) pair(i - 32, i - 16, 3 + i - 160)
    pair(n - 16, n - 32, 103)
  }
  return hex(avalanche(u(lo + hi)), u(-avalanche(u(lo * P1 + hi * P4 + BigInt(n) * P2))))
}
/** المراكمُ الثمانية نصفين من 32 بتًا: BigInt لكلّ ثمانية بايتات بطيءٌ على ملفٍّ من ميغابايتات */
function long(b: Buffer, n: number): string {
  const lo = new Uint32Array(8), hi = new Uint32Array(8), K = new Uint32Array(48)
  ;[Q3, P1, P2, P3, P4, Q2, P5, BigInt(Q1)].forEach((x, i) => { lo[i] = Number(x & 0xffffffffn); hi[i] = Number(x >> 32n) })
  const add = (i: number, l: number, h: number) => { const s = lo[i] + l; lo[i] = s; hi[i] = hi[i] + h + (s > 0xffffffff ? 1 : 0) }
  /** ‎a × b‎ إلى 64 بتًا: [الأدنى، الأعلى] في top وlow */
  let low = 0, top = 0
  const times = (a: number, c: number) => {
    const al = a & 0xffff, ah = a >>> 16, cl = c & 0xffff, ch = c >>> 16, x = al * cl, y = ah * cl + (x >>> 16), z = al * ch + (y & 0xffff)
    low = ((z << 16) | (x & 0xffff)) >>> 0
    top = ah * ch + Math.floor(y / 65536) + Math.floor(z / 65536)
  }
  const stripe = (at: number, s: number) => {
    for (let i = 0; i < 16; i++) K[i] = SECRET.readUInt32LE(s + 4 * i)
    for (let i = 0; i < 8; i++) {
      const l = b.readUInt32LE(at + 8 * i), h = b.readUInt32LE(at + 8 * i + 4)
      add(i ^ 1, l, h)
      times((l ^ K[2 * i]) >>> 0, (h ^ K[2 * i + 1]) >>> 0)
      add(i, low, top)
    }
  }
  const scramble = () => {
    for (let i = 0; i < 8; i++) {
      const l = (lo[i] ^ (hi[i] >>> 15) ^ SECRET.readUInt32LE(128 + 8 * i)) >>> 0, h = (hi[i] ^ SECRET.readUInt32LE(132 + 8 * i)) >>> 0
      times(l, Q1)
      lo[i] = low
      hi[i] = top + (Math.imul(h, Q1) >>> 0)
    }
  }
  const blocks = Math.floor((n - 1) / 1024)
  for (let k = 0; k < blocks; k++) { for (let i = 0; i < 16; i++) stripe(k * 1024 + i * 64, i * 8); scramble() }
  for (let i = 0, left = Math.floor((n - 1 - blocks * 1024) / 64); i < left; i++) stripe(blocks * 1024 + i * 64, i * 8)
  stripe(n - 64, 121)
  const acc = (i: number) => (BigInt(hi[i]) << 32n) | BigInt(lo[i])
  const merge = (s: number, start: bigint) => { let r = start; for (let i = 0; i < 4; i++) r = u(r + fold(acc(2 * i) ^ key(s + 16 * i), acc(2 * i + 1) ^ key(s + 16 * i + 8))); return avalanche(r) }
  return hex(merge(11, u(BigInt(n) * P1)), merge(117, M ^ u(BigInt(n) * P2)))
}
