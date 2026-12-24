// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Paper } from '../classes/Paper.js'
import { R, F } from '../../render/runtime.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('\n')
  v.pt = ($size: any): any => {
    $size = R.num($size)
    return R.s(F.round(R.num($size) * R.num(v.scale ?? 1), 2)) + 'pt'
  }
  v.rtl = Paper.rtl()
  v.start = R.t(v.rtl) ? 'right' : 'left'
  v.end = R.t(v.rtl) ? 'left' : 'right'
  env.w(
    '<style>\n    \n    * { font-family: ibmplexsansarabic, sans-serif; }\n\n    body {\n        direction: '
  )
  env.w(F.e(R.t(v.rtl) ? 'rtl' : 'ltr'))
  env.w(';\n        text-align: ')
  env.w(F.e(v.start))
  env.w(';\n        color: #111;\n        font-size: ')
  env.w(F.e(v.pt(10)))
  env.w(
    ';\n        line-height: 1.45;\n    }\n\n    .muted { color: #6b7280; }\n    .faint { color: #9ca3af; }\n    .small { font-size: '
  )
  env.w(F.e(v.pt(8.5)))
  env.w('; }\n    .tiny  { font-size: ')
  env.w(F.e(v.pt(7.5)))
  env.w(
    '; }\n    .b     { font-weight: bold; }\n    .c     { text-align: center; }\n    /* المبالغ إلى اليسار دائمًا، ولا تنكسر: مبلغٌ ومعه رمزُ العملة كان\n       يُقسَم سطرين في عمودٍ ضيّق فيُقرأ رقمين. ولا مثالَ هنا برمز العملة\n       نفسه: الحارس يقرأ الورقة نصًّا خامًا، فيجد في تعليقٍ ما أطفأه\n       التاجر — انظر DocumentTemplatesTest */\n    .amt   { text-align: '
  )
  env.w(F.e(v.end))
  env.w(
    '; white-space: nowrap; direction: ltr; }\n    .num   { text-align: center; direction: ltr; }\n\n    /* ————— الترويسة ————— */\n    .p-head { width: 100%; border-bottom: 1.6pt solid #111; padding-bottom: 7pt; margin-bottom: 12pt; }\n    .p-head td { vertical-align: top; border: none; padding: 0; }\n    .p-brand { font-size: '
  )
  env.w(F.e(v.pt(15)))
  env.w('; font-weight: bold; color: #111; margin-bottom: 1pt; }\n    .p-title { font-size: ')
  env.w(F.e(v.pt(12)))
  env.w('; font-weight: bold; }\n    .p-meta  { margin-top: 4pt; font-size: ')
  env.w(F.e(v.pt(8.5)))
  env.w(
    '; color: #6b7280; }\n    .p-meta .k { color: #9ca3af; }\n\n    /* ————— الجداول ————— */\n    table.grid { width: 100%; border-collapse: collapse; margin: 4pt 0 10pt; }\n    table.grid th {\n        background: #f5f5f4; color: #111; text-align: '
  )
  env.w(F.e(v.start))
  env.w(';\n        padding: 5pt 6pt; font-size: ')
  env.w(F.e(v.pt(8.5)))
  env.w(
    '; font-weight: bold;\n        border-bottom: 0.8pt solid #d4d4d4;\n    }\n    table.grid td { padding: 5pt 6pt; font-size: '
  )
  env.w(F.e(v.pt(9)))
  env.w(
    '; border-bottom: 0.4pt solid #f0f0ef; }\n    /* الصفُّ لا ينكسر بين صفحتين: سطرٌ نصفُه هنا ونصفُه هناك يُقرأ مرّتين */\n    table.grid tr { page-break-inside: avoid; }\n    table.grid thead { display: table-header-group; }\n    table.grid tfoot td { border-top: 1.2pt solid #111; border-bottom: none; font-weight: bold; padding-top: 6pt; }\n    table.grid td.empty { text-align: center; color: #9ca3af; padding: 14pt 6pt; }\n\n    /* ————— عنوانٌ داخل الورقة ————— */\n    h2 { font-size: '
  )
  env.w(F.e(v.pt(11)))
  env.w(
    '; margin: 14pt 0 5pt; padding-right: 6pt; border-right: 2.4pt solid #111; }\n\n    /* ————— بطاقات المؤشّرات ————— */\n    table.cards { width: 100%; border-collapse: separate; border-spacing: 4pt; margin: 2pt -4pt 8pt; }\n    table.cards td { border: 0.4pt solid #e5e7eb; background: #fafafa; padding: 6pt 7pt; vertical-align: top; }\n    table.cards .lbl { color: #6b7280; font-size: '
  )
  env.w(F.e(v.pt(8)))
  env.w('; }\n    table.cards .val { font-size: ')
  env.w(F.e(v.pt(12)))
  env.w(
    '; font-weight: bold; color: #111; margin-top: 2pt; }\n\n    /* ————— شريطٌ نسبيّ في التقارير ————— */\n    .barwrap { background: #f0f0ef; height: 8pt; width: 100%; }\n    .bar { background: #111; height: 8pt; }\n    .bar-2 { background: #9ca3af; }\n\n    /* ————— الدخلُ والمصروف ————— */\n    /* اللونُ الوحيد في الورق كلِّه، وله سببه: عمودٌ فيه الداخلُ والخارج\n       معًا يُقرأ بالخطأ حين يتشابهان — والرقم السالب لا يُكتب في دفتر. */\n    .income  { color: #15803d; }\n    .expense { color: #b91c1c; }\n\n    /* شارةٌ صغيرة: حالةُ طلبٍ أو صفٍّ داخل خليّة */\n    .pill {\n        display: inline-block; padding: 1pt 5pt;\n        background: #f5f5f4; border: 0.4pt solid #e5e7eb; color: #374151;\n    }\n\n    /* ————— كتلٌ متفرّقة ————— */\n    .note { border: 0.4pt dashed #d4d4d4; padding: 6pt 8pt; margin-top: 10pt; }\n    .sign { width: 100%; margin-top: 26pt; }\n    .sign td { width: 50%; padding-top: 20pt; border: none; }\n    .sign .rule { border-top: 0.6pt solid #9ca3af; padding-top: 3pt; }\n    .p-foot { margin-top: 18pt; border-top: 0.4pt solid #e5e7eb; padding-top: 6pt; }\n</style>\n'
  )
}
