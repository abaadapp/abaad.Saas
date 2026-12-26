/** C5 — ‎hash('xxh128', $s)‎ (XXH3، البذرةُ صفر). القصيرُ بـBigInt، والطويلُ بأنصافٍ من 32 خانة لأنّ الكتالوج ميغابايتات */
const SECRET = Buffer.from(
  'b8fe6c3923a44bbe7c01812cf721ad1cded46de9839097db7240a4a4b7b3671fcb79e64eccc0e578825ad07dccff7221b8084674f743248ee03590e6813a264c3c2852bb91c300cb88d0658b1b532ea371644897a20df94e3819ef46a9deacd8a8fa763fe39c343ff9dcbbc7c70b4f1d8a51e04bcdb45931c89f7ec9d9787364eac5ac8334d3ebc3c581a0fffa1363eb170ddd51b7f0da49d316552629d4689e2b16be587d47a1fc8ff8b8d17ad031ce45cb3a8f95160428afd7fbcabb4b407e',
  'hex'
)
const M = 0xffffffffffffffffn
const P32 = [0x9e3779b1n, 0x85ebca77n, 0xc2b2ae3dn]
const P64 = [0x9e3779b185ebca87n, 0xc2b2ae3d27d4eb4fn, 0x165667b19e3779f9n, 0x85ebca77c2b2ae63n, 0x27d4eb2f165667c5n]
const s64 = (at: number) => SECRET.readBigUInt64LE(at)
const s32 = (at: number) => BigInt(SECRET.readUInt32LE(at))
const swap64 = (x: bigint) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(x); return b.readBigUInt64BE() }
const fold = (a: bigint, b: bigint) => { const p = a * b; return (p & M) ^ (p >> 64n) }
const avalanche = (h: bigint) => { h ^= h >> 37n; h = (h * 0x165667919e3779f9n) & M; return h ^ (h >> 32n) }
const avalanche64 = (h: bigint) => { h ^= h >> 33n; h = (h * P64[1]) & M; h ^= h >> 29n; h = (h * P64[2]) & M; return h ^ (h >> 32n) }
type Pair = [high: bigint, low: bigint]

