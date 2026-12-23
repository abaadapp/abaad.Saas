// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { PaperSize } from '../classes/PaperSize.js'
import { Paper } from '../classes/Paper.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('\n')
  v.t = v.tokens
  v.width = v.width ?? 80
  v.size = PaperSize.of(v.paper ?? (R.cmp(v.width, 60) <= 0 ? PaperSize.T58 : PaperSize.T80))
  v.fit = R.cmp(v.width, 60) <= 0 ? 0.86 : R.cmp(v.width, 100) >= 0 ? 1.08 : 1
  v.pt = ($base: any): any => {
    $base = R.num($base)
    return R.s(F.round(R.num($base) * R.num(v.fit) * R.num(R.at(v.t, 'scale') ?? 1), 2)) + 'pt'
  }
  v.rtl = Paper.rtl()
  v.start = R.t(v.rtl) ? 'right' : 'left'
  v.end = R.t(v.rtl) ? 'left' : 'right'
  env.w('<style>\n')
  env.w(R.s(PaperSize.css(v.size)))
  env.w('\n\n')
  env.w(R.s(await env.render('documents.v1.partials.webfont', null, { ...v })))
  env.w(
    "\n    \n    * { font-family: ibmplexsansarabic, 'IBM Plex Sans Arabic', sans-serif; box-sizing: border-box; }\n\n    body {\n        /* ولا هامشَ افتراضيًّا من المتصفّح — انظر tokens */\n        margin: 0; padding: 0;\n        direction: "
  )
  env.w(F.e(R.t(v.rtl) ? 'rtl' : 'ltr'))
  env.w('; text-align: ')
  env.w(F.e(v.start))
  env.w('; color: #000;\n        font-size: ')
  env.w(F.e(v.pt(8)))
  env.w(
    '; line-height: 1.35;\n    }\n\n    .c { text-align: center; }\n    /*\n        عمودُ القيم إلى الطرف المقابل للمسمّى، ومعزولًا عن اتّجاه السطر.\n\n        و`direction` لازمة لا زينة: «2026-09-03 01:34» مدًيان لاتينيّان\n        يفصلهما فراغ، وفي فقرةٍ عربيّة ينعكس ترتيبُهما فيُقرأ التاريخ\n        «01:34 2026-09-03». والعزلُ يُبقي كلَّ سطرٍ كما كُتب.\n    */\n    .l { text-align: '
  )
  env.w(F.e(v.end))
  env.w(
    '; direction: ltr; }\n    .b { font-weight: bold; }\n    .muted { color: #444; }\n    .tiny { font-size: '
  )
  env.w(F.e(v.pt(6.6)))
  env.w('; }\n\n    .shop { font-size: ')
  env.w(F.e(v.pt(12.5)))
  env.w('; font-weight: bold; margin: 0 0 1pt; }\n    .doctype {\n        font-size: ')
  env.w(F.e(v.pt(7.2)))
  env.w(
    '; letter-spacing: 0.08em;\n        color: #333; margin-bottom: 2pt;\n    }\n\n    /* الفاصلُ متقطّع — انظر رأس الملفّ */\n    .rule { border-top: 0.5pt dashed #555; margin: 4pt 0; }\n\n    table { width: 100%; border-collapse: collapse; }\n    td, th { padding: 0; }\n\n    .kv td { padding: 0.6pt 0; font-size: '
  )
  env.w(F.e(v.pt(7.4)))
  env.w('; }\n    .kv .k { color: #444; }\n\n    .items th {\n        text-align: ')
  env.w(F.e(v.start))
  env.w('; font-size: ')
  env.w(F.e(v.pt(7)))
  env.w(
    ';\n        border-bottom: 0.6pt solid #000; padding: 2pt 0;\n    }\n    /*\n        والمبلغُ بجانب أوّل سطرٍ من اسمه.\n\n        منذ صار الاسمُ الطويل يلتفّ بين كلماته (`keep_spaces` في\n        `scripts/build-document-font.py`) صار الصفُّ أسطرًا، وmpdf يوسّط\n        الخلايا افتراضًا — ويوسّط بعضَها دون بعض: على الإيصال الإنجليزيّ كانت\n        الكميّةُ تنزل إلى وسط الصفّ والسعرُ والإجماليّ في أوّله.\n    */\n    .items td { font-size: '
  )
  env.w(F.e(v.pt(7.4)))
  env.w(
    '; padding: 2pt 0; border-bottom: 0.4pt dotted #999; vertical-align: top; }\n    /* الصنفُ لا يُقصّ: طابعةٌ بلا صفحات، فالسطر يطول ولا ينكسر بينها */\n    .items tr { page-break-inside: avoid; }\n    /*\n        وإضافةُ الصنف سطرٌ تحته لا صنفٌ آخر: أصغرُ، ولا خطَّ بينها وبينه —\n        والخطُّ بعد آخرها يفصل الصنفَ وإضافاتِه عمّا بعده.\n    */\n    .items td.joined { border-bottom: none; padding-bottom: 0.4pt; }\n    .items td.addon { font-size: '
  )
  env.w(F.e(v.pt(6.8)))
  env.w(
    '; padding: 0.3pt 0; border-bottom: none; }\n    .items td.addon-last { border-bottom: 0.4pt dotted #999; padding-bottom: 2pt; }\n    /*\n        وبين الاسم والسعر فسحة — بعد قواعد الإضافة لأنّ حشوتَها تُصفّر الجانبين.\n\n        الخلايا بلا حشوةٍ جانبيّة، فاسمٌ يلتفّ حتى آخر عموده يلامس السعرَ\n        الذي يليه («الأبيض12.500»). ونقطةٌ واحدة (ثلاثُ نقاطِ حبرٍ على طابعة\n        ٢٠٣ dpi) تفصلهما — وُزنت بأطول إيصالٍ مُختبَر فلم تُطِل ٨٠ مم.\n    */\n    .items td.name { padding-'
  )
  env.w(F.e(v.end))
  env.w(': 1pt; }\n\n    .tot td { padding: 1pt 0; font-size: ')
  env.w(F.e(v.pt(7.6)))
  env.w(
    '; }\n    .tot .k { color: #333; }\n    /*\n        والإجماليُّ يحمل لونَ التاجر في خطٍّ رفيعٍ فوقه — وحدَه في الإيصال.\n        الطابعةُ الحرارية تُخرجه سوادًا، والملوّنةُ تُخرجه لونًا، وكلاهما\n        يفصل الإجماليَّ عمّا فوقه وهو المقصود.\n    */\n    .tot .grand td {\n        font-size: '
  )
  env.w(F.e(v.pt(11.5)))
  env.w('; font-weight: bold;\n        border-top: 0.9pt solid ')
  env.w(F.e(R.at(v.t, 'primary_ink')))
  env.w(
    ';\n        padding-top: 3pt;\n    }\n\n    .qr-block { margin: 4pt 0 2pt; }\n    .qr-cap { font-size: '
  )
  env.w(F.e(v.pt(6.4)))
  env.w(
    '; color: #444; margin-top: 1pt; line-height: 1.3; }\n    /*\n        وما يحتاجه سندُ التسليم فوق ذلك (`delivery-thermal`) — هنا لا في قالبه،\n        فللشريطين مقاسٌ واحدٌ ولغةٌ واحدة.\n\n        عنوانُ الورقة أكبرُ من `doctype`: السندُ لا يُعرف من جدوله كما يُعرف\n        الإيصالُ من إجماليّه، فاسمُه أوّلُ ما يُقرأ تحت اسم المتجر. ورأسُ القسم\n        بعرض الشريط وخطٍّ تحته — لا خلفيّةَ: الطابعةُ لا تطبع رماديًّا.\n    */\n    .title { font-size: '
  )
  env.w(F.e(v.pt(10.5)))
  env.w('; font-weight: bold; margin: 1pt 0 3pt; }\n    .sec {\n        font-size: ')
  env.w(F.e(v.pt(7.8)))
  env.w(
    '; font-weight: bold;\n        border-bottom: 0.6pt solid #000; padding-bottom: 1pt; margin: 0 0 2pt;\n    }\n    /*\n        ونصٌّ بلغةٍ غير لغة الشريط يبدأ من حيث يبدأ الشريط — `dir` يضبط ترقيمَه\n        لا جانبَه، كما في ورقة A4 (`partials/tokens`). فلا تتناوب الأسماءُ يمينًا ويسارًا.\n    */\n    .bidi { text-align: '
  )
  env.w(F.e(v.start))
  env.w(
    '; }\n    /* قيمةٌ نصّيّة إلى طرف القيم — بلا عزلٍ لاتينيّ: «استلام من المحل» تُقرأ كما كُتبت */\n    .v { text-align: '
  )
  env.w(F.e(v.end))
  env.w(
    '; }\n    /* تسميةٌ فوق نصٍّ طويل: العنوانُ والرسالةُ يأخذان عرضَ الشريط كلَّه ويلتفّان ولا يُقصّان */\n    .cap { font-size: '
  )
  env.w(F.e(v.pt(6.8)))
  env.w('; color: #444; margin-top: 2pt; }\n    .block { font-size: ')
  env.w(F.e(v.pt(7.6)))
  env.w(
    '; }\n    /* والتوقيعُ سطرٌ بعد تسميته — والعرضُ في القالب: mpdf لا يقرأ `nowrap` مع عرضٍ ضئيل */\n    .sign td { font-size: '
  )
  env.w(F.e(v.pt(7.2)))
  env.w('; padding-top: 9pt; vertical-align: bottom; }\n    .sign .k { padding-')
  env.w(F.e(v.end))
  env.w(': 4pt; color: #333; }\n    .sign .line { border-bottom: 0.5pt solid #000; }\n</style>\n')
}
