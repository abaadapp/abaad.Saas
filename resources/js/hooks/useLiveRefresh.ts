import { router, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * التحديثُ الحيّ الموحّد لصفحات البطاقات — آليّةٌ واحدة لكلّ الصفحات.
 *
 * ═══ ما يفعله ═══
 *
 * يعيد طلبَ الصفحة نفسِها بخصائصها المسمّاة وحدها (`only`) — إعادةُ تحميلٍ جزئيّة
 * غير متزامنة من Inertia — فتُعاد البطاقاتُ والرسومُ من الخادم كما تُحسب عند الفتح،
 * بالرابط الحاليّ نفسه: الفترةُ والمرشّحاتُ والفرعُ والصفحةُ كما هي، والصلاحيّاتُ
 * يسألها الخادمُ في كلّ مرّة. لا إعادةَ تحميلٍ للصفحة كلّها، ولا يُمسّ ما يكتبه
 * المستخدم (`preserveState`).
 *
 * ═══ متى ═══
 *
 *   - كلَّ `interval` (١٥–٣٠ ثانية) يسأل ختمَ التغيّر (`/admin/live/stamp`): قراءتان
 *     من الكاش. ولا يعيد الحساب إلّا إن تغيّر الختم — كتب أحدٌ في المتجر شيئًا —
 *     أو عبرت الفترةُ حدَّها (`boundary`)، أو مضت دقائقُ بلا تحديث (شبكةُ أمان).
 *   - عند العودة إلى التبويب: فورًا.
 *   - عند حدّ الفترة (منتصف الليل، الأحد، أوّل الشهر، أوّل يناير — يحسبه الخادم
 *     بتوقيت المتجر ويرسله لحظةً مطلقة): مؤقّتٌ على اللحظة نفسها، فيصير «اليوم»
 *     اليومَ الجديد بلا لمسة. والفترةُ التاريخيّة لا حدَّ لها فلا تنتقل.
 *   - وبعد كلّ عمليّةٍ في التبويب نفسه يأتي الخادمُ بالصفحة جديدةً أصلًا.
 *
 * ═══ ولا يتداخل ولا يكتب قديمًا فوق جديد ═══
 *
 *   - طلبٌ واحدٌ في كلّ لحظة — سؤالُ الختم وإعادةُ التحميل كلاهما: سؤالٌ لم يُجب (اتّصالٌ
 *     بطيء) لا يُرسل فوقه ثانٍ، ويُلغى (`AbortController`) بتنقّل المستخدم أو بمغادرة
 *     الصفحة، وجوابٌ يصل بعدهما لا يُبنى عليه. والتبويبُ المخفيّ لا يطلب شيئًا.
 *   - لا يبدأ أثناء تنقّلٍ للمستخدم، ولا ونافذةٌ (Dialog) مفتوحة — تُؤجَّل الدورة.
 *   - وإن بدأ المستخدمُ تنقّلًا (فترةٌ أخرى، مرشّحٌ، صفحة) والتحديثُ جارٍ: يُلغى
 *     التحديث. فـInertia لا يلغي الطلبَ غيرَ المتزامن لصفحةٍ بالمسار نفسه، وردٌّ
 *     قديمٌ بفترة الأمس كان سيُكتب فوق الفترة التي اختارها للتوّ.
 *
 * ═══ ولا يعد بما ليس فيه ═══
 *
 * بلا اتّصالٍ مباشر (websockets): ما يُسجَّل في هذا التبويب يظهر فورًا، وما يُسجَّل
 * في جهازٍ آخر يظهر في الدورة التالية.
 */

export interface LiveStampPayload {
    v: string;
    /** وقتُ الخادم `H:i:s` بتوقيت المتجر — «آخر تحديث» */
    at: string;
    /** وقتُ الخادم ISO — لفرق ساعة المتصفّح عن الخادم */
    now: string;
    /** منتصفُ الليل التالي بتوقيت المتجر (ISO) — الحدُّ الافتراضيّ لصفحةٍ بلا فترة */
    midnight?: string;
}

export interface LiveRefreshOptions {
    /** خصائصُ الصفحة التي تُعاد — البطاقاتُ والرسومُ (والجدولُ إن كان قراءةً) */
    only: string[];
    /** الفاصلُ بالملّي ثانية — بين ١٥ و٣٠ ثانية */
    interval?: number;
    /**
     * لحظةُ انتقال الفترة (ISO) من `period.next_boundary` — أو `null` لفترةٍ تاريخيّةٍ ثابتة.
     * وصفحةٌ لا تمرّره (بلا فترة) تنتقل عند منتصف الليل: متأخّرُها وتاريخُ يومها يتبعان اليوم.
     */
    boundary?: string | null;
    enabled?: boolean;
}

/** شبكةُ الأمان: تحديثٌ كاملٌ ولو لم يتغيّر الختم — لكتابةٍ لا يراها المستمع */
export const SAFETY_MS = 5 * 60 * 1000;
export const MIN_INTERVAL = 15000;
export const MAX_INTERVAL = 30000;

/** ردودٌ تعني أنّ ما على الشاشة لم يعد لصاحبها: سحبُ صلاحيّة، انتهاءُ جلسة */
export const DENIED = [401, 403, 419];

const clamp = (ms: number) => Math.min(MAX_INTERVAL, Math.max(MIN_INTERVAL, ms));

/** نافذةٌ مفتوحة؟ — Radix يرسمها `role=dialog` (ونوافذُ التأكيد `alertdialog`) */
export function dialogOpen(): boolean {
    if (typeof document === 'undefined') return false;
    return document.querySelector('[role="dialog"], [role="alertdialog"]') !== null;
}

export default function useLiveRefresh({ only, interval = 20000, boundary: given, enabled = true }: LiveRefreshOptions) {
    const page = usePage<{ liveStamp?: LiveStampPayload | null }>();
    const stamp = page.props.liveStamp ?? null;
    const boundary = given === undefined ? (stamp?.midnight ?? null) : given;
    const [updatedAt, setUpdatedAt] = useState<string | null>(stamp?.at ?? null);
    const [refreshing, setRefreshing] = useState(false);

    const seen = useRef<string | null>(stamp?.v ?? null);
    const skew = useRef(0); // الخادم − المتصفّح بالملّي ثانية
    const lastFull = useRef(Date.now());
    const busy = useRef(false);
    const ours = useRef(false);
    const userVisit = useRef(false);
    const cancel = useRef<(() => void) | null>(null);
    /** سؤالُ الختم الجاري — واحدٌ في كلّ لحظة، ويُلغى بتنقّلٍ أو بمغادرة الصفحة */
    const asking = useRef<AbortController | null>(null);
    const alive = useRef(true);
    const onlyRef = useRef(only);
    onlyRef.current = only;
    const boundaryRef = useRef(boundary);
    boundaryRef.current = boundary;
    const enabledRef = useRef(enabled);
    enabledRef.current = enabled;

    // كلُّ صفحةٍ تأتي من الخادم (فتحٌ، تنقّل، تحديثُنا) تحمل ختمًا جديدًا: هو نقطةُ البداية
    useEffect(() => {
        if (!stamp) return;
        seen.current = stamp.v;
        setUpdatedAt(stamp.at);
        const server = Date.parse(stamp.now);
        if (!Number.isNaN(server)) skew.current = server - Date.now();
    }, [stamp?.v, stamp?.at, stamp?.now]);

    // تنقّلُ المستخدم يُلغي تحديثَنا الجاري، ولا تحديثَ يبدأ أثناءه
    useEffect(() => {
        const offStart = router.on('start', () => {
            if (ours.current) {
                ours.current = false;
                return;
            }
            userVisit.current = true;
            cancel.current?.();
            asking.current?.abort();
        });
        const offFinish = router.on('finish', () => {
            userVisit.current = false;
            lastFull.current = Date.now();
        });
        alive.current = true;
        return () => {
            alive.current = false;
            asking.current?.abort();
            if (typeof offStart === 'function') offStart();
            if (typeof offFinish === 'function') offFinish();
        };
    }, []);

    const boundaryPassed = () => {
        const b = boundaryRef.current;
        if (!b) return false;
        const at = Date.parse(b);
        return !Number.isNaN(at) && Date.now() + skew.current >= at;
    };

    // أُوقف والتحديثُ في الطريق (خليّةٌ فُتحت للكتابة): يُلغى، فلا يصل جوابُه تحت يد من يكتب
    useEffect(() => {
        if (enabled) return;
        asking.current?.abort();
        cancel.current?.();
    }, [enabled]);

    const reload = useCallback(() => {
        if (!enabledRef.current || busy.current || userVisit.current) return;
        if (dialogOpen()) return; // تُؤجَّل — الدورةُ التالية تحاول
        busy.current = true;
        setRefreshing(true);
        ours.current = true;
        router.reload({
            only: [...onlyRef.current, 'liveStamp'],
            onCancelToken: (token) => {
                cancel.current = () => token.cancel();
            },
            onSuccess: () => {
                lastFull.current = Date.now();
            },
            /*
             * تحديثٌ خلفيّ رُدّ بخطأ: لا نافذةَ خطأٍ فوق عمل التاجر، والدورةُ التالية تحاول.
             * إلّا أن تكون الصلاحيّةُ سُحبت أو الجلسةُ انتهت (403/401/419): فالأرقامُ التي على
             * الشاشة لم يعد له أن يراها — تُفتح الصفحةُ من الخادم كما لو فُتحت الآن، فيرى
             * صفحةَ المنع أو الدخول، ولا يبقى خلفها رقمٌ قديم.
             */
            onHttpException: (response) => {
                if (DENIED.includes(response.status)) {
                    window.location.reload();
                }
                return false;
            },
            onFinish: () => {
                busy.current = false;
                ours.current = false;
                cancel.current = null;
                if (alive.current) setRefreshing(false);
            },
        });
    }, []);

    const check = useCallback(
        async (force = false) => {
            if (typeof document !== 'undefined' && document.hidden) return;
            if (busy.current || userVisit.current) return;
            // حدُّ الفترة وشبكةُ الأمان لا ينتظران سؤالًا معلّقًا — والسؤالُ يُترك فلا يُبنى عليه
            if (force || boundaryPassed() || Date.now() - lastFull.current >= SAFETY_MS) {
                asking.current?.abort();
                reload();
                return;
            }

            // سؤالٌ سابقٌ لم يُجب بعد (اتّصالٌ بطيء): لا يُرسل ثانٍ فوقه
            if (asking.current) return;

            const controller = new AbortController();
            asking.current = controller;
            try {
                const res = await fetch(route('admin.live.stamp'), {
                    headers: { Accept: 'application/json' },
                    credentials: 'same-origin',
                    signal: controller.signal,
                });
                if (!res.ok) return;
                const next: LiveStampPayload = await res.json();
                // جوابٌ وصل بعد مغادرة الصفحة أو بعد تنقّلٍ للمستخدم: لا يُبنى عليه
                if (controller.signal.aborted || !alive.current || userVisit.current) return;
                const server = Date.parse(next.now);
                if (!Number.isNaN(server)) skew.current = server - Date.now();
                if (next.v !== seen.current) {
                    reload();
                }
            } catch {
                // انقطاعٌ عابر أو إلغاء — الدورةُ التالية
            } finally {
                if (asking.current === controller) asking.current = null;
            }
        },
        [reload],
    );

    // الدورةُ الثابتة — وتتوقّف عند إخفاء التبويب (لا طلبَ يخرج منه)، وتُسأل فورًا عند العودة
    useEffect(() => {
        if (!enabled) return;
        const id = window.setInterval(() => void check(), clamp(interval));
        const onVisible = () => {
            if (!document.hidden) void check();
        };
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('focus', onVisible);
        return () => {
            window.clearInterval(id);
            document.removeEventListener('visibilitychange', onVisible);
            window.removeEventListener('focus', onVisible);
        };
    }, [enabled, interval, check]);

    // مؤقّتٌ على حدّ الفترة نفسه — منتصفُ الليل لا ينتظر الدورة التالية
    useEffect(() => {
        if (!enabled || !boundary) return;
        const at = Date.parse(boundary);
        if (Number.isNaN(at)) return;
        const wait = at - (Date.now() + skew.current) + 1000;
        // المؤقّتُ لا يُضبط لأبعد من يوم (حدُّ المتصفّح ~٢٤٫٨ يومًا) — الدورةُ تلحق ما بعده
        if (wait > 24 * 3600 * 1000) return;
        const id = window.setTimeout(() => void check(true), Math.max(0, wait));
        return () => window.clearTimeout(id);
    }, [enabled, boundary, check]);

    return { updatedAt, refreshing, refresh: () => void check(true) };
}
