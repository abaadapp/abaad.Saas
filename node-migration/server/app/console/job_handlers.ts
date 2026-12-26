/**
 * C3 — معالجاتُ المهامّ التي لا تخصّ واتساب وإنستقرام. لا مهمّةَ منها قاعدةٌ خالصة:
 *  - BuildBusinessArchive: بناءُ الملفّ (إكسل وPDF وقرصُ الأرشيف) لم يُنقل. ما نُقل: ما يخرج بلا عمل، وfailed().
 *  - PurgeBusiness: محوُ شركةٍ وتخزينٌ مستقلّ — عملُ خادمٍ لا يُنقل. ما نُقل: ما يخرج بلا عمل، وfailed().
 * وما لم يُنقل يرمي NotPortedJob، فلا يُسجَّل «تمّ» لعملٍ لم يجرِ.
 */
import { stamp } from './clock.js'
import { has } from './generated.js'
import type { Ctx } from './ctx.js'
import { failed, isDatabase } from '../invoices/kit.js'
import { type Handler, type Options, type Outcome, processNext } from './queue_worker.js'

export class NotPortedJob extends Error {}
/**
 * ما يجوز لعاملِ Node أن يأخذه إن عمل بجوار عامل Laravel: معالجاتُ C16 حيث توجد شيفرتُه، ولا شيءَ منّا. `HANDLERS` أدناه للبرهان وحده ولا تُعطى لعاملٍ يعمل:
 *  - ما لم يُنقل عملُه يرمي، فيُحسب على المهمّة محاولةً أو فشلًا وهي بخيرٍ عند Laravel؛
 *  - وPurgeBusiness يعمل إلى ساعةٍ بمحاولةٍ واحدة ومهلةُ إعادة الأخذ (DB_QUEUE_RETRY_AFTER) 90 ثانية: عاملٌ ثانٍ يعرفها يأخذها وهي جارية فيسجّلها «فشلت» ويحذف صفّها.
 */
export async function runnable(): Promise<Record<string, Handler>> {
  if (!has('whatsapp', 'WhatsAppAutomation')) return {}
  const jobs = '../t11/gen/jobs.js'
  return (await import(jobs)).HANDLERS
}
/** مهمّةٌ واحدة كما يجوز لعاملٍ يعمل بجوار Laravel: ما نملكه وحدَه، وما مهلتُه أقصرُ من مهلة إعادة الأخذ، وبقاطعِ زمن. لا يناديها شيءٌ في التشغيل */
export const workNext = async (x: Ctx, o: Omit<Options, 'beside'> = {}, handlers?: Record<string, Handler>): Promise<Outcome> => processNext(x, handlers ?? (await runnable()), { ...o, beside: true })

export const HANDLERS: Record<string, Handler> = {
  'App\\Jobs\\BuildBusinessArchive': {
    async handle(x, job) {
      const a = await x.one('select status from business_archives where id = $1', [job.command.get('archiveId')])
      if (!a || !['بانتظار', 'قيد الإنشاء', 'فشل'].includes(a.status)) return // حُذف، أو بُني، أو انتهت مدّتُه: لا يُعاد
      throw new NotPortedJob('Archive\\Builder::run is not ported')
    },
    async failed(x, job) {
      const a = await x.one('select * from business_archives where id = $1', [job.command.get('archiveId')])
      if (!a || a.status === 'جاهز') return
      await x.update('business_archives', a, { status: 'فشل', failure_reason: x.__('توقّف إنشاء الأرشيف قبل أن يكتمل — حاول مرّةً أخرى.'), completed_at: stamp() }, { completed_at: 'datetime' })
    },
  },
  'App\\Jobs\\PurgeBusiness': {
    async handle(x, job) {
      if (!(await x.one('select 1 from business_purges where id = $1', [job.command.get('runId')]))) return
      throw new NotPortedJob('BusinessPurge::execute is not ported')
    },
    async failed(x, job, e) {
      const run = await x.one('select * from business_purges where id = $1', [job.command.get('runId')])
      if (!run || !['pending', 'running'].includes(run.status)) return
      await x.update('business_purges', run, { status: 'failed', error: [...(isDatabase(e) ? failed(e, (k) => x.__(k)) : e.message)].slice(0, 480).join(''), finished_at: stamp() }, { finished_at: 'datetime' })
    },
  },
}
