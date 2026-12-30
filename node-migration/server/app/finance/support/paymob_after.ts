/** بعد كلّ كتابةٍ نجحت في متجر (اللوحةُ والصندوق): قد تكون معالجةَ استرجاعٍ أُثبت — إلغاءُ طلبٍ أو إرجاعُ قطعةٍ أو إلغاءُ تحصيل — فيُردّ من إثباته قدرُها قبل أن يُجاب */
import { Ctx } from '../../console/ctx.js'
import { db } from '../../t4/env.js'
import { follow, untouched } from './paymob_entries.js'

export async function afterWrite(bid: number, userId: number | null): Promise<void> {
  // من لم يُثبت له شيءٌ قطّ لا يُحجز له اتّصال؛ ومن أُطفئ مفتاحُه بعد أن أُثبت له يُردّ من إثباته ما يُعالَج
  if (untouched(bid)) return
  const client = await db.connect()
  try {
    await follow({ x: new Ctx(client, 'ar', () => {}), bid }, userId)
  } finally {
    client.release()
  }
}
