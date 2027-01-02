import { useCallback, useEffect, useRef, useState } from 'react';
import { onPhone } from '@/lib/phone';

/** ما يعرفه الخادمُ عن التطبيق وإعداد التسجيل — ولا سرَّ فيه */
export interface EmbeddedConfig {
    configured: boolean;
    app_id: string;
    config_id: string;
    graph_version: string;
    /** `whatsapp_business_app_onboarding` — يُقرأ من الخادم ولا يُكتب هنا، ويُرسل للتعايش وحده */
    feature_type: string;
    session_info_version: string;
    /** نسخةُ التسجيل المدمج إن كُتبت في الخادم — وبلا نسخةٍ تخدمها ميتا بـv4 */
    version?: string | null;
    /** أمفتوحٌ مسارُ التعايش على الخادم؟ — `WhatsAppOnboarding::coexistenceOpen` */
    coexistence_open?: boolean;
    /** أمفتوحٌ الربطُ من الهاتف في التبويب نفسه؟ — `WhatsAppPhoneLink::open` */
    phone_open?: boolean;
}

/**
 * نوعُ الرقم الذي يربطه التاجر — باختياره هو.
 *
 * `cloud_api` رقمٌ مستقلٌّ للنظام (الافتراض)، و`coexistence` رقمٌ يبقى على
 * تطبيق واتساب للأعمال في الهاتف. ولا يُرسل نوعُ ميزة التعايش لمن لم يختره.
 */
export type OnboardingKind = 'cloud_api' | 'coexistence';

/**
 * `extras` نافذةِ ميتا — بحسب ما اختاره التاجر.
 *
 * ═══ `featureType` بمحاذاة `setup` لا داخلَه — وللتعايش وحده ═══
 *
 * وثيقةُ ميتا تضعه في `extras` مباشرةً مع `sessionInfoVersion`. ووضعُه داخل
 * `setup` يجعله حقلًا لا تقرؤه النافذة. وإرسالُه لكلّ تاجرٍ كان يفتح مسارَ
 * تطبيق الأعمال لمن يريد رقمًا مستقلًّا — والتعايشُ لا يكون افتراضًا.
 */
export function launchExtras(config: EmbeddedConfig, kind: OnboardingKind): Record<string, unknown> {
    const extras: Record<string, unknown> = { setup: {} };

    if (kind === 'coexistence') extras.featureType = config.feature_type;

    extras.sessionInfoVersion = config.session_info_version;

    if (config.version) extras.version = config.version;

    return extras;
}

/** ما تلتقطه الشاشةُ من نافذة ميتا — اقتراحٌ يُرسَل ليُفحص في الخادم */
export interface SignupAssets {
    waba_id?: string | null;
    phone_number_id?: string | null;
    business_id?: string | null;
}

/**
 * أمِن ميتا هذه الرسالة؟ — فحصٌ صارمٌ لا يقبل ما يُشبه.
 *
 * ═══ ولمَ لا يكفي `endsWith('facebook.com')` ═══
 *
 * هي الصيغةُ التي تكتبها وثيقةُ ميتا نفسُها، وهي ناقصة: النطاق
 * `evil-facebook.com` ينتهي بها، و`facebook.com.attacker.net` لا ينتهي بها
 * لكنّ `http://facebook.com` ينتهي بها وهو غيرُ مشفَّر — ورسالةٌ من صفحةٍ
 * على HTTP تستطيع أن تدّعي أنّها ميتا.
 *
 * فيُقرأ الأصلُ عنوانًا كاملًا (`new URL`) ويُشترط ثلاثة معًا:
 *   ١ · البروتوكول `https:` وحده.
 *   ٢ · المضيف إمّا `facebook.com` بعينه أو نطاقٌ تحته (`.facebook.com`)
 *       — ولا يُقبل `xfacebook.com` لأنّ النقطة شرط.
 *   ٣ · لا منفذَ غيرَ الافتراضيّ.
 *
 * وما لم يُطابق الثلاثةَ لا يُقرأ منه حرف.
 */
export function isMetaOrigin(origin: string): boolean {
    let url: URL;

    try {
        url = new URL(origin);
    } catch {
        return false;
    }

    if (url.protocol !== 'https:' || url.port !== '') return false;

    return url.hostname === 'facebook.com' || url.hostname.endsWith('.facebook.com');
}

/** ما تقوله نافذةُ ميتا: انتهت بنجاح، أو أُلغيت، أو أخطأت */
export type SignupOutcome =
    | { type: 'FINISH'; assets: SignupAssets }
    | { type: 'CANCEL'; step: string | null }
    | { type: 'ERROR'; message: string | null; code?: string };

