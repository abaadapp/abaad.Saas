/** C15 — App\Support\Pdf: البابُ نفسه، والمحرّكُ خلفه Chromium (engine/). السجلُّ يلتقط HTML والمقاس قبل الرسم */
import { int, PArr, s, t } from '../runtime/core.js'
import { PaperSize } from '../generated/classes/PaperSize.js'
import type { Job, Preset } from '../engine/types.js'
import { ctx } from '../runtime/ctx.js'
export type Drawn = { pdf: Buffer; name: string; job: Job }
let engine: ((job: Job) => Promise<Buffer>) | null = null
export const setEngine = (f: typeof engine) => (engine = f)
const out = async (job: Job, name: any): Promise<Drawn> => ({
  pdf: engine ? await engine(job) : Buffer.alloc(0),
  name: s(name),
  job,
})
export class Pdf {
  static async sheet(
    html: any,
    name: any,
    paper: any = null,
    landscape: any = false,
    runningHeader: any = null,
    context: any = null
  ): Promise<Drawn> {
    const p = PaperSize.of(paper) as PArr
    const preset = Object.fromEntries(
      [...p].map(([k, v]) => [k, typeof v === 'number' ? v : Number(v)])
    ) as Preset
    return out(
      {
        kind: 'sheet',
        html: s(html),
        preset,
        landscape: t(landscape),
        header: runningHeader,
        context: context === null ? null : s(context),
        locale: ctx().locale,
      },
      name
    )
  }
  static a4(html: any, name: any, landscape: any = false, header: any = null) {
    return this.sheet(html, name, 'A4', landscape, header)
  }
  static async strip(html: any, name: any, widthMm: any): Promise<Drawn> {
    return out({ kind: 'strip', html: s(html), widthMm: int(widthMm), locale: ctx().locale }, name)
  }
}
