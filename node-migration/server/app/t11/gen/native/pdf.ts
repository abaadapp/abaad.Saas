/** C16 (عن C15) — App\Support\Pdf: البابُ نفسه، والمحرّكُ خلفه Chromium (pdf/engine/) */
import { int, m, PArr, s, t } from '../runtime/core.js'
import { Response } from '../runtime/facades.js'
import { rawurlencode } from '../runtime/lib.js'
import { MpdfDriver } from '../generated/classes/MpdfDriver.js'
import { PaperSize } from '../generated/classes/PaperSize.js'
import type { Job, Preset } from '../../../pdf/engine/types.js'
import { ctx } from '../runtime/ctx.js'
let engine: ((job: Job) => Promise<Buffer>) | null = null
let merger: ((files: Buffer[]) => Promise<Buffer>) | null = null
export const setEngine = (f: typeof engine, m: typeof merger = null) => {
  engine = f
  merger = m
}
/**
 * المحرّكُ محرّكُ C15 (`pdf/draw.ts › pdfEngine`): يُحمَّل عند أوّل ورقة، فلا يحمله خادمُ الويب الذي لا يرسم من هنا.
 * وبلا محرّكٍ تُرمى المهمّةُ وتُعاد كما ترمي في Laravel حين يتعذّر الرسم: لا يخرج إلى زبونٍ ملفٌّ ليس ورقة.
 */
// ومهلةُ الورقة كلِّها (إقلاعٌ فرسمٌ فإعادةٌ بعد سقوط المتصفّح): مع مهلتَي الرفع والإرسال تبقى دون ‎retry_after‎ (90ث)، فلا يأخذ عاملٌ آخر المهمّةَ وهي تُرسل
const LIMIT = 40000
const within = async <T>(work: Promise<T>): Promise<T> => {
  let timer: NodeJS.Timeout | undefined
  try {
    return await Promise.race([work, new Promise<never>((_, no) => (timer = setTimeout(() => no(new Error('C16: تجاوز رسمُ الفاتورة مهلتَه')), LIMIT)))])
  } finally {
    clearTimeout(timer)
  }
}
const draw = async (job: Job): Promise<Buffer> => {
  if (!engine) {
    // @ts-ignore يصل مع فرع C15 عند الدمج؛ وقبله يرمي ERR_MODULE_NOT_FOUND
    const { pdfEngine } = await import('../../../pdf/draw.js')
    setEngine((j) => pdfEngine().render(j), merger)
  }
  const pdf = await within(engine!(job))
  if (pdf.subarray(0, 5).toString('latin1') !== '%PDF-') throw new Error('C16: المحرّكُ لم يُعد ملفَّ PDF')
  return pdf
}
/** الردُّ كما يبنيه MpdfDriver::respond: ملفٌّ يُعرض باسمه، وعليه ما رُسم به (job) */
const out = async (job: Job, name: any): Promise<Response> => {
  const file = MpdfDriver.filename(s(name)) + '.pdf'
  const r = new Response(await draw(job), 200, m(['Content-Type', 'application/pdf'], ['Content-Disposition', `inline; filename="${file}"; filename*=UTF-8''${rawurlencode(MpdfDriver.original(s(name)) + '.pdf')}`]))
  r.job = job
  return r
}
export class Pdf {
  static async sheet(html: any, name: any, paper: any = null, landscape: any = false, runningHeader: any = null, context: any = null): Promise<Response> {
    const p = PaperSize.of(paper) as PArr
    const preset = Object.fromEntries([...p].map(([k, v]) => [k, typeof v === 'number' ? v : Number(v)])) as Preset
    return out({ kind: 'sheet', html: s(html), preset, landscape: t(landscape), header: runningHeader, context: context === null ? null : s(context), locale: ctx().locale }, name)
  }
  static a4(html: any, name: any, landscape: any = false, header: any = null) {
    return this.sheet(html, name, 'A4', landscape, header)
  }
  static async strip(html: any, name: any, widthMm: any): Promise<Response> {
    return out({ kind: 'strip', html: s(html), widthMm: int(widthMm), locale: ctx().locale }, name)
  }
  static async merge(files: PArr): Promise<any> {
    if (!merger) throw new Error('C15: لا محرّك')
    return merger(files.vals())
  }
}
