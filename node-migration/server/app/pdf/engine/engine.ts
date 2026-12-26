/**
 * C15 — محرّكُ PDF: عمليّةُ Chromium واحدةٌ طويلةُ العمر، وطابورٌ محدود، ومهلةٌ قاطعة، وإقلاعٌ جديدٌ بعد السقوط أو بعد عددٍ من الأوراق.
 * الصفحةُ لا تبلغ شبكةً ولا قرصًا: لا مضيفَ يُحلّ، وكلُّ أصلٍ data:، وجافاسكربت الورقة مطفأة (القياسُ يجري من المحرّك لا منها).
 */
import { existsSync } from 'node:fs'
import { Cdp, EngineGone } from './cdp.js'
import { LAYOUT } from './layout.js'
import { footerPages, prepare, PX } from './page.js'
import { gather, open } from './merge.js'
import { next, part, plan, steps, widest, type Plan } from './split.js'
import type { Job } from './types.js'

export type EngineOptions = {
  bin?: string
  /** أوراقٌ تُرسم معًا */
  parallel?: number
  /** أوراقٌ تنتظر؛ وما زاد يُردّ فورًا (503) */
  queue?: number
  timeoutMs?: number
  /** بعد هذا العدد تُبدَّل العمليّة (0 = لا) */
  recycle?: number
  /** عمليّةٌ خاملةٌ تُغلق بعد (ميلّي ثانية؛ 0 = تبقى) */
  idleMs?: number
  args?: string[]
  /** صفوفُ الدفعة في التقرير الطويل: أصغرُ = ذاكرةٌ أقلّ ووقتٌ أطول */
  part?: number
  /** أولويّةُ المعالج للمتصفّح كما في nice (0 = كالخادم؛ 10 = بعده) */
  nice?: number
  /** بدلَ وسائط التشغيل كلِّها — للقياس وحده */
  base?: string[]
}
export class EngineBusy extends Error {}
export class EngineTimeout extends Error {}
/** ماتت عمليّةُ رسم الورقة: نفدت ذاكرةُ الخادم أو جاوزت الورقةُ كومتَها. الورقةُ وحدها تسقط، ولا تُعاد */
export class EngineMemory extends Error {}

/**
 * أثرُ كلّ وسيطٍ مقيسٌ في docs/PDF-CUTOVER.md §الذاكرة. ولا ‎--renderer-process-limit‎ عمدًا: به تتقاسم الأوراقُ عمليّةَ عرضٍ واحدةً
 * تتراكم ذاكرتُها (ذروة ~400 MB)، وبلاه تموت عمليّةُ كلّ ورقةٍ معها (~237 MB)
 */
export const ARGS = [
  '--headless',
  '--disable-gpu',
  '--disable-extensions',
  '--disable-background-networking',
  '--disable-component-update',
  '--disable-default-apps',
  '--disable-sync',
  '--disable-dev-shm-usage',
  '--no-first-run',
  '--no-default-browser-check',
  '--mute-audio',
  '--hide-scrollbars',
  '--host-resolver-rules=MAP * ~NOTFOUND',
  '--proxy-server=127.0.0.1:9',
  '--disable-features=Translate,BackForwardCache,MediaRouter,OptimizationHints,PaintHolding,SpareRendererForSitePerProcess,site-per-process,IsolateOrigins,AudioServiceOutOfProcess',
  // خدمةُ الشبكة في عمليّة المتصفّح لا في عمليّةٍ وحدها (نحو 13 MB): لا شبكةَ للورقة أصلًا، وهي على Linux بلا صندوقٍ في الحالين
  '--enable-features=NetworkServiceInProcess2',
  // 128 كانت تكفي القوائمَ حتّى 1500 صفّ، وتختنق عند 3000 (حدُّ الورقة في Laravel): 28 ثانية، فتقطعها المهلة. وبهذه 9، والذاكرةُ كما هي لما دونها
  '--js-flags=--max-old-space-size=256 --jitless',
  '--font-render-hinting=none',
]

