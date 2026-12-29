/** C9 — LengthAwarePaginator: الصفحةُ من ‎?page‎، والروابطُ بجذر الطلب ومساره */
import { filterInt } from '../../../core/validation/php.js'
import { arr, int, l, m, PArr, s } from './core.js'
import { Collection } from './collection.js'
import { ctx } from './ctx.js'
import { http_build_query } from './lib.js'
export class Paginator {
  static phpName = 'LengthAwarePaginator'
  q: any = null
  private constructor(public c: any, public n: number, public per: number, public page: number) {}
  static async of(b: any, per: number): Promise<Paginator> {
    // ‎Paginator::resolveCurrentPage‎: ‎FILTER_VALIDATE_INT‎ من 1 فما فوق، والمصفوفةُ وغيرُها الأولى
    const raw = ctx().request?.query('page') ?? ''
    const int1 = raw instanceof PArr ? false : filterInt(s(raw))
    const page = int1 !== false && int1 >= 1n ? Number(int1) : 1
    const o = b.clone()
    o.o = []
    const n = int(await o.count())
    const c = n ? await b.forPage(page, per).get() : new Collection(l())
    return new Paginator(c, n, per, page)
  }
  withQueryString() { this.q = ctx().request?.query() ?? null; return this }
  items() { return this.c.all() }
  setCollection(c: any) { this.c = c; return this }
  /** ‎AbstractPaginator::through‎ */
  async through(f: any) { this.c = await this.c.map(f); return this }
  getCollection() { return this.c }
  /** ‎AbstractPaginator::__call‎: ما ليس له يُسأل عنه صفوفُه */
  __call(name: string, args: any[]) { return this.c[name](...args) }
  total() { return this.n }
  perPage() { return this.per }
  currentPage() { return this.page }
  lastPage() { return Math.max(Math.ceil(this.n / this.per), 1) }
  firstItem() { return this.c.count() ? (this.page - 1) * this.per + 1 : null }
  lastItem() { return this.c.count() ? (this.page - 1) * this.per + this.c.count() : null }
  private url(p: number) {
    const a = m(...[...arr(this.q)].filter(([k]) => k !== 'page'), ['page', p])
    return `${ctx().request.url()}?${http_build_query(a).replaceAll('+', '%20')}` // ‎Arr::query‎: ‏RFC 3986
  }
  previousPageUrl() { return this.page > 1 ? this.url(this.page - 1) : null }
  nextPageUrl() { return this.page < this.lastPage() ? this.url(this.page + 1) : null }
  /** ‎UrlWindow‎ بثلاثٍ على الجانبين: الصفحاتُ وبينها فراغُ «...» */
  private window(): (number | null)[] {
    const last = this.lastPage(), range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
    if (last < 14) return range(1, last)
    if (this.page <= 7) return [...range(1, 10), null, last - 1, last]
    if (this.page > last - 7) return [1, 2, null, ...range(last - 9, last)]
    return [1, 2, null, ...range(this.page - 3, this.page + 3), null, last - 1, last]
  }
  /** ‎toArray()‎: ما يخرج حين يُعطى المقسِّمُ نفسُه للصفحة (C14). ونصّا السابق والتالي من ملفّ Laravel الإنجليزيّ في اللغتين: لا ترجمةَ لهما في التطبيق */
  toArr(): PArr {
    const last = this.lastPage(), link = (url: any, label: any, page: any, active: boolean) => m(['url', url], ['label', label], ['page', page], ['active', active])
    return m(
      ['current_page', this.page], ['data', this.c], ['first_page_url', this.url(1)], ['from', this.firstItem()], ['last_page', last], ['last_page_url', this.url(last)],
      ['links', l(
        link(this.previousPageUrl(), '&laquo; Previous', this.page > 1 ? this.page - 1 : null, false),
        ...this.window().map((p) => (p === null ? m(['url', null], ['label', '...'], ['active', false]) : link(this.url(p), String(p), p, p === this.page))),
        link(this.nextPageUrl(), 'Next &raquo;', this.page < last ? this.page + 1 : null, false)
      )],
      ['next_page_url', this.nextPageUrl()], ['path', ctx().request.url()], ['per_page', this.per], ['prev_page_url', this.previousPageUrl()], ['to', this.lastItem()], ['total', this.n]
    )
  }
}
