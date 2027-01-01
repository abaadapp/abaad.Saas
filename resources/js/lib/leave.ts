/**
 * الذهابُ إلى Meta من الهاتف بلا أن يفتح iOS تطبيقَ فيسبوك بدل الصفحة.
 *
 * ═══ متى يفتح Safari التطبيق ═══ (WebKit: `WebPageProxy::decidePolicyForNavigationAction` و`FrameLoader::shouldOpenExternalURLsPolicyToApply`)
 *
 * حين يختلف مضيفُ العنوان عن مضيف الصفحة **المعروضة**، والانتقالُ «مسموحٌ له» لأنّه من ضغطةٍ أو من صفحةٍ جاءت من ضغطة. ويُسأل
 * هذا السؤالُ عند كلّ تحويلٍ في الطريق، لا عند أوّله: فلا ينفع أن يكون عنوانُ البداية مستثنًى عند فيسبوك، ولا أن تُؤخَّر الضغطة.
 *
 * وما يبدأه إطارٌ من أصلٍ آخر بلا ضغطةٍ لا يرث ذلك الإذن (`DocumentLoader::shouldOpenExternalURLsPolicyToPropagate`)، لا هو ولا ما يُحوَّل
 * إليه. فالذي ينتقل هنا إطارٌ معزولٌ (`sandbox` بلا `allow-same-origin`)، بعد أن تنقضي الضغطة: عمرُها ثانيةٌ واحدة.
 *
 * ولم يُقرأ هذا بعدُ على iPhone: الاختباراتُ تُثبت أنّ الصفحة تصل، لا أنّ iOS يسكت.
 */
export const TAP_IS_OVER_MS = 1200;
/** ما يُنتظر حتى تُغادَر الصفحة، على شبكةٍ ضعيفة */
export const LEAVE_MS = 20_000;

export function isMeta(url: URL): boolean {
    return url.protocol === 'https:' && /^(?:[a-z0-9-]+\.)*facebook\.com$/.test(url.hostname);
}

/** يذهب، ويُعيد ما يُلغي الذهاب قبل أن يقع: من ترك الصفحة لا يُسحب إليها. و`null` لما ليس إلى Meta */
export function leaveForMeta(url: URL): (() => void) | null {
    if (!isMeta(url)) return null;
    document.querySelector('iframe[data-leave]')?.remove();
    const frame = document.createElement('iframe');
    frame.dataset.leave = '';
    frame.hidden = true;
    frame.title = 'Meta';
    frame.setAttribute('sandbox', 'allow-scripts allow-top-navigation');
    // والعنوانُ نصٌّ في برنامج: لا يُغلق الوسمَ ولا يكسر السطر
    frame.srcdoc = `<script>setTimeout(function(){top.location.href=${JSON.stringify(url.href).replace(/</g, '\\u003c')}},${TAP_IS_OVER_MS})</script>`;
    document.body.append(frame);

    return () => frame.remove();
}