function tiny(b: Buffer): Pair {
  const n = b.length
  if (n === 0) return [avalanche64(s64(80) ^ s64(88)), avalanche64(s64(64) ^ s64(72))]
  if (n < 4) {
    const lo = ((b[0] << 16) | (b[n >> 1] << 24) | b[n - 1] | (n << 8)) >>> 0
    const sw = (((lo & 0xff) << 24) | ((lo & 0xff00) << 8) | ((lo >>> 8) & 0xff00) | (lo >>> 24)) >>> 0
    const hi = ((sw << 13) | (sw >>> 19)) >>> 0
    return [avalanche64(BigInt(hi) ^ s32(8) ^ s32(12)), avalanche64(BigInt(lo) ^ s32(0) ^ s32(4))]
  }
  if (n <= 8) {
    const keyed = (BigInt(b.readUInt32LE(0)) + (BigInt(b.readUInt32LE(n - 4)) << 32n)) ^ s64(16) ^ s64(24)
    const m = keyed * (P64[0] + BigInt(n << 2))
    let lo = m & M
    const hi = ((m >> 64n) + (lo << 1n)) & M
    lo ^= hi >> 3n
    lo ^= lo >> 35n
    lo = (lo * 0x9fb21c651e98df25n) & M
    return [avalanche(hi), lo ^ (lo >> 28n)]
  }
  const a = b.readBigUInt64LE(0)
  let z = b.readBigUInt64LE(n - 8)
  const m = (a ^ z ^ s64(32) ^ s64(40)) * P64[0]
  let lo = ((m & M) + (BigInt(n - 1) << 54n)) & M
  z ^= s64(48) ^ s64(56)
  const hi = ((m >> 64n) + z + (z & 0xffffffffn) * (P32[1] - 1n)) & M
  lo ^= swap64(hi)
  const h = lo * P64[1]
  return [avalanche(((h >> 64n) + hi * P64[1]) & M), avalanche(h & M)]
}
function medium(b: Buffer): Pair {
  const n = b.length
  const r = (at: number) => b.readBigUInt64LE(at)
  const mix16 = (at: number, s: number) => fold(r(at) ^ s64(s), r(at + 8) ^ s64(s + 8))
  let lo = (BigInt(n) * P64[0]) & M
  let hi = 0n
  const mix32 = (x: number, y: number, s: number) => {
    lo = ((lo + mix16(x, s)) & M) ^ ((r(y) + r(y + 8)) & M)
    hi = ((hi + mix16(y, s + 16)) & M) ^ ((r(x) + r(x + 8)) & M)
  }
  if (n <= 128) for (let k = Math.ceil(n / 32) - 1; k >= 0; k--) mix32(16 * k, n - 16 * (k + 1), 32 * k)
  else {
    for (let i = 32; i < 160; i += 32) mix32(i - 32, i - 16, i - 32)
    lo = avalanche(lo)
    hi = avalanche(hi)
    for (let i = 160; i <= n; i += 32) mix32(i - 32, i - 16, 3 + i - 160)
    mix32(n - 16, n - 32, 103)
  }
  return [(M + 1n - avalanche((lo * P64[0] + hi * P64[3] + BigInt(n) * P64[1]) & M)) & M, avalanche((lo + hi) & M)]
}
const SEC = new Uint32Array(192)
for (let i = 0; i + 4 <= 192; i++) SEC[i] = SECRET.readUInt32LE(i)
function long(b: Buffer): Pair {
  const n = b.length
  const init = [P32[2], P64[0], P64[1], P64[2], P64[3], P32[1], P64[4], P32[0]]
  const L = new Uint32Array(8)
  const H = new Uint32Array(8)
  init.forEach((v, i) => { L[i] = Number(v & 0xffffffffn); H[i] = Number(v >> 32n) })
  const view = new DataView(b.buffer, b.byteOffset, n)
  /** acc[i] += lo:hi */
  const add = (i: number, lo: number, hi: number) => { const s = L[i] + lo; L[i] = s; H[i] = H[i] + hi + (s > 0xffffffff ? 1 : 0) }
  const stripe = (at: number, sec: number) => {
    for (let i = 0; i < 8; i++) {
      const dl = view.getUint32(at + 8 * i, true)
      const dh = view.getUint32(at + 8 * i + 4, true)
      add(i ^ 1, dl, dh)
      const x = (dl ^ SEC[sec + 8 * i]) >>> 0
      const y = (dh ^ SEC[sec + 8 * i + 4]) >>> 0
      // x × y من 32×32 إلى 64
      const xl = x & 0xffff, xh = x >>> 16, yl = y & 0xffff, yh = y >>> 16
      const ll = xl * yl
      const mid = xh * yl + (ll >>> 16)
      const mid2 = xl * yh + (mid % 65536)
      add(i, ((mid2 % 65536) * 65536 + (ll & 0xffff)) >>> 0, xh * yh + Math.floor(mid / 65536) + Math.floor(mid2 / 65536))
    }
  }
  const scramble = () => {
    for (let i = 0; i < 8; i++) {
      const l = (L[i] ^ (H[i] >>> 15) ^ SEC[128 + 8 * i]) >>> 0
      const h = (H[i] ^ SEC[128 + 8 * i + 4]) >>> 0
      const p = 0x9e3779b1
      const ll = (l & 0xffff) * (p & 0xffff)
      const mid = (l >>> 16) * (p & 0xffff) + (ll >>> 16)
      const mid2 = (l & 0xffff) * (p >>> 16) + (mid % 65536)
      L[i] = ((mid2 % 65536) * 65536 + (ll & 0xffff)) >>> 0
      H[i] = (l >>> 16) * (p >>> 16) + Math.floor(mid / 65536) + Math.floor(mid2 / 65536) + Math.imul(h, p)
    }
  }
  const blocks = Math.floor((n - 1) / 1024)
  for (let k = 0; k < blocks; k++) { for (let i = 0; i < 16; i++) stripe(k * 1024 + i * 64, i * 8); scramble() }
  const rest = Math.floor((n - 1 - blocks * 1024) / 64)
  for (let i = 0; i < rest; i++) stripe(blocks * 1024 + i * 64, i * 8)
  stripe(n - 64, 121)
  const acc = Array.from({ length: 8 }, (_, i) => (BigInt(H[i]) << 32n) | BigInt(L[i]))
  const merge = (s: number, start: bigint) => {
    let r = start
    for (let i = 0; i < 4; i++) r += fold(acc[2 * i] ^ s64(s + 16 * i), acc[2 * i + 1] ^ s64(s + 16 * i + 8))
    return avalanche(r & M)
  }
  return [merge(117, M ^ ((BigInt(n) * P64[1]) & M)), merge(11, (BigInt(n) * P64[0]) & M)]
}
export function xxh128(input: string | Buffer): string {
  const b = typeof input === 'string' ? Buffer.from(input) : input
  const [hi, lo] = b.length <= 16 ? tiny(b) : b.length <= 240 ? medium(b) : long(b)
  return hi.toString(16).padStart(16, '0') + lo.toString(16).padStart(16, '0')
}
