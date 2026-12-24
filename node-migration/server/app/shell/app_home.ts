/**
 * C10 — أبعاد تطبيقًا ‏(‎/app‎، DashboardController::app): بطاقاتُ اليوم وأزرارٌ إلى ما يفتحه صاحبُه، ومن لا يرى اللوحة إلى صفحته.
 * الأرقامُ من لوحة C2 نفسِها ‏(‎snapshot‎): هي بطاقاتُها على «اليوم» كما في ‎Demo::todayCards‎.
 */
import { snapshot } from '../reports/dashboard.js'
import { tillOf } from '../reports/sales.js'
import * as P from '../settings/permissions.js'
import { route } from './auth.js'
import { S } from './constants.js'
import { reading } from './pages.js'
import { abort, type Handler, type Web } from './web.js'

/** بابٌ يردّ صاحبَه لا يُعرض له */
const opens = (w: Web, to: string): boolean => {
  const action = P.routeAction(to)
  return action === null ? P.allows(w.user!, P.sectionFromRoute(to)) : P.may(w.user!, action)
}
async function todayCards(w: Web, money: boolean) {
  const c = reading(w)
  const { branch } = await tillOf(c, w.session.get('current_branch'))
  const shown = async (range: string) =>
    (await snapshot(c, { range }, branch, w.session.get('display_currency') ?? null)).stats
  const today = await shown('today')
  if (money) return today.slice(0, today.findIndex((card) => card.key === 'orders'))
  // وبلا مال: طلباتُ اليوم عددًا، والعملاءُ بجدد الشهر، والمخزونُ المنخفض
  const [, customers, stock] = await shown('month')
  return [{ ...today[0], label: w.t('طلبات اليوم') }, customers, stock]
}
export const appHome: Handler = async (w) => {
  const u = w.user!
  if (!P.entersBySections(u) || !P.allows(u, 'dashboard')) {
    const home = P.homeFor(u)
    return home === 'login' ? abort(403, w.t('ليس لديك صلاحية الوصول إلى هذه الصفحة.')) : { to: route(home) }
  }
  const money = P.seesDashboardMoney(u)
  const links = (S.APP_LINKS as { key: string; route: string; label: string }[]).filter((l) => opens(w, l.route))
  return {
    page: 'Admin/AppHome',
    props: {
      cards: await todayCards(w, money),
      moneyHidden: !money,
      links: links.map((l) => ({ key: l.key, label: w.t(l.label), url: route(l.route) })),
      fullUrl: route('admin.dashboard'),
    },
  }
}
