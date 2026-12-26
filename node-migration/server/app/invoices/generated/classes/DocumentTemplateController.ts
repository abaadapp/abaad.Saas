// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Controller } from './Controller.js'
import { PlatformDocumentTemplate } from './PlatformDocumentTemplate.js'
import { PlatformDocuments } from './PlatformDocuments.js'
import { Plan } from './Plan.js'
import { PlatformDocument } from './PlatformDocument.js'
import { DocumentForms } from './DocumentForms.js'
import { TermsBookDocx } from './TermsBookDocx.js'
import { R, F } from '../../render/runtime.js'
import { Pdf } from '../../../pdf/native/pdf.js'

export class DocumentTemplateController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\SuperAdmin\\DocumentTemplateController'

  async previewPdf($id: any): Promise<any> {
    let $response: any
    $id = R.int($id)
    $response = await PlatformDocuments.pdf(
      await this.sample(await PlatformDocumentTemplate.query().findOrFail($id)),
      true
    )
    R.call(R.prop($response, 'headers'), 'set', ['Cache-Control', 'no-store, private'])
    return $response
  }

  async sample($t: any): Promise<any> {
    let $provider: any, $p: any, $plan: any, $start: any, $doc: any, _t1: any, _t2: any
    $provider = await PlatformDocuments.provider()
    $plan =
      R.t(R.prop($t, 'includes_plan')) &&
      R.t(($p = await R.call(Plan.query().orderBy('monthly_price'), 'first', [])))
        ? PlatformDocuments.planSnapshot($p, 'monthly')
        : null
    $start = R.call(F.now(), 'startOfDay', [])
    $doc = new PlatformDocument()
    R.call($doc, 'forceFill', [
      R.m(
        ['number', PlatformDocuments.previewNumber()],
        ['service', R.prop($t, 'service')],
        ['title', R.prop($t, 'title')],
        ['title_en', R.prop($t, 'title_en')],
        ['terms', F.array_values(R.prop($t, 'terms') ?? R.l())],
        [
          'form',
          DocumentForms.render(
            R.t((_t1 = R.prop($t, 'form'))) ? _t1 : null,
            R.m(
              [
                'fee',
                R.prop($t, 'default_amount') == null ? null : R.s(R.prop($t, 'default_amount')),
              ],
              ['provider', PlatformDocuments.providerLine($provider)]
            )
          ),
        ],
        ['plan', $plan],
        ['term_starts_on', R.t($plan) ? R.call($start, 'toDateString', []) : null],
        [
          'term_ends_on',
          R.t($plan)
            ? R.call(PlatformDocuments.termEnd($start, R.at($plan, 'cycle')), 'toDateString', [])
            : null,
        ],
        ['amount', R.t(R.prop($t, 'includes_amount')) ? R.prop($t, 'default_amount') : null],
        [
          'amount_label',
          R.t(R.prop($t, 'includes_amount'))
            ? R.t((_t2 = R.prop($t, 'default_amount_label')))
              ? _t2
              : R.prop($t, 'name')
            : null,
        ],
        ['provider', $provider],
        ['template_version', R.prop($t, 'version')],
        ['client', R.l()],
        ['status', PlatformDocument.SENT],
        [
          'expires_at',
          R.call(R.call(F.now(), 'addDays', [PlatformDocuments.DEFAULT_DAYS]), 'endOfDay', []),
        ]
      ),
    ])
    R.setProp($doc, 'created_at', F.now())
    return $doc
  }

  async termsBook($request: any): Promise<any> {
    let $rows: any, $format: any, $name: any, $was: any, $html: any, $response: any
    $rows = await R.call(
      R.call(
        R.call(PlatformDocumentTemplate.serviceTerms(), 'orderBy', ['section_sort']),
        'orderBy',
        ['id']
      ),
      'get',
      []
    )
    $format = F.in_array(R.call($request, 'query', ['format']), R.l('docx', 'doc'), true)
      ? 'docx'
      : 'pdf'
    $name = 'abaad-legal-terms-ar-en'
    $was = R.call(F.app(), 'getLocale', [])
    R.call(F.app(), 'setLocale', ['ar'])
    try {
      if ($format === 'pdf') {
        $html = await R.call(
          F.view(
            'agreements.terms-book',
            R.m(['rows', $rows], ['date', R.call(F.now(), 'toDateString', [])])
          ),
          'render',
          []
        )
        $response = await Pdf.a4($html, $name)
      } else {
        $response = F.response(
          TermsBookDocx.build($rows, R.call(F.now(), 'toDateString', [])),
          200,
          R.m(
            [
              'Content-Type',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            ],
            ['Content-Disposition', 'attachment; filename="' + R.s($name) + '-editable.docx"']
          )
        )
      }
    } finally {
      R.call(F.app(), 'setLocale', [$was])
    }
    return R.call(R.call($response, 'header', ['Cache-Control', 'no-store, private']), 'header', [
      'X-Robots-Tag',
      'noindex, nofollow',
    ])
  }
}
R.register(DocumentTemplateController)
