// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class CheckPlanFeature {
  static fqcn = 'App\\Http\\Middleware\\CheckPlanFeature'
  static get ROUTES(): any {
    return R.once(this, 'ROUTES', () =>
      R.m(
        ['admin.reports.xlsx', 'reports_advanced'],
        ['admin.reports.pdf', 'reports_advanced'],
        ['admin.export.reports', 'reports_advanced'],
        ['admin.reports.export.*', 'reports_advanced'],
        ['admin.marketing.loyalty', 'loyalty'],
        ['admin.marketing.loyalty.save', 'loyalty'],
        ['admin.marketing.whatsapp*', 'whatsapp'],
        ['admin.whatsappInbox.*', 'whatsapp'],
        ['admin.website.*', 'website'],
        ['admin.marketing.website*', 'website'],
        ['admin.marketing.store.*', 'website'],
        ['admin.marketing.domain.path', 'website'],
        ['admin.marketing.seo*', 'website'],
        ['admin.store.preview', 'website'],
        ['admin.marketing.reviews*', 'marketing_tools'],
        ['admin.marketing.coupons', 'marketing_tools'],
        ['admin.coupons.*', 'marketing_tools'],
        ['admin.integrations.index', 'integrations'],
        ['admin.integrations.google*', 'integrations'],
        ['admin.integrations.instagram*', 'integrations'],
        ['admin.integrations.whatsapp*', 'whatsapp'],
        ['admin.inventory.transfers.store', 'enterprise_transfers'],
        ['admin.inventory.transfers.approve', 'enterprise_transfers'],
        ['admin.inventory.transfers.prepare', 'enterprise_transfers'],
        ['admin.inventory.transfers.dispatch', 'enterprise_transfers'],
        ['admin.inventory.supply.store', 'enterprise_replenishment'],
        ['admin.inventory.supply.approve', 'enterprise_replenishment'],
        ['admin.reports.transfers', 'enterprise_transfers'],
        ['admin.reports.branches', 'enterprise_branch_analytics'],
        ['admin.reports.branchesWeekly', 'enterprise_weekly_report'],
        ['pos.index', 'pos'],
        ['pos.setup', 'pos'],
        ['pos.setup.activate', 'pos'],
        ['pos.checkout', 'pos'],
        ['pos.hold', 'pos'],
        ['pos.movements.store', 'pos'],
        ['pos.coupon.apply', 'pos'],
        ['pos.orders.items.store', 'pos'],
        ['pos.orders.items.replace', 'pos']
      )
    )
  }
  static get OPEN_EXPORTS(): any {
    return R.once(this, 'OPEN_EXPORTS', () => R.l('vat'))
  }

  static featureFor($route: any): any {
    let $pattern: any, $key: any
    $route = R.s($route)
    if (R.at(CheckPlanFeature.ROUTES, $route) != null) {
      return R.at(CheckPlanFeature.ROUTES, $route)
    }
    L1: for (const [k1, v1] of R.each(CheckPlanFeature.ROUTES)) {
      $pattern = k1
      $key = v1
      if (F.str_ends_with($pattern, '*') && F.str_starts_with($route, F.rtrim($pattern, '*'))) {
        return $key
      }
    }
    return null
  }

  static isOpenExport($route: any, $report: any): any {
    $route = R.s($route)
    if ($report != null) $report = R.s($report)
    return (
      F.str_starts_with($route, 'admin.reports.export.') &&
      $report != null &&
      F.in_array($report, CheckPlanFeature.OPEN_EXPORTS, true)
    )
  }
}
R.register(CheckPlanFeature)
