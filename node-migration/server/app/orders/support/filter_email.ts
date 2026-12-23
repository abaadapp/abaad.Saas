/** C8 — ‎filter_var($v, FILTER_VALIDATE_EMAIL)‎: نمطُ PHP نفسُه (ext/filter/logical_filters.c) على البايتات */
const QUOTED = String.raw`(?:\x22(?:[\x01-\x08\x0B\x0C\x0E-\x1F\x21\x23-\x5B\x5D-\x7F]|(?:\x5C[\x00-\x7F]))*\x22)`
const WORD = String.raw`(?:(?:[\x21\x23-\x27\x2A\x2B\x2D\x2F-\x39\x3D\x3F\x5E-\x7E]+)|${QUOTED})`
const UNIT = String.raw`(?:(?:\x22?\x5C[\x00-\x7E]\x22?)|(?:\x22?[^\x5C\x22]\x22?))`
const OCTET = '(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])'
const HEX = '[a-f0-9]{1,4}'
const HOST = String.raw`(?:(?!.*[^.]{64,})(?:(?:(?:xn--)?[a-z0-9]+(?:-+[a-z0-9]+)*\.){1,126}){1,}(?:(?:[a-z][a-z0-9]*)|(?:(?:xn--)[a-z0-9]+))(?:-+[a-z0-9]+)*)`
const V6 = String.raw`(?:IPv6:(?:(?:${HEX}(?::${HEX}){7})|(?:(?!(?:.*[a-f0-9][:\]]){7,})(?:${HEX}(?::${HEX}){0,5})?::(?:${HEX}(?::${HEX}){0,5})?)))`
const V46 = String.raw`(?:(?:IPv6:(?:(?:${HEX}(?::${HEX}){5}:)|(?:(?!(?:.*[a-f0-9]:){5,})(?:${HEX}(?::${HEX}){0,3})?::(?:${HEX}(?::${HEX}){0,3}:)?)))?(?:${OCTET})(?:\.(?:${OCTET})){3})`
const PATTERN = new RegExp(
  String.raw`^(?!${UNIT}{255,})(?!${UNIT}{65,}@)${WORD}(?:\.${WORD})*@(?:${HOST}|(?:\[(?:${V6}|${V46})\]))$`,
  'i'
)
export function isFilterEmail(v: string): boolean {
  const bytes = Buffer.from(v, 'utf8').toString('latin1').replace(/^[ \t\v\n\r]+|[ \t\v\n\r]+$/g, '')
  return bytes.length <= 320 && PATTERN.test(bytes)
}
