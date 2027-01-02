// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import * as COLUMNS from '../../../reports/columns.js'
import { Demo } from './Demo.js'
import { R, F } from '../../runtime/index.js'

export class ReportColumns {
  static fqcn = 'App\\Support\\ReportColumns'
  /** بيد: من أعمدة الشاشة والملفّين نفسِها، فلا تقول الورقةُ اسمًا آخر للرقم نفسِه */
  static get CARDS(): any {
    return R.once(this, 'CARDS', () => R.fromJs(COLUMNS.CARDS))
  }

  static get WHEN_SET(): any {
    return R.once(this, 'WHEN_SET', () => R.m(['profit', R.l('unallocated')]))
  }
  static get DASH_WHEN_NULL(): any {
    return R.once(this, 'DASH_WHEN_NULL', () => R.m(['costs', R.l('previous', 'delta')]))
  }
  /** بيد: من أعمدة الشاشة والملفّين نفسِها، فلا تقول الورقةُ اسمًا آخر للرقم نفسِه */
  static get MAP(): any {
    return R.once(this, 'MAP', () => R.fromJs(COLUMNS.MAP))
  }

  static get SECTIONS(): any {
    return R.once(this, 'SECTIONS', () =>
      R.m(
        [
          'branchesWeekly',
          R.m(
            [
              'الفروع',
              R.l(
                R.l('branch', 'الفرع', 'text'),
                R.l('sales', 'المبيعات', 'money'),
                R.l('orders', 'الطلبات', 'number'),
                R.l('net_profit', 'صافي الربح', 'money'),
                R.l('margin', 'هامش الربح %', 'number'),
                R.l('low_stock', 'منخفض المخزون', 'number')
              ),
            ],
            [
              'الأكثر مبيعًا',
              R.l(
                R.l('product', 'الصنف', 'text'),
                R.l('sold', 'الكمية', 'number'),
                R.l('revenue', 'الإيراد', 'money')
              ),
            ],
            [
              'منخفض المخزون',
              R.l(
                R.l('branch', 'الفرع', 'text'),
                R.l('product', 'الصنف', 'text'),
                R.l('quantity', 'الرصيد', 'number'),
                R.l('alert', 'حد التنبيه', 'number')
              ),
            ],
            [
              'طلبات التزويد المفتوحة',
              R.l(
                R.l('number', 'طلب التزويد', 'text'),
                R.l('branch', 'الفرع', 'text'),
                R.l('quantity', 'الكمية', 'number'),
                R.l('requested_at', 'التاريخ', 'text')
              ),
            ],
            [
              'التحويلات المكتملة',
              R.l(
                R.l('number', 'السند', 'text'),
                R.l('from', 'من', 'text'),
                R.l('to', 'إلى', 'text'),
                R.l('quantity', 'استُلم', 'number'),
                R.l('received_at', 'وقت الاستلام', 'text')
              ),
            ],
            [
              'التحويلات المتأخرة',
              R.l(
                R.l('number', 'السند', 'text'),
                R.l('from', 'من', 'text'),
                R.l('to', 'إلى', 'text'),
                R.l('quantity', 'قيد النقل', 'number'),
                R.l('dispatched_at', 'وقت الإرسال', 'text')
              ),
            ],
            [
              'فروقات الاستلام',
              R.l(
                R.l('number', 'السند', 'text'),
                R.l('from', 'من', 'text'),
                R.l('to', 'إلى', 'text'),
                R.l('quantity', 'المعلّق', 'number'),
                R.l('received_at', 'وقت الاستلام', 'text')
              ),
            ]
          ),
        ],
        [
          'waste',
          R.m(
            [
              'بالصنف',
              R.l(
                R.l('label', 'الصنف', 'text'),
                R.l('quantity', 'الكمية', 'number'),
                R.l('value', 'القيمة', 'money')
              ),
            ],
            [
              'بالقسم',
              R.l(
                R.l('label', 'القسم', 'text'),
                R.l('quantity', 'الكمية', 'number'),
                R.l('value', 'القيمة', 'money')
              ),
            ],
            [
              'بالفرع',
              R.l(
                R.l('label', 'الفرع', 'text'),
                R.l('quantity', 'الكمية', 'number'),
                R.l('value', 'القيمة', 'money')
              ),
            ],
            [
              'بالسبب',
              R.l(
                R.l('label', 'السبب', 'text'),
                R.l('quantity', 'الكمية', 'number'),
                R.l('value', 'القيمة', 'money')
              ),
            ],
            [
              'عبر الزمن',
              R.l(
                R.l('label', 'الشهر', 'text'),
                R.l('quantity', 'الكمية', 'number'),
                R.l('value', 'القيمة', 'money')
              ),
            ],
            [
              'مقابل الاستهلاك',
              R.l(
                R.l('label', 'الصنف', 'text'),
                R.l('consumed', 'المستهلَك', 'number'),
                R.l('waste', 'الهالك', 'number'),
                R.l('rate', 'النسبة %', 'number'),
                R.l('value', 'القيمة', 'money')
              ),
            ]
          ),
        ]
      )
    )
  }

