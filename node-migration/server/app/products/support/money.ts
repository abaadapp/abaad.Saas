/** C14 — Demo::money بعملة العرض المختارة في الجلسة (محرّكُ C2) */
import { appNow } from '../../reports/context.js'
import { displayMoney as inCurrency } from '../../reports/money.js'
import type { Ctx } from '../../settings/http.js'
import { db } from '../../t4/env.js'

export const displayMoney = (c: Ctx): Promise<(v: number) => string> =>
  inCurrency(
    { db, bid: c.bid, locale: c.locale === 'en' ? 'en' : 'ar', user: null, now: appNow(), cap: null },
    c.session.display_currency ?? null
  )