const defaultBin = () => {
  const c = [process.env.ABAAD_PDF_CHROMIUM, '/usr/bin/chromium-headless-shell', '/usr/bin/chromium', '/opt/pw-browsers/chromium_headless_shell', '/opt/pw-browsers/chromium'].filter(Boolean) as string[]
  const hit = c.find((p) => existsSync(p))
  if (!hit) throw new Error('لا Chromium: حدّد ABAAD_PDF_CHROMIUM')
  return hit
}

export class PdfEngine {
  private cdp: Cdp | null = null
  private starting: Promise<Cdp> | null = null
  private running = 0
  private line: (() => void)[] = []
  private drawn = 0
  private spent = false
  private idle: NodeJS.Timeout | null = null
  private o: Required<EngineOptions>
  stats = { drawn: 0, failed: 0, restarts: 0, launches: 0 }

  constructor(o: EngineOptions = {}) {
    this.o = { bin: o.bin ?? defaultBin(), parallel: o.parallel ?? 2, queue: o.queue ?? 20, timeoutMs: o.timeoutMs ?? 20000, recycle: o.recycle ?? 500, idleMs: o.idleMs ?? 0, args: o.args ?? [], part: o.part ?? 500, nice: o.nice ?? 0, base: o.base ?? ARGS }
  }
  get pid() {
    return this.cdp?.pid
  }
  /** يُقلع مرّةً مهما تزاحم الطالبون */
  private async browser(): Promise<Cdp> {
    if (this.cdp?.alive) return this.cdp
    return (this.starting ??= (async () => {
      try {
        const c = new Cdp(this.o.bin, [...this.o.base, ...this.o.args], this.o.nice)
        let timer: NodeJS.Timeout | undefined
        try {
          await Promise.race([
            c.send('Browser.getVersion'),
            new Promise((_, no) => {
              timer = setTimeout(() => no(new EngineTimeout('إقلاع المتصفّح')), 15000)
            }),
          ])
        } catch (e) {
          await c.kill()
          throw e
        } finally {
          clearTimeout(timer)
        }
        this.stats.launches++
        this.cdp = c
        this.drawn = 0
        this.spent = false
        return c
      } finally {
        this.starting = null
      }
    })())
  }
  private async slot(): Promise<void> {
    if (this.running < this.o.parallel) {
      this.running++
      return
    }
    if (this.line.length >= this.o.queue) throw new EngineBusy('طابورُ الطباعة ممتلئ')
    await new Promise<void>((ok) => this.line.push(ok))
  }
  private free() {
    const next = this.line.shift()
    if (next) next()
    else this.running--
  }
  async render(job: Job): Promise<Buffer> {
    await this.slot()
    if (this.idle) clearTimeout(this.idle)
    try {
      try {
        return await this.once(job)
      } catch (e) {
        // سقوطُ العمليّة ليس ذنبَ الورقة: محاولةٌ واحدة بعمليّةٍ جديدة. والمهلةُ لا تُعاد
        if (!(e instanceof EngineGone)) throw e
        this.stats.restarts++
        return await this.once(job)
      }
    } catch (e) {
      this.stats.failed++
      // ضاقت الذاكرة: يُبدَّل المتصفّحُ حين يفرغ فيعود ما يمسكه، ولا تُقطع ورقةٌ معه
      if (e instanceof EngineMemory) this.spent = true
      throw e
    } finally {
      this.free()
      if (this.running === 0) {
        if (this.spent || (this.o.recycle && this.drawn >= this.o.recycle)) void this.stop()
        else if (this.o.idleMs) this.idle = setTimeout(() => void this.stop(), this.o.idleMs).unref()
      }
    }
  }
  private async once(job: Job): Promise<Buffer> {
    const p = job.kind === 'sheet' ? plan(job.html, this.o.part) : null
    const pdf = (p && (await this.parts(job as Sheet, p))) || (await this.page((c, s) => draw(c, s, job)))
    this.drawn++
    this.stats.drawn++
    return pdf
  }
  /** دفعاتٌ: قياسُ الأعمدة على الصفوف كلِّها، ثمّ الرسم، ثمّ الضمُّ بترقيمٍ واحد. و‎null‎ إن لم يُضمن التساوي فتُرسم كاملةً */
  private async parts(job: Sheet, p: Plan): Promise<Buffer | null> {
    const G: Shared = { t: {}, from: 0, tail: 0, use: false, no: false, fit: false }, bare = { ...job.preset, footer: 0 }, out = await gather()
    // لكلّ دفعةٍ مهلةُ الورقة، وللورقة كلِّها ثلاثُ مهل
    const end = Date.now() + this.o.timeoutMs * 3, step = <A>(run: (c: Cdp, s: string) => Promise<A>) => this.page(run, end - Date.now())
    for (const at of steps(p)) {
      Object.assign(G, await step((c, s) => measure(c, s, { ...job, preset: bare, html: part(p, at) }, G)))
      if (G.no) return null
    }
    // ما يوزّعه المتصفّحُ يُقاس مرّةً على أعرض صفوفه
    if (Object.values(G.t).some((t) => t.top)) {
      const few = widest(p, G.t)
      Object.assign(G, await step((c, s) => measure(c, s, { ...job, preset: bare, html: part(few, { from: 0, to: few.rows }) }, { ...G, fit: true })), { fit: false })
      if (Object.values(G.t).some((t) => t.top && !t.w)) return null
    }
    G.use = true
    for (let from = 0; from < p.rows; ) {
      const at = next(p, from), last = at.to === p.rows
      const doc = await open(await step((c, s) => draw(c, s, { ...job, preset: bare, html: part(p, at) }, { ...G, from, tail: last ? 0 : p.size.tail })))
      if (last) {
        await out.add(doc, doc.pages.length)
        break
      }
      // الصفحةُ الأخيرة ناقصة: تُترك، وتبدأ التاليةُ بأوّل صفٍّ فيها. ويجب أن يكون الذي قبله في الصفحة التي قبلها
      const n = doc.pages.length - 1, first = doc.pages[n]?.[0], before = doc.pages[n - 1]?.at(-1)
      if (n < 1 || first === undefined || first !== before! + 1) return null
      await out.add(doc, n)
      from = first
    }
    return out.save(job.preset.footer > 0 ? await step((c, s) => draw(c, s, { ...job, html: footerPages(out.pages()) })) : null)
  }
  /** صفحةٌ في المتصفّح تُفتح لعملٍ واحد وتُغلق بعده فتعود ذاكرتُها. ولكلّ عملٍ مهلتُه */
  private async page<A>(run: (c: Cdp, session: string) => Promise<A>, left = Infinity): Promise<A> {
    const c = await this.browser()
    let timer: NodeJS.Timeout | undefined
    let target = ''
    let dead: (e: Error) => void
    const crash = new Promise<never>((_, no) => (dead = no))
    const work = async () => {
      const t = await c.send('Target.createTarget', { url: 'about:blank', width: 1, height: 1 })
      target = t.targetId
      const { sessionId } = await c.send('Target.attachToTarget', { targetId: target, flatten: true })
      void c.once(sessionId, 'Inspector.targetCrashed').then(() => dead(new EngineMemory('ماتت عمليّةُ رسم الورقة')))
      try {
        return await run(c, sessionId)
      } finally {
        c.forget(sessionId)
      }
    }
    try {
      return await Promise.race([
        work(),
        crash,
        new Promise<never>((_, no) => {
          timer = setTimeout(() => no(new EngineTimeout('تجاوز رسمُ الورقة مهلتَه')), Math.min(this.o.timeoutMs, left))
        }),
      ])
    } catch (e) {
      // ورقةٌ علقت: لا يُؤتمن المتصفّحُ بعدها
      if (e instanceof EngineTimeout) await c.kill()
      throw e
    } finally {
      if (target && c.alive) {
        const was = left < Infinity ? await renderers(c) : null
        const closed = c.send('Target.closeTarget', { targetId: target }).catch(() => {})
        // دفعةٌ بعد دفعة: لا تُفتح التاليةُ وعمليّةُ السابقة ما زالت تمسك ذاكرتَها (تخرج بعد نحو 30ms من ردّ الإغلاق)
        for (let i = 0; was && i < 30 && was.length; i++) {
          await closed
          const now = await renderers(c)
          if (was.some((id) => !now.includes(id))) break
          await new Promise((r) => setTimeout(r, 10))
        }
      }
      // بعد الإغلاق لا قبله: أنبوبُ المتصفّح لا يُبقي Node حيًّا، وهذا المؤقّتُ يُبقيه حتّى تخرج الورقة
      clearTimeout(timer)
    }
  }
  async stop(): Promise<void> {
    const c = this.cdp
    this.cdp = null
    if (c?.alive) await c.kill()
  }
}

