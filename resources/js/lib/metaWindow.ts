/**
 * صفحاتُ Meta على الهاتف: تبقى في المتصفّح ولا يخطفها تطبيقُ فيسبوك.
 *
 * من عنده التطبيق يحوّل هاتفُه رابطَ فيسبوك الآتي من ضغطةٍ إليه (Universal Links)، والتطبيقُ لا يعرف نافذة الربط ولا صفحة
 * البطاقة فيفتح رئيسيّته. والانتقالُ الذي لا ضغطةَ معه يبقى في المتصفّح. فتُفتح النافذةُ فارغةً داخل الضغطة — وإلّا منعها Safari —
 * ثمّ تنتقل هي وحدها بعد أن ينتهي أثرُ الضغطة. والمؤقّتُ مؤقّتُ النافذة الجديدة: الصفحةُ التي خلفها قد يوقف الهاتفُ مؤقّتاتها.
 */

/** أثرُ الضغطة في WebKit ثانيةٌ واحدة، وما بعدها انتقالٌ بلا ضغطة */
export const AFTER_TAP_MS = 1200;

export function onPhone(): boolean {
    if (typeof navigator === 'undefined') return false;

    // وiPad يقول عن نفسه إنّه Mac، ويُعرف بلمسه
    return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

type Open = typeof window.open;

/** نافذةٌ تنتقل وحدها إلى `url` — و`null` إن منعها المتصفّح */
export function openAfterTap(url: string, words: string, open: Open = window.open.bind(window), name = '_blank', features?: string): Window | null {
    const win = open('', name, features);
    if (!win) return null;

    try {
        // بلا هذا يرسمها الهاتفُ بعرض الكمبيوتر فيُقطع الكلام
        const width = win.document.createElement('meta');
        width.name = 'viewport';
        width.content = 'width=device-width, initial-scale=1';
        win.document.head.append(width);
        win.document.title = words;
        win.document.body.textContent = words;
        win.document.body.style.cssText = 'font:18px system-ui;text-align:center;margin-top:30vh;color:#111';
        win.document.documentElement.dir = document.documentElement.dir;
    } catch {
        // نافذةٌ سابقةٌ بالاسم نفسه على موقعٍ آخر: تنتقل بلا كلام
        win.location.href = url;

        return win;
    }
    win.setTimeout(() => win.location.replace(url), AFTER_TAP_MS);

    return win;
}

/** صفحتُنا نفسُها تنتقل إلى Meta (ربطُ إنستقرام): على الهاتف بعد أن ينتهي أثرُ الضغطة، وعلى غيره حالًا */
export function afterTap(go: () => void): void {
    if (!onPhone()) return go();
    window.setTimeout(go, AFTER_TAP_MS);
}

/** رابطُ صفحةٍ عند Meta: على الهاتف ينتقل وحده، وعلى غيره رابطٌ كما هو */
export function keepInBrowser(event: { preventDefault(): void; currentTarget: HTMLAnchorElement }, words: string): void {
    if (!onPhone()) return;

    const win = openAfterTap(event.currentTarget.href, words);
    if (!win) return; // مُنعت: يمضي الرابطُ نفسُه

    win.opener = null;
    event.preventDefault();
}

/**
 * نافذةُ الربط كما تُفتح على الكمبيوتر. عدّةُ Meta تطلب من الهاتف نسختَها المختصرة (`m.facebook.com` و`display=touch`)، والمالك يريد
 * الصفحةَ نفسها التي يراها على اللابتوب فيدخل ويكتب رقمه (2027-01-01). وما عدا عنوانَ نافذة الدخول يبقى كما هو.
 */
export function asOnComputer(url: string): string {
    const u = new URL(url);
    if (!/\/dialog\//.test(u.pathname)) return url;
    if (['m.facebook.com', 'touch.facebook.com', 'facebook.com'].includes(u.hostname)) u.hostname = 'www.facebook.com';
    if (u.searchParams.get('display') !== 'popup') u.searchParams.set('display', 'popup');

    return u.toString();
}

/**
 * عدّةُ Meta تفتح نافذتها بنفسها (`FB.login`) بعنوانها: يُمسَك أوّلُ فتحٍ لها وحده ثمّ يعود كلُّ شيءٍ كما كان.
 * والنافذةُ تُردّ إليها فتعرف منها أنّها أُغلقت، وتبقى الصفحةُ صاحبتَها فيصلها ما تقوله.
 */
export function catchMetaWindow(launch: () => void, isMeta: (origin: string) => boolean, words: string): void {
    if (!onPhone()) return launch();

    const real = window.open;
    const back = () => {
        if (window.open === ours) window.open = real;
    };
    const ours: Open = (url, name, features) => {
        let origin = '';
        try {
            origin = new URL(String(url ?? '')).origin;
        } catch {
            // عنوانٌ فارغ: ليس لنا
        }
        if (!isMeta(origin)) return real.call(window, url, name, features);
        back();

        return openAfterTap(asOnComputer(String(url)), words, real.bind(window), name, features);
    };

    window.open = ours;
    try {
        launch();
    } finally {
        // الفتحُ داخل الضغطة؛ وما تأخّر عنها يمنعه المتصفّح على كلّ حال
        setTimeout(back, AFTER_TAP_MS);
    }
}
