/** C6 — ‎$request‎ للأفعال المولَّدة فوق طلب C1: المدخلُ كما طبّعته وسائطُ Laravel، والتحقّقُ بمحرّك C1، والملفّات */
import { LaravelRequest, UploadedFile } from '../../core/validation/index.js'
import { isArr, PhpFloat, type PhpArray } from '../../core/validation/php.js'
import { fromJs, PArr, s, toJs, vals } from '../../pdf/runtime/core.js'
import { Req } from '../../pdf/runtime/request.js'
import type { Ctx } from '../../settings/http.js'
import { Upload } from './runtime.js'

/** قيمةُ C1 بقيمة مكتبة C15 */
export function php(v: any): any {
  if (isArr(v)) {
    const out = new PArr()
    for (const [k, x] of (v as PhpArray).entries()) out.set(k, php(x))
    return out
  }
  if (v instanceof UploadedFile) return new Upload(v)
  return v instanceof PhpFloat ? Number(v) : v
}
const rule = (r: any): any =>
  typeof r === 'function'
    ? (attribute: string, value: any, fail: any) => r(attribute, php(value), (message: any) => void fail(s(message)))
    : r
const rules = (given: any): any => Object.fromEntries([...(given as PArr)].map(([field, r]) => [String(field), r instanceof PArr ? vals(r).map(rule) : rule(r)]))
export class Input extends Req {
  constructor(
    readonly real: LaravelRequest,
    http: { url: string; ip: string; params: Record<string, any>; route: string | null; headers: any; cookies?: Record<string, string>; query: any }
  ) {
    super(php(real.all), http.cookies ?? {}, http.url, http.ip, http.params, http.route, http.headers)
    this.search = new Req(fromJs(http.query))
  }
  private readonly search: Req
  /** بابُ المتجر لما يُنادى من النقل اليدويّ (رابطُ الدفع) */
  door: Ctx | null = null
  /** ‎session()->flash()‎ */
  flashed: Record<string, unknown> | null = null
  override query(k: any = null, d: any = null) {
    return this.search.query(k, d)
  }
  override expectsJson() {
    return this.real.expectsJson()
  }
  /** الترويسةُ بايتاتٌ يقرؤها PHP كما هي (UTF-8)، وNode حرفًا لكلّ بايت */
  override userAgent() {
    const agent = super.userAgent()
    return agent === null ? null : Buffer.from(agent, 'latin1').toString('utf8')
  }
  file(k: any) {
    const v = this.input(k)
    return v instanceof Upload || (v instanceof PArr && vals(v).some((x) => x instanceof Upload)) ? v : null
  }
  merge(more: any) {
    for (const [k, v] of more as PArr) this.q.set(k, v)
    return this
  }
  /** ما بدّله ‎merge‎ لا يبلغ محرّك C1: لا فعلَ هنا يصادق بعد دمج */
  async validate(given: any, messages: any = null, attributes: any = null): Promise<PArr> {
    const plain = (x: any) => (x === null || x === undefined || (x instanceof PArr && x.vals().length === 0) ? {} : toJs(x))
    return php(await this.real.validator(rules(given), plain(messages), plain(attributes)).validatePhp())
  }
}