/** نصُّ الورقة المرئيّ — للاختبار وحده */
export const probe: { text: ((t: string, job: Job) => void) | null; expr?: string; tagged?: boolean } = { text: null }
/** عمليّاتُ الرسم الحيّة. ومتصفّحٌ سقط: لا شيء */
const renderers = (c: Cdp): Promise<number[]> =>
  c.send('SystemInfo.getProcessInfo').then((r) => r.processInfo.filter((p: any) => p.type === 'renderer').map((p: any) => p.id), () => [])
type Sheet = Extract<Job, { kind: 'sheet' }>
/** ما يحمله حسابُ الأعمدة بين الدفعات (layout.ts §6) */
type Shared = { t: Record<string, { max?: number[]; min?: number[]; sum?: number[]; top?: string[]; best?: [number, string][][]; w?: number[] }>; fit: boolean; wide?: number; from: number; tail: number; use: boolean; no: boolean }
/** تُفتح الورقةُ وتُحسب أعمدتُها */
async function lay(c: Cdp, s: string, job: Job, shared: Shared | null) {
  const p = prepare(job)
  const send = (m: string, a: object = {}) => c.send(m, a, s)
  const { frameTree } = await send('Page.getFrameTree')
  await Promise.all([
    send('Page.enable'),
    send('Emulation.setScriptExecutionDisabled', { value: true }),
    send('Emulation.setEmulatedMedia', { media: 'mpdf' }),
    send('Emulation.setDeviceMetricsOverride', { width: Math.max(1, Math.round(p.widthPx)), height: 1000, deviceScaleFactor: 1, mobile: false }),
  ])
  const set = async (html: string) => {
    const loaded = c.once(s, 'Page.loadEventFired')
    await send('Page.setDocumentContent', { frameId: frameTree.frame.id, html })
    void loaded
  }
  const js = async (expression: string) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value
  await set(p.html)
  await js('document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>0)))).then(()=>1)')
  const got = (await js(`${LAYOUT}(${JSON.stringify(shared)})`)) as Shared | null
  return { p, send, js, got }
}
const measure = async (c: Cdp, s: string, job: Sheet, shared: Shared) => (await lay(c, s, job, shared)).got!
async function draw(c: Cdp, s: string, job: Job, shared: Shared | null = null): Promise<Buffer> {
  const { p, send, js } = await lay(c, s, job, shared)
  if (probe.text) probe.text(await js(probe.expr ?? `document.body.innerText+'\\u0001'+[...document.querySelectorAll('thead,tfoot')].map(x=>x.innerText).join(' ')`), job)
  // بلا وسومِ بنية: mPDF لا يكتبها، وهي أكثرُ من نصف حجم القوائم الطويلة
  // دفعةٌ في تقريرٍ طويل: ما خلّفه حسابُ الأعمدة يُكنس قبل الطبع (نحو 40 MB من ذروتها)
  if (shared) await send('HeapProfiler.collectGarbage')
  // عمليّةٌ ماتت أثناء الطبع: ردُّه «Printing failed» يسبق إشعارَ موتها. وخطأُ المعاملات نصُّه غيرُه، فيبقى خطأً
  const failed = (e: Error) => {
    throw e.message.trim() === 'Printing failed' ? new EngineMemory('ماتت عمليّةُ الطبع', { cause: e }) : e
  }
  const print = async (o: object) => Buffer.from((await send('Page.printToPDF', { generateTaggedPDF: probe.tagged ?? false, printBackground: true, preferCSSPageSize: true, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0, ...o }).catch(failed)).data, 'base64')
  if (job.kind === 'strip') {
    const px = await js('document.getElementById("abaad-strip").getBoundingClientRect().height')
    // ‎max(60, round(المحتوى + 4, 1))‎ كما في MpdfDriver::stripHeight
    const mm = Math.max(60, Math.round((px / PX + 4) * 10) / 10)
    return exact(await print({ paperWidth: job.widthMm / 25.4, paperHeight: mm / 25.4, preferCSSPageSize: false }), job.widthMm, mm)
  }
  if (p.close) {
    const [main, close] = await js(`(()=>{const g=document.getElementById('abaad-gap').getBoundingClientRect(),e=document.getElementById('abaad-end').getBoundingClientRect();return [g.top,e.top-g.top]})()`)
    let room = p.heightPx - main
    if (room < close) {
      // أكثرُ من صفحة: أين وقف المحتوى على الأخيرة؟ رسمةٌ أولى بعلامة رابطٍ تُقرأ من الملفّ
      await js(`document.getElementById('abaad-gap').innerHTML='<a href="http://gap.invalid/" style="display:block;height:1px;font-size:0">.</a>'`)
      const at = markOf(await print({}))
      await js(`document.getElementById('abaad-gap').innerHTML=''`)
      const top = at === null ? null : p.heightPx - (at / 0.75 - job.preset.bottom * PX)
      room = top === null ? 0 : p.heightPx - top
      if (top !== null && room < close) room += p.heightPx
    }
    const gap = Math.floor(room - close - 1)
    if (gap > 0) await js(`document.getElementById('abaad-gap').style.height='${gap}px'`)
  }
  return print({})
}
/** Chromium يقرّب الورقَ إلى بكسل (58 ← 58.3 مم)؛ فيُكتب المقاسُ الدقيق في مكانه بالطول نفسه فلا تتحرّك مواضعُ الملفّ */
export function exact(pdf: Buffer, w: number, h: number): Buffer {
  const s = pdf.toString('latin1')
  for (const m of s.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)) {
    const fit = (mm: number) => ((mm / 25.4) * 72).toFixed(2)
    const box = `/MediaBox [0 ${(Number(m[2]) - (h / 25.4) * 72).toFixed(2)} ${fit(w)} ${m[2]}]`
    const short = box.length <= m[0].length ? box : `/MediaBox [0 0 ${fit(w)} ${m[2]}]`
    if (short.length <= m[0].length) pdf.write(short.padEnd(m[0].length), m.index, 'latin1')
  }
  return pdf
}
/** موضعُ أسفل العلامة من أسفل صفحتها بالنقاط */
export function markOf(pdf: Buffer): number | null {
  const s = pdf.toString('latin1')
  const at = s.indexOf('gap.invalid')
  if (at < 0) return null
  const r = /\/Rect\s*\[([\d. -]+)\]/.exec(s.slice(s.lastIndexOf('obj', at), at + 400))
  return r ? Number(r[1].trim().split(/\s+/)[3]) : null
}
