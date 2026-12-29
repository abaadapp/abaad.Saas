// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { R } from '../../runtime/index.js'

export class PlatformMetrics {
  static fqcn = "App\\Support\\PlatformMetrics"

  static async dashboard(): Promise<any> {

return R.m(["stats", (await Demo.superStats())], ["revenueSeries", (await Demo.revenueSeries())], ["growthSeries", (await Demo.businessesGrowthSeries())]);
  }
}
R.register(PlatformMetrics)
