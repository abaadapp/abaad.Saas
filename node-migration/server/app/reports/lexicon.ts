/** Lexicon::translate — ترجمةُ أسماء الأقسام كلمةً كلمة، أو null متى جُهلت كلمة. */
import { C } from './constants.js'

type Entry = string | readonly string[]
const NOUNS = C.LEXICON.NOUNS as Record<string, Entry>
const ADJ = C.LEXICON.ADJECTIVES as Record<string, string>
const JOIN = C.LEXICON.JOINERS as Record<string, string>
const has = (o: object, k: string) => Object.hasOwn(o, k)
type Piece = { kind: 'adj' | 'noun' | 'tail'; head: string; attr: string }

const fold = (w: string) => w.replace(/[أإآ]/g, 'ا')
let folded: Map<string, string> | null = null
function foldedMap() {
  if (!folded) {
    folded = new Map()
    for (const k of [...Object.keys(ADJ), ...Object.keys(NOUNS)])
      if (!folded.has(fold(k))) folded.set(fold(k), k)
  }
  return folded
}
const phpTrim = (s: string) => s.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')
/** \s في PCRE مع /u بلا UCP: مسافات ASCII وحدها */
const S = '[ \\t\\n\\v\\f\\r]'
const strip = (w: string) => {
  const s = w.replace(/^[\p{P}\p{Z}]+|[\p{P}\p{Z}]+$/gu, '')
  return [...s].length > 3 && s.startsWith('ال') ? [...s].slice(2).join('') : s
}
function classify(word: string): Piece | null {
  let bare = word
  if (!has(ADJ, bare) && !has(NOUNS, bare)) bare = foldedMap().get(fold(bare)) ?? bare
  if (has(ADJ, bare)) return { kind: 'adj', head: ADJ[bare], attr: ADJ[bare] }
  if (has(NOUNS, bare)) {
    const e = NOUNS[bare]
    return typeof e === 'string'
      ? { kind: 'noun', head: e, attr: e }
      : { kind: 'noun', head: e[0], attr: e[1] }
  }
  return null
}
function order(pieces: Piece[]): string {
  const adj = pieces
    .filter((p) => p.kind === 'adj')
    .map((p) => p.head)
    .reverse()
  const nouns = pieces.filter((p) => p.kind === 'noun').reverse()
  const tail = pieces.filter((p) => p.kind === 'tail').map((p) => p.head)
  return [...adj, ...nouns.map((n, i) => (i === nouns.length - 1 ? n.head : n.attr)), ...tail].join(
    ' '
  )
}
export function lexicon(input: string | null): string | null {
  const text = phpTrim(String(input ?? ''))
  if (text === '' || !/[\u0600-\u06FF]/.test(text)) return null
  const norm = phpTrim(
    text.replace(/[\u0610-\u061A\u064B-\u0652\u0640]/g, '').replace(new RegExp(S + '+', 'g'), ' ')
  )
  const words = norm.split(new RegExp(S + '+')).filter((w) => w !== '')
  if (!words.length) return null
  const segments: Piece[][] = [[]]
  let known = 0
  for (const word of words) {
    const bare = strip(word)
    if ((C.LEXICON.DROPPED as readonly string[]).includes(bare)) continue
    if (has(JOIN, bare)) {
      segments.push([])
      continue
    }
    if (/^[0-9٠-٩]+$/.test(bare)) {
      segments.at(-1)!.push({ kind: 'tail', head: bare, attr: bare })
      continue
    }
    let piece = classify(bare)
    if (!piece && [...bare].length > 2 && bare.startsWith('و')) {
      piece = classify(strip([...bare].slice(1).join('')))
      if (piece) segments.push([])
    }
    if (!piece) return null
    segments.at(-1)!.push(piece)
    known++
  }
  if (!known) return null
  const out = segments
    .map(order)
    .filter((x) => x !== '')
    .join(' and ')
    .toLowerCase()
  return /^[a-z]/.test(out) ? out[0].toUpperCase() + out.slice(1) : out
}
