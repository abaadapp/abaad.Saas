// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Agreement } from './Agreement.js'
import { R, F } from '../../runtime/index.js'

export class Modules {
  static fqcn = 'App\\Support\\Addons\\Modules'
  static get MODULES(): any {
    return R.once(this, 'MODULES', () =>
      R.m(
        [
          'module_preparation',
          R.m(
            ['label', 'لوحة التجهيز والشحن والتوصيل'],
            ['hint', 'تجهيز الطلبات وتسليمها — المتجر الإلكتروني يعتمد عليها'],
            ['sections', R.l('preparation')]
          ),
        ],
        [
          'module_purchases',
          R.m(
            ['label', 'المشتريات والموردون'],
            ['hint', 'أوامر الشراء والاستلام وفواتير الموردين'],
            ['sections', R.l('purchases', 'suppliers')]
          ),
        ],
        [
          'module_finance',
          R.m(
            ['label', 'المالية والمصروفات'],
            ['hint', 'الحسابات والبنوك والمصاريف الشهرية'],
            ['sections', R.l('finance', 'expenses')]
          ),
        ],
        [
          'module_payroll',
          R.m(
            ['label', 'الرواتب والموظفون'],
            ['hint', 'حسابات الموظفين وصلاحياتهم ومسيرات الرواتب'],
            ['sections', R.l('employees')]
          ),
        ],
        [
          'module_reports',
          R.m(
            ['label', 'التقارير الأساسية'],
            ['hint', 'تقارير المبيعات والمخزون على الشاشة'],
            ['sections', R.l('reports')]
          ),
        ]
      )
    )
  }

  static async closes($business: any, $section: any): Promise<any> {
    let $key: any, $module: any
    $section = R.s($section)
    L1: for (const [k1, v1] of R.each(Modules.MODULES)) {
      $key = k1
      $module = v1
      if (F.in_array($section, R.at($module, 'sections'), true)) {
        return await Agreement.closed($business, $key)
      }
    }
    return false
  }
}
R.register(Modules)
