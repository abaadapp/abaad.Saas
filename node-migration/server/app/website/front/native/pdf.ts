/** C9 (عن C15) — App\Support\Pdf: البابُ نفسه، والمحرّكُ خلفه Chromium (engine/) */
import { int, m, PArr, s, t } from '../runtime/core.js'
import { Response } from '../runtime/facades.js'
import { rawurlencode } from '../runtime/lib.js'
import { MpdfDriver } from '../generated/classes/MpdfDriver.js'
import { PaperSize } from '../generated/classes/PaperSize.js'
import type { Job, Preset } from '../../../pdf/engine/types.js'
import { ctx } from '../runtime/ctx.js'
/** المحرّكُ الواحدُ في العمليّة محرّكُ C15 (Chromium)؛ (pdf/draw.ts) يُحمَّل عند أوّل ورقة. لا ورقةَ وهميّة: عطبُه يُرمى */
const render = async (job: Job): Promise<Buffer> => (await import('../../../pdf/draw.js')).pdfEngine().render(job as any)
/** الردُّ كما يبنيه MpdfDriver::respond: ملفٌّ يُعرض باسمه، وعليه ما رُسم به (job) */
const out = async (job: Job, name: any): Promise<Response> => {
  const file = MpdfDriver.filename(s(name)) + '.pdf'
  const r = new Response(await render(job), 200, m(['Content-Type', 'application/pdf'], ['Content-Disposition', `inline; filename="${file}"; filename*=UTF-8''${rawurlencode(MpdfDriver.original(s(name)) + '.pdf')}`]))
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
    return (await import('../../../pdf/engine/merge.js')).mergePdf(files.vals())
  }
}