/**
 * قراءةُ حمولة `WA_EMBEDDED_SIGNUP` — و`null` لكلّ ما سواها.
 *
 * ═══ وثلاثةُ أسماءٍ للنجاح لا اسمٌ واحد ═══
 *
 * المسارُ العاديّ يُعيد `FINISH`، ومسارُ **تطبيق** واتساب للأعمال يُعيد
 * `FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING` — وهو المسارُ المقصود هنا.
 * ولمّا كانت ميتا تُبدّل هذه الأسماء بين النسخ، يُقبل كلُّ ما يبدأ
 * بـ`FINISH` ويُعامَل معاملةً واحدة: إرسالُ الكود إلى الخادم ليقرّر.
 *
 * والحمولةُ نصٌّ أحيانًا وكائنٌ أحيانًا — فتُقرأ الحالتان.
 */
export function readSignupEvent(raw: unknown): SignupOutcome | null {
    let payload: Record<string, unknown>;

    if (typeof raw === 'string') {
        try {
            payload = JSON.parse(raw) as Record<string, unknown>;
        } catch {
            return null;
        }
    } else if (raw && typeof raw === 'object') {
        payload = raw as Record<string, unknown>;
    } else {
        return null;
    }

    if (payload.type !== 'WA_EMBEDDED_SIGNUP') return null;

    const event = String(payload.event ?? '');
    const data = (payload.data ?? {}) as Record<string, unknown>;

    if (event.startsWith('FINISH')) {
        return {
            type: 'FINISH',
            assets: {
                waba_id: data.waba_id ? String(data.waba_id) : null,
                phone_number_id: data.phone_number_id ? String(data.phone_number_id) : null,
                business_id: data.business_id ? String(data.business_id) : null,
            },
        };
    }

    if (event === 'CANCEL') {
        return { type: 'CANCEL', step: data.current_step ? String(data.current_step) : null };
    }

    if (event === 'ERROR') {
        return { type: 'ERROR', message: data.error_message ? String(data.error_message) : null, ...(data.error_code ? { code: String(data.error_code) } : {}) };
    }

    return null;
}

interface FacebookSdk {
    init(options: Record<string, unknown>): void;
    login(callback: (response: { authResponse?: { code?: string } | null }) => void, options: Record<string, unknown>): void;
}

declare global {
    interface Window {
        FB?: FacebookSdk;
        fbAsyncInit?: () => void;
    }
}

/**
 * تحميلُ عدّة ميتا مرّةً واحدة — ولا مرّتين مهما ضُغط الزرّ.
 *
 * الوعدُ يُحفظ في متغيّرٍ خارج المكوّن: مكوّنٌ يُركَّب ثانيةً (تنقّلُ Inertia
 * بين الشاشات) لا يُحمّل النصَّ من جديد، ولا يُهيَّأ `FB.init` مرّتين —
 * والتهيئةُ الثانية تُسقط مستمعي الأولى بلا خطأٍ يُقرأ.
 */
let sdk: Promise<FacebookSdk> | null = null;

/*
 * والعدّةُ حين تحضر فعلًا — لتُفتح النافذةُ **داخل الضغطة نفسها**.
 *
 * Safari (ومتصفّحُ الهاتف) لا يفتح نافذةً إلّا في اللحظة التي يضغط فيها المستخدم. ونداءُ `FB.login` بعد
 * `await` — ولو على وعدٍ محسوم — يقع بعد تلك اللحظة، فتُمنع النافذةُ بلا رسالة ويدور الزرّ بلا نهاية.
 */
let ready: FacebookSdk | null = null;

/** المدّةُ التي تُنتظر فيها نافذةُ ميتا لتأخذ التركيز — بعدها يُقال إنّ المتصفّح منعها */
export const POPUP_CHECK_MS = 3000;
/** عاد إلى صفحتنا من الهاتف ولم يصل شيء: يُمهَل ما قد يصل متأخّرًا، ثمّ يُفكّ الزرّ */
export const RETURN_MS = 1500;

function loadSdk(appId: string, version: string): Promise<FacebookSdk> {
    if (sdk) return sdk;

    sdk = new Promise<FacebookSdk>((resolve, reject) => {
        if (typeof document === 'undefined') {
            reject(new Error('no document'));

            return;
        }

        window.fbAsyncInit = () => {
            window.FB?.init({ appId, autoLogAppEvents: true, xfbml: false, version });
            if (window.FB) {
                ready = window.FB;
                resolve(window.FB);
            }
            else reject(new Error('sdk missing'));
        };

        const script = document.createElement('script');
        script.src = 'https://connect.facebook.net/en_US/sdk.js';
        script.async = true;
        script.defer = true;
        script.crossOrigin = 'anonymous';
        script.onerror = () => {
            /* وفشلُ التحميل يُنسى، فالضغطةُ التالية تُعيد المحاولة */
            sdk = null;
            reject(new Error('sdk failed'));
        };
        document.body.appendChild(script);
    });

    return sdk;
}

