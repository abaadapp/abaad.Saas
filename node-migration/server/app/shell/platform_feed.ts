/** C10 — الجرسُ في خصائص صفحات المنصّة المشتركة: بديلُ ‎bellFeed‎ في t12/panel_props.ts بتوقيعه نفسِه (PROGRESS-C10 §8) */
import type { HttpContext } from '@adonisjs/core/http'
import { trans } from '../core/validation/translator.js'
import { notificationFeed } from './bell.js'
import { loadUser } from './web.js'

export async function platformFeed(http: HttpContext, row: Record<string, any>, locale: string) {
  return notificationFeed({
    ...(await loadUser(row)),
    bid: Number(row.business_id ?? 0),
    locale,
    t: (text, replace) => trans(locale, text, replace),
    supporting: false,
    ip: http.request.ip(),
    session: { get: () => null },
    http,
  })
}
