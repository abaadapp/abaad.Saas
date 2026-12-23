// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('\n')
  v.codes = F.array_values(
    F.array_filter(
      R.l(
        (v.eInvoice ?? '') !== ''
          ? R.m(['code', v.eInvoice], ['cap', F.__('رمز الفوترة الإلكترونية')])
          : null,
        (v.paperUrl ?? '') !== ''
          ? R.m(
              ['code', v.paperUrl],
              [
                'cap',
                R.t(v.verify ?? false)
                  ? F.__('امسح للتحقق من المستند')
                  : F.__('امسح لعرض الفاتورة'),
              ]
            )
          : null,
        (v.googleReview ?? '') !== ''
          ? R.m(['code', v.googleReview], ['cap', F.__('امسح الرمز لتقييمنا على Google')])
          : null
      )
    )
  )
  v.size = v.size ?? 0.9
  v.align = v.align ?? 'center'
  env.w('\n')
  if (F.count(v.codes) > 0) {
    env.w('    ')
    if (R.t(v.compact ?? false)) {
      env.w('        <div class="qr-block">\n            ')
      v.__currentLoopData = v.codes
      env.addLoop(v.__currentLoopData)
      L1: for (const [, v1] of R.each(v.__currentLoopData)) {
        v.q = v1
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('                <div style="text-align:')
        env.w(F.e(v.align))
        env.w('; margin-bottom:3pt;">\n                    <barcode code="')
        env.w(F.e(R.at(v.q, 'code')))
        env.w('" type="QR" size="')
        env.w(F.e(v.size))
        env.w('" error="M" />\n                    <div class="qr-cap">')
        env.w(F.e(R.at(v.q, 'cap')))
        env.w('</div>\n                </div>\n            ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('        </div>\n    ')
    } else {
      env.w(
        '        <table class="qr-block" style="width:100%;">\n            <tr>\n                '
      )
      v.__currentLoopData = v.codes
      env.addLoop(v.__currentLoopData)
      L2: for (const [, v2] of R.each(v.__currentLoopData)) {
        v.q = v2
        env.incrementLoopIndices()
        v.loop = env.getLastLoop()
        env.w('                    <td style="width:')
        env.w(F.e(R.int(R.div(100, F.count(v.codes)))))
        env.w(
          '%; text-align:center; border:none; padding:0 4pt;">\n                        <barcode code="'
        )
        env.w(F.e(R.at(v.q, 'code')))
        env.w('" type="QR" size="')
        env.w(F.e(v.size))
        env.w('" error="M" />\n                        <div class="qr-cap">')
        env.w(F.e(R.at(v.q, 'cap')))
        env.w('</div>\n                    </td>\n                ')
      }
      env.popLoop()
      v.loop = env.getLastLoop()
      env.w('            </tr>\n        </table>\n    ')
    }
  }
}