/* للاختبار وحدَه: شجرةُ الاختبارات تُهدَم بين حالةٍ وأخرى، والوعدُ خارجها */
export function resetSdkForTests(): void {
    sdk = null;
    ready = null;
}

interface Props {
    config: EmbeddedConfig;
    /** نوعُ الرقم الذي اختاره التاجر — رقمٌ مستقلٌّ ما لم يختر التعايش */
    kind?: OnboardingKind;
    /** يُنادى بالكود وبما التقطته الشاشة — والخادمُ وحده يقرّر النجاح */
    onCode: (code: string, assets: SignupAssets) => void;
    onCancel?: (step: string | null) => void;
    /** والرمزُ رمزُ Meta إن أبلغ التاجرُ عن الخطأ من نافذتها — `BusinessAccountNotice` */
    onError?: (message: string | null, code?: string | null) => void;
    /**
     * تُحمَّل عدّةُ ميتا مع الصفحة لا مع الضغطة — لصفحة رابط العميل وحدها.
     *
     * متصفّحُ الهاتف يمنع نافذةً تُفتح بعد انتظار: تحميلُ العدّة بعد الضغطة يأخذ ثوانيَ على شبكةٍ
     * ضعيفة، فتُمنع النافذةُ بلا رسالة. وهذه صفحةٌ لا تُفتح إلّا للربط.
     */
    preload?: boolean;
    /**
     * الربطُ من الهاتف: يطلب من الخادم صفحةَ Meta ويذهب إليها في التبويب نفسه (`WhatsAppPhoneLink`).
     * وبغيابه، أو قبل فتحه، يبقى الهاتفُ على نافذة الأداة كما كان.
     */
    onPhoneStart?: (kind: OnboardingKind, failed: () => void) => void;
    /** يُرسم بالحال: مُعطَّلًا أثناء الفتح وأثناء انتظار الخادم */
    children: (state: { open: () => void; busy: boolean }) => React.ReactNode;
}

/**
 * زرُّ «ربط WhatsApp Business» — يفتح نافذة ميتا ويُصغي إليها.
 *
 * ═══ وما لا يفعله ═══
 *
 * لا يُعلن نجاحًا. حدثُ `FINISH` يعني أنّ التاجر أتمّ خطوات ميتا — لا أنّ
 * لدينا رمزًا يعمل على رقمٍ نملك إدارته. فكلُّ ما يفعله هذا المكوّن أن
 * يُسلّم الكودَ إلى `onCode`؛ والنجاحُ ما يردّ به الخادم بعد أن يُبدّل الكود
 * ويفحص الصلاحيات ويُطابق الرقمَ بحساب الأعمال.
 *
 * ولا يمسّ `localStorage` ولا `sessionStorage`: الكودُ عمرُه ثلاثون ثانية
 * وليس ممّا يُخزَّن، والرمزُ لا يمرّ من هنا أصلًا.
 */
