/** C13 — ما يُبقي العمليّةَ حيّةً بعد إغلاق المنفذ: متصفّحُ الأوراق ومجمّعُ القاعدة. يُنادى من bin/server.ts بعد انتهاء الطلبات */
import { flush } from '../app/bio/visits.js'
import { stopEngine } from '../app/pdf/draw.js'
import { db } from '../app/t4/env.js'

export async function shutdown(): Promise<void> {
  // ما عُدّ من زيارات صفحتي ولم يُكتب بعدُ يُكتب قبل أن يُغلق المجمّع
  await Promise.allSettled([flush()])
  await Promise.allSettled([stopEngine(), db.end()])
}
