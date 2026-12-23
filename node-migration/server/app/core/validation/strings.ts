/** C1 — Str::isUrl وبريد RFC (egulias/email-validator 4) كما في Laravel 13 */
import { pregMatch } from './pcre.js'
import { strlen } from './php.js'

/** بروتوكولات Str::isUrl الافتراضيّة — منسوخةٌ من Illuminate\\Support\\Str */
const PROTOCOLS = String.raw`aaa|aaas|about|acap|acct|acd|acr|adiumxtra|adt|afp|afs|aim|amss|android|appdata|apt|ark|attachment|aw|barion|beshare|bitcoin|bitcoincash|blob|bolo|browserext|calculator|callto|cap|cast|casts|chrome|chrome-extension|cid|coap|coap\+tcp|coap\+ws|coaps|coaps\+tcp|coaps\+ws|com-eventbrite-attendee|content|conti|crid|cvs|dab|data|dav|diaspora|dict|did|dis|dlna-playcontainer|dlna-playsingle|dns|dntp|dpp|drm|drop|dtn|dvb|ed2k|elsi|example|facetime|fax|feed|feedready|file|filesystem|finger|first-run-pen-experience|fish|fm|ftp|fuchsia-pkg|geo|gg|git|gizmoproject|go|gopher|graph|gtalk|h323|ham|hcap|hcp|http|https|hxxp|hxxps|hydrazone|iax|icap|icon|im|imap|info|iotdisco|ipn|ipp|ipps|irc|irc6|ircs|iris|iris\.beep|iris\.lwz|iris\.xpc|iris\.xpcs|isostore|itms|jabber|jar|jms|keyparc|lastfm|ldap|ldaps|leaptofrogans|lorawan|lvlt|magnet|mailserver|mailto|maps|market|message|mid|mms|modem|mongodb|moz|ms-access|ms-browser-extension|ms-calculator|ms-drive-to|ms-enrollment|ms-excel|ms-eyecontrolspeech|ms-gamebarservices|ms-gamingoverlay|ms-getoffice|ms-help|ms-infopath|ms-inputapp|ms-lockscreencomponent-config|ms-media-stream-id|ms-mixedrealitycapture|ms-mobileplans|ms-officeapp|ms-people|ms-project|ms-powerpoint|ms-publisher|ms-restoretabcompanion|ms-screenclip|ms-screensketch|ms-search|ms-search-repair|ms-secondary-screen-controller|ms-secondary-screen-setup|ms-settings|ms-settings-airplanemode|ms-settings-bluetooth|ms-settings-camera|ms-settings-cellular|ms-settings-cloudstorage|ms-settings-connectabledevices|ms-settings-displays-topology|ms-settings-emailandaccounts|ms-settings-language|ms-settings-location|ms-settings-lock|ms-settings-nfctransactions|ms-settings-notifications|ms-settings-power|ms-settings-privacy|ms-settings-proximity|ms-settings-screenrotation|ms-settings-wifi|ms-settings-workplace|ms-spd|ms-sttoverlay|ms-transit-to|ms-useractivityset|ms-virtualtouchpad|ms-visio|ms-walk-to|ms-whiteboard|ms-whiteboard-cmd|ms-word|msnim|msrp|msrps|mss|mtqp|mumble|mupdate|mvn|news|nfs|ni|nih|nntp|notes|ocf|oid|onenote|onenote-cmd|opaquelocktoken|openpgp4fpr|pack|palm|paparazzi|payto|pkcs11|platform|pop|pres|prospero|proxy|pwid|psyc|pttp|qb|query|redis|rediss|reload|res|resource|rmi|rsync|rtmfp|rtmp|rtsp|rtsps|rtspu|s3|secondlife|service|session|sftp|sgn|shttp|sieve|simpleledger|sip|sips|skype|smb|sms|smtp|snews|snmp|soap\.beep|soap\.beeps|soldat|spiffe|spotify|ssh|steam|stun|stuns|submit|svn|tag|teamspeak|tel|teliaeid|telnet|tftp|tg|things|thismessage|tip|tn3270|tool|ts3server|turn|turns|tv|udp|unreal|urn|ut2004|v-event|vemmi|ventrilo|videotex|vnc|view-source|wais|webcal|wpid|ws|wss|wtai|wyciwyg|xcon|xcon-userid|xfire|xmlrpc\.beep|xmlrpc\.beeps|xmpp|xri|ymsgr|z39\.50|z39\.50r|z39\.50s`
/** نمط Str::isUrl بحروفه (مشتقٌّ من Symfony UrlValidator، © Fabien Potencier، MIT)؛ يترجمه pcre.ts */
const URL_PATTERN = String.raw`~^
            (LARAVEL_PROTOCOLS)://                                 # protocol
            (((?:[\_\.\pL\pN-]|%[0-9A-Fa-f]{2})+:)?((?:[\_\.\pL\pN-]|%[0-9A-Fa-f]{2})+)@)?  # basic auth
            (
                (?:
                    (?:
                        (?:[\pL\pN\pS\pM\-\_]++\.)+
                        (?:
                            (?:xn--[a-z0-9-]++)     # punycode in tld
                            |
                            (?:[\pL\pN\pM]++)       # no punycode in tld
                        )
                    )                               # a multi-level domain name
                        |
                    [a-z0-9\-\_]++                  # a single-level domain name
                )\.?
                    |                               # or
                \d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}  # an IP address
                    |                               # or
                \[
                    (?:(?:(?:(?:(?:(?:(?:[0-9a-f]{1,4})):){6})(?:(?:(?:(?:(?:[0-9a-f]{1,4})):(?:(?:[0-9a-f]{1,4})))|(?:(?:(?:(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9]))\.){3}(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9])))))))|(?:(?:::(?:(?:(?:[0-9a-f]{1,4})):){5})(?:(?:(?:(?:(?:[0-9a-f]{1,4})):(?:(?:[0-9a-f]{1,4})))|(?:(?:(?:(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9]))\.){3}(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9])))))))|(?:(?:(?:(?:(?:[0-9a-f]{1,4})))?::(?:(?:(?:[0-9a-f]{1,4})):){4})(?:(?:(?:(?:(?:[0-9a-f]{1,4})):(?:(?:[0-9a-f]{1,4})))|(?:(?:(?:(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9]))\.){3}(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9])))))))|(?:(?:(?:(?:(?:(?:[0-9a-f]{1,4})):){0,1}(?:(?:[0-9a-f]{1,4})))?::(?:(?:(?:[0-9a-f]{1,4})):){3})(?:(?:(?:(?:(?:[0-9a-f]{1,4})):(?:(?:[0-9a-f]{1,4})))|(?:(?:(?:(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9]))\.){3}(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9])))))))|(?:(?:(?:(?:(?:(?:[0-9a-f]{1,4})):){0,2}(?:(?:[0-9a-f]{1,4})))?::(?:(?:(?:[0-9a-f]{1,4})):){2})(?:(?:(?:(?:(?:[0-9a-f]{1,4})):(?:(?:[0-9a-f]{1,4})))|(?:(?:(?:(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9]))\.){3}(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9])))))))|(?:(?:(?:(?:(?:(?:[0-9a-f]{1,4})):){0,3}(?:(?:[0-9a-f]{1,4})))?::(?:(?:[0-9a-f]{1,4})):)(?:(?:(?:(?:(?:[0-9a-f]{1,4})):(?:(?:[0-9a-f]{1,4})))|(?:(?:(?:(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9]))\.){3}(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9])))))))|(?:(?:(?:(?:(?:(?:[0-9a-f]{1,4})):){0,4}(?:(?:[0-9a-f]{1,4})))?::)(?:(?:(?:(?:(?:[0-9a-f]{1,4})):(?:(?:[0-9a-f]{1,4})))|(?:(?:(?:(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9]))\.){3}(?:(?:25[0-5]|(?:[1-9]|1[0-9]|2[0-4])?[0-9])))))))|(?:(?:(?:(?:(?:(?:[0-9a-f]{1,4})):){0,5}(?:(?:[0-9a-f]{1,4})))?::)(?:(?:[0-9a-f]{1,4})))|(?:(?:(?:(?:(?:(?:[0-9a-f]{1,4})):){0,6}(?:(?:[0-9a-f]{1,4})))?::))))
                \]  # an IPv6 address
            )
            (:[0-9]+)?                              # a port (optional)
            (?:/ (?:[\pL\pN\-._\~!$&'()*+,;=:@]|%[0-9A-Fa-f]{2})* )*          # a path
            (?:\? (?:[\pL\pN\-._\~!$&'\[\]()*+,;=:@/?]|%[0-9A-Fa-f]{2})* )?   # a query (optional)
            (?:\# (?:[\pL\pN\-._\~!$&'()*+,;=:@/?]|%[0-9A-Fa-f]{2})* )?       # a fragment (optional)
        $~ixu`
