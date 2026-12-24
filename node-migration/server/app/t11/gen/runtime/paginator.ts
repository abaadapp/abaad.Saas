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
  total() { return this.n }
  perPage() { return this.per }
  currentPage() { return this.page }
  lastPage() { return Math.max(Math.ceil(this.n / this.per), 1) }
  firstItem() { return this.c.count() ? (this.page - 1) * this.per + 1 : null }
  lastItem() { return this.c.count() ? (this.page - 1) * this.per + this.c.count() : null }
  private url(p: number) {
    const a = m(...[...arr(this.q)].filter(([k]) => k !== 'page'), ['page', p])
    return `${ctx().request.url()}?${http_build_query(a)}`
  }
  previousPageUrl() { return this.page > 1 ? this.url(this.page - 1) : null }
  nextPageUrl() { return this.page < this.lastPage() ? this.url(this.page + 1) : null }
}
