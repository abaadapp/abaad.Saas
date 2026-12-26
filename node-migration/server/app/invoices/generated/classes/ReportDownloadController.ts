// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { ReportColumns } from './ReportColumns.js'
import { Workbook } from './Workbook.js'
import { Reports } from './Reports.js'
import { CheckPlanFeature } from './CheckPlanFeature.js'
import { PlanFeatures } from './PlanFeatures.js'
import { ReportPageController } from './ReportPageController.js'
import { Demo } from './Demo.js'
import { PdfRows } from './PdfRows.js'
import { TenantExportGuard } from './TenantExportGuard.js'
import { Branch } from './Branch.js'
import { Activity } from './Activity.js'
import { R, F } from '../../render/runtime.js'
import { ReportData } from '../../../pdf/native/report_data.js'
import { Pdf } from '../../../pdf/native/pdf.js'

export class ReportDownloadController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\ReportDownloadController'

  async cards($report: any, $summary: any): Promise<any> {
    $report = R.s($report)
    return await ReportColumns.cards($report, $summary)
  }

  filename($report: any, $filters: any, $ext: any): any {
    let $period: any
    $report = R.s($report)
    $ext = R.s($ext)
    $period = R.at($filters, '_period') ?? null
    if (R.isA($period, 'App\\Support\\ReportingPeriod')) {
      return Workbook.filename(
        'report-' + R.s($report),
        R.m(
          R.spread(R.call($period, 'fileParts', [])),
          R.spread(
            R.t(R.prop($period, 'preset')) ? R.l(R.call(F.now(), 'format', ['Y-m-d'])) : R.l()
          )
        ),
        $ext
      )
    }
    return Workbook.filename(
      'report-' + R.s($report),
      R.l(R.at($filters, 'range') ?? 'all', R.call(F.now(), 'format', ['Y-m-d'])),
      $ext
    )
  }

  async load($request: any, $report: any): Promise<any> {
    let $section: any, $feature: any, $filters: any, $period: any
    $report = R.s($report)
    F.abort_unless(R.t(ReportColumns.has($report)) || R.t(ReportColumns.sectioned($report)), 404)
    $section = Reports.sectionForRoute('admin.reports.' + R.s($report))
    F.abort_if($section == null, 404)
    F.abort_unless(
      await R.call(R.call(F.auth(), 'user', []), 'allows', [$section], true),
      403,
      F.__('ليس لديك صلاحية للوصول إلى قسم «:section».', R.m(['section', $section]))
    )
    if (R.t(($feature = CheckPlanFeature.featureFor('admin.reports.' + R.s($report))))) {
      await PlanFeatures.enforce(await R.prop(R.call(F.auth(), 'user', []), 'business'), $feature)
    }
    if ($report === 'transfers') {
      await ReportPageController.seesAllTransfers()
    }
    $filters = R.cp(R.call($request, 'query', []))
    if (!R.t(ReportColumns.sectioned($report))) {
      $filters = R.put($filters, ['range'], R.cp(Demo.range(R.call($request, 'query', ['range']))))
    }
    if (R.t(($period = await Reports.period($report, R.call($request, 'query', []))))) {
      $filters = R.put($filters, ['_period'], R.cp($period))
      if ((R.at(Reports.PERIODS, $report) ?? null) === 'dates') {
        $filters = R.put($filters, ['from'], R.cp(R.call($period, 'fromDate', [])))
        $filters = R.put($filters, ['to'], R.cp(R.call($period, 'toDate', [])))
      }
    }
    return R.l(
      R.cp($filters),
      await ReportData.uncapped(
        (
          ($filters: any): any =>
          async () =>
            await ReportData[$report](await Demo.bid(), R.cp($filters))
        )(R.cp($filters))
      )
    )
  }

  async pdf($request: any, $report: any): Promise<any> {
    let _t1: any, $filters: any, $data: any, $rows: any, $refused: any, $b: any, $html: any
    $report = R.s($report)
    ;((_t1 = await this.load($request, $report)),
      ($filters = R.at(_t1, 0)),
      ($data = R.at(_t1, 1)),
      _t1)
    $rows = R.t(ReportColumns.sectioned($report))
      ? F.array_sum(F.array_map('count', R.at($data, 'sections') ?? R.l()))
      : F.count(R.at($data, 'rows') ?? R.l())
    if (R.t(($refused = PdfRows.refuse($rows)))) {
      return $refused
    }
    $html = await R.call(
      F.view(
        'pdf.report',
        R.m(
          ['business', await TenantExportGuard.business()],
          [
            'branch',
            R.t(($b = R.at($filters, 'branch_id') ?? null))
              ? R.s(
                  (await R.call(
                    R.call(Branch.query().where('business_id', await Demo.bid()), 'whereKey', [
                      R.int($b),
                    ]),
                    'value',
                    ['name']
                  )) ?? (await Demo.scopeName(false))
                )
              : await Demo.scopeName(false),
          ],
          ['title', this.title($report)],
          ['rangeLabel', this.periodLabel($report, $filters, $data)],
          ['generatedAt', R.call(F.now(), 'format', ['Y-m-d H:i'])],
          ['cards', await this.cards($report, R.at($data, 'summary') ?? R.l())],
          ['activeFilters', R.at($data, 'activeFilters') ?? R.l()],
          ['note', R.at($data, 'note') ?? null],
          [
            'headings',
            R.t(ReportColumns.sectioned($report)) ? R.l() : ReportColumns.headings($report),
          ],
          [
            'rows',
            R.t(ReportColumns.sectioned($report))
              ? R.l()
              : F.array_map(
                  ($l: any): any => ReportColumns.cells($report, $l),
                  R.at($data, 'rows') ?? R.l()
                ),
          ],
          [
            'sections',
            R.t(ReportColumns.sectioned($report)) ? this.pdfSections($report, $data) : R.l(),
          ],
          ['truncated', R.at($data, 'truncated') ?? null]
        )
      ),
      'render',
      []
    )
    await Activity.log('report', 'صدّر ' + R.s(this.title($report)) + ' (PDF)')
    return await Pdf.a4(
      $html,
      F.pathinfo(this.filename($report, $filters, 'pdf'), 8),
      this.wide($report)
    )
  }

  pdfSections($report: any, $data: any): any {
    let $out: any, $section: any, $rows: any
    $report = R.s($report)
    $out = R.l()
    L1: for (const [k1, v1] of R.each(R.at($data, 'sections'))) {
      $section = k1
      $rows = v1
      $out = R.put(
        $out,
        [R.NEXT],
        R.m(
          ['title', F.__($section)],
          ['headings', F.array_column(ReportColumns.sectionColumns($report, $section), 'label')],
          [
            'rows',
            F.array_map(
              (
                ($section: any): any =>
                ($l: any): any =>
                  ReportColumns.sectionCells($report, $section, $l)
              )($section),
              $rows
            ),
          ]
        )
      )
    }
    return $out
  }

  periodLabel($report: any, $filters: any, $data: any): any {
    let $period: any
    $report = R.s($report)
    $period = R.at($filters, '_period') ?? null
    return (
      R.at($data, 'periodLabel') ??
      R.call($period, 'label', [], true) ??
      Demo.rangeLabel(R.at($filters, 'range') ?? 'month')
    )
  }

  title($report: any): any {
    let $entry: any
    $report = R.s($report)
    L2: for (const [, v2] of R.each(Reports.ALL)) {
      $entry = v2
      if (R.same(R.at($entry, 'key'), $report)) {
        return F.__(R.at($entry, 'title'))
      }
    }
    return F.__('تقرير')
  }

  wide($report: any): any {
    $report = R.s($report)
    if (R.t(ReportColumns.sectioned($report))) {
      return R.call(F.collect(ReportColumns.sectionsOf($report)), 'contains', [
        ($section: any): any => F.count(ReportColumns.sectionColumns($report, $section)) >= 7,
      ])
    }
    return F.count(ReportColumns.headings($report)) >= 7
  }
}
R.register(ReportDownloadController)