const urls = new Map<string, string>()
export function isUrl(value: unknown, protocols: string[] = []): boolean {
  if (typeof value !== 'string') return false
  const list = protocols.length ? protocols.join('|') : PROTOCOLS
  let p = urls.get(list)
  if (!p) urls.set(list, (p = URL_PATTERN.replace('LARAVEL_PROTOCOLS', () => list)))
  return pregMatch(p, value) !== null
}

/* ═════ egulias RFCValidation ═════ */
const enum T {
  EMPTY = -1,
  NUL = 0,
  HTAB = 9,
  SP = 32,
  DQUOTE = 34,
  OPEN = 40,
  CLOSE = 41,
  COMMA = 44,
  HYPHEN = 45,
  DOT = 46,
  SLASH = 47,
  COLON = 58,
  SEMI = 59,
  LT = 60,
  GT = 62,
  AT = 64,
  LBR = 91,
  BSL = 92,
  RBR = 93,
  GENERIC = 300,
  IPV6 = 301,
  INVALID = 302,
  DCOLON = 5858,
  OTHER = 999,
}
const TYPES: Record<string, T> = {
  '(': T.OPEN,
  ')': T.CLOSE,
  '<': T.LT,
  '>': T.GT,
  '[': T.LBR,
  ']': T.RBR,
  ':': T.COLON,
  ';': T.SEMI,
  '@': T.AT,
  '\\': T.BSL,
  '/': T.SLASH,
  ',': T.COMMA,
  '.': T.DOT,
  '"': T.DQUOTE,
  '-': T.HYPHEN,
  '::': T.DCOLON,
  ' ': T.SP,
  '\t': T.HTAB,
  'IPv6': T.IPV6,
}
// ما له رقمٌ خاصّ في المعجم ولا يسأل عنه المحلّل: ليس GENERIC وهذا ما يهمّ
for (const c of "{}'`*!&^$%~|_=+¿?#¡") TYPES[c] = T.OTHER
type Tok = { v: string; t: T }
const NULL: Tok = { v: '', t: T.EMPTY }
class Lexer {
  tokens: Tok[] = []
  pos = 0
  ahead: Tok | null = null
  cur: Tok = NULL
  prev: Tok = NULL
  invalid = false
  /** ما مُرّ به منذ بداية النطاق */
  acc = ''
  constructor(input: string) {
    for (const m of input.matchAll(/[a-zA-Z]+[46]?|\P{ASCII}|[0-9]+|::|\s|./giu)) {
      const v = m[0]
      let t = Object.hasOwn(TYPES, v) ? TYPES[v] : v === '\0' ? T.NUL : undefined
      if (t === undefined) {
        t = /[^\p{S}\p{C}]/u.test(v) ? T.GENERIC : T.INVALID
        if (t === T.INVALID) this.invalid = true
      }
      this.tokens.push({ v, t })
    }
  }
  is(...t: T[]) {
    return t.includes(this.cur.t)
  }
  next(...t: T[]) {
    return this.ahead !== null && t.includes(this.ahead.t)
  }
  move(): boolean {
    this.prev = this.cur
    this.cur = this.ahead ?? NULL
    this.ahead = this.pos < this.tokens.length ? this.tokens[this.pos++] : null
    this.acc += this.cur.v
    return this.ahead !== null
  }
  /** أيرد النوع من الرمز التالي فصاعدًا؟ */
  find(t: T) {
    return (
      (this.ahead !== null && this.ahead.t === t) ||
      this.tokens.slice(this.pos).some((x) => x.t === t)
    )
  }
}
const BAD = Symbol('invalid email')
const bad = (): never => {
  throw BAD
}
const escaped = (l: Lexer) => l.prev.t === T.BSL && !l.is(T.GENERIC)
function fws(l: Lexer) {
  if (escaped(l) || !l.is(T.SP, T.HTAB)) return
  if (l.next(T.GENERIC) && l.prev.t !== T.AT) bad()
}
function comment(l: Lexer, local: boolean) {
  let open = 0
  if (l.is(T.OPEN)) {
    open++
    if (!l.find(T.CLOSE)) bad()
  }
  if (l.is(T.CLOSE)) bad()
  for (let more = true; (local ? !l.next(T.AT) : !(open === 0 && l.next(T.DOT))) && more;) {
    if (l.next(T.OPEN)) open++
    if (l.next(T.CLOSE)) open--
    more = l.move()
  }
  if (open !== 0) bad()
  if (!l.next(local ? T.AT : T.DOT)) bad()
}
function dquote(l: Lexer) {
  const check = () => {
    if (l.next(T.GENERIC) && l.prev.t === T.GENERIC) bad()
    if (!l.find(T.DQUOTE)) bad()
  }
  check()
  l.move()
  while (!l.is(T.DQUOTE, T.EMPTY)) {
    if (l.is(T.BSL) && l.next(T.DQUOTE)) l.move()
    l.move()
    if (!escaped(l) && l.is(T.NUL, T.HTAB)) bad()
  }
  if (l.prev.t === T.BSL) check()
  if (!l.next(T.AT) && l.prev.t !== T.BSL) bad()
}
function localPart(l: Lexer) {
  while (!l.is(T.AT, T.EMPTY)) {
    if (l.is(T.DOT) && l.prev.t === T.EMPTY) bad()
    if (l.is(T.DQUOTE)) dquote(l)
    if (l.is(T.OPEN, T.CLOSE)) comment(l, true)
    if (l.is(T.DOT) && l.next(T.DOT, T.AT)) bad()
    if (l.is(T.BSL) && l.next(T.GENERIC)) bad()
    if (l.is(T.COMMA, T.RBR, T.LBR, T.GT, T.LT, T.COLON, T.SEMI, T.INVALID)) bad()
    fws(l)
    l.move()
  }
}
/** النطاق الحرفيّ [..]: يُردّ بما يردّه RFCValidation، والتحذيرات لا تُسقط */
function literal(l: Lexer) {
  if (!l.find(T.RBR)) bad()
  do {
    if (l.is(T.NUL)) bad()
    if (l.next(T.LBR)) bad()
    if (l.is(T.BSL)) bad()
    if (l.is(T.RBR)) break
  } while (l.move())
}
/** طول المقطع مرمَّزًا بـPunycode (RFC 3492) مع ‎xn--‎؛ ‎domainToASCII‎ ترفض مقاطع يقيس ICU طولها رغم خطئها */
function aceLength(label: string): number {
  // تحويل UTS46 الانتقاليّ (إعداد idn_to_ascii الافتراضيّ)
  const mapped = label.normalize('NFKC').toLowerCase().replaceAll('ß', 'ss').replaceAll('ς', 'σ')
  const points = [...mapped].map((c) => c.codePointAt(0)!)
  const basic = points.filter((c) => c < 128).length
  if (basic === points.length) return basic
  let length = 4 + basic + (basic ? 1 : 0)
  let done = basic
  let n = 128
  let delta = 0
  let bias = 72
  while (done < points.length) {
    const m = Math.min(...points.filter((c) => c >= n))
    delta += (m - n) * (done + 1)
    n = m
    for (const c of points) {
      if (c < n) delta++
      if (c !== n) continue
      for (let q = delta, k = 36; ; k += 36) {
        length++
        const t = Math.min(26, Math.max(1, k - bias))
        if (q < t) break
        q = Math.floor((q - t) / (36 - t))
      }
      let d = Math.floor(delta / (done === basic ? 700 : 2))
      done++
      d += Math.floor(d / done)
      let k = 0
      for (; d > 455; k += 36) d = Math.floor(d / 35)
      bias = k + Math.floor((36 * d) / (d + 38))
      delta = 0
    }
    delta++
    n++
  }
  return length
}
const labelTooLong = (s: string) => (/\P{ASCII}/u.test(s) ? aceLength(s) : s.length) > 63
function domainPart(l: Lexer) {
  l.acc = ''
  l.move()
  if (l.is(T.DOT, T.HYPHEN)) bad()
  if (l.is(T.EMPTY) || (l.is(T.SP) && !l.next(T.GENERIC))) bad()
  if (l.is(T.AT)) bad()
  let label = ''
  let comments = false
  do {
    const prev = l.prev
    if (l.is(T.BSL, T.SLASH)) bad()
    if (l.is(T.OPEN, T.CLOSE)) {
      comments = true
      comment(l, false)
    }
    if (l.is(T.DOT) && l.next(T.DOT)) bad()
    if (l.is(T.LBR)) {
      literal(l)
      label = ''
      break
    }
    if (l.is(T.DOT)) {
      if (labelTooLong(label)) bad()
      label = ''
    }
    label += l.cur.v
    fws(l)
    if (l.is(T.LBR) && prev.t !== T.AT) bad()
    if (l.is(T.HYPHEN) && l.next(T.DOT)) bad()
    if (l.is(T.BSL) && l.next(T.GENERIC)) bad()
    if (!l.is(T.GENERIC, T.HYPHEN, T.DOT) && !(comments && l.is(T.OPEN, T.CLOSE))) bad()
    l.move()
  } while (!l.is(T.EMPTY))
  if (labelTooLong(label)) bad()
  if (l.prev.t === T.DOT || l.prev.t === T.HYPHEN || l.is(T.SP)) bad()
  if (strlen(l.acc) > 253) bad()
}
/** سطرٌ جديد في النصّ يُرفض قبل المحلّل، فلا رمز له فيه. validateEmail بلا معاملات أو بـrfc */
export function isEmail(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const l = new Lexer(value)
  if (l.invalid) return false
  l.move()
  l.move()
  if (l.is(T.AT)) return false
  try {
    localPart(l)
    domainPart(l)
    return true
  } catch (e) {
    if (e === BAD) return false
    throw e
  }
}
