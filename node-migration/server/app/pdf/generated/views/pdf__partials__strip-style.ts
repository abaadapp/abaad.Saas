// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('\n')
  v.fit = R.cmp(v.width ?? 80, 60) <= 0 ? 0.86 : R.cmp(v.width ?? 80, 100) >= 0 ? 1.08 : 1
  v.pt = ($base: any): any => {
    $base = R.num($base)
    return R.s(F.round(R.num($base) * R.num(v.fit) * R.num(v.scale ?? 1), 2)) + 'pt'
  }
  env.w(
    '<style>\n    \n    * { font-family: ibmplexsansarabic, sans-serif; }\n\n    body {\n        direction: rtl; text-align: right; color: #000;\n        font-size: '
  )
  env.w(F.e(v.pt(8)))
  env.w(
    '; line-height: 1.35;\n    }\n\n    .c { text-align: center; }\n    .l { text-align: left; direction: ltr; }\n    .muted { color: #444; }\n    .tiny { font-size: '
  )
  env.w(F.e(v.pt(6.6)))
  env.w('; }\n\n    .shop { font-size: ')
  env.w(F.e(v.pt(12)))
  env.w(
    '; font-weight: bold; margin: 0 0 1pt; }\n\n    /* الفاصلُ خطٌّ متقطّع: الطابعة الحرارية ترسم الخطّ المصمت شريطًا\n       أسود يشرب الحبر ويبهت بسرعة */\n    .rule { border-top: 0.5pt dashed #555; margin: 4pt 0; }\n\n    table { width: 100%; border-collapse: collapse; }\n    td, th { padding: 0; }\n\n    .kv td { padding: 0.6pt 0; font-size: '
  )
  env.w(F.e(v.pt(7.4)))
  env.w(
    '; }\n    .kv .k { color: #444; }\n\n    .items th {\n        text-align: right; font-size: '
  )
  env.w(F.e(v.pt(7)))
  env.w(
    ';\n        border-bottom: 0.6pt solid #000; padding: 2pt 0;\n    }\n    .items td { font-size: '
  )
  env.w(F.e(v.pt(7.4)))
  env.w(
    '; padding: 2pt 0; border-bottom: 0.4pt dotted #999; }\n    /* الصنفُ لا يُقصّ: طابعةٌ بلا صفحات، فالسطر يطول ولا ينكسر بينها */\n    .items tr { page-break-inside: avoid; }\n\n    .tot td { padding: 1pt 0; font-size: '
  )
  env.w(F.e(v.pt(7.6)))
  env.w('; }\n    .tot .k { color: #333; }\n    .tot .grand td { font-size: ')
  env.w(F.e(v.pt(11)))
  env.w(
    '; font-weight: bold; border-top: 0.7pt solid #000; padding-top: 3pt; }\n\n    .qr { margin: 4pt 0 2pt; }\n    .qr .cap { font-size: '
  )
  env.w(F.e(v.pt(6.4)))
  env.w('; color: #444; margin-top: 1pt; }\n</style>\n')
}
