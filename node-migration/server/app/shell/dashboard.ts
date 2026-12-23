/** C10 — مسارُ لوحة المتجر وصفحتُها؛ وكلُّ أرقامها من خدمة C2 ‏(reports/dashboard_page.ts) بلا نسخة */
import { dashboardPage } from '../reports/dashboard_page.js'
import { queryOf } from '../reports/http.js'
import { tillOf } from '../reports/sales.js'
import { route } from './auth.js'
import { phoneReviewKey, reading } from './pages.js'
import type { Handler } from './web.js'

export const dashboard: Handler = async (w) => {
  const c = reading(w)
  const { branch } = await tillOf(c, w.session.get('current_branch'))
  return {
    page: 'Admin/Dashboard',
    props: await dashboardPage(c, queryOf(w.http), {
      branch,
      display: w.session.get('display_currency') ?? null,
      phoneReviewDismissed: w.session.has(phoneReviewKey(w)),
      link: (name) => route(name),
    }),
  }
}
