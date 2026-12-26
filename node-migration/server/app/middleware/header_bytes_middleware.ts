import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { securityHeaders } from '../settings/headers.js'

/**
 * ترويساتُ كلّ ردٍّ كما يرسلها PHP: بايتاتُ UTF-8.
 *
 * ‏Node يرفض في الترويسة كلَّ محرفٍ فوق ‎0xFF‎ ويرمي عند الإرسال، أي بعد خروج الردّ من الموجّه؛ وAdonis يعيد المحاولة
 * بالترويسة نفسها فيرمي ثانيةً بلا أحدٍ يلتقطه، وتموت العمليّةُ كلُّها على كلّ المتاجر. (كشفها C15 في مستند منصّةٍ رقمُه عربيّ.)
 * فيُصلَح عند المخرج الواحد، لا في كلّ قسم. والمحوَّلُ من قبلُ (‎sendHeaders‎ في ‎pdf/http.ts‎) لا محرفَ فيه فوق ‎0xFF‎ فلا يُحوَّل مرّتين.
 */
const bytes = (v: string) => (/[^\x00-\xff]/.test(v) ? Buffer.from(v, 'utf8').toString('latin1') : v)
/** محرفُ تحكّمٍ (سطرٌ جديد مثلًا): ‏PHP لا يرسل هذه الترويسة، وNode يرمي */
const sendable = (v: unknown) => !/[\x00-\x08\x0a-\x1f\x7f]/.test(String(v))
const clean = (v: any): any => (Array.isArray(v) ? v.filter(sendable).map((x) => bytes(String(x))) : typeof v === 'string' ? bytes(v) : v)
const dropped = (v: any) => (Array.isArray(v) ? v.length > 0 && !v.some(sendable) : !sendable(v))

/**
 * ترويساتُ الأمان على كلّ ردٍّ بلا استثناء (قرارُ المالك، ج٤-٩): من لم يكتبها من الأقسام تُكتب له هنا (كان بابُ الصندوق ‎/pos/*‎ بلاها).
 * وما كتبه القسمُ لا يُمسّ، ومنه الصفحةُ التي تسمّي من يؤطّرها.
 */
function seal(ctx: HttpContext) {
  const response = ctx.response as any
  let framed = false
  const write = () => {
    const policy = String(response.getHeader('content-security-policy') ?? '')
    // تُنادى قبل الصفحة أحيانًا: ما كتبناه نحن مبكّرًا يُسحب متى سمّت الصفحةُ من يؤطّرها (بوّابةُ العميل وجسرُ السلّة)
    if (String(response.getHeader('vary') ?? '') === 'x-inertia') response.header('Vary', 'X-Inertia') // محوِّلُ Inertia يكتبها بحروفٍ صغيرة في الملفّات المبثوثة
    if (framed && policy.includes('frame-ancestors')) response.removeHeader('X-Frame-Options')
    for (const [name, value] of Object.entries(securityHeaders(ctx.request.secure(), policy)))
      if (response.getHeader(name) === undefined) {
        response.header(name, value)
        if (name === 'X-Frame-Options') framed = true
      }
  }
  for (const way of ['writeHead', 'relayHeaders']) { const go = response[way].bind(response); response[way] = (...a: any[]) => { write(); return go(...a) } }
}

export default class HeaderBytesMiddleware {
  handle(ctx: HttpContext, next: NextFn) {
    // لا يثق Laravel بـ‎X-Forwarded-Host‎ (لا TrustProxies عنده، والمضيفُ من nginx)، وAdonis يثق بها لأنّ الوصلةَ من الجهاز نفسِه: فكان من يكتبها يغيّر أصلَ كلّ رابطٍ وكلّ وجهة
    delete ctx.request.request.headers['x-forwarded-host']
    seal(ctx)
    const res = ctx.response.response as any
    const setHeader = res.setHeader.bind(res), writeHead = res.writeHead.bind(res)
    const drop = (name: string) => ctx.logger.error({ header: name, url: ctx.request.url() }, 'response header dropped: control character')
    res.setHeader = (name: string, value: any) => (dropped(value) ? (drop(name), res) : setHeader(name, clean(value)))
    res.writeHead = (status: number, ...rest: any[]) => {
      const headers = rest.at(-1)
      if (headers && typeof headers === 'object' && !Array.isArray(headers)) {
        const out: Record<string, any> = {}
        for (const [name, value] of Object.entries(headers)) dropped(value) ? drop(name) : (out[name] = clean(value))
        rest[rest.length - 1] = out
      }
      return writeHead(status, ...rest)
    }
    // جسمٌ نصّيّ: يضمّه Node إلى الترويسات ويرمّزهما معًا UTF-8، فتُرمَّز بايتاتُها مرّتين. والجسمُ بايتاتٍ يُرسَل منفصلًا.
    const end = res.end.bind(res), write = res.write.bind(res)
    const raw = (chunk: any, enc: any) => (typeof chunk === 'string' ? Buffer.from(chunk, typeof enc === 'string' ? (enc as BufferEncoding) : 'utf8') : chunk)
    res.end = (chunk?: any, enc?: any, cb?: any) => (typeof chunk === 'function' ? end(chunk) : end(raw(chunk, enc), typeof enc === 'function' ? enc : cb))
    res.write = (chunk: any, enc?: any, cb?: any) => write(raw(chunk, enc), typeof enc === 'function' ? enc : cb)
    return next()
  }
}
