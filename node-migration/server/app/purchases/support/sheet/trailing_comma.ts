/**
 * C11 — نصٌّ في CSV يبدأ بـ«=» وينتهي بفاصلةٍ خارج وسائط دالّة: ‎DefaultValueBinder‎ يعربه ليعرف أصيغةٌ هو، فيقرأ المعربُ محرفًا بعد آخر النصّ ويُردّ الملفّ.
 * وما فيه خطأُ إعرابٍ قبل ذلك يقف عنده فيبقى نصًّا.
 */
const TOKEN = /\s*(?:("(?:[^"]|"")*"|\{[^}]*\}|#[A-Z\d/]+[!?]?|\d+(?:\.\d*)?(?:e[+-]?\d+)?|\$?[a-z]{1,3}\$?\d+(?![\p{L}\p{N}_.(])|\[[^\]]*\]|[\p{L}_\\][\p{L}\p{N}_.\\]*(?!\s*[\p{L}\p{N}_.\\(]))|([\p{L}][\p{L}\p{N}.]*\s*\()|(<=|>=|<>|[-+*/^&=<>:%(),$]))/iuy
export function breaksParser(text: string): boolean {
  const s = text.trim().slice(1)
  if (!s.endsWith(',')) return false
  /** ما فُتح ولم يُغلق: أدالّةٌ هو */
  const open: boolean[] = []
  let operand = false
  let empty = false
  for (TOKEN.lastIndex = 0; TOKEN.lastIndex < s.length; ) {
    const m = TOKEN.exec(s)
    if (!m) return false
    if (m[1] || m[2] || m[3] === '(') {
      if (operand) {
        // معاملٌ يلي معاملًا: يُعدّ محرفُه الأوّلُ عاملًا
        TOKEN.lastIndex = m.index + /^\s*/.exec(m[0])![0].length + 1
        operand = false
        continue
      }
      if (m[1]) operand = true
      else open.push(m[2] !== undefined)
      empty = m[2] !== undefined && /^\s*\)/.test(s.slice(TOKEN.lastIndex))
      if (empty) operand = true
    } else if (m[3] === ')') {
      if (!operand && !empty) return false
      open.pop()
      operand = true
    } else if (m[3] === ',') {
      operand = false
      empty = open.at(-1) === true
      if (!empty) {
        open.pop() // قوسٌ ليس لدالّةٍ يضيع عند أوّل فاصلةٍ فيه
        if (/\s/.test(s[TOKEN.lastIndex] ?? '')) return false // والمسافةُ بعدها خطأ
      }
    } else if (m[3] === '$') continue
    else if (m[3] === '%') {
      if (!operand) return false
    } else {
      if (!operand && m[3] !== '-' && m[3] !== '+') return false
      operand = false
    }
  }
  return !empty
}
