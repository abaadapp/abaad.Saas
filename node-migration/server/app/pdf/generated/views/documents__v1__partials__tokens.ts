// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { PaperSize } from '../classes/PaperSize.js'
import { Theme } from '../classes/Theme.js'
import { Paper } from '../classes/Paper.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
  env.w('\n')
  v.t = v.tokens
  v.size = PaperSize.of(v.paper ?? PaperSize.A4)
  v.scale = R.num(R.at(v.t, 'scale') ?? 1)
  v.s = ($size: any): any => {
    $size = R.num($size)
    return R.s(F.round(R.num($size) * R.num(v.scale), 2)) + 'pt'
  }
  v.fx = ($size: any): any => {
    $size = R.num($size)
    return R.s(F.round($size, 2)) + 'pt'
  }
  v.hair = R.s(v.fx(Theme.HAIRLINE)) + ' solid ' + R.s(R.at(v.t, 'rule'))
  v.rtl = Paper.rtl()
  v.start = R.t(v.rtl) ? 'right' : 'left'
  v.end = R.t(v.rtl) ? 'left' : 'right'
  env.w('<style>\n    :root {\n')
  env.w(R.s(Theme.css(v.t)))
  env.w('\n    }\n\n')
  env.w(R.s(PaperSize.css(v.size)))
  env.w(
    '\n\n    /*\n        و`border-box` على كلّ شيء — لا على الصندوق وحده.\n\n        بلا ذلك يُضاف الحشوُ إلى العرض المصرَّح به: عمودٌ عرضُه ٢٠٪ وحشوُه\n        ٧pt يخرج أعرضَ من خُمس الورقة، فتتجاوز الأعمدةُ مجتمعةً حدَّها\n        ويُقلّص المحرّكُ الجدولَ ليُلائمه — وهو تصغيرٌ لا يطلبه أحد.\n    */\n'
  )
  env.w(R.s(await env.render('documents.v1.partials.webfont', null, { ...v })))
  env.w(
    "    \n    * { font-family: ibmplexsansarabic, 'IBM Plex Sans Arabic', sans-serif; box-sizing: border-box; }\n\n    body {\n        /* ولا هامشَ افتراضيًّا من المتصفّح: ٨ بكسل تُزيح الورقة عن حدّها */\n        margin: 0;\n        padding: 0;\n        direction: "
  )
  env.w(F.e(R.t(v.rtl) ? 'rtl' : 'ltr'))
  env.w(';\n        text-align: ')
  env.w(F.e(v.start))
  env.w(';\n        color: var(--document-text); color: ')
  env.w(F.e(R.at(v.t, 'text')))
  env.w(';\n        background: var(--document-background); background: ')
  env.w(F.e(R.at(v.t, 'background')))
  env.w(';\n        font-size: ')
  env.w(F.e(v.s(R.at(Theme.GEOMETRY, 'text_base'))))
  env.w(
    ';\n        line-height: 1.5;\n    }\n\n    /* ————————————————— النصّ ————————————————— */\n\n    .muted { color: var(--document-muted); color: '
  )
  env.w(F.e(R.at(v.t, 'muted')))
  env.w('; }\n    .faint { color: var(--document-faint); color: ')
  env.w(F.e(R.at(v.t, 'faint')))
  env.w('; }\n    .brandink { color: var(--document-primary-ink); color: ')
  env.w(F.e(R.at(v.t, 'primary_ink')))
  env.w('; }\n    .xs { font-size: ')
  env.w(F.e(v.s(R.at(Theme.GEOMETRY, 'text_xs'))))
  env.w('; }\n    .sm { font-size: ')
  env.w(F.e(v.s(R.at(Theme.GEOMETRY, 'text_sm'))))
  env.w('; }\n    .md { font-size: ')
  env.w(F.e(v.s(R.at(Theme.GEOMETRY, 'text_md'))))
  env.w('; }\n    .lg { font-size: ')
  env.w(F.e(v.s(R.at(Theme.GEOMETRY, 'text_lg'))))
  env.w(
    '; }\n    .b  { font-weight: bold; }\n    .c  { text-align: center; }\n\n    /*\n        ═══ سطرا التسمية: العربيّةُ فوق والإنجليزيّةُ تحتها ═══\n\n        هذا هو العنصرُ الأصغرُ في الورقة كلِّها، ومنه تُبنى الترويسةُ\n        وحقولُ المستند ورؤوسُ الجدول والمجاميع. ثلاثةُ أسطر:\n\n            .lbl   التسميةُ بلغة الورقة — داكنةٌ ثقيلة\n            .lbl2  التسميةُ باللغة الأخرى — أفتحُ وأخفّ\n            .val   القيمة — داكنةٌ خفيفة\n\n        والوزنُ هو ما يفصلها: لو تساوى السطران لقُرئت الورقةُ ضِعفَ ما\n        فيها. انظر `Paper::pair` — هي التي تأتي بالسطرين من جدول الترجمة\n        نفسِه الذي تقرؤه الشاشة.\n    */\n    .lbl  { font-weight: bold; color: var(--document-text); color: '
  )
  env.w(F.e(R.at(v.t, 'text')))
  env.w('; }\n    .lbl2 { color: var(--document-second); color: ')
  env.w(F.e(R.at(v.t, 'second')))
  env.w('; }\n    .val  { color: var(--document-text); color: ')
  env.w(F.e(R.at(v.t, 'text')))
  env.w(
    '; }\n\n    /*\n        المبالغُ إلى الطرف المقابل دائمًا، ولا تنكسر.\n\n        مبلغٌ ومعه رمزُ العملة كان يُقسَم سطرين في عمودٍ ضيّق فيُقرأ رقمين.\n        و`direction: ltr` لأنّ الرقم يُقرأ من اليسار في اللغتين معًا.\n    */\n    .amt { text-align: '
  )
  env.w(F.e(v.end))
  env.w(
    '; white-space: nowrap; direction: ltr; }\n    .num { text-align: center; direction: ltr; }\n\n    /*\n        وكلُّ ما يُقرأ من اليسار داخل سطرٍ عربيّ يُعزَل.\n\n        رقمُ فاتورةٍ أو آيبانٌ أو بريدٌ داخل نصٍّ عربيّ يتبع اتّجاهَ السطر لا\n        اتّجاهَ نفسِه، فينقلب طرفاه. و`unicode-bidi: isolate` تفصله عمّا حوله\n        فيُقرأ كما كُتب.\n    */\n    .ltr { direction: ltr; unicode-bidi: isolate; display: inline-block; }\n\n    \n    .bidi { text-align: '
  )
  env.w(F.e(v.start))
  env.w(
    '; }\n\n    /* ————————————————— أعلى الورقة ————————————————— */\n\n    .cover {\n        width: 100%;\n        height: '
  )
  env.w(F.e(v.fx(R.at(Theme.GEOMETRY, 'cover_height'))))
  env.w(';\n        overflow: hidden;\n        margin-bottom: ')
  env.w(F.e(v.fx(16)))
  env.w(
    ';\n    }\n\n    /*\n        وخيطٌ واحدٌ بلون التاجر أعلى الورقة — وهو كلُّ ما يناله اللون.\n\n        ═══ ولمَ خيطٌ لا شريط ═══\n\n        المرجعُ المعتمد لا لونَ فيه إلّا في الشعار: الورقةُ بيضاء والحبرُ\n        كحليٌّ والخطوطُ رماديّة. وهو الصواب — «White يجب أن يبقى اللون\n        المسيطر». لكنّ تاجرًا لم يرفع شعارًا تخرج ورقتُه بلا أثرٍ منه\n        البتّة، وهويّةُ التاجر إعدادٌ قائمٌ في النظام لا يُلغى.\n\n        فخيطٌ بسُمك نقطةٍ واحدة أعلى الورقة: يقول «هذه ورقةُ فلان» بحبرٍ\n        لا يكاد يُذكر، ولا ينازع شيئًا. وهو «subtle line» في المواصفة —\n        ولا يقع لونُ التاجر في غيره على هذه الورقة.\n    */\n    .brandrule {\n        width: 100%;\n        height: '
  )
  env.w(F.e(v.fx(1)))
  env.w(';\n        background: var(--document-primary); background: ')
  env.w(F.e(R.at(v.t, 'primary')))
  env.w(
    ';\n        /* والفراغُ تحته هو فراغُ الأقسام نفسُه — رقمٌ واحدٌ يحكم إيقاعَ الورقة */\n        margin-bottom: '
  )
  env.w(F.e(v.fx(R.at(Theme.GEOMETRY, 'section_gap'))))
  env.w(
    ';\n        font-size: 0;\n        line-height: 0;\n    }\n\n    /*\n        ═══ ترويسةٌ بثلاثة أعمدة ═══\n\n        من جهة البداية: عنوانُ المستند ثمّ الطرفُ الآخر — وهو أوّلُ ما\n        تقع عليه العين. وفي الوسط: حقولُ المستند. وفي الطرف المقابل:\n        الشعارُ وهويّةُ المُصدِر.\n\n        وهو ترتيبُ المرجع حرفًا بحرف، وله سببٌ يُقرأ: من يفتح الورقة يسأل\n        «ما هي؟» ثمّ «لمن؟» ثمّ «بأيّ رقمٍ وتاريخ؟» — وأخيرًا «ممّن؟».\n        والهويّةُ في الطرف المقابل مع الشعار حيث تعوّدت العينُ أن تجدها.\n    */\n    table.head { width: 100%; table-layout: fixed; border-collapse: collapse; }\n    table.head td { vertical-align: top; border: none; padding: 0; }\n    table.head td.gap { padding: 0; font-size: 0; line-height: 0; }\n\n    /*\n        وعنوانُ المستند سطران بمقاسٍ واحد ووزنين.\n\n        `فاتورة ضريبية` داكنةٌ ثقيلة، و`Tax Invoice` تحتها بالمقاس نفسِه\n        وبحبرٍ أفتحَ ووزنٍ عاديّ. فيُقرأ الأوّلُ عنوانًا والثاني ترجمةً —\n        بلا أن يصغر أحدُهما فيبدو حاشية.\n    */\n    .doctitle {\n        font-size: '
  )
  env.w(F.e(v.s(R.at(Theme.GEOMETRY, 'text_display'))))
  env.w(
    ';\n        font-weight: bold;\n        line-height: 1.35;\n        color: var(--document-text); color: '
  )
  env.w(F.e(R.at(v.t, 'text')))
  env.w(';\n    }\n    .doctitle2 {\n        font-size: ')
  env.w(F.e(v.s(R.at(Theme.GEOMETRY, 'text_display'))))
  env.w(
    ';\n        font-weight: normal;\n        line-height: 1.35;\n        color: var(--document-second); color: '
  )
  env.w(F.e(R.at(v.t, 'second')))
  env.w(
    ';\n    }\n\n    /*\n        ═══ واسمُ المتجر أكبرُ من جسد الورقة ═══\n\n        في المرجع تُثبّت هويّةَ المُصدِر صورتُه: شعارٌ بارتفاعٍ يقارب ثلاثةَ\n        أضعاف سطرِ النصّ، والاسمُ تحته. وتاجرٌ لم يرفع شعارًا — وهم أكثرُ\n        مستعملي النظام — تبقى هويّتُه سطرًا بمقاس بقيّة السطور، فتُقرأ\n        الورقةُ بلا صاحب.\n\n        فيأخذ الاسمُ درجةً واحدةً فوق الجسد. لا صندوقَ حوله ولا أرضيّةَ\n        ولا لون — مقاسُه وحدَه يقول إنّه اسمُ من أصدر الورقة.\n    */\n    .shop {\n        font-size: '
  )
  env.w(F.e(v.s(R.at(Theme.GEOMETRY, 'text_currency'))))
  env.w(
    ';\n        font-weight: bold;\n        line-height: 1.3;\n    }\n\n    /*\n        ═══ رصُّ الحقول: صفٌّ لكلّ سطر ═══\n\n        قِيس في الـPDF: **mpdf يُسقط هوامشَ كتل الـ`div` وحشوَها داخل خليّة\n        جدول**، فتتراكم أسطرُ الحقل بلا فراغٍ بينها ويركب بعضُها على بعض.\n        وحشوُ خليّة الجدول يُحترم كاملًا. فما لا يُضبط بكتلةٍ يُضبط بصفّ.\n\n        والخطوتان مقيستان من المرجع: ١٣٫٤ نقطة بين سطرَي الحقل الواحد،\n        و٢٠٫٧ بين حقلٍ وآخر. والفرقُ بينهما هو ما يجعل الحقولَ تُقرأ\n        مجموعات.\n    */\n    table.fields { width: 100%; border-collapse: collapse; }\n    table.fields td {\n        border: none;\n        padding: 0;\n        line-height: '
  )
  env.w(
    F.e(
      F.round(
        R.div(R.num(R.at(Theme.GEOMETRY, 'field_line')), R.num(R.at(Theme.GEOMETRY, 'text_base'))),
        3
      )
    )
  )
  env.w(';\n        text-align: ')
  env.w(F.e(v.start))
  env.w(
    ';\n    }\n    /* والفراغُ بين الحقول حشوٌ أسفلَ القيمة — لا هامشٌ يسقط */\n    table.fields td.f-end { padding-bottom: '
  )
  env.w(
    F.e(v.fx(R.num(R.at(Theme.GEOMETRY, 'field_gap')) - R.num(R.at(Theme.GEOMETRY, 'field_line'))))
  )
  env.w(
    '; }\n    table.fields tr:last-child td { padding-bottom: 0; }\n    \n    table.fieldsend td { text-align: '
  )
  env.w(F.e(v.end))
  env.w(
    '; }\n\n    /*\n        ═══ وحقولُ المستند عمودان حين تكثر ═══\n\n        `table-layout: fixed` شرطٌ لا زينة: جدولٌ بعرض ١٠٠٪ داخل خليّةٍ\n        ضيّقةٍ يُفسد حسابَ العرض الأدنى عند mpdf فيخرج العمودان متداخلين —\n        وهي القاعدةُ نفسُها التي تحكم `table.head`.\n    */\n    table.metasplit { width: 100%; table-layout: fixed; border-collapse: collapse; }\n    table.metasplit td { border: none; padding: 0; vertical-align: top; }\n    table.metasplit td.gap { width: '
  )
  env.w(F.e(v.fx(14)))
  env.w(
    '; padding: 0; font-size: 0; line-height: 0; }\n\n    /* وفراغٌ تحت عنوان المستند يفصله عن الطرف الذي يليه */\n    table.fields td.f-title { padding-bottom: '
  )
  env.w(F.e(v.fx(18)))
  env.w(
    '; }\n\n    /*\n        ═══ الرقمُ الأهمّ على الورقة ═══\n\n        في المرجع: «الرصيد المستحق / Total due» ثمّ الرقمُ بمقاس العنوان\n        نفسِه. لا صندوقَ حوله ولا أرضيّةَ ولا لون — مقاسُه وحدَه يجعله\n        أوّلَ ما تقع عليه العين بعد عنوان المستند.\n\n        وهو ما يُبحث عنه أوّلًا في كلّ ورقةٍ ماليّة: كم؟ فيُعطى ما يستحقّ\n        من الوزن، ويُترك حوله بياضٌ يُظهره. والعملةُ بجانبه بمقاسٍ أصغر:\n        الرقمُ هو الخبر، والعملةُ وحدةُ قياسه.\n    */\n    /* وفراغُه حولَه هامشٌ: كتلةٌ في مجرى الورقة، والهوامشُ هنا تُحترم */\n    table.figwrap { margin-top: '
  )
  env.w(F.e(v.fx(13)))
  env.w('; margin-bottom: ')
  env.w(F.e(v.fx(11)))
  env.w('; page-break-inside: avoid; }\n    .fig {\n        font-size: ')
  env.w(F.e(v.s(R.at(Theme.GEOMETRY, 'text_display'))))
  env.w(
    ';\n        font-weight: bold;\n        line-height: 1.25;\n        direction: ltr;\n        color: var(--document-text); color: '
  )
  env.w(F.e(R.at(v.t, 'text')))
  env.w(';\n    }\n    .fig-cur {\n        font-size: ')
  env.w(F.e(v.s(R.at(Theme.GEOMETRY, 'text_currency'))))
  env.w(';\n        font-weight: normal;\n        color: var(--document-second); color: ')
  env.w(F.e(R.at(v.t, 'second')))
  env.w(
    ';\n    }\n\n    /*\n        وحالُ المستند سطرٌ هادئ، لا خَتمٌ مؤطَّر.\n\n        المواصفة: «والحالة تظهر بشكل منفصل وبسيط». وإطارٌ حول كلمةٍ في\n        ورقةٍ نُزعت عنها الأطرُ كلُّها يعود صندوقًا خامسًا. فتُكتب الحالُ\n        سطرًا تحت الرقم بحبر التاجر — وهو «small status detail» الذي\n        تسمح به المواصفةُ للون.\n\n        ولا تُطبع حالٌ ليست في النموذج: خانةٌ خاويةٌ تُقرأ حقلًا نُسي.\n    */\n    .stamp {\n        font-size: '
  )
  env.w(F.e(v.s(R.at(Theme.GEOMETRY, 'text_sm'))))
  env.w(
    ';\n        font-weight: bold;\n        letter-spacing: 0.06em;\n        color: var(--document-primary-ink); color: '
  )
  env.w(F.e(R.at(v.t, 'primary_ink')))
  env.w(
    ';\n    }\n\n    /* ————————————————— جدول الأصناف ————————————————— */\n\n    /*\n        ═══ جدولٌ بخطّين اثنين: تحت الرأس، وتحت كلّ صفّ ═══\n\n        لا أرضيّةَ للرأس ولا لونَ ولا حدودَ رأسيّةً ولا تناوبَ صفوف. وهذا\n        هو المرجعُ حرفيًّا، وهو ما تعنيه المواصفةُ بـ«ممنوع spreadsheet\n        appearance»: الجدولُ ليس شبكةً تُملأ، إنّما أسطرٌ تُقرأ.\n\n        ورأسُه سطران — تسميةٌ بلغة الورقة وأخرى تحتها — بالمقاس نفسِه الذي\n        تُكتب به الصفوف. يفصله عنها الوزنُ والخطُّ أسفله، لا صبغٌ ولا مقاس.\n\n        وارتفاعُ الصفّ ٢١٫٥ نقطة مقيسًا: يكفي ليتنفّس السطرُ ولا يجعل\n        عشرةَ أصنافٍ تمتدّ صفحتين.\n    */\n    table.items { width: 100%; border-collapse: collapse; margin-bottom: '
  )
  env.w(F.e(v.fx(8)))
  env.w('; }\n    table.items th {\n        text-align: ')
  env.w(F.e(v.start))
  env.w(';\n        vertical-align: bottom;\n        padding: 0 ')
  env.w(F.e(v.fx(6)))
  env.w(' ')
  env.w(F.e(v.fx(5)))
  env.w(';\n        font-size: ')
  env.w(F.e(v.s(R.at(Theme.GEOMETRY, 'text_base'))))
  env.w(';\n        font-weight: normal;\n        border-bottom: ')
  env.w(F.e(v.hair))
  env.w(
    ';\n    }\n    table.items th.num { text-align: center; }\n    table.items th.amt { text-align: '
  )
  env.w(F.e(v.end))
  env.w('; }\n    table.items td {\n        padding: ')
  env.w(F.e(v.fx(4)))
  env.w(' ')
  env.w(F.e(v.fx(6)))
  env.w(' ')
  env.w(F.e(v.fx(4)))
  env.w(';\n        font-size: ')
  env.w(F.e(v.s(R.at(Theme.GEOMETRY, 'text_base'))))
  env.w(';\n        border-bottom: ')
  env.w(F.e(v.hair))
  env.w(
    ';\n        vertical-align: top;\n        \n        word-wrap: break-word;\n        overflow-wrap: break-word;\n    }\n    /* واسمُ الصنف أقوى من سطر وصفه — وهو ما يُبحث عنه في السطر */\n    table.items td.item { font-weight: bold; }\n    /*\n        وما يميّز البندَ تحته — ملاحظتُه وخياراتُه والمشمولُ في ثمنه — أخفُّ\n        منه ولا يُزاحمه (`InvoiceLineDetails::rows`). والإضافةُ المدفوعةُ صفٌّ\n        بمالها تحت صنفها، مزاحةً عنه بقدر ما تُقرأ تابعةً له لا صنفًا آخر.\n    */\n    table.items td.item .detail {\n        font-weight: normal;\n        color: var(--document-second); color: '
  )
  env.w(F.e(R.at(v.t, 'second')))
  env.w(';\n        padding-top: ')
  env.w(F.e(v.fx(1)))
  env.w(';\n    }\n    table.items tr.sub td.item { font-weight: normal; padding-')
  env.w(F.e(v.start))
  env.w(': ')
  env.w(F.e(v.fx(16)))
  env.w(
    '; }\n\n    /*\n        الصفُّ لا ينكسر بين صفحتين، والرأسُ يتكرّر على كلّ صفحة.\n\n        سطرٌ نصفُه هنا ونصفُه هناك يُقرأ مرّتين، وجدولٌ يمتدّ ثلاثَ صفحاتٍ\n        بلا رؤوسِ أعمدةٍ في الثانية والثالثة يُقرأ بالتخمين: أيُّ عمودٍ\n        الكميّةُ وأيُّها السعر.\n    */\n    table.items tr { page-break-inside: avoid; }\n    table.items thead { display: table-header-group; }\n    table.items tfoot { display: table-footer-group; }\n    table.items td.empty {\n        text-align: center;\n        color: var(--document-second); color: '
  )
  env.w(F.e(R.at(v.t, 'second')))
  env.w(';\n        padding: ')
  env.w(F.e(v.fx(18)))
  env.w(' ')
  env.w(F.e(v.fx(6)))
  env.w(
    ';\n    }\n\n    /* ————————————————— المجاميع ————————————————— */\n\n    /*\n        ═══ المجاميعُ أسطرٌ تتبع الجدول، لا لوحةٌ بجانبه ═══\n\n        في المرجع تقع تحت الجدول مباشرة، بأعمدةٍ تحاذي أعمدتَه: المبلغُ\n        تحت «المجموع»، والتسميةُ تحت «السعر»، والعملةُ في الطرف. فتُقرأ\n        امتدادًا للجدول لا كتلةً ثانية.\n\n        ولا إطارَ ولا أرضيّةَ ولا خطَّ فوق الإجمالي: الخطُّ الأخيرُ من\n        الجدول يفصله عمّا قبله، والمقاسُ والوزنُ يقولان أيُّها الأهمّ.\n    */\n    table.totals { width: 100%; border-collapse: collapse; page-break-inside: avoid; }\n    table.totals td {\n        border: none;\n        padding: '
  )
  env.w(F.e(v.fx(3)))
  env.w(' ')
  env.w(F.e(v.fx(6)))
  env.w(';\n        font-size: ')
  env.w(F.e(v.s(R.at(Theme.GEOMETRY, 'text_base'))))
  env.w(';\n        vertical-align: top;\n        text-align: ')
  env.w(F.e(v.start))
  env.w(';\n    }\n    table.totals td.amt { text-align: ')
  env.w(F.e(v.end))
  env.w('; }\n    \n    table.totals td.lblcell { line-height: ')
  env.w(
    F.e(
      F.round(
        R.div(R.num(R.at(Theme.GEOMETRY, 'field_line')), R.num(R.at(Theme.GEOMETRY, 'text_base'))),
        3
      )
    )
  )
  env.w(
    '; }\n    /* والإجماليُّ أثقلُ سطرٍ فيها — بالوزن وحده */\n    table.totals tr.grand td { font-weight: bold; }\n    table.totals tr.grand td.lblcell .lbl2 { font-weight: normal; }\n\n    /* ————————————————— كتلٌ متفرّقة ————————————————— */\n\n    /*\n        الملاحظاتُ والشروط — عنوانٌ صغيرٌ ونصٌّ تحته، بلا صندوق.\n\n        وتقع في الجهة المقابلة للمجاميع حيث كان نصفُ السطر خاليًا، والرمزُ\n        أسفلها. انظر `partials/close`: هي التي تبني العمودين لتسع أوراق.\n    */\n    table.stack { width: 100%; border-collapse: collapse; }\n    table.stack td { border: none; padding: 0 0 '
  )
  env.w(F.e(v.fx(7)))
  env.w(' 0; vertical-align: top; text-align: ')
  env.w(F.e(v.start))
  env.w(
    '; }\n    table.stack tr:last-child td { padding-bottom: 0; }\n    table.stack td.cap { padding-bottom: '
  )
  env.w(F.e(v.fx(2)))
  env.w(
    '; }\n\n    /*\n        وخانةُ التوقيع خطٌّ يُوقَّع فوقه — لا صندوقٌ منقوطٌ حوله.\n\n        الفراغُ المحجوز ثمّ الخطُّ ثمّ اسمُ ما يُوقَّع تحته: وهو ما تستعمله\n        كلُّ استمارةٍ تُوقَّع، ويُقرأ موضعًا بلا إطار.\n    */\n    table.sign { width: 100%; border-collapse: collapse; margin-top: '
  )
  env.w(F.e(v.fx(22)))
  env.w('; page-break-inside: avoid; }\n    table.sign td.gap { width: ')
  env.w(F.e(v.fx(24)))
  env.w('; padding: 0; }\n    table.sign td.space { border: none; padding: 0; height: ')
  env.w(F.e(v.fx(26)))
  env.w('; font-size: 0; line-height: 0; }\n    table.sign td.box {\n        border-top: ')
  env.w(F.e(v.hair))
  env.w(';\n        padding: ')
  env.w(F.e(v.fx(5)))
  env.w(
    ' 0 0 0;\n        vertical-align: top;\n    }\n\n    /*\n        ═══ خاتمةُ الورقة: فاصلٌ يتمدّد، ثمّ كتلةٌ تقف في الأسفل ═══\n\n        `.pagespacer` لا ارتفاعَ له في الـPDF — هو **علامة**: عندها يشقّ\n        `MpdfDriver::sheet` الرسمَ شطرين ويكتب الفراغَ محسوبًا. وعلى\n        الشاشة يتمدّد بـflexbox لأنّ صندوقَ الورقة بمقاس A4 فعليًّا.\n\n        والخاتمةُ لا تنكسر بين صفحتين: رمزٌ في أسفل صفحةٍ وسطرُ شكرٍ في\n        أعلى التالية خاتمةٌ مقطوعة.\n    */\n    /*\n        و`flex` خارجَ الوسائط: يقرؤه المتصفّحُ على الشاشة **وعند الطبع**.\n\n        كان داخل `@media screen` وحدَها، فطبعُ الورقة من المتصفّح يُخرجها\n        بخاتمةٍ ملتصقةٍ بالمجاميع — قِيس بـChrome. وصندوقُ الورقة عمودٌ\n        مرن في الموضعين: `display: flex` هنا للشاشة، وفي كتلة `print`\n        بارتفاع منطقة المحتوى — انظر `PaperSize::css`.\n\n        وmpdf يتجاهل `flex` كلَّه: موضعُ الخاتمة عنده بالحساب لا بالتخطيط.\n    */\n    .pagespacer { flex: 1 1 auto; font-size: 0; line-height: 0; }\n    .closezone { page-break-inside: avoid; }\n\n    @media screen {\n        .paper { display: flex; flex-direction: column; }\n        .pagespacer { min-height: '
  )
  env.w(F.e(v.fx(18)))
  env.w(
    '; }\n    }\n\n    /* والرمزُ لا يركب على الجدول: كتلةٌ محجوزةٌ كاملةً */\n    .qr-block { page-break-inside: avoid; margin-top: '
  )
  env.w(F.e(v.fx(4)))
  env.w('; }\n    .qr-block .c { text-align: center; }\n    .qr-cap {\n        font-size: ')
  env.w(F.e(v.s(R.at(Theme.GEOMETRY, 'text_xs'))))
  env.w(';\n        color: var(--document-second); color: ')
  env.w(F.e(R.at(v.t, 'second')))
  env.w(';\n        margin-top: ')
  env.w(F.e(v.fx(2)))
  env.w(';\n        line-height: 1.35;\n    }\n\n    .foot {\n        margin-top: ')
  env.w(F.e(v.fx(8)))
  env.w(';\n        padding-top: ')
  env.w(F.e(v.fx(4)))
  env.w(';\n        border-top: ')
  env.w(F.e(v.hair))
  env.w(';\n        color: var(--document-second); color: ')
  env.w(F.e(R.at(v.t, 'second')))
  env.w(';\n        font-size: ')
  env.w(F.e(v.s(R.at(Theme.GEOMETRY, 'text_sm'))))
  env.w(
    ';\n        page-break-inside: avoid;\n    }\n\n    /*\n        ═══ تذييلُ الورقة: هادئٌ ولا ينافس — وللشاشة وحدها ═══\n\n        في المرجع سطرٌ واحدٌ صغيرٌ في أسفل الصفحة: اسمُ المُصدِر في طرف،\n        و«Page 1 of 1 - Server» في الآخر. لا خطَّ فوقه ولا وزن.\n\n        وفي الـPDF يرسم هذا السطرَ **كاملًا** `MpdfDriver::pageNumbers` في\n        تذييل كلّ صفحة: الاسمُ في طرفٍ والصفحةُ ورقمُ المستند في الآخر.\n        فكتلةٌ في مجرى الورقة تحمل الاسمَ كانت تطبعه مرّتين — واحدةً\n        فوق الأخرى بفارق سنتيمتر.\n\n        وأسوأُ من التكرار أثرُه على الصفحات: كتلةٌ في آخر المجرى لا يتّسع\n        لها ما بقي من الصفحة **تفتح صفحةً جديدة** — فاتورةٌ بثلاثين صنفًا\n        كانت تخرج ثلاثَ صفحات، ثالثتُها بيضاءُ إلّا من اسم المتجر.\n\n        والرابطُ العامُّ والمعاينةُ لا محرّكَ فيهما ولا تذييلَ صفحة، فتبقى\n        الكتلةُ لهما وحدهما — بالطريق نفسِه الذي يُرسَم به صندوقُ الورقة:\n        mpdf يقرأ `print` ويتجاهل `screen` كاملًا. انظر `PaperSize`.\n    */\n    /*\n        والإخفاءُ على كتلةٍ لا على جدول — قِيس في mpdf.\n\n        `display: none` على `<table>` يتجاهله المحرّكُ صامتًا فيُطبع\n        الجدولُ كما هو، ويحترمه على `<div>`. فالكتلةُ غلافٌ يُخفى،\n        والجدولُ في جوفها كما هو.\n    */\n    div.docfoot { display: none; }\n\n    @media screen {\n        div.docfoot { display: block; }\n\n        table.docfoot {\n            width: 100%;\n            border-collapse: collapse;\n            margin-top: '
  )
  env.w(F.e(v.fx(4)))
  env.w(
    ';\n        }\n        table.docfoot td {\n            border: none;\n            padding: 0;\n            font-size: '
  )
  env.w(F.e(v.s(R.at(Theme.GEOMETRY, 'text_xs'))))
  env.w(';\n            color: var(--document-second); color: ')
  env.w(F.e(R.at(v.t, 'second')))
  env.w(
    ';\n            text-align: center;\n            line-height: 1.4;\n        }\n    }\n</style>\n'
  )
}
