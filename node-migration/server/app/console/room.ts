/** C3 — سعةُ المُدخلين: كم يجري معًا، وكم وصلةً يلزمه (serve_schedule.ts وserve_worker.ts) */
import { db } from './ctx.js'

/**
 * وصلاتٌ تكفي ما يجري معًا. الأمرُ الواحد يمسك وصلتَه ويطلب ثانيةً (شيفرةُ C16 وC9) وثالثةً (معاملتُها)؛ وبأربعٍ — سعةِ المجموعة الافتراضيّة — تقف ثلاثةُ شروطٍ
 * في دقيقةٍ واحدة كلٌّ ينتظر ما في يد صاحبه، فيصمت المجدولُ إلى الأبد. وما بقي ينتظر وصلةً دقيقةً يسقط بخطأٍ يُقال، لا بصمت.
 */
export function room(connections: number): void { const o = (db as any).options; o.max = Math.max(o.max, connections); o.connectionTimeoutMillis = 60000 }
/** لا يجري معًا أكثرُ من `n`: ما زاد ينتظر دورَه */
export function turns(n: number): <T>(work: () => Promise<T>) => Promise<T> {
  let free = n; const queue: (() => void)[] = []
  return async (work) => { if (free > 0) free--; else await new Promise<void>((r) => queue.push(r)); try { return await work() } finally { const next = queue.shift(); if (next) next(); else free++ } }
}