export default function EmbeddedSignup({ config, kind = 'cloud_api', onCode, onCancel, onError, preload = false, onPhoneStart, children }: Props) {
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        // وفشلُه هنا لا يُقال: الضغطةُ تُعيد المحاولة وتقوله
        if (preload && config.configured) loadSdk(config.app_id, config.graph_version).catch(() => undefined);
    }, [preload, config.configured, config.app_id, config.graph_version]);

    /*
     * آخرُ ما التقطه المستمع — ويُقرأ لحظةَ يردّ `FB.login`.
     *
     * الحدثان مستقلّان: `postMessage` يحمل المعرّفات، و`FB.login` يحمل
     * الكود، ولا يضمن أحدٌ ترتيبَهما. ومرجعٌ لا حال: تغييرُ الحال يُعيد
     * التركيب، والردُّ القادم يقرأ نسخةً قديمة.
     */
    const assets = useRef<SignupAssets>({});
    /* أننتظر نافذةَ ميتا؟ ومؤقّتُ فحصِ أنّها فُتحت — انظر `open` */
    const waiting = useRef(false);
    const check = useRef<ReturnType<typeof setTimeout> | null>(null);


    useEffect(() => {
        const listen = (event: MessageEvent) => {
            if (!isMetaOrigin(event.origin)) return;
            waiting.current = false; // رسالةٌ من ميتا: النافذةُ مفتوحة

            const outcome = readSignupEvent(event.data);

            if (!outcome) return;

            if (outcome.type === 'FINISH') {
                assets.current = outcome.assets;

                return;
            }

            /*
             * والإلغاءُ والخطأُ يُنهيان الانتظار.
             *
             * `FB.login` قد لا تردّ أصلًا حين تُغلق النافذةُ بالصليب — فلو
             * تُرك الزرُّ مُعطَّلًا على حدث الإلغاء وحدَه لَبقي معطَّلًا حتّى
             * تُعاد الصفحة، ولا شيء يقول للتاجر لماذا.
             */
            setBusy(false);
            assets.current = {};

            if (outcome.type === 'CANCEL') onCancel?.(outcome.step);
            else onError?.(outcome.message, outcome.code);
        };

        window.addEventListener('message', listen);

        return () => window.removeEventListener('message', listen);
    }, [onCancel, onError]);

    /*
     * ‏‏أفُتحت نافذةُ ميتا؟ — المتصفّحُ لا يقول إن منعها.
     *
     * النافذةُ حين تُفتح تأخذ التركيز من الصفحة. فإن بقيت الصفحةُ مركَّزةً بعد ثوانٍ، ولم تصل من ميتا رسالة،
     * ولم يردّ `FB.login`، فالنافذةُ لم تُفتح: يتوقّف الدورانُ ويُقال للتاجر ما يفعل — لا زرٌّ يدور بلا نهاية.
     */

    useEffect(() => () => {
        if (check.current) clearTimeout(check.current);
    }, []);

    /*
     * ‏‏على الهاتف لا يبقى الزرُّ معلَّقًا: من ذهب إلى Meta (أو إلى تطبيق فيسبوك) وعاد بلا نتيجة يُفكّ له الزرُّ ويُقال له.
     * والرمزُ إن وصل بعدها يُسلَّم كالمعتاد. ومن رجع بزرّ المتصفّح تعود إليه الصفحةُ كما تركها، والزرُّ يدور.
     */
    const failed = useRef(onError);
    failed.current = onError;
    useEffect(() => {
        if (!busy || !onPhone()) return;
        let timer: ReturnType<typeof setTimeout> | null = null;
        const release = () => {
            waiting.current = false;
            setBusy(false);
            failed.current?.('returned');
        };
        const seen = () => {
            if (timer) clearTimeout(timer);
            timer = document.visibilityState === 'visible' ? setTimeout(release, RETURN_MS) : null;
        };
        const shown = (e: PageTransitionEvent) => { if (e.persisted) release(); };
        document.addEventListener('visibilitychange', seen);
        window.addEventListener('pageshow', shown);

        return () => {
            if (timer) clearTimeout(timer);
            document.removeEventListener('visibilitychange', seen);
            window.removeEventListener('pageshow', shown);
        };
    }, [busy]);

    const open = useCallback(() => {
        if (busy || !config.configured) return;

        setBusy(true);
        if (onPhoneStart && config.phone_open && onPhone()) return onPhoneStart(kind, () => setBusy(false));
        assets.current = {};
        waiting.current = true;

        const launch = (fb: FacebookSdk) => {
            fb.login(
                (response) => {
                    waiting.current = false;
                    const code = response?.authResponse?.code;

                    if (!code) {
                        /* لا كود: أُلغيت النافذة أو رُفض الإذن — والحدثُ أعلاه قال السبب إن وصل */
                        setBusy(false);
                        /* وأتمّ الخطوات وأغلق الصفحة الأخيرة بلا Finish: اكتمل عند Meta ولا رمزَ لنا (وثيقتُها: الرمزُ مع Finish وحدها) */
                        if (assets.current.waba_id) onError?.('unfinished');

                        return;
                    }

                    /*
                     * والكودُ يُسلَّم فورًا — عمرُه ثلاثون ثانيةً عند ميتا.
                     *
                     * ولا يُخزَّن في `localStorage` ولا يُؤجَّل إلى ضغطةٍ
                     * ثانية: كودٌ محفوظٌ هو كودٌ مسروقٌ حين يُسرق الجهاز،
                     * وكودٌ مؤجَّلٌ هو كودٌ ميّت.
                     */
                    onCode(code, assets.current);
                    setBusy(false);
                },
                {
                    config_id: config.config_id,
                    response_type: 'code',
                    override_default_response_type: true,
                    // بحسب نوع الرقم الذي اختاره التاجر (`launchExtras`)
                    extras: launchExtras(config, kind),
                },
            );

            if (check.current) clearTimeout(check.current);
            check.current = setTimeout(() => {
                check.current = null;
                if (waiting.current && typeof document !== 'undefined' && document.hasFocus()) {
                    waiting.current = false;
                    setBusy(false);
                    onError?.('popup_blocked');
                }
            }, POPUP_CHECK_MS);
        };

        // العدّةُ حاضرة: تُفتح النافذةُ الآن، داخل الضغطة — فلا يمنعها Safari
        if (ready) {
            launch(ready);

            return;
        }

        loadSdk(config.app_id, config.graph_version)
            .then(launch)
            .catch(() => {
                waiting.current = false;
                setBusy(false);
                onError?.(null);
            });
    }, [busy, config, kind, onCode, onError, onPhoneStart]);

    return <>{children({ open, busy })}</>;
}
