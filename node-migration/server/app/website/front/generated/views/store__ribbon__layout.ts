// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { StoreAsset } from '../classes/StoreAsset.js'
import { ImageVariants } from '../classes/ImageVariants.js'
import { RibbonTexts } from '../classes/RibbonTexts.js'
import { WebCheckout } from '../classes/WebCheckout.js'
import { Domains } from '../classes/Domains.js'
import { R, F } from '../../runtime/index.js'

export default async function (env: any, v: any): Promise<void> {
let _t1: any, _t2: any; 
env.w("\n<!DOCTYPE html>\n\n<html lang=\"");
env.w(F.e(v.lang));
env.w("\" dir=\"");
env.w(F.e(v.dir));
env.w("\"");
if (((v.catalogFit ?? "cover") === "contain")) {
env.w(" class=\"rb-catalog-contain\"");
}
env.w(">\n<head>\n    <meta charset=\"utf-8\">\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n    <meta name=\"csrf-token\" content=\"");
env.w(F.e(F.csrf_token()));
env.w("\">\n    <title>");
env.w(R.s(env.yieldContent("title", R.at(v.seo, "title"))));
env.w("</title>\n    <meta name=\"description\" content=\"");
env.w(F.e(R.at(v.seo, "description")));
env.w("\">\n    \n    ");
if (!R.t(R.at(v.seo, "index"))) {
env.w("        <meta name=\"robots\" content=\"noindex, nofollow\" data-testid=\"rb-noindex\">\n    ");
}
env.w("    \n    ");
if (R.t(R.at(v.seo, "canonical"))) {
env.w("        <link rel=\"canonical\" href=\"");
env.w(F.e(R.at(v.seo, "canonical")));
env.w("\">\n        \n        <link rel=\"alternate\" hreflang=\"ar\" href=\"");
env.w(F.e(R.at(R.at(v.seo, "alternates"), "ar")));
env.w("\">\n        <link rel=\"alternate\" hreflang=\"en\" href=\"");
env.w(F.e(R.at(R.at(v.seo, "alternates"), "en")));
env.w("\">\n        <link rel=\"alternate\" hreflang=\"x-default\" href=\"");
env.w(F.e(R.at(R.at(v.seo, "alternates"), "ar")));
env.w("\">\n    ");
}
env.w("    \n    <meta property=\"og:type\" content=\"website\">\n    <meta property=\"og:site_name\" content=\"");
env.w(F.e(R.prop(v.business, "name")));
env.w("\">\n    <meta property=\"og:title\" content=\"");
env.w(R.s(env.yieldContent("title", R.at(v.seo, "title"))));
env.w("\">\n    <meta property=\"og:description\" content=\"");
env.w(F.e(R.at(v.seo, "description")));
env.w("\">\n    ");
if (R.t(R.at(v.seo, "canonical"))) {
env.w("        <meta property=\"og:url\" content=\"");
env.w(F.e(R.at(v.seo, "canonical")));
env.w("\">\n    ");
}
env.w("    \n    ");
v.rbShare = (R.t(_t1 = (v.ogImage ?? null)) ? _t1 : R.at(v.seo, "image"));
env.w("    ");
if (R.t(v.rbShare)) {
env.w("        <meta property=\"og:image\" content=\"");
env.w(F.e(v.rbShare));
env.w("\">\n        <meta name=\"twitter:card\" content=\"summary_large_image\">\n    ");
} else {
env.w("        <meta name=\"twitter:card\" content=\"summary\">\n    ");
}
env.w("    \n    <link rel=\"icon\" type=\"image/svg+xml\" href=\"");
env.w(F.e(StoreAsset.url("/brand/ribbon/favicon.svg")));
env.w("\">\n    <link rel=\"apple-touch-icon\" href=\"");
env.w(F.e(StoreAsset.url("/brand/ribbon/apple-touch-icon.png")));
env.w("\">\n    <meta name=\"theme-color\" content=\"#58563C\">\n    <link rel=\"stylesheet\" href=\"");
env.w(F.e(StoreAsset.url("/fonts/ibm-plex-arabic.css")));
env.w("\">\n    <style>\n        :root {\n            /*\n             * الألوانُ من دليل هوية Ribbon بالحرف — لا مقرَّبةً ولا مُستخرَجةً\n             * من صورة: الأخضر `#58563C` والكريميّ `#F7F2EC` كما في ملفّ الهوية.\n             * وما عداهما مشتقٌّ منهما: الأخضرُ الداكن للضغط، وكريميٌّ أعمق\n             * قليلًا لمواضع الصور، وخطوطٌ دافئةٌ تتبع الكريميّ لا الرماديّ.\n             */\n            --rb-olive: #58563c; --rb-olive-dark: #474530; --rb-cream: #f7f2ec; --rb-bg: #f7f2ec; --rb-soft: #efe8de; --rb-line: #e4dcd1; --rb-border: #d8cfc2; --rb-err: #5f2832;\n\n            /*\n             * الحواف — ثلاثةُ مقاديرَ لا رقمٌ في كلّ موضع.\n             *\n             * كانت الأرقامُ مبعثرةً بين ٤ و٦ و٨ وصفرٍ في أزرارٍ بعينها، فيقف\n             * الزرُّ المربّع إلى جانب الحقل المستدير في الشاشة نفسِها. وثلاثةُ\n             * رموزٍ تجعل الاستدارةَ صفةً للواجهة كلِّها: ما صغر (بحثٌ وأزرارُ\n             * ترويسةٍ ومصغَّرات) و«ما يُلمس» (أزرارٌ وحقول) و«ما يحمل» (صورٌ\n             * وبطاقاتٌ وألواح). وتبديلُ الاستدارة كلِّها بعدها ثلاثةُ أسطر.\n             *\n             * والحبّةُ والدائرةُ تبقيان على حالهما: `999px` شكلٌ لا مقدار.\n             */\n            --rb-r-sm: 10px; --rb-r: 14px; --rb-r-lg: 20px;\n        }\n        * { box-sizing: border-box; }\n        /*\n         * والخطُّ يُوضع على الجذر لا على `body` وحده.\n         *\n         * خطُّ التصميم `IBM Plex Sans Arabic`، ويُخدم من ملفّات المتجر نفسِه\n         * (`/fonts/ibm-plex-arabic.css`) لا من شبكةٍ خارجيّة: صفحةُ التاجر لا\n         * تنتظر خادمَ غيرِنا لتُقرأ، ولا تُسرّب زائرَه إليه. ووضعُه على `html`\n         * يجعل كلَّ ما يُرسم داخلَه — حتى ما يضيفه المتصفّح من حقولٍ أصليّة —\n         * يرثه، فلا يبقى في الصفحة موضعٌ يسقط إلى Times.\n         */\n        /*\n         * و`IBM Plex Sans Arabic` أوّلُ السلسلة — للعربيّة والإنجليزيّة معًا.\n         *\n         * كان قبله `GE Hili` اسمًا بلا ملفّ، وبعده `Noto Kufi Arabic`: جهازٌ\n         * فيه أحدُهما يرسم به بعضَ الصفحة قبل أن يصل خطُّنا أو مكانه، فتختلط\n         * الحروف. وما بعد IBM خطوطُ النظام احتياطًا وحدها.\n         */\n        html { font-family: 'IBM Plex Sans Arabic', system-ui, -apple-system, 'Segoe UI', Tahoma, Arial, sans-serif; }\n        body { margin: 0; background: var(--rb-bg); color: #000; font-family: 'IBM Plex Sans Arabic', system-ui, -apple-system, 'Segoe UI', Tahoma, Arial, sans-serif; -webkit-font-smoothing: antialiased; min-height: 100vh; display: flex; flex-direction: column; }\n        /*\n         * ═══ وتباعدُ الحروف للإنجليزيّة وحدها ═══\n         *\n         * الحروفُ العربيّة متّصلة: مسافةٌ بينها (`letter-spacing`) تقطع\n         * الكلمةَ حروفًا منفصلة — «الرئيسية» تُقرأ «ا ل ر ئ ي س ي ة». فالتباعدُ\n         * يُكتب على `html[lang=\"en\"]` وحدها، والعربيّةُ بلا تباعد. و`.rb-track`\n         * لعنصرٍ يريد تباعدًا بالإنجليزيّة، ومقدارُه في `--rb-track`.\n         */\n        html[lang=\"en\"] .rb-track { letter-spacing: var(--rb-track, .18em); }\n        a { color: #000; text-decoration: none; }\n        input, select, textarea, button { font-family: inherit; }\n        input:focus, select:focus, textarea:focus { outline: 2px solid var(--rb-olive); outline-offset: 0; }\n        main { flex: 1; overflow-x: hidden; }\n        .rb-wrap { max-width: 1280px; margin: 0 auto; padding: 0 24px; box-sizing: border-box; }\n        @keyframes rb-fade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }\n        .rb-screen { animation: rb-fade .3s ease; }\n\n        /* الترويسة — بحثٌ يسارًا وشعارٌ وسطًا وأزرارٌ يمينًا؛ وعلى الهاتف صفٌّ للأزرار وصفٌّ للبحث */\n        header.rb-head { background: var(--rb-olive); position: sticky; top: 0; z-index: 20; }\n        .rb-head-in { max-width: 1280px; margin: 0 auto; padding: 18px 24px; display: grid; grid-template-columns: minmax(0,1fr) auto minmax(0,1fr); grid-template-areas: \"search logo right\"; align-items: center; gap: 24px; min-height: 90px; }\n        .rb-logo { grid-area: logo; display: block; } .rb-logo img { width: clamp(150px, 18vw, 240px); height: auto; display: block; margin: 0 auto; }\n        .rb-search { grid-area: search; display: flex; align-items: center; gap: 8px; border: 1px solid rgba(239,234,219,.45); padding: 0 14px; height: 46px; max-width: 340px; border-radius: var(--rb-r); margin: 0; }\n        .rb-search span { width: 14px; height: 14px; border: 1.5px solid var(--rb-cream); border-radius: 50%; flex: none; }\n        .rb-search input { border: 0; background: transparent; width: 100%; font-size: 14px; color: var(--rb-cream); }\n        .rb-search input::placeholder { color: rgba(239,234,219,.7); } .rb-search input:focus { outline: none; }\n        .rb-right { grid-area: right; display: flex; justify-content: flex-end; align-items: center; gap: 12px; font-size: 14px; }\n        .rb-hbtn { border: 1px solid rgba(239,234,219,.45); background: transparent; height: 44px; padding: 0 14px; font-size: 13px; cursor: pointer; color: var(--rb-cream); border-radius: var(--rb-r-sm); display: inline-flex; align-items: center; gap: 8px; }\n        .rb-hbtn:hover { background: rgba(239,234,219,.12); }\n        .rb-count { background: var(--rb-cream); color: var(--rb-olive); border-radius: 999px; min-width: 22px; height: 22px; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; padding: 0 6px; }\n        .rb-cartgrp { display: inline-flex; align-items: center; gap: 12px; } .rb-portalbtn svg { flex: none; } .rb-portalbtn[aria-current=page] { background: rgba(239,234,219,.16); }\n        @media (max-width: 1023px) {\n            .rb-head-in { grid-template-columns: minmax(0,1fr) auto minmax(0,1fr); grid-template-areas: \"lang logo cart\" \"search search search\"; padding: 12px 16px 14px; gap: 12px 8px; min-height: 0; }\n            .rb-right { display: contents; }\n            .rb-lang { grid-area: lang; justify-self: start; } .rb-cartbtn { grid-area: cart; justify-self: end; }\n            /*\n             * وزرُّ البوابة على الهاتف تحت السلّة في صفّ البحث — لا يزاحم الشعارَ ولا يصغّره.\n             * خمسةُ أعمدةٍ متناظرة فيبقى الشعارُ في الوسط، والسلّةُ واللغةُ في مكانيهما. ولمتجر\n             * البوابة وحده (`rb-has-portal`): من سواه كما كان.\n             */\n            .rb-head-in.rb-has-portal { grid-template-columns: 44px minmax(0,1fr) auto minmax(0,1fr) 44px; grid-template-areas: \"lang lang logo cart cart\" \"search search search search portal\"; }\n            .rb-has-portal .rb-cartgrp { display: contents; }\n            .rb-has-portal .rb-portalbtn { grid-area: portal; justify-self: end; width: 44px; height: 46px; padding: 0; justify-content: center; }\n            .rb-portal-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }\n            /* وفراغٌ حول الشعار على الهاتف: بين زرّ السلّة وزرّ اللغة مساحةٌ ضيّقة */\n            .rb-logo img { width: clamp(118px, 29vw, 190px); }\n            .rb-search { max-width: none; }\n        }\n        /* وعلى أضيق الهواتف (٣٢٠): هوامشُ الترويسة وحشوُ أزرارها أصغرُ قليلًا — والشعارُ بمقاسه، وزرُّ البوابة ٤٤ */\n        @media (max-width: 340px) {\n            .rb-head-in.rb-has-portal { padding-left: 12px; padding-right: 12px; column-gap: 6px; }\n            .rb-has-portal .rb-hbtn:not(.rb-portalbtn) { padding: 0 10px; }\n        }\n\n        /* قائمةُ الصفحات — شريطٌ تحت الترويسة، بحروف الواجهة ومسافاتها */\n        .rb-nav { border-top: 1px solid rgba(239,234,219,.18); }\n        .rb-nav-in { max-width: 1280px; margin: 0 auto; padding: 0 24px; display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 28px; }\n        .rb-nav-a { color: rgba(239,234,219,.82); font-size: 13px; min-height: 46px; display: inline-flex; align-items: center; border-bottom: 1px solid transparent; }\n        html[lang=\"en\"] .rb-nav-a { letter-spacing: .14em; }\n        .rb-nav-a:hover { color: var(--rb-cream); }\n        .rb-nav-a.is-on { color: var(--rb-cream); border-bottom-color: var(--rb-cream); }\n        .rb-nav-label, .rb-nav-label:hover { color: rgba(239,234,219,.6); cursor: default; }\n        @media (max-width: 1023px) { .rb-nav-in { padding: 0 16px; gap: 2px 18px; } .rb-nav-a { font-size: 12px; min-height: 42px; } }\n        /*\n         * ═══ والقائمةُ التي كتبها صاحبُها سطرٌ واحدٌ يُمرَّر — لا أسطرٌ تلتفّ ═══\n         *\n         * عشرةُ روابط بين الصفحات الأربع تلتفّ على الهاتف ثلاثةَ أسطرٍ في ترويسةٍ\n         * لاصقة، فتأكل نصفَ الشاشة. فهي سطرٌ يُمرَّر بالإصبع كصفّ خيارات المتجر:\n         * يتوسّط حين يتّسع، ويُمرَّر إلى المختار حين يضيق (آخرَ الصفحة). ولكلّ\n         * رابطٍ ارتفاعُ لمسٍ كامل. والقائمةُ القديمةُ لم تُمسّ: لمن لم يكتب قائمتَه.\n         */\n        .rb-nav-scroll .rb-nav-in { flex-wrap: nowrap; justify-content: flex-start; overflow-x: auto; overscroll-behavior-x: contain; -webkit-overflow-scrolling: touch; scrollbar-width: none; padding: 0; }\n        .rb-nav-scroll .rb-nav-in::-webkit-scrollbar { display: none; }\n        .rb-nav-scroll .rb-nav-in::before, .rb-nav-scroll .rb-nav-in::after { content: ''; flex: none; width: 24px; }\n        .rb-nav-scroll .rb-nav-in > :first-child { margin-inline-start: auto; } .rb-nav-scroll .rb-nav-in > :last-child { margin-inline-end: auto; }\n        .rb-nav-scroll .rb-nav-a { flex: none; white-space: nowrap; min-height: 44px; }\n        @media (max-width: 1023px) { .rb-nav-scroll .rb-nav-in::before, .rb-nav-scroll .rb-nav-in::after { width: 16px; } }\n\n        /*\n         * ═══ شريطُ الإعلان — أوّلُ صفوف الترويسة ═══\n         *\n         * بلا خلفيّةٍ له: لونُه لونُ الترويسة التي هو فيها (`--rb-olive`)،\n         * فلا يفترقان يومًا بدرجةٍ كُتبت تقريبًا. والمحاذاةُ صنفٌ من ثلاثةٍ\n         * مكانًا لا اتّجاهًا — اليسارُ يسارٌ في الصفحتين، ولا نصَّ حرٌّ في `style`.\n         */\n        .rb-ann { border-bottom: 1px solid rgba(239,234,219,.18); }\n        .rb-ann-in { max-width: 1280px; margin: 0 auto; padding: 8px 24px; color: var(--rb-cream); font-size: 13px; line-height: 1.5; }\n        html[lang=\"en\"] .rb-ann-in { letter-spacing: .04em; }\n        .rb-ann-left { text-align: left; } .rb-ann-center { text-align: center; } .rb-ann-right { text-align: right; }\n        @media (max-width: 1023px) { .rb-ann-in { padding: 7px 16px; font-size: 12px; } }\n\n        /*\n         * ═══ وصفُّ خيارات المتجر — آخرُ صفوف الترويسة، في «المتجر» وحدها ═══\n         *\n         * سطرٌ واحدٌ يُمرَّر بالإصبع على الهاتف لا أسطرٌ تلتفّ: الترويسةُ هناك\n         * طويلةٌ أصلًا. والهامشُ التلقائيّ على الطرفين يوسّطه حين يتّسع ولا\n         * يقصّ أوّلَه حين يضيق (`justify-content:center` تقصّه)، والفاصلان\n         * قبله وبعده يُبقيان آخرَ زرٍّ كاملًا لا ملتصقًا بحافّة الشاشة.\n         */\n        .rb-opts { border-top: 1px solid rgba(239,234,219,.18); }\n        .rb-opts-in { max-width: 1280px; margin: 0 auto; padding: 6px 0; display: flex; gap: 8px; overflow-x: auto; overscroll-behavior-x: contain; -webkit-overflow-scrolling: touch; scrollbar-width: none; }\n        .rb-opts-in::-webkit-scrollbar { display: none; }\n        .rb-opts-in::before, .rb-opts-in::after { content: ''; flex: none; width: 16px; }\n        .rb-opts-in > :first-child { margin-inline-start: auto; } .rb-opts-in > :last-child { margin-inline-end: auto; }\n        .rb-opt { flex: none; white-space: nowrap; min-height: 44px; padding: 0 16px; display: inline-flex; align-items: center; border: 1px solid rgba(239,234,219,.45); border-radius: 999px; color: var(--rb-cream); font-size: 13px; }\n        .rb-opt:hover { background: rgba(239,234,219,.12); }\n        .rb-opt.is-on { background: var(--rb-cream); border-color: var(--rb-cream); color: var(--rb-olive); }\n        @media (max-width: 1023px) { .rb-opts-in::before, .rb-opts-in::after { width: 8px; } .rb-opt { padding: 0 14px; font-size: 12px; } }\n\n        /*\n         * ═══ والقفزُ إلى قسمٍ لا يقع تحت الترويسة ═══\n         *\n         * «استكشف مجموعاتنا» يقفز إلى قسم الفئات، والترويسةُ لاصقةٌ وطولُها\n         * يتبدّل: شريطٌ أو لا شريط، وصفٌّ للبحث على الهاتف. فلا رقمَ يُكتب\n         * لجهازٍ بعينه — طولُها يُقاس ويُوضع في `--rb-head-h` (آخرَ الصفحة)،\n         * وبلا قياسٍ يبقى القفزُ كما كان.\n         */\n        html { scroll-padding-top: var(--rb-head-h, 0px); }\n\n        /* بطاقاتُ «تواصل معنا» — بإطار الصفحة ولونها، لا بلونٍ جديد */\n        .rb-cbox { border: 1px solid var(--rb-border); border-radius: var(--rb-r); padding: 18px 20px; display: flex; flex-direction: column; gap: 6px; background: #fff; }\n        .rb-clabel { font-size: 12px; color: #6b6a55; }\n        html[lang=\"en\"] .rb-clabel { letter-spacing: .18em; }\n        .rb-cbox a { color: #000; font-size: 16px; min-height: 44px; display: inline-flex; align-items: center; }\n        .rb-cbox a:hover { text-decoration: underline; }\n        .rb-cbox span:not(.rb-clabel) { font-size: 16px; line-height: 1.7; }\n\n        /* أزرار */\n        .rb-btn { height: 50px; padding: 0 28px; border: 0; background: var(--rb-olive); color: var(--rb-cream); font-size: 15px; cursor: pointer; border-radius: var(--rb-r); display: inline-flex; align-items: center; justify-content: center; gap: 8px; }\n        .rb-btn:hover { background: var(--rb-olive-dark); } .rb-btn[disabled] { opacity: .5; cursor: not-allowed; }\n        .rb-btn-ghost { height: 50px; padding: 0 28px; border: 1px solid var(--rb-olive); background: transparent; color: #000; font-size: 15px; cursor: pointer; border-radius: var(--rb-r); display: inline-flex; align-items: center; justify-content: center; }\n        .rb-btn-ghost:hover { background: #e8e4d6; }\n        .rb-pill { border: 1px solid var(--rb-border); background: #fff; color: #000; padding: 10px 18px; font-size: 13px; cursor: pointer; border-radius: 999px; }\n        .rb-pill.on { border-color: var(--rb-olive); background: var(--rb-olive); color: #fff; }\n        .rb-input { height: 46px; border: 1px solid var(--rb-border); background: #fff; padding: 0 14px; font-size: 14px; width: 100%; color: #000; border-radius: var(--rb-r); }\n        .rb-input.err { border-color: var(--rb-err); }\n        textarea.rb-input { height: auto; padding: 12px 14px; resize: vertical; border-radius: var(--rb-r); }\n        .rb-error { color: var(--rb-err); font-size: 13px; margin-top: 6px; }\n        /*\n            تنبيهُ الصورة — تعليقٌ لا تحذير.\n\n            بلا إطارٍ ولا أيقونةٍ ولا خلفيّةٍ صفراء: صندوقُ إنذارٍ فوق باقةٍ\n            يجعلها تبدو معيبةً قبل أن تُشترى. ومكتوبٌ مرّةً هنا لأنّه يظهر في\n            ثلاث صفحات — ولو كُتب في كلٍّ منها لَافترق شكلُه يوم يُبدَّل.\n        */\n        .rb-note { margin: 12px 0 0; font-size: 13px; line-height: 1.8; color: #6b655c; text-wrap: pretty; }\n\n        /* شبكة الأصناف */\n        .rb-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr)); gap: 28px 24px; }\n        .rb-card { display: block; color: inherit; }\n        .rb-card .rb-img { aspect-ratio: 1/1; border-radius: var(--rb-r-lg); overflow: hidden; background: var(--rb-soft); display: flex; align-items: center; justify-content: center; }\n        .rb-card .rb-img img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .3s ease; }\n        .rb-card:hover .rb-img img { transform: scale(1.03); }\n        .rb-card .rb-img { position: relative; }\n        .rb-soldout-tag { position: absolute; top: 10px; inset-inline-start: 10px; background: rgba(17, 17, 17, .78); color: #fff; font-size: 12px; line-height: 1; padding: 6px 10px; border-radius: 999px; pointer-events: none; }\n        /*\n         * ═══ وصورُ المنتجات «كاملة» — لمن اختارها (`store_catalog_fit`) ═══\n         *\n         * الإطارُ إطارُه بمقاسه (مربّعُ البطاقة، مربّعُ صفحة المنتج، ٤ إلى ٣\n         * للفئة) فلا تتفاوت البطاقاتُ في الشبكة، والصورةُ فيه كلُّها بنسبتها على\n         * لون الإطار الهادئ — لا قصَّ ولا مطّ. والتكبيرُ عند المرور يُطفأ معها:\n         * يقصّ أطرافَ صورةٍ اختير لها ألّا تُقصّ.\n         */\n        .rb-pfit { object-fit: cover; }\n        html.rb-catalog-contain .rb-pfit, html.rb-catalog-contain .rb-card .rb-img img, html.rb-catalog-contain .rb-thumb img, html.rb-catalog-contain .rb-up-img img { object-fit: contain; background: var(--rb-soft); }\n        html.rb-catalog-contain .rb-card:hover .rb-img img { transform: none; }\n        .rb-card .rb-name { margin-top: 12px; font-size: 15px; text-align: center; }\n        .rb-card .rb-price { margin-top: 4px; font-size: 17px; font-weight: 600; text-align: center; }\n        /*\n         * ═══ فاصلٌ تحت كلّ بطاقة — إلّا الصفَّ الأخير ═══\n         *\n         * خطٌّ هادئٌ بعد السعر في وسط مسافةٍ أوسع بين الصفوف، على كلّ شاشة.\n         * أفقيٌّ وحده — لا خطَّ بين الأعمدة. وعلى ابن الشبكة لا على البطاقة:\n         * أبناءُ الصفّ الواحد بطولٍ واحد (تمدّدُ الشبكة)، فخطوطُ الصفّ على سطرٍ\n         * واحد ولو طال اسمُ أحدها. وابنُ الشبكة البطاقةُ نفسُها أو غلافُها مع\n         * زرّ واتساب — والخطُّ عليه في الحالين، ولا يُلمس فلا يفتح المنتج.\n         *\n         * والصفُّ الأخير بعدد الأعمدة، وعددُها من عرض الشبكة نفسِها لا الشاشة:\n         * ن عمودًا تتّسع من ٢٥٤ن − ٢٤ (عمودٌ ٢٣٠ وفجوةٌ ٢٤). وأعرضُ شبكةٍ هنا\n         * ١٢٣٢px (١٢٨٠ إلّا الحاشيتين) — أربعةُ أعمدةٍ لا خمسة. وأوّلُ الصفّ\n         * الأخير `:nth-child(نn+1)` ممّا بقي بعده أقلُّ من ن، وما يليه معه.\n         *\n         * وما لا يقرأ الحاويات (iOS قبل ١٦) يبقى على شكله القديم بلا خطّ.\n         */\n        .rb-grid { container: rb-grid / inline-size; }\n        @supports (container-type: inline-size) {\n            .rb-grid { row-gap: 48px; }\n            .rb-grid > * { position: relative; }\n            .rb-grid > *::after { content: ''; position: absolute; inset-inline: 6%; bottom: -24px; height: 1px; background: var(--rb-line); pointer-events: none; }\n        }\n        @container rb-grid (max-width: 483.98px) { .rb-grid > :last-child::after { content: none; } }\n        @container rb-grid (min-width: 484px) and (max-width: 737.98px) { .rb-grid > :nth-child(2n+1):nth-last-child(-n+2)::after, .rb-grid > :nth-child(2n+1):nth-last-child(-n+2) ~ *::after { content: none; } }\n        @container rb-grid (min-width: 738px) and (max-width: 991.98px) { .rb-grid > :nth-child(3n+1):nth-last-child(-n+3)::after, .rb-grid > :nth-child(3n+1):nth-last-child(-n+3) ~ *::after { content: none; } }\n        @container rb-grid (min-width: 992px) { .rb-grid > :nth-child(4n+1):nth-last-child(-n+4)::after, .rb-grid > :nth-child(4n+1):nth-last-child(-n+4) ~ *::after { content: none; } }\n        .rb-stripes { background: repeating-linear-gradient(135deg, var(--tint, #e6dcc8) 0 12px, #f3efe9 12px 24px); width: 100%; height: 100%; }\n        .rb-h2 { margin: 0; font-size: clamp(24px, 2.6vw, 32px); font-weight: 500; }\n        .rb-h1 { margin: 0; font-size: 30px; font-weight: 500; }\n        .rb-section { max-width: 1280px; margin: 0 auto; padding: clamp(48px, 6vw, 80px) 24px 0; box-sizing: border-box; }\n        .rb-section-head { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; margin-bottom: 28px; }\n        .rb-link { font-size: 14px; text-decoration: underline; text-underline-offset: 4px; text-decoration-color: #c4bfa6; min-height: 44px; display: inline-flex; align-items: center; }\n        .rb-box { background: #fff; border: 1px solid var(--rb-line); border-radius: var(--rb-r-lg); padding: 24px; }\n        .rb-qty { display: inline-flex; align-items: center; border: 1px solid var(--rb-border); background: #fff; border-radius: var(--rb-r); overflow: hidden; }\n        .rb-qty button { border: 0; background: transparent; width: 44px; height: 48px; font-size: 18px; cursor: pointer; color: #000; }\n        .rb-qty span { min-width: 32px; text-align: center; font-size: 15px; }\n\n        /* التذييل */\n        footer.rb-foot { background: var(--rb-olive); color: var(--rb-cream); margin-top: clamp(48px, 6vw, 80px); }\n        .rb-foot-in { max-width: 1280px; margin: 0 auto; padding: clamp(40px, 5vw, 64px) 24px 32px; }\n        .rb-foot-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 36px 32px; }\n        .rb-foot h3 { margin: 0 0 14px; font-size: 15px; font-weight: 500; }\n        .rb-foot a, .rb-foot p, .rb-foot span { color: #d9d4c0; font-size: 14px; }\n        .rb-foot a { min-height: 44px; display: flex; align-items: center; } .rb-foot a:hover { color: #fff; }\n        .rb-social a { height: 44px; min-width: 44px; padding: 0 14px; border: 1px solid #8b8968; border-radius: var(--rb-r-sm); display: inline-flex; align-items: center; justify-content: center; color: var(--rb-cream); font-size: 13px; }\n        .rb-social a:hover { background: #6b694c; }\n        .rb-foot-bottom { border-top: 1px solid #77754f; margin-top: 40px; padding-top: 20px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px; font-size: 12px; color: #c4bfa6; }\n        .rb-foot-legal { display: flex; flex-wrap: wrap; gap: 0 18px; } .rb-foot-legal a { font-size: 12px; color: #c4bfa6; }\n        .rb-toast { position: fixed; bottom: 24px; inset-inline-start: 50%; transform: translateX(-50%); background: #111; color: #fff; padding: 12px 20px; border-radius: 999px; font-size: 14px; opacity: 0; pointer-events: none; transition: opacity .2s; z-index: 50; }\n        .rb-toast.show { opacity: 1; }\n        ");
if (!!R.t((v.visualBar ?? R.l()))) {
env.w("        /*\n         * ═══ شريطُ المجموعات المصوّر — فوق الترويسة، لا داخلها ═══\n         *\n         * يمرّ مع الصفحة والترويسةُ لاصقةٌ تحته كما كانت: لا عنصرَ لاصقٌ\n         * ثانٍ ولا إزاحةٌ محسوبة. والصفُّ سطرٌ يُمرَّر بالإصبع ويقف عند كلّ\n         * بطاقة، ويتوسّط حين يتّسع (الهامشُ التلقائيّ كصفّ خيارات المتجر)،\n         * ويحترم حوافَّ الشاشة على الآيفون. والصورةُ مقاسُها محجوزٌ قبل أن\n         * تصل (`aspect-ratio`) فلا تقفز الصفحةُ حين تُحمَّل، وتُقصّ ولا تُمطّ.\n         * وكلُّه هنا داخل الشرط: متجرٌ بلا شريطٍ صفحتُه كما كانت حرفًا بحرف.\n         */\n        .rb-vbar { background: var(--rb-cream); border-bottom: 1px solid var(--rb-line); }\n        .rb-vbar-in { max-width: 1280px; margin: 0 auto; display: flex; gap: 14px; overflow-x: auto; overscroll-behavior-x: contain; -webkit-overflow-scrolling: touch; scroll-snap-type: x mandatory; scroll-padding-inline: 16px; scrollbar-width: none; padding: 14px max(16px, env(safe-area-inset-right, 0px)) 14px max(16px, env(safe-area-inset-left, 0px)); }\n        .rb-vbar-in::-webkit-scrollbar { display: none; }\n        .rb-vbar-in > :first-child { margin-inline-start: auto; } .rb-vbar-in > :last-child { margin-inline-end: auto; }\n        /*\n         * وعرضُ البطاقة يُبقي طرفَ التالية ظاهرًا على الهاتف (‎27vw‎): ثلاثُ\n         * بطاقاتٍ تملأ الشاشةَ تمامًا لا تقول إنّ وراءها غيرَها.\n         */\n        .rb-vcard { flex: none; width: clamp(96px, 27vw, 164px); scroll-snap-align: start; display: flex; flex-direction: column; gap: 6px; color: #000; text-align: center; border-radius: var(--rb-r-lg); }\n        .rb-vcard:focus-visible { outline: 2px solid var(--rb-olive); outline-offset: 3px; }\n        .rb-vcard-img { display: block; aspect-ratio: 4 / 5; border-radius: var(--rb-r-lg); overflow: hidden; background: var(--rb-soft); }\n        .rb-vcard-img img, .rb-vcard-img .rb-stripes { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .3s ease; }\n        .rb-vcard:hover .rb-vcard-img img { transform: scale(1.03); }\n        /* و«كاملة» تُري الصورةَ كلَّها في إطارها بنسبتها — ولا تكبيرَ يقصّ أطرافها */\n        .rb-vcard-img img.is-contain { object-fit: contain; }\n        .rb-vcard:hover .rb-vcard-img img.is-contain { transform: none; }\n        .rb-vcard-title { font-size: 14px; font-weight: 500; line-height: 1.35; overflow-wrap: anywhere; }\n        .rb-vcard-sub { font-size: 12px; line-height: 1.5; color: #6b655c; overflow-wrap: anywhere; }\n        .rb-vcard-cta { font-size: 12px; color: var(--rb-olive); text-decoration: underline; text-underline-offset: 3px; }\n        @media (max-width: 1023px) { .rb-vbar-in { gap: 10px; padding-top: 10px; padding-bottom: 10px; } .rb-vcard-title { font-size: 13px; } }\n        @media (prefers-reduced-motion: reduce) { .rb-vcard-img img { transition: none; } }\n        @media print { .rb-vbar { display: none; } }\n        ");
}
env.w("        ");
if (R.t((v.showFloatingWhatsapp ?? false))) {
env.w("        /* زرُّ واتساب العائم — يمينَ الشاشة في الاتّجاهين، فوق المحتوى وتحت التنبيه */\n        .rb-wa-float { position: fixed; right: 20px; bottom: calc(20px + env(safe-area-inset-bottom, 0px)); z-index: 40; width: 58px; height: 58px; border-radius: 50%; background: #25d366; color: #fff; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 14px rgba(0, 0, 0, .22); transition: transform .15s; }\n        .rb-wa-float:hover { transform: scale(1.05); }\n        .rb-wa-float:focus-visible { outline: 3px solid var(--rb-olive); outline-offset: 3px; }\n        .rb-wa-float svg { width: 30px; height: 30px; display: block; }\n        /* ولا يغطّي آخرَ سطرٍ في التذييل حين تبلغه الصفحة */\n        .rb-foot-bottom { padding-bottom: 76px; }\n        @media (max-width: 640px) { .rb-wa-float { right: 16px; bottom: calc(16px + env(safe-area-inset-bottom, 0px)); width: 56px; height: 56px; } }\n        @media print { .rb-wa-float { display: none; } }\n        /*\n         * و«استفسر عبر واتساب» على بطاقة الصنف (`_card`) — منطقةُ لمسٍ ٤٤px في زاوية\n         * الصورة، والمرسومُ فيها دائرةٌ صغيرةٌ ٣٢px. وما سواها من الصورة يفتح الصنف.\n         */\n        .rb-card-wrap { position: relative; }\n        .rb-card-wa { position: absolute; top: 2px; inset-inline-end: 2px; z-index: 2; width: 44px; height: 44px; border-radius: 50%; color: #25d366; display: flex; align-items: center; justify-content: center; -webkit-tap-highlight-color: transparent; }\n        .rb-card-wa::before { content: ''; position: absolute; inset: 6px; border-radius: 50%; background: rgba(255, 255, 255, .94); box-shadow: 0 2px 8px rgba(0, 0, 0, .16); }\n        .rb-card-wa svg { position: relative; width: 18px; height: 18px; display: block; }\n        .rb-card-wa:focus-visible { outline: 3px solid var(--rb-olive); outline-offset: -3px; }\n        @media print { .rb-card-wa { display: none; } }\n        ");
}
env.w("    </style>\n    ");
env.w(R.s((v.analytics ?? "")));
env.w("\n    ");
env.w(R.s(env.yieldContent("head")));
env.w("</head>\n<body>\n\n");
if (!!R.t((v.visualBar ?? R.l()))) {
env.w("    <nav class=\"rb-vbar\" aria-label=\"");
env.w(F.e(R.at(v.t, "visualBar")));
env.w("\" data-testid=\"rb-visual-bar\">\n        <div class=\"rb-vbar-in\">\n            ");
v.__currentLoopData = v.visualBar;
env.addLoop(v.__currentLoopData);
L1: for (const [k1, v1] of R.each(v.__currentLoopData)) {
v.rbI = k1;
v.rbCard = v1;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                <a class=\"rb-vcard\" href=\"");
env.w(F.e(R.at(v.rbCard, "href")));
env.w("\" data-testid=\"rb-vcard\">\n                    <span class=\"rb-vcard-img\">\n                        ");
if (R.t(R.at(v.rbCard, "image"))) {
env.w("                            \n                            <img src=\"");
env.w(F.e(ImageVariants.link(R.at(v.rbCard, "image"), ImageVariants.THUMB)));
env.w("\" alt=\"\" width=\"164\" height=\"205\" loading=\"");
env.w(F.e(((R.cmp(v.rbI, 4) < 0) ? "eager" : "lazy")));
env.w("\" decoding=\"async\" ");
if (((R.at(v.rbCard, "fit") ?? "cover") === "contain")) {
env.w(" class=\"is-contain\" ");
}
env.w(" data-fit=\"");
env.w(F.e((R.at(v.rbCard, "fit") ?? "cover")));
env.w("\">\n                        ");
} else {
env.w("                            <span class=\"rb-stripes\" aria-hidden=\"true\"></span>\n                        ");
}
env.w("                    </span>\n                    <span class=\"rb-vcard-title\">");
env.w(F.e(R.at(v.rbCard, "title")));
env.w("</span>\n                    ");
if ((R.at(v.rbCard, "sub") !== "")) {
env.w("<span class=\"rb-vcard-sub\">");
env.w(F.e(R.at(v.rbCard, "sub")));
env.w("</span>");
}
env.w("                    ");
if ((R.at(v.rbCard, "cta") !== "")) {
env.w("<span class=\"rb-vcard-cta\">");
env.w(F.e(R.at(v.rbCard, "cta")));
env.w("</span>");
}
env.w("                </a>\n            ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("        </div>\n    </nav>\n");
}
env.w("<header class=\"rb-head\">\n    \n    ");
if (R.t((v.announcement ?? null))) {
env.w("        <div class=\"rb-ann\" data-testid=\"rb-announcement\" data-align=\"");
env.w(F.e(R.at(v.announcement, "align")));
env.w("\">\n            <p class=\"rb-ann-in rb-ann-");
env.w(F.e(R.at(v.announcement, "align")));
env.w("\" style=\"margin:0\">");
env.w(F.e(R.at(v.announcement, "text")));
env.w("</p>\n        </div>\n    ");
}
env.w("    <div class=\"rb-head-in");
env.w(F.e((R.t((v.portalHref ?? null)) ? " rb-has-portal" : "")));
env.w("\">\n        <form class=\"rb-search\" action=\"");
env.w(F.e(v.base));
env.w("/shop\" method=\"get\" role=\"search\">\n            <span></span>\n            <input name=\"q\" placeholder=\"");
env.w(F.e(R.at(v.t, "search")));
env.w("\" value=\"");
env.w(F.e(R.call(F.request(), "query", ["q", ""])));
env.w("\" aria-label=\"");
env.w(F.e(R.at(v.t, "search")));
env.w("\">\n        </form>\n        \n        <a href=\"");
env.w(F.e(v.base));
env.w("/\" class=\"rb-logo\" aria-label=\"");
env.w(F.e(R.prop(v.business, "name")));
env.w("\"><img src=\"");
env.w(F.e(StoreAsset.url("/brand/ribbon/logo-cream.svg")));
env.w("\" alt=\"");
env.w(F.e(R.prop(v.business, "name")));
env.w("\"></a>\n        <div class=\"rb-right\">\n            ");
v.rbPath = R.call(F.request(), "getPathInfo", []);
v.rbRel = (((v.base !== "") && F.str_starts_with(v.rbPath, v.base)) ? F.substr(v.rbPath, F.strlen(v.base)) : v.rbPath);
v.rbQuery = R.add(F.array_filter(R.call(F.request(), "query", []), (($v: any, $k: any): any => (void $v, ($k !== "lang"))), 1), R.m(["lang", ((v.lang === "en") ? "ar" : "en")]));
env.w("            <a class=\"rb-hbtn rb-lang\" href=\"");
env.w(F.e(v.base));
env.w(F.e((R.t(_t2 = v.rbRel) ? _t2 : "/")));
env.w("?");
env.w(F.e(F.http_build_query(v.rbQuery)));
env.w("\" data-testid=\"rb-lang\">");
env.w(F.e(R.at(v.t, "langBtn")));
env.w("</a>\n            \n            ");
if (R.t((v.portalHref ?? null))) {
env.w("<span class=\"rb-cartgrp\" data-testid=\"rb-cartgrp\">\n                <a class=\"rb-hbtn rb-portalbtn\" href=\"");
env.w(F.e(v.portalHref));
env.w("\" rel=\"nofollow\" aria-label=\"");
env.w(F.e(R.at(v.t, "portal")));
env.w("\" title=\"");
env.w(F.e(R.at(v.t, "portal")));
env.w("\" data-testid=\"rb-portal-btn\"");
if (R.t((v.portalCurrent ?? false))) {
env.w(" aria-current=\"page\"");
}
env.w("><svg viewBox=\"0 0 24 24\" width=\"18\" height=\"18\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\" focusable=\"false\"><circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7\"/></svg><span class=\"rb-portal-label\">");
env.w(F.e(R.at(v.t, "portal")));
env.w("</span></a>\n            ");
}
env.w("            <a class=\"rb-hbtn rb-cartbtn\" href=\"");
env.w(F.e(v.base));
env.w("/cart\" data-testid=\"rb-cart-btn\"><span>");
env.w(F.e(R.at(v.t, "cart")));
env.w("</span><span class=\"rb-count\" data-rb-count>0</span></a>\n            ");
if (R.t((v.portalHref ?? null))) {
env.w("</span>");
}
env.w("        </div>\n    </div>\n    \n    ");
if (R.t(F.count(v.nav))) {
env.w("        <nav class=\"rb-nav");
env.w(F.e((R.t((v.navScroll ?? false)) ? " rb-nav-scroll" : "")));
env.w("\" data-testid=\"rb-nav\" aria-label=\"");
env.w(F.e(R.at(v.t, "footPages")));
env.w("\">\n            <div class=\"rb-nav-in\"");
env.w(R.s((R.t((v.navScroll ?? false)) ? " data-rb-nav-scroll" : "")));
env.w(">\n                ");
v.__currentLoopData = v.nav;
env.addLoop(v.__currentLoopData);
L2: for (const [, v2] of R.each(v.__currentLoopData)) {
v.rbLink = v2;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                    ");
if ((R.at(v.rbLink, "href") == null)) {
env.w("                        \n                        <span class=\"rb-nav-a rb-nav-label\" data-testid=\"rb-nav-");
env.w(F.e(R.at(v.rbLink, "key")));
env.w("\">");
env.w(F.e(R.at(v.rbLink, "label")));
env.w("</span>\n                    ");
} else {
env.w("                    <a href=\"");
env.w(F.e(R.at(v.rbLink, "href")));
env.w("\"\n                       class=\"rb-nav-a ");
if (R.t(R.at(v.rbLink, "current"))) {
env.w(" is-on ");
}
env.w("\"\n                       data-testid=\"rb-nav-");
env.w(F.e(R.at(v.rbLink, "key")));
env.w("\"\n                       ");
if (R.t(R.at(v.rbLink, "current"))) {
env.w(" aria-current=\"page\" ");
}
env.w(R.s((R.t((R.at(v.rbLink, "external") ?? false)) ? " target=\"_blank\" rel=\"noopener noreferrer\"" : "")));
env.w(">");
env.w(F.e(R.at(v.rbLink, "label")));
env.w("</a>\n                    ");
}
env.w("                ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("            </div>\n        </nav>\n    ");
}
env.w("    \n    ");
if (!!R.t((v.shopOptions ?? R.l()))) {
env.w("        <nav class=\"rb-opts\" data-testid=\"rb-shop-options\" aria-label=\"");
env.w(F.e(R.at(v.t, "shopOptions")));
env.w("\">\n            <div class=\"rb-opts-in\" data-rb-opts>\n                ");
v.__currentLoopData = v.shopOptions;
env.addLoop(v.__currentLoopData);
L3: for (const [, v3] of R.each(v.__currentLoopData)) {
v.rbOpt = v3;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                    <a href=\"");
env.w(F.e(R.at(v.rbOpt, "href")));
env.w("\"\n                       class=\"rb-opt ");
if (R.t(R.at(v.rbOpt, "current"))) {
env.w(" is-on ");
}
env.w("\"\n                       data-testid=\"rb-opt-");
env.w(F.e(R.at(v.rbOpt, "key")));
env.w("\"\n                       ");
if (R.t(R.at(v.rbOpt, "current"))) {
env.w(" aria-current=\"page\" ");
}
env.w(">");
env.w(F.e(R.at(v.rbOpt, "label")));
env.w("</a>\n                ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("            </div>\n        </nav>\n    ");
}
env.w("</header>\n\n<main>\n    ");
env.w(R.s(env.yieldContent("content")));
env.w("</main>\n\n\n");
v.rbTel = F.preg_replace("/[^\\d+]/", "", R.at(v.identity, "phone"));
v.rbWa = F.preg_replace("/\\D/", "", R.at(v.identity, "whatsapp"));
v.rbIg = ((R.at(v.identity, "instagram") !== "") ? ("https://instagram.com/" + R.s(F.rawurlencode(R.at(v.identity, "instagram")))) : "");
env.w("<footer class=\"rb-foot\">\n    <div class=\"rb-foot-in\">\n        <div class=\"rb-foot-grid\">\n            \n            <div style=\"display:flex;flex-direction:column;gap:16px\">\n                <img src=\"");
env.w(F.e(StoreAsset.url("/brand/ribbon/logo-cream.svg")));
env.w("\" alt=\"");
env.w(F.e(R.prop(v.business, "name")));
env.w("\" style=\"width:180px;height:auto;display:block\">\n                ");
if ((R.t(R.at(v.footer, "about")) && (R.at(v.identity, "about") !== ""))) {
env.w("                    <p style=\"margin:0;line-height:1.8;max-width:300px\">");
env.w(F.e(R.at(v.identity, "about")));
env.w("</p>\n                ");
}
env.w("                ");
if (R.t(R.at(v.footer, "social"))) {
env.w("                <div class=\"rb-social\" style=\"display:flex;gap:10px;flex-wrap:wrap\">\n                    ");
if ((v.rbIg !== "")) {
env.w("                        <a href=\"");
env.w(F.e(v.rbIg));
env.w("\" target=\"_blank\" rel=\"noopener\" data-testid=\"rb-foot-instagram\">Instagram</a>\n                    ");
}
env.w("                    ");
if ((v.rbWa !== "")) {
env.w("                        <a href=\"https://wa.me/");
env.w(F.e(v.rbWa));
env.w("\" target=\"_blank\" rel=\"noopener\" data-testid=\"rb-foot-whatsapp\">WhatsApp</a>\n                    ");
}
env.w("                </div>\n                ");
}
env.w("            </div>\n            \n            ");
v.__currentLoopData = R.at(v.footer, "columns");
env.addLoop(v.__currentLoopData);
L4: for (const [, v4] of R.each(v.__currentLoopData)) {
v.rbCol = v4;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                ");
if ((R.at(v.rbCol, "key") === "pages")) {
env.w("                    \n                    <div data-testid=\"rb-foot-col-pages\">\n                        <h3>");
env.w(F.e(R.at(v.rbCol, "title")));
env.w("</h3>\n                        <div style=\"display:flex;flex-direction:column\">\n                            ");
v.__currentLoopData = R.at(v.rbCol, "links");
env.addLoop(v.__currentLoopData);
L5: for (const [, v5] of R.each(v.__currentLoopData)) {
v.rbLink = v5;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                                <a href=\"");
env.w(F.e(R.at(v.rbLink, "href")));
env.w("\" data-testid=\"rb-foot-");
env.w(F.e(R.at(v.rbLink, "key")));
env.w("\"");
env.w(R.s((R.t((R.at(v.rbLink, "external") ?? false)) ? " target=\"_blank\" rel=\"noopener noreferrer\"" : "")));
env.w(">");
env.w(F.e(R.at(v.rbLink, "label")));
env.w("</a>\n                            ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                        </div>\n                    </div>\n                ");
} else if ((R.at(v.rbCol, "key") === "shop")) {
env.w("                    <div data-testid=\"rb-foot-col-shop\">\n                        <h3>");
env.w(F.e(R.at(v.rbCol, "title")));
env.w("</h3>\n                        <div style=\"display:flex;flex-direction:column\">\n                            ");
v.__currentLoopData = R.at(v.rbCol, "links");
env.addLoop(v.__currentLoopData);
L6: for (const [, v6] of R.each(v.__currentLoopData)) {
v.rbLink = v6;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                                <a href=\"");
env.w(F.e(R.at(v.rbLink, "href")));
env.w("\"");
if (R.t(R.at(v.rbLink, "testid"))) {
env.w(" data-testid=\"");
env.w(F.e(R.at(v.rbLink, "testid")));
env.w("\"");
}
env.w(">");
env.w(F.e(R.at(v.rbLink, "label")));
env.w("</a>\n                            ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                        </div>\n                    </div>\n                ");
} else if ((R.at(v.rbCol, "key") === "contact")) {
env.w("                    <div data-testid=\"rb-foot-col-contact\">\n                        <h3>");
env.w(F.e(R.at(v.rbCol, "title")));
env.w("</h3>\n                        <div style=\"display:flex;flex-direction:column;gap:10px;line-height:1.6\">\n                            ");
if ((R.t(R.at(v.rbCol, "phone")) && (v.rbTel !== ""))) {
env.w("<a href=\"tel:");
env.w(F.e(v.rbTel));
env.w("\" data-testid=\"rb-foot-phone\"><bdi dir=\"ltr\">");
env.w(F.e(R.at(v.identity, "phone")));
env.w("</bdi></a>");
}
env.w("                            ");
if ((R.t(R.at(v.rbCol, "whatsapp")) && (v.rbWa !== ""))) {
env.w("<a href=\"https://wa.me/");
env.w(F.e(v.rbWa));
env.w("\" target=\"_blank\" rel=\"noopener\" data-testid=\"rb-foot-whatsapp-line\">");
env.w(F.e(R.at(v.t, "cWhatsapp")));
env.w("&nbsp;·&nbsp;<bdi dir=\"ltr\">");
env.w(F.e(R.at(v.identity, "whatsapp")));
env.w("</bdi></a>");
}
env.w("                            ");
if ((R.t(R.at(v.rbCol, "email")) && (R.at(v.identity, "email") !== ""))) {
env.w("<a href=\"mailto:");
env.w(F.e(R.at(v.identity, "email")));
env.w("\" data-testid=\"rb-foot-email\"><bdi dir=\"ltr\">");
env.w(F.e(R.at(v.identity, "email")));
env.w("</bdi></a>");
}
env.w("                            ");
if ((R.t(R.at(v.rbCol, "address")) && (R.at(v.identity, "address") !== ""))) {
env.w("<span data-testid=\"rb-foot-address\">");
env.w(F.e(R.at(v.identity, "address")));
env.w("</span>");
}
env.w("                            ");
if ((R.t(R.at(v.rbCol, "hours")) && (v.hours !== ""))) {
env.w("<span data-testid=\"rb-foot-hours\">");
env.w(F.e(v.hours));
env.w("</span>");
}
env.w("                        </div>\n                    </div>\n                ");
} else {
env.w("                    \n                    <div data-testid=\"rb-foot-text-");
env.w(F.e(R.at(v.rbCol, "id")));
env.w("\">\n                        ");
if ((R.at(v.rbCol, "title") !== "")) {
env.w("<h3>");
env.w(F.e(R.at(v.rbCol, "title")));
env.w("</h3>");
}
env.w("                        ");
if ((R.at(v.rbCol, "body") !== "")) {
env.w("<p style=\"margin:0;line-height:1.8;max-width:300px;white-space:pre-line\">");
env.w(F.e(R.at(v.rbCol, "body")));
env.w("</p>");
}
env.w("                    </div>\n                ");
}
env.w("            ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("        </div>\n        ");
v.rbLegal = (v.legalLinks ?? R.l());
env.w("        ");
if ((((R.at(v.footer, "copyright") != null) || (R.t(R.at(v.footer, "line")) && F.filled(v.tagline))) || !R.same(v.rbLegal, R.l()))) {
env.w("        <div class=\"rb-foot-bottom\">\n            \n            ");
if (!R.same(v.rbLegal, R.l())) {
env.w("                <nav class=\"rb-foot-legal\" aria-label=\"");
env.w(F.e(((v.lang === "en") ? "Legal" : "الصفحات القانونية")));
env.w("\" data-testid=\"rb-foot-legal\">\n                    ");
v.__currentLoopData = v.rbLegal;
env.addLoop(v.__currentLoopData);
L7: for (const [, v7] of R.each(v.__currentLoopData)) {
v.rbLink = v7;
env.incrementLoopIndices();
v.loop = env.getLastLoop();
env.w("                        <a href=\"");
env.w(F.e(R.at(v.rbLink, "href")));
env.w("\" data-testid=\"rb-foot-legal-");
env.w(F.e(R.at(v.rbLink, "key")));
env.w("\">");
env.w(F.e(R.at(v.rbLink, "label")));
env.w("</a>\n                    ");
}
env.popLoop();
v.loop = env.getLastLoop();
env.w("                </nav>\n            ");
}
env.w("            \n            ");
if ((R.at(v.footer, "copyright") != null)) {
env.w("                <span data-testid=\"rb-copyright\">");
env.w(F.e(R.at(v.footer, "copyright")));
env.w("</span>\n            ");
}
env.w("            \n            ");
if ((R.t(R.at(v.footer, "line")) && F.filled(v.tagline))) {
env.w("                <span class=\"rb-track\" style=\"--rb-track:.18em\" data-testid=\"rb-tagline\">");
env.w(F.e(v.tagline));
env.w("</span>\n            ");
}
env.w("        </div>\n        ");
}
env.w("    </div>\n</footer>\n\n<div class=\"rb-toast\" data-rb-toast></div>\n\n\n");
if (R.t((v.showFloatingWhatsapp ?? false))) {
env.w("    <svg width=\"0\" height=\"0\" style=\"position:absolute\" aria-hidden=\"true\" focusable=\"false\"><symbol id=\"rb-wa-icon\" viewBox=\"0 0 24 24\"><path fill=\"currentColor\" d=\"M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z\"/></symbol></svg>\n    <a class=\"rb-wa-float\" href=\"");
env.w(F.e(v.floatingWhatsappUrl));
env.w("\" target=\"_blank\" rel=\"noopener\" aria-label=\"");
env.w(F.e(R.at(v.t, "waFloat")));
env.w("\" title=\"");
env.w(F.e(R.at(v.t, "waFloat")));
env.w("\" ");
if (R.t((v.floatingWhatsappSized ?? null))) {
env.w(" data-rb-wa-sized=\"");
env.w(F.e(v.floatingWhatsappSized));
env.w("\" ");
}
env.w(" data-testid=\"rb-wa-float\">\n        <svg viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z\"/></svg>\n    </a>\n");
}
env.w("\n<script");
env.w(R.s(((v.cspNonce != null) ? ((" nonce=\"" + F.e(v.cspNonce)) + "\"") : "")));
env.w(">");
env.w(R.s(F.file_get_contents(F.resource_path("js/store/ribbon-cart-lines.js"))));
env.w("</script>\n<script");
env.w(R.s(((v.cspNonce != null) ? ((" nonce=\"" + F.e(v.cspNonce)) + "\"") : "")));
env.w(">\n/*\n * سلّةُ RIBBON — في المتصفّح، وتُسعَّر من الخادم.\n * لا سعرَ يُحسب هنا: الخادمُ يقرأ الأسعارَ من القاعدة ويردّ الأرقامَ مكتوبة.\n */\nwindow.RB = (function () {\n    var KEY = 'ribbon-cart:");
env.w(F.e(R.int(R.prop(v.business, "id"))));
env.w("';\n    var BASE = ");
env.w(R.s(F.json_encode(v.base, 15, 512)));
env.w(";\n    var CSRF = document.querySelector('meta[name=csrf-token]').content;\n    // وما يُقال للزبون حين يُردّ بابٌ — بلغته، وخريطتُه من الخادم لتُحرَس\n    var SAYS = ");
env.w(R.s(F.json_encode(RibbonTexts.doorSays(v.lang), 15, 512)));
env.w(";\n    function read() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }\n    function write(items) { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {} paint(); }\n    function count() { return read().reduce(function (a, b) { return a + (b.qty || 0); }, 0); }\n    function paint() { document.querySelectorAll('[data-rb-count]').forEach(function (el) { el.textContent = count(); }); }\n    function toast(msg) { var el = document.querySelector('[data-rb-toast]'); el.textContent = msg; el.classList.add('show'); clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove('show'); }, 1600); }\n    /*\n        وحدّا السلّة حدّا الخادم (`WebCheckout`) — والقولُ فيهما بلغة الزائر.\n\n        فلا تُكتب سلّةٌ يقصّها الإتمامُ بعد ذلك: إضافةٌ تتجاوز أحدَهما تُردّ\n        كلُّها، والسلّةُ كما كانت. انظر `RBLines.merge`.\n    */\n    var LIMITS = { qty: ");
env.w(F.e(WebCheckout.MAX_QTY));
env.w(", lines: ");
env.w(F.e(WebCheckout.MAX_LINES));
env.w(" };\n    var LIMIT_SAYS = ");
env.w(R.s(F.json_encode(RibbonTexts.limitSays(v.lang), 15, 512)));
env.w(";\n    // والبندُ صنفٌ ومقاسٌ ونصُّ كرتٍ وإضافاتٌ إن كانت — انظر `ribbon-cart-lines.js`\n    function addMany(lines) {\n        var r = RBLines.merge(read(), lines, LIMITS);\n        if (!r.ok) return { ok: false, reason: r.reason, message: LIMIT_SAYS[r.reason] || '' };\n        write(r.items);\n\n        return { ok: true };\n    }\n    function add(id, variantId, qty, note, addons) {\n        var line = { id: id, variant_id: variantId || null, qty: qty };\n        if (note) line.note = note;\n        if (addons && addons.length) line.addons = addons;\n\n        return addMany([line]);\n    }\n    function set(id, variantId, qty, note, addons) { write(RBLines.set(read(), id, variantId, Math.min(LIMITS.qty, qty), note, addons)); }\n    function clear() { write([]); }\n    /*\n        وكلُّ جوابٍ يُقال للزبون — ولو لم يكن خطأَ حقلٍ في نموذجه.\n\n        ═══ والعطبُ الذي وُضع لأجله ═══\n\n        كانت الصفحتان تقرآن `errors` وحدَها: إن غابت كُتب `''` في موضع\n        الخطأ. فكلُّ جوابٍ ليس ٤٢٢ يخرج **صامتًا** — يضغط الزبون «تأكيد\n        الطلب»، يعود الزرُّ قابلًا للضغط، ولا تظهر كلمة.\n\n        وأكثرُه وقوعًا ٤١٩: يفتح الزبون الإتمام، يذهب يسأل من يُهدي، يعود\n        بعد ساعةٍ وقد انتهت جلستُه، فيملأ ويضغط ويضغط ولا شيء. ومن ملأ\n        نموذجًا كاملًا ثمّ لم يُجَب يترك السلّة ولا يعود.\n\n        ثمّ ٤٢٩ بعد أن صار للبابِ عدّاد، و٥٠٠، و٥٠٢ من الوسيط — وهذا\n        الأخيرُ ليس JSON أصلًا، فكان `r.json()` يرمي: السلّةُ بلا\n        `catch` فتصمت، والإتمامُ يقول «أكمل الحقول» وكلُّها مكتملة.\n\n        فيُقرأ النصُّ ثمّ يُحاوَل تحليلُه، ويُصنَع `errors` لمن لا `errors`\n        له — فلا يبقى بابٌ يُغلق بلا كلمة.\n    */\n    function post(path, body) {\n        return fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': CSRF }, body: JSON.stringify(body) })\n            .then(function (r) {\n                return r.text().then(function (text) {\n                    var j;\n                    try { j = JSON.parse(text); } catch (e) { j = null; }\n                    if (!j || typeof j !== 'object') { j = { ok: false }; }\n                    j._status = r.status;\n                    if (!j.ok && !j.errors) { j.errors = { _: [said(r.status)] }; }\n                    return j;\n                });\n            })\n            .catch(function () { return { ok: false, _status: 0, errors: { _: [SAYS._] } }; });\n    }\n    function said(status) { return SAYS[String(status)] || SAYS._; }\n    function quote(extra) { return post('/quote', Object.assign({ items: read() }, extra || {})); }\n    document.addEventListener('DOMContentLoaded', paint);\n    return { read: read, write: write, add: add, addMany: addMany, set: set, clear: clear, count: count, quote: quote, post: post, toast: toast, base: BASE, limits: LIMITS };\n})();\n</script>\n");
v.oldCart = ((v.base === "") ? (await Domains.oldCartBridge(R.int(R.prop(v.business, "id")))) : null);
if ((((v.oldCart != null) && !(v.cspNonce != null)) && R.same(R.call(F.request(), "getSchemeAndHttpHost", []), R.at(v.oldCart, "to")))) {
env.w("<script");
env.w(R.s(((v.cspNonce != null) ? ((" nonce=\"" + F.e(v.cspNonce)) + "\"") : "")));
env.w(">\n/*\n * سلّةُ الزبون من العنوان القديم — تُنقل إلى هذا النطاق مرّةً.\n *\n * نُقل المتجرُ من `/s/اسمه` إلى نطاقه، والسلّةُ في المتصفّح تخصّ العنوانَ\n * الذي كُتبت عليه. فتُفتح صفحةٌ مخفيّةٌ من العنوان القديم تقرؤها وترسلها\n * إلى هنا (`StoreOldCartBridgeController`)، ويُقبل منها وحدها.\n *\n * وتدخل السلّةَ إن كانت هنا فارغة — لا تُخلط بما اختاره الزبونُ على النطاق.\n * وتُمرَّر بحدّي السلّة (`RB.addMany`)، والأسعارُ من الخادم كعادتها. وتُحاوَل\n * ثلاثَ مرّاتٍ على الأكثر ثمّ لا تعود — فلا إطارَ في كلّ صفحةٍ أبدًا.\n */\n(function () {\n    var FROM = ");
env.w(R.s(F.json_encode(R.at(v.oldCart, "from"), 15, 512)));
env.w(", SRC = ");
env.w(R.s(F.json_encode(R.at(v.oldCart, "url"), 15, 512)));
env.w(";\n    var FLAG = 'ribbon-cart:");
env.w(F.e(R.int(R.prop(v.business, "id"))));
env.w(":moved';\n    var tries;\n    try { tries = localStorage.getItem(FLAG); } catch (e) { return; }\n    if (tries === 'done' || (+tries || 0) >= 3) return;\n    try { localStorage.setItem(FLAG, String((+tries || 0) + 1)); } catch (e) { return; }\n\n    var frame = document.createElement('iframe');\n    function finish() {\n        window.removeEventListener('message', hear);\n        if (frame.parentNode) frame.parentNode.removeChild(frame);\n    }\n    function line(it) {\n        if (!it || typeof it !== 'object') return null;\n        var id = Number(it.id), qty = Number(it.qty), variant = it.variant_id == null ? null : Number(it.variant_id);\n        if (!Number.isInteger(id) || id < 1 || !Number.isInteger(qty) || qty < 1) return null;\n        if (variant !== null && (!Number.isInteger(variant) || variant < 1)) return null;\n        var l = { id: id, variant_id: variant, qty: qty };\n        if (typeof it.note === 'string' && it.note) l.note = it.note;\n        if (Array.isArray(it.addons) && it.addons.length) l.addons = it.addons;\n        return l;\n    }\n    function hear(e) {\n        if (e.origin !== FROM || e.source !== frame.contentWindow) return;\n        if (!e.data || e.data.type !== 'abaad-old-cart') return;\n        try { localStorage.setItem(FLAG, 'done'); } catch (x) {}\n        finish();\n        var lines = (Array.isArray(e.data.items) ? e.data.items : []).map(line).filter(Boolean);\n        if (!lines.length || RB.read().length) return;\n        // وصفحةُ السلّة رُسمت فارغةً قبل وصولها — فتُعاد مرّةً لتُرسم بها\n        if (RB.addMany(lines).ok && document.querySelector('[data-rb-empty]')) location.reload();\n    }\n    window.addEventListener('message', hear);\n    frame.hidden = true;\n    frame.tabIndex = -1;\n    frame.title = '';\n    frame.setAttribute('aria-hidden', 'true');\n    frame.style.display = 'none';\n    frame.src = SRC;\n    setTimeout(finish, 8000);\n    document.body.appendChild(frame);\n})();\n</script>\n");
}
env.w("<script");
env.w(R.s(((v.cspNonce != null) ? ((" nonce=\"" + F.e(v.cspNonce)) + "\"") : "")));
env.w(">\n/*\n * ما لا يقدر عليه CSS وحده — سطران، وبلاهما تبقى الصفحةُ كما كانت.\n *\n * ١) طولُ الترويسة اللاصقة يتبدّل (شريطٌ يلتفّ، صفُّ بحثٍ على الهاتف)،\n *    فيُقاس ويُوضع في `--rb-head-h` ليقع القفزُ إلى قسمٍ تحتها لا خلفها.\n * ٢) والخيارُ المختار في صفّ المتجر قد يقع خارجَ الشاشة على الهاتف، فيُمرَّر\n *    الصفُّ إليه وحدَه — أفقيًّا، ولا تتحرّك الصفحة.\n */\n(function () {\n    var head = document.querySelector('header.rb-head');\n    if (head) {\n        var put = function () { document.documentElement.style.setProperty('--rb-head-h', head.offsetHeight + 'px'); };\n        put();\n        if (window.ResizeObserver) { new ResizeObserver(put).observe(head); }\n    }\n    // وصفُّ خيارات المتجر والقائمةُ المكتوبة كلاهما سطرٌ يُمرَّر — والمختارُ يُرى في كليهما\n    Array.prototype.forEach.call(document.querySelectorAll('[data-rb-opts], [data-rb-nav-scroll]'), function (row) {\n        var on = row.querySelector('.is-on');\n        var center = function () {\n            if (row.scrollWidth > row.clientWidth) {\n                row.scrollLeft += (on.getBoundingClientRect().left + on.offsetWidth / 2) - (row.getBoundingClientRect().left + row.clientWidth / 2);\n            }\n        };\n        if (on) {\n            center();\n            // والخطُّ يصل بعد الرسم فتتّسع الأزرارُ ويزيح المختار — فيُعاد حين يجهز\n            if (document.fonts && document.fonts.ready) { document.fonts.ready.then(center); }\n        }\n    });\n})();\n</script>\n");
env.w(R.s(env.yieldContent("scripts")));
env.w("</body>\n</html>\n");
}
