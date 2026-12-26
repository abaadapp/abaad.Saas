import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import { appendFileSync } from 'node:fs'

/**
 * ط0 — مسجِّل أدلّة المانيفست. لا يفعل شيئًا ما لم يُضبط MANIFEST_EVIDENCE_FILE (تضبطه خطوات الاختبار وحدها):
 * يكتب سطرًا لكلّ طلبٍ وصل إلى مسارٍ مسجَّل (الطريقة، نمط المسار، الحالة، سبب 501 إن وُجد). لا يقرأ الجسم ولا يغيّر الردّ.
 * مصدر حالة `manifest/status.json` الوحيد (مع نتيجة الخطوة نفسها) — لا تُكتب الحالة يدويًّا.
 */
export default class EvidenceMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const file = process.env.MANIFEST_EVIDENCE_FILE
    if (!file) return next()
    let status = 0
    try {
      await next()
      status = ctx.response.getStatus()
    } catch (e: any) {
      status = Number(e?.status) || 500
      throw e
    } finally {
      note(ctx, ctx.route?.pattern ?? null, status)
    }
  }
}
/** سطرُ دليلٍ واحد. يناديه أيضًا وسيطُ النطاقات (website/front/door.ts): ما يخدمه بمضيفه لا يبلغ جدولَ المسارات */
export function note(ctx: HttpContext, pattern: string | null, status = ctx.response.getStatus()): void {
  const file = process.env.MANIFEST_EVIDENCE_FILE
  if (!file) return
  try {
    const h = ctx.response.getHeader('x-t5-not-ported')
    let why: string | null = h ? decodeURIComponent(String(h)) : null
    if (status === 501 && !why) {
      const b: any = (ctx.response as any).getBody?.()
      why = typeof b === 'string' ? b.slice(0, 240) : '501'
    }
    appendFileSync(file, JSON.stringify({ m: ctx.request.method(), p: pattern, s: status, why }) + '\n')
  } catch {}
}
