/** C8 — ملفُّ بطاقة الهديّة المرفق بالطلب: Admin\OrderAttachmentController::giftCard، من صفحة الطلب ومن اللوحة */
import { existsSync, readFileSync } from 'node:fs'
import { diskPath } from '../console/support/files.js'
import { modelNotFound, Abort, type Ctx } from '../settings/http.js'
import { first, idParam } from '../settings/rows.js'
import type { Raw } from './gate.js'
import { isFilled } from './support/php.js'
import { safeAttachment } from './support/safe_attachment.js'
import { scopeOf } from './support/scope.js'

function serve(c: Ctx, order: Record<string, any> | null): Raw {
  if (!order) throw modelNotFound('Order', c.http.params.id)
  const file = isFilled(order.card_file) ? diskPath('private', order.card_file) : null
  if (file === null || !existsSync(file)) throw new Abort(404)
  // ‎?:‎ في PHP: الفارغُ و«0» كالغائب
  const own = [null, '', '0'].includes(order.card_file_name) ? null : order.card_file_name
  return safeAttachment(readFileSync(file), own ?? `gift-card-${order.number}${/\.[^./]*$/.exec(order.card_file)?.[0] ?? '.'}`)
}
export async function orderCard(c: Ctx): Promise<Raw> {
  const order = await first('select card_file, card_file_name, number from orders where business_id = $1 and id = $2', [
    c.bid,
    idParam(c.http.params.id),
  ])
  return serve(c, order)
}
export async function boardCard(c: Ctx): Promise<Raw> {
  const { allowed } = await scopeOf(c)
  const order = await first(
    `select card_file, card_file_name, number from orders where business_id = $1 and id = $2 and ($3::bigint[] is null or branch_id = any($3))
      and is_held = false and (scheduled_for is not null or fulfillment_type is not null)`,
    [c.bid, idParam(c.http.params.id), allowed]
  )
  return serve(c, order)
}