  static async cards($report: any, $summary: any): Promise<any> {
    let $out: any, $card: any, _t1: any, $key: any, $label: any, $kind: any, $value: any
    $report = R.s($report)
    $out = R.l()
    L1: for (const [, v1] of R.each(R.at(ReportColumns.CARDS, $report) ?? R.l())) {
      $card = v1
      ;((_t1 = $card), ($key = R.at(_t1, 0)), ($label = R.at(_t1, 1)), ($kind = R.at(_t1, 2)), _t1)
      if (!F.array_key_exists($key, $summary)) {
        continue L1
      }
      if (
        R.at($summary, $key) == null &&
        F.in_array($key, R.at(ReportColumns.WHEN_SET, $report) ?? R.l(), true)
      ) {
        continue L1
      }
      $value = await ReportColumns.readable(R.at($summary, $key), $kind)
      if (
        $value !== '—' &&
        R.at($card, 3) != null &&
        F.array_key_exists(R.at(R.at($card, 3), 0), $summary)
      ) {
        $value =
          R.s($value) +
          (R.s(R.at(R.at($card, 3), 2)) +
            R.s(
              await ReportColumns.readable(
                R.at($summary, R.at(R.at($card, 3), 0)),
                R.at(R.at($card, 3), 1)
              )
            ))
      }
      $out = R.put($out, [R.NEXT], R.m(['label', F.__($label)], ['value', $value]))
    }
    return $out
  }

  static cells($report: any, $row: any): any {
    $report = R.s($report)
    return ReportColumns.write(
      ReportColumns.for($report),
      $row,
      R.at(ReportColumns.DASH_WHEN_NULL, $report) ?? R.l()
    )
  }

  static for($report: any): any {
    $report = R.s($report)
    return F.array_map(
      ($c: any): any =>
        R.m(['key', R.at($c, 0)], ['label', F.__(R.at($c, 1))], ['kind', R.at($c, 2)]),
      R.at(ReportColumns.MAP, $report) ?? R.l()
    )
  }

  static has($report: any): any {
    $report = R.s($report)
    return F.array_key_exists($report, ReportColumns.MAP)
  }

  static headings($report: any): any {
    $report = R.s($report)
    return F.array_column(ReportColumns.for($report), 'label')
  }

  static async readable($value: any, $kind: any): Promise<any> {
    let _t1: any
    $kind = R.s($kind)
    if ($value == null || $value === '') {
      return '—'
    }
    return (
      (_t1 = $kind),
      _t1 === 'money'
        ? await Demo.money(R.num($value))
        : _t1 === 'number'
          ? F.number_format(R.num($value), 0)
          : _t1 === 'percent'
            ? F.number_format(R.num($value), 1) + '%'
            : R.s($value)
    )
  }

  static sectionCells($report: any, $section: any, $row: any): any {
    $report = R.s($report)
    $section = R.s($section)
    return ReportColumns.write(ReportColumns.sectionColumns($report, $section), $row)
  }

  static sectionColumns($report: any, $section: any): any {
    $report = R.s($report)
    $section = R.s($section)
    return F.array_map(
      ($c: any): any =>
        R.m(['key', R.at($c, 0)], ['label', F.__(R.at($c, 1))], ['kind', R.at($c, 2)]),
      R.at(R.at(ReportColumns.SECTIONS, $report), $section) ?? R.l()
    )
  }

  static sectioned($report: any): any {
    $report = R.s($report)
    return F.array_key_exists($report, ReportColumns.SECTIONS)
  }

  static sectionsOf($report: any): any {
    $report = R.s($report)
    return F.array_keys(R.at(ReportColumns.SECTIONS, $report) ?? R.l())
  }

  static write($columns: any, $row: any, $dash: any = R.l()): any {
    return F.array_map(($c: any): any => {
      let $value: any
      $value = R.at($row, R.at($c, 'key')) ?? null
      if (R.at($c, 'kind') === 'money' || R.at($c, 'kind') === 'number') {
        return $value == null ? (F.in_array(R.at($c, 'key'), $dash, true) ? '—' : 0) : $value
      }
      return $value == null || $value === '' ? '—' : R.s($value)
    }, $columns)
  }
}
R.register(ReportColumns)
