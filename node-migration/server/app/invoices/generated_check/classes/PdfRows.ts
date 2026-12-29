// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class PdfRows {
  static fqcn = 'App\\Support\\Exports\\PdfRows'
  static get MAX(): any {
    return R.once(this, 'MAX', () => 3000)
  }

  static refuse($rows: any): any {
    $rows = R.int($rows)
    if (R.cmp($rows, PdfRows.MAX) <= 0) {
      return null
    }
    return R.call(F.response(), 'view', [
      'exports.pdf-too-large',
      R.m(
        ['message', F.__('النتائج كبيرة جدًا لتصدير PDF، استخدم Excel أو CSV.')],
        [
          'detail',
          F.__(
            'عدد النتائج :rows وحدُّ ورقة PDF :max — ضيّق المرشّحات أو صدّر Excel أو CSV ففيهما النتائج كلُّها.',
            R.m(['rows', F.number_format($rows)], ['max', F.number_format(PdfRows.MAX)])
          ),
        ]
      ),
      422,
    ])
  }
}
R.register(PdfRows)
