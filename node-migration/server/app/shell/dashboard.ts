/** C10 — مسارُ لوحة المتجر وصفحتُها؛ وكلُّ أرقامها من خدمة C2 ‏(reports/dashboard_page.ts) بلا نسخة. وعددُ الأرقام المطلوب مراجعتُها من خدمة C8 لأنّها تحفظه عشر دقائق في الكاش كما يفعل Laravel */
import { reviewIds } from '../orders/support/customer_phone.js'
import { dashboardPage } from '../reports/dashboard_page.js'
import { queryOf } from '../reports/http.js'
import { tillOf } from '../reports/sales.js'
import * as P from '../settings/permissions.js'
import { route } from './auth.js'
import { phoneReviewKey, reading } from './pages.js'
import type { Handler } from './web.js'

export const dashboard: Handler = async (w) => {
  const c = reading(w)
  const { branch } = await tillOf(c, w.session.get('current_branch'))
  const props = await dashboardPage(c, queryOf(w.http), {
    branch,
    display: w.session.get('display_currency') ?? null,
    phoneReviewDismissed: true,
    link: (name) => route(name),
  })
  const asks = P.allows(w.user!, 'customers') && !w.session.has(phoneReviewKey(w))
  const customerPhoneReview = asks ? (await reviewIds(w.bid)).length : 0
  return { page: 'Admin/Dashboard', props: { ...props, customerPhoneReview } }
}
