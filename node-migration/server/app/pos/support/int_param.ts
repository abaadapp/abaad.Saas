/** خارج int64: العددُ الصحيح يُقاس بأرقامه كلِّها، والعشريُّ بقيمته */
const outside = (s: string, n: number): boolean => (/^\s*[+-]?\d+\s*$/.test(s) ? BigInt.asIntN(64, BigInt(s.trim().replace('+', ''))) !== BigInt(s.trim().replace('+', '')) : Math.abs(n) >= 2 ** 63)
/** معاملٌ معلنٌ ‎`int`‎ في الدالّة: غيرُ العدد TypeError ‏(500) */
export function intParam(v: unknown): number {
  const s = String(v), n = Math.trunc(Number(s))
  // نصٌّ عشريّ يُقبل ويُقطع كسرُه (‎1.0‎ و‎1e0‎ و‎1.5‎)
  if (!/^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/.test(s) || outside(s, n)) throw new TypeError('Argument must be of type int, string given')
  // ما فوق 2^53 لا يحمله العددُ هنا: يبقى نصًّا تقرؤه القاعدةُ كما هو
  return Number.isSafeInteger(n) ? n : ((/^\s*[+-]?\d+\s*$/.test(s) ? s.trim().replace('+', '') : String(BigInt(n))) as unknown as number)
}
