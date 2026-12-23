/** C15 — مصنعُ العرض: الأقسامُ والمكدّساتُ والحلقاتُ كما في Illuminate\View\Factory، بمكدّسِ مخارج بدل ob_start */
import { arr, count_, PArr, s, StdClass } from './env_deps.js'
import { views } from '../generated/views/index.js'

export class Env {
  private buf: string[] = ['']
  private sections = new Map<string, string>()
  private stackS: string[] = []
  private pushes = new Map<string, Map<number, string>>()
  private stackP: string[] = []
  private loops: any[] = []
  private depth = 0
  private seen = new Set<string>()
  private static PARENT = '##parent-placeholder##'
  w(x: string) {
    this.buf[this.buf.length - 1] += x
  }
  private open() {
    this.buf.push('')
  }
  private close(): string {
    return this.buf.pop()!
  }
  async render(name: string, data: any, merge: Record<string, any>): Promise<string> {
    const v: Record<string, any> = { ...merge }
    if (data instanceof PArr) for (const [k, x] of data) v[String(k)] = x
    const f = views[name]
    if (!f) throw new Error(`View [${name}] not found.`)
    this.depth++
    this.open()
    const level = this.buf.length
    try {
      await f(this, v)
      const out = this.close().replace(/^[ \n\r\t\v\0]+/, '') // PhpEngine: ltrim(ob_get_clean())
      this.depth--
      if (this.depth === 0) this.flush()
      return out
    } catch (e) {
      this.buf.length = level - 1
      this.depth--
      if (this.depth === 0) this.flush()
      throw e
    }
  }
  private flush() {
    this.sections.clear()
    this.stackS = []
    this.pushes.clear()
    this.stackP = []
    this.seen.clear()
  }
  // ── الأقسام (ManagesLayouts)
  startSection(n: string, content: any = null) {
    if (content === null || content === undefined) {
      this.open()
      this.stackS.push(n)
    } else
      this.extend(
        n,
        content instanceof Object && 'toHtml' in content
          ? (content as any).toHtml()
          : esc(s(content))
      )
  }
  private extend(n: string, c: string) {
    if (this.sections.has(n))
      c =
        c.replaceAll(Env.PARENT + n, () => '') &&
        this.sections.get(n)!.replace(Env.PARENT + n, () => c)
    this.sections.set(n, c)
  }
  stopSection(overwrite = false): string {
    const n = this.stackS.pop()!
    const c = this.close()
    if (overwrite) this.sections.set(n, c)
    else this.extend(n, c)
    return n
  }
  yieldSection(): string {
    return this.stackS.length ? this.yieldContent(this.stopSection()) : ''
  }
  yieldContent(n: string, d: any = ''): string {
    let c = d && typeof d === 'object' && 'toHtml' in d ? d.toHtml() : esc(s(d))
    if (this.sections.has(n)) c = this.sections.get(n)!
    return c
      .replaceAll('@@parent', '--parent--holder--')
      .replaceAll(Env.PARENT + n, '')
      .replaceAll('--parent--holder--', '@parent')
  }
  hasSection(n: string): boolean {
    return this.sections.has(n)
  }
  sectionMissing(n: string): boolean {
    return !this.sections.has(n)
  }
  // ── المكدّسات (ManagesStacks)
  startPush(n: string, content = '') {
    if (content === '') {
      this.open()
      this.stackP.push(n)
    } else this.push(n, content)
  }
  stopPush(): string {
    const n = this.stackP.pop()!
    this.push(n, this.close())
    return n
  }
  private push(n: string, c: string) {
    const m = this.pushes.get(n) ?? this.pushes.set(n, new Map()).get(n)!
    m.set(this.depth, (m.get(this.depth) ?? '') + c)
  }
  yieldPushContent(n: string, d = ''): string {
    return this.pushes.has(n) ? [...this.pushes.get(n)!.values()].join('') : d
  }
  // ── الحلقات (ManagesLoops)
  addLoop(data: any) {
    const n = count_(data)
    const parent = this.loops.at(-1) ?? null
    this.loops.push({
      iteration: 0,
      index: 0,
      remaining: n,
      count: n,
      first: true,
      last: n === null ? null : n === 1,
      odd: false,
      even: true,
      depth: this.loops.length + 1,
      parent: parent && StdClass.of(parent),
    })
  }
  incrementLoopIndices() {
    const l = this.loops[this.loops.length - 1]
    this.loops[this.loops.length - 1] = {
      ...l,
      iteration: l.iteration + 1,
      index: l.iteration,
      first: l.iteration === 0,
      odd: !l.odd,
      even: !l.even,
      remaining: l.count === null ? null : l.remaining - 1,
      last: l.count === null ? null : l.iteration === l.count - 1,
    }
  }
  popLoop() {
    this.loops.pop()
  }
  getLastLoop(): any {
    const l = this.loops.at(-1)
    return l ? StdClass.of(l) : null
  }
  hasRenderedOnce(id: string) {
    return this.seen.has(id)
  }
  markAsRenderedOnce(id: string) {
    this.seen.add(id)
  }
}
const esc = (x: string) =>
  x.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[c]!
  )
export const renderView = (name: string, data: any): Promise<string> =>
  new Env().render(name, arr(data), {})
