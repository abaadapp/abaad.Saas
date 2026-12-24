/** C13 — ما يُبقي العمليّةَ حيّةً بعد إغلاق المنفذ: متصفّحُ الأوراق ومجمّعُ القاعدة. يُنادى من bin/server.ts بعد انتهاء الطلبات */
import { stopEngine } from '../app/pdf/draw.js'
import { db } from '../app/t4/env.js'

export async function shutdown(): Promise<void> {
  await Promise.allSettled([stopEngine(), db.end()])
}
