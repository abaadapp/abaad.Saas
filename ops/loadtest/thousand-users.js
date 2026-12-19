/*
 * اختبار ضغط: ألف مستخدم وهميّ على نسخةٍ معزولة من أبعاد — لا على الإنتاج أبدًا.
 *
 *   k6 run -e BASE_URL=https://staging.example.test \
 *          -e ACCOUNTS='a@test.local:secret,b@test.local:secret' \
 *          ops/loadtest/thousand-users.js
 *
 * اقرأ ops/loadtest/README.md قبل التشغيل.
 */
import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const BASE = (__ENV.BASE_URL || '').replace(/\/+$/, '');
const ACCOUNTS = (__ENV.ACCOUNTS || '').split(',').map((s) => s.trim()).filter(Boolean);
const PEAK = parseInt(__ENV.PEAK || '1000', 10);

/* الإنتاج مرفوضٌ بالاسم وبالعنوان — ولا مفتاحَ يفتحه. */
const FORBIDDEN = [/abaadapp\.om/i, /165\.227\.145\.219/];

const failed = new Rate('abaad_failed');
const byPage = {
    health: new Trend('abaad_health_ms', true),
    login: new Trend('abaad_login_page_ms', true),
    dashboard: new Trend('abaad_dashboard_ms', true),
    orders: new Trend('abaad_orders_ms', true),
    products: new Trend('abaad_products_ms', true),
    customers: new Trend('abaad_customers_ms', true),
    pos: new Trend('abaad_pos_ms', true),
    stamp: new Trend('abaad_live_stamp_ms', true),
};

export const options = {
    scenarios: {
        ramp: {
            executor: 'ramping-vus',
            startVUs: 0,
            stages: [
                { duration: '2m', target: Math.round(PEAK * 0.1) },
                { duration: '3m', target: Math.round(PEAK * 0.5) },
                { duration: '3m', target: PEAK },
                { duration: '5m', target: PEAK },
                { duration: '2m', target: 0 },
            ],
            gracefulRampDown: '30s',
        },
    },
    thresholds: {
        abaad_failed: ['rate<0.01'],
        http_req_duration: ['p(95)<1500', 'p(99)<4000'],
        abaad_live_stamp_ms: ['p(95)<300'],
        abaad_health_ms: ['p(95)<300'],
    },
    /* لا يُتبع التحويل: صفحةٌ ردّت 302 إلى الدخول جلستُها سقطت، وهذا فشلٌ يُعدّ */
    maxRedirects: 0,
};

function xsrf(jar) {
    const c = jar.cookiesForURL(BASE + '/')['XSRF-TOKEN'];

    return c && c.length ? decodeURIComponent(c[0]) : '';
}

/* دخولٌ واحدٌ لكلّ حسابٍ قبل البدء: حدُّ محاولات الدخول يردّ ألفَ دخولٍ معًا، وهو صحيحٌ في ردّه */
export function setup() {
    if (!BASE) {
        throw new Error('BASE_URL مطلوب');
    }
    if (FORBIDDEN.some((re) => re.test(BASE))) {
        throw new Error('هذا عنوان الإنتاج — الاختبار لا يُشغَّل عليه');
    }
    if (!ACCOUNTS.length) {
        throw new Error('ACCOUNTS مطلوب: email:password مفصولةً بفواصل، حساباتٌ وهميّة على النسخة المعزولة');
    }

    return ACCOUNTS.map((pair) => {
        const at = pair.indexOf(':');
        const jar = new http.CookieJar();
        http.get(BASE + '/login', { jar, redirects: 0 });
        const res = http.post(
            BASE + '/login',
            JSON.stringify({ email: pair.slice(0, at), password: pair.slice(at + 1) }),
            {
                jar,
                redirects: 0,
                headers: { 'Content-Type': 'application/json', Accept: 'text/html', 'X-XSRF-TOKEN': xsrf(jar) },
            },
        );
        if (res.status !== 302 && res.status !== 303) {
            throw new Error('تعذّر دخول حسابٍ وهميّ: ' + res.status);
        }

        /*
         * الصندوق يُفتح مرّةً هنا بجلسة الحساب: `/pos` بلا جهازٍ مسجَّل يحوّل إلى
         * الإعداد، وأوّلُ فتحٍ لمتجرٍ بفرعٍ واحد يسجّل جهازه ويضع كعكته. فتُحمل
         * الكعكة مع الجلسة، وكلُّ المستخدمين الوهميّين على الحساب صندوقٌ واحد.
         * وما لم يُفتح (متجرٌ بفروعٍ عدّة أو بلا صلاحيّة) يُترك صندوقه بلا عدّه فشلًا.
         */
        const till = http.get(BASE + '/pos', { jar, redirects: 5, headers: { Accept: 'text/html' } });
        const hasTill = till.status === 200 && !/\/pos\/setup/.test(till.url);
        if (!hasTill) {
            console.warn('حسابٌ بلا صندوقٍ مسجَّل — صفحة الصندوق تُترك له: ' + pair.slice(0, at));
        }

        const cookies = {};
        const all = jar.cookiesForURL(BASE + '/');
        Object.keys(all).forEach((k) => (cookies[k] = all[k][0]));

        return { cookies, hasTill };
    });
}

function page(name, path, cookies) {
    const res = http.get(BASE + path, { cookies, tags: { page: name } });
    byPage[name].add(res.timings.duration);
    failed.add(!check(res, { [name + ' 200']: (r) => r.status === 200 }));
}

export default function (sessions) {
    const { cookies, hasTill } = sessions[(__VU - 1) % sessions.length];
    const kind = __VU % 10;

    if (kind === 0) {
        /* زائرٌ لم يدخل ومراقبٌ خارجيّ */
        group('visitor', () => {
            page('health', '/health', {});
            page('login', '/login', {});
        });
        sleep(5 + Math.random() * 5);

        return;
    }

    if (kind <= 4) {
        /* صندوق بيع مفتوح: الصفحة مرّةً ثمّ نبضُ التحديث كما يفعل المتصفّح */
        group('till', () => {
            if (__ITER === 0 && hasTill) {
                page('pos', '/pos', cookies);
            }
            page('stamp', '/admin/live/stamp', cookies);
        });
        sleep(10 + Math.random() * 10);

        return;
    }

    /* موظّف مكتب يتنقّل بين القوائم */
    group('back office', () => {
        page('dashboard', '/admin/dashboard', cookies);
        sleep(2 + Math.random() * 4);
        page('orders', '/admin/orders', cookies);
        sleep(2 + Math.random() * 4);
        page('products', '/admin/products', cookies);
        sleep(2 + Math.random() * 4);
        page('customers', '/admin/customers', cookies);
        page('stamp', '/admin/live/stamp', cookies);
    });
    sleep(5 + Math.random() * 10);
}
