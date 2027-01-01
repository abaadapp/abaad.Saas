import { router, useForm, usePage } from '@inertiajs/react';
import { KeyRound, MessageSquare, PlugZap, RefreshCw, Smartphone, Unplug } from 'lucide-react';
import { useCallback, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import StatusPill, { type SetupState } from '@/Components/StatusPill';
import { useConfirm } from '@/Components/ConfirmDialog';
import { PageActions, SettingsSection } from '@/Components/Settings';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import OwnAppLink, { type OwnAppView } from '@/Pages/Admin/Integrations/partials/OwnAppLink';
import { useTranslate } from '@/lib/i18n';
import BusinessAccountNotice, { problemOf, type BusinessProblem } from '@/Pages/Admin/Integrations/partials/BusinessAccountNotice';
import EmbeddedSignup, { type EmbeddedConfig, type OnboardingKind, type SignupAssets } from '@/Pages/Admin/Integrations/partials/EmbeddedSignup';
import LinkDialog, { linkSent, useLinkError, wantsLink, WAYS, type LinkMethod } from '@/Pages/Admin/Integrations/partials/LinkDialog';
import LinkKinds, { initialKind } from '@/Pages/Admin/Integrations/partials/LinkKinds';
import { cn } from '@/lib/utils';

/** حالُ الربط كما حسبها الخادم — انظر App\Support\WhatsAppLink */
export interface WhatsappLink {
    state: 'disconnected' | 'connecting' | 'billing_unproven' | 'needs_registration' | 'connected' | 'reauthorization_required' | 'expired' | 'error';
    label: string;
    waba_id: string | null;
    meta_business_id: string | null;
    phone_number_id: string | null;
    display_phone_number: string | null;
    coexistence: boolean;
    connected_at: string | null;
    connected_by: string | null;
    last_webhook_at: string | null;
    expires_at: string | null;
    days_left: number | null;
    alert_days: number | null;
    error_code: string | null;
    error_message: string | null;
    /** مزامنةُ تطبيق واتساب للأعمال — لرقمٍ بقي فيه وحده (`App\Support\WhatsAppCoexistence::view`) */
    sync?: CoexistenceSync | null;
}

/** حالُ مزامنة رقمٍ بقي في تطبيق واتساب للأعمال — الجهاتُ والمحادثاتُ السابقة وانفصالُه */
export interface CoexistenceSync {
    started_at: string | null;
    deadline: string | null;
    contacts: { state: 'pending' | 'requested' | 'failed' | 'expired'; count: number; error: string | null };
    history: { state: 'pending' | 'requested' | 'importing' | 'done' | 'declined' | 'failed' | 'expired'; progress: number | null; error: string | null };
    unlinked: { event: string; reason: string | null; at: string } | null;
}

/**
 * أيستقبل الرقمُ رسائلَ زبائنه فعلًا؟ — انظر App\Support\WhatsAppLinkHealth.
 *
 * «متّصل» وحدها لا تقول ذلك: الرقمُ قد يُرسل وإشعاراتُه تذهب إلى تطبيقٍ آخر.
 * و«وصلت حالةُ تسليم» لا تقول أنّ رسالةَ زبونٍ وصلت — لكلٍّ ختمُه.
 */
export interface LinkHealth {
    key:
        | 'awaiting_authorization'
        | 'wrong_app'
        | 'incomplete_authorization'
        | 'number_connected'
        | 'webhook_incomplete'
        | 'routing_elsewhere'
        | 'app_subscribed'
        | 'ready'
        | 'status_received'
        | 'inbound_received'
        | 'inbound_refused'
        | 'needs_repair';
    label: string;
    hint: string;
    tone: 'success' | 'info' | 'neutral' | 'danger';
    checked_at: string | null;
    /** آخرُ حالةِ تسليمٍ وصلت لما أرسله المتجر */
    last_status_at?: string | null;
    /** آخرُ رسالةٍ كتبها زبونٌ ووصلت الرقم — وصولٌ لا حفظ */
    last_inbound_at?: string | null;
    /** آخرُ رسالةِ زبونٍ حُفظت في المحادثات — دليلُ الاستقبال */
    last_inbound_saved_at?: string | null;
    /** لماذا لم تُحفظ آخرُ رسالةٍ وصلت — بلا نصّها */
    inbound_problem?: string | null;
}

const HEALTH_TONE: Record<LinkHealth['tone'], string> = {
    success: 'bg-[#ecfdf5] text-[#047857]',
    info: 'bg-[#eff6ff] text-[#1d4ed8]',
    neutral: 'bg-[#f5f5f5] text-[#4b5563]',
    danger: 'bg-[#fef2f2] text-[#b91c1c]',
};

/**
 * لونُ الشارة لكلّ حال — والحالُ من الخادم لا تُستنتج هنا.
 *
 * «يحتاج إعادة تفويض» صفراءُ لا حمراء: هو يعمل اليوم. و«انتهت» حمراء لأنّه
 * لا يعمل. وتسويتُهما لونًا واحدًا تُفقد الفرقَ الذي بُنيت الحالتان له.
 */
export function pillFor(state: WhatsappLink['state']): SetupState {
    switch (state) {
        case 'connected':
            return 'ready';
        case 'connecting':
            return 'progress';
        case 'reauthorization_required':
        case 'needs_registration':
        case 'billing_unproven':
            return 'action';
        case 'expired':
        case 'error':
            return 'error';
        default:
            return 'idle';
    }
}

// خطواتُ كلّ طريقةٍ وبطاقتاها في `LinkKinds` — تقرؤها صفحةُ رابط العميل أيضًا
export { STEPS } from '@/Pages/Admin/Integrations/partials/LinkKinds';

/**
 * مزامنةُ رقمٍ بقي في تطبيق واتساب للأعمال — جملةٌ لكلّ حال، بلا مصطلحٍ تقنيّ.
 *
 * Meta تقبل طلبَي الجهات والمحادثات مرّةً واحدة خلال ٢٤ ساعة من الربط، والتاريخُ يصل
 * على دفعاتٍ ما دام التطبيقُ مفتوحًا في الهاتف — فيُقال ذلك للتاجر ما دامت المزامنةُ جارية.
 */
export function CoexistenceSyncBox({ sync }: { sync: CoexistenceSync }) {
    const t = useTranslate();
    const c = sync.contacts;
    const h = sync.history;

    const contacts =
        c.state === 'requested'
            ? c.count > 0
                ? t('وصلت :n جهة اتصال', { n: String(c.count) })
                : t('طُلبت — تصل خلال دقائق')
            : c.state === 'failed'
              ? t('تعذّر الطلب — نعيد المحاولة تلقائيًا')
              : c.state === 'expired'
                ? t('فات وقتها')
                : t('تُطلب الآن');

    const history =
        h.state === 'importing'
            ? t('تُنقل الآن — :p%', { p: String(h.progress ?? 0) })
            : h.state === 'done'
              ? t('اكتملت')
              : h.state === 'declined'
                ? t('لم تُشارَك من التطبيق — تبدأ المحادثات في أبعاد من الآن')
                : h.state === 'requested'
                  ? t('طُلبت — تصل على دفعات')
                  : h.state === 'failed'
                    ? t('تعذّر الطلب — نعيد المحاولة تلقائيًا')
                    : h.state === 'expired'
                      ? t('فات وقتها')
                      : t('تُطلب بعد جهات الاتصال');

    // ما دام شيءٌ لم يُطلب بعد أو المحادثاتُ تُنقل — وجهاتٌ قبلت Meta طلبَها تصل وحدها
    const running = ! sync.unlinked && (c.state === 'pending' || ['pending', 'requested', 'importing'].includes(h.state));
    const expired = c.state === 'expired' || h.state === 'expired';

    return (
        <div className="mt-4 rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-4 text-[13px]" data-testid="coex-sync">
            <p className="mb-2 font-semibold text-[#111]">{t('مزامنة تطبيق واتساب للأعمال')}</p>
            {sync.unlinked ? (
                <p className="rounded-[10px] bg-[#fef2f2] px-3 py-2 text-[12px] leading-relaxed text-[#b91c1c]" data-testid="coex-unlinked">
                    {t('انفصل الرقم عن أبعاد من جهة التطبيق')}
                    {sync.unlinked.reason ? ` — ${t(sync.unlinked.reason)}` : ''}. {t('افتح تطبيق واتساب للأعمال على هاتفك ثمّ أعد الربط.')}
                </p>
            ) : (
                <>
                    <ul className="space-y-1.5 text-[#374151]">
                        <li data-testid="coex-contacts" data-state={c.state}>
                            <span className="text-[#6b7280]">{t('جهات الاتصال')}: </span>
                            {contacts}
                        </li>
                        <li data-testid="coex-history" data-state={h.state}>
                            <span className="text-[#6b7280]">{t('المحادثات السابقة')}: </span>
                            {history}
                        </li>
                    </ul>
                    {running && (
                        <p className="mt-2 text-[12px] leading-relaxed text-[#6b7280]" data-testid="coex-keep-open">
                            {t('أبقِ تطبيق واتساب للأعمال مفتوحًا على هاتفك حتى تكتمل المزامنة.')}
                        </p>
                    )}
                    {expired && (
                        <p className="mt-2 rounded-[10px] bg-[#fffbeb] px-3 py-2 text-[12px] leading-relaxed text-[#92400e]" data-testid="coex-expired">
                            {t('مضت 24 ساعة على الربط قبل أن تكتمل المزامنة، وMeta لا تقبلها بعدها. افصل الرقم من تطبيق واتساب للأعمال ثمّ اربطه من جديد لتُنقل جهاتك ومحادثاتك.')}
                        </p>
                    )}
                </>
            )}
        </div>
    );
}

/** أختامُ الاستقبال — ظاهرةٌ في «واتساب API»، ومطويّةٌ في «واتساب بزنس» */
function Facts({ fold, children }: { fold: boolean; children: ReactNode }) {
    const t = useTranslate();

    return fold ? (
        <details className="mt-1">
            <summary className="cursor-pointer underline underline-offset-2">{t('تفاصيل')}</summary>
            {children}
        </details>
    ) : <>{children}</>;
}

interface Props {
    link: WhatsappLink;
    /** البداية المجانيّة: بلا بطاقة وتخرج ردودُه */
    freeReplies?: boolean;
    /** أمفتوحٌ لهذا المتجر ربطُ تطبيق الهاتف؟ — وبغيابه ما في إعداد المنصّة */
    withApp?: boolean;
    /** أيستقبل؟ — من الخادم، ولا يُحسب هنا */
    health?: LinkHealth | null;
    config: EmbeddedConfig;
    mayManage: boolean;
    /**
     * أيُرسل المتجر من رقم أبعاد ما دام رقمُه غيرَ مربوط؟ — مفتوحٌ افتراضًا.
     * ومن أُغلق عنه لا يُقال له إنّ رسائله تخرج من رقم أبعاد: لا تخرج.
     */
    sharedAllowed?: boolean;
    /** الربطُ بتطبيق التاجر — يحلّ محلَّ زرّ تطبيق أبعاد حين يكون الطريقَ (`WhatsAppOwnApp`) */
    ownApp?: OwnAppView | null;
    /** رُبط رقمُه ورسائلُه ما زالت من رقم أبعاد — فلا يُقال إنّها تخرج منه */
    stillShared?: boolean;
    /**
     * تطبيقٌ مستقلّ بنوعٍ واحد: «واتساب API» (`cloud_api`) و«واتساب بزنس» (`coexistence`) — فلا بطاقتا اختيارٍ هنا،
     * ويُربط النوعُ وحدَه ويُفصل بنوعه (`disconnectKind`) فلا يمسّ رقمَ التطبيق الآخر.
     */
    fixedKind?: OnboardingKind;
    disconnectKind?: 'api' | 'business_app';
}

/**
 * بطاقةُ «ربط واتساب» — حالٌ واحدة، وزرٌّ واحد، ولا رمزَ يُلصق.
 *
 * ═══ ولمَ زالت حقولُ اللصق من هنا ═══
 *
 * لم تزل: الطريقُ اليدويّ باقٍ تحت «طريقة يدويّة» لمن ربط قبل اليوم أو
 * لمن لا تُتيح ميتا له التسجيل المدمج. وما تغيّر أنّ الطريق الأوّل صار
 * ضغطةً: لا حساب مطوّرين، ولا رمزٌ دائمٌ يُصنع بيد التاجر ويُلصق في حقلٍ
 * يمرّ بالمتصفّح.
 */
export default function WhatsappLinkCard({ link, health = null, config, mayManage, sharedAllowed = true, ownApp = null, stillShared = false, freeReplies = false, withApp = config.coexistence_open === true, fixedKind, disconnectKind }: Props) {
    const own = ownApp?.enabled === true;
    const t = useTranslate();
    const [sending, setSending] = useState(false);
    // ‏‏لم يكتمل الربط: ألأنّ الرقمَ على واتساب العادي؟
    const [refused, setRefused] = useState<BusinessProblem | null>(null);
    const keepApi = link.state !== 'disconnected' && ! link.coexistence;
    // ‏‏رقمٌ لم يُربط في صفحة تطبيقه: نافذةُ الربط بخطواتها (`LinkDialog`)، وما عداها زرٌّ كما كان
    const offer = fixedKind !== undefined && ! own && mayManage && config.configured && link.state === 'disconnected';
    const url = usePage().url;
    const [choosing, setChoosing] = useState(() => offer && wantsLink(url));
    const [method, setMethod] = useState<LinkMethod | null>(null);
    const failed = useLinkError();
    const [picked, setKind] = useState<OnboardingKind>(() => fixedKind ?? initialKind(config, keepApi));
    const kind = (offer && WAYS.find((w) => w.key === method)?.kind) || picked;
    /* نافذةُ التأكيد من النظام لا من المتصفّح — انظر ConfirmDialog */
    const [ask, dialog] = useConfirm();

    /*
     * الكودُ يُرسَل إلى الخادم بجلسة المستخدم ورمز CSRF — لا إلى ميتا.
     *
     * و`router.post` يحمل رمز CSRF وحدَه؛ ولا يُكتب الكودُ في أيّ مخزنٍ ولا
     * يُقرأ من عنوان: يعيش في ذاكرة الصفحة ثوانيَ ثمّ يُنسى.
     */
    const submit = useCallback((code: string, assets: SignupAssets) => {
        setSending(true);
        setRefused(null);
        linkSent(kind);

        router.post(
            route('admin.integrations.whatsapp.embedded.callback'),
            { code, waba_id: assets.waba_id ?? '', phone_number_id: assets.phone_number_id ?? '', type: kind },
            {
                preserveScroll: true,
                // ‏‏رُبط بالطريقة الأخرى: صفحتُه صفحةُ التطبيق الآخر
                onSuccess: (page) => {
                    if (Object.keys(page.props.errors ?? {}).length > 0) return linkSent(null);
                    setChoosing(false);
                    if (fixedKind && kind !== fixedKind) router.visit(route(kind === 'coexistence' ? 'admin.integrations.whatsapp.business' : 'admin.integrations.whatsapp'));
                },
                onError: () => linkSent(null),
                onFinish: () => setSending(false),
            },
        );
    }, [kind, fixedKind]);

    const [checking, setChecking] = useState(false);
    // ‏‏«واتساب بزنس» يقول الحالَ بجملة، والأختامُ تحت «تفاصيل»، ولا معرّفَ حسابٍ فيه
    const plain = fixedKind === 'coexistence';
    // رمزُ التحقّق بخطوتين — يمرّ إلى الخادم ثمّ إلى ميتا، ولا يُحفظ في أيٍّ منهما
    const registration = useForm({ pin: '' });

    const state = link.state;
    const connected = state === 'connected';

    return (
        <SettingsSection
            title="ربط واتساب"
            description={offer ? 'اربط رقمك لترد على عملائك من أبعاد، وتخرج رسائل متجرك وحدها.' : (fixedKind ? fixedKind === 'coexistence' : config.coexistence_open && ! keepApi)
                    ? 'اربط رقم تطبيق واتساب للأعمال الخاص بمتجرك — ثم نتحقق من وصول رسائل عملائك قبل أن نقول إنه يستقبل.'
                    : 'اربط رقم واتساب API الخاص بمتجرك عبر تطبيق أبعاد — ثم نتحقق من وصول رسائل عملائك قبل أن نقول إنه يستقبل.'}
            icon={Smartphone}
            status={<StatusPill state={pillFor(state)} label={t(link.label)} connected={connected} />}
        >
            {/* ١ · ما يقوله الحال — جملةٌ واحدة لكلّ حالة، لا شارةٌ وحدَها */}
            {/* ‏‏و«واتساب بزنس» قبل الربط: شارتُه تقول «غير متصل»، والخطواتُ تحتها تغني عن الجملة */}
            {! (plain && state === 'disconnected') && (
            <p
                data-testid="link-line"
                className={
                    state === 'expired' || state === 'error'
                        ? 'rounded-[10px] bg-[#fef2f2] px-3 py-2 text-[12px] leading-relaxed text-[#b91c1c]'
                        : state === 'reauthorization_required'
                          ? 'rounded-[10px] bg-[#fffbeb] px-3 py-2 text-[12px] leading-relaxed text-[#b45309]'
                          : 'text-[13px] leading-relaxed text-[#6b7280]'
                }
            >
                {state === 'connected' && (stillShared ? t('رقمك مربوط، ورسائلك ما زالت تخرج من رقم أبعاد.') : t('رقمك مربوط، والرسائل تخرج منه.'))}
                {state === 'connecting' && t('تمّ التفويض — وحسابك لم يُظهر رقمًا بعد. تكتمل عادةً خلال دقائق.')}
                {state === 'billing_unproven' &&
                    (freeReplies
                        ? t('رقمك مربوط، وردودك لمن راسلك خلال 24 ساعة تخرج مجانًا. الإشعارات والحملات تحتاج بطاقتك عند Meta.')
                        : ownApp?.connection
                        ? t('رُبط رقمك بتطبيقك، ولم يثبت أنّ رسائل حسابك تُحتسب عليك عند ميتا — لا تخرج رسالة حتى يثبت. أرسل لأبعاد ما يثبت وسيلة الدفع في حسابك.')
                        : t('رقمك مربوط، ولا تخرج منه رسالة حتى تثبت جهة رسومه عند Meta — راجع «رسوم واتساب» أدناه.'))}
                {state === 'needs_registration' &&
                    t('رُبط رقمك ولم يُفعَّل في واتساب للأعمال بعد — اكتب رمز التحقّق بخطوتين (ستّة أرقام) ليبدأ الإرسال منه.')}
                {state === 'disconnected' &&
                    (sharedAllowed
                        ? t('لم يُربط رقمٌ بعد — تخرج رسائلك من رقم أبعاد المشترك.')
                        : t('واتساب غير مربوط — اربط رقم متجرك لتخرج رسائلك منه. لا رسالةَ تخرج قبل ذلك.'))}
                {state === 'reauthorization_required' &&
                    (link.alert_days
                        ? t('ينتهي تفويض واتساب خلال أقل من :d يومًا — جدّده قبل أن تقف الرسائل.', {
                              d: String(link.alert_days),
                          })
                        : t('تفويض واتساب يحتاج تجديدًا — جدّده قبل أن تقف الرسائل.'))}
                {state === 'expired' && t('انتهت صلاحية التفويض — لا تخرج رسالةٌ حتى تُعيد الربط.')}
                {state === 'error' && t('حدث خطأ في الربط — أعد المحاولة، وإن تكرّر راجع أبعاد.')}
            </p>
            )}

            {/*
                ١ب · أيستقبل؟ — «متّصل» يقول إنّ الرقم يُرسل، وهذا يقول هل يصلنا
                ما يكتبه الزبائن: تطبيقُ أبعاد مشتركٌ، أو إشعارٌ وصل فعلًا.
            */}
            {health && health.key !== 'awaiting_authorization' && (
                <div data-testid="link-health" data-state={health.key} className={cn('mt-3 rounded-[10px] px-3 py-2 text-[12px] leading-relaxed', HEALTH_TONE[health.tone])}>
                    <p className="font-semibold">{t(health.label)}</p>
                    <p className="mt-0.5">{t(health.hint)}</p>
                    <Facts fold={plain}>
                    {health.checked_at && <p className="mt-0.5 opacity-80" dir="auto">{t('آخر فحص')}: <span dir="ltr">{health.checked_at}</span></p>}
                    <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 opacity-80" data-testid="link-health-facts">
                        <div>
                            <dt className="inline">{t('آخر حالة تسليم')}: </dt>
                            <dd className="inline" dir="ltr">{health.last_status_at ?? '—'}</dd>
                        </div>
                        <div>
                            <dt className="inline">{t('آخر رسالة عميل وصلت')}: </dt>
                            <dd className="inline" dir="ltr">{health.last_inbound_at ?? '—'}</dd>
                        </div>
                        <div>
                            <dt className="inline">{t('آخر رسالة حُفظت في المحادثات')}: </dt>
                            <dd className="inline" dir="ltr" data-testid="link-health-saved">{health.last_inbound_saved_at ?? '—'}</dd>
                        </div>
                        {health.inbound_problem && (
                            <div className="basis-full" data-testid="link-health-refusal">
                                <dt className="inline">{t('لم تُحفظ آخر رسالة')}: </dt>
                                <dd className="inline">{t(health.inbound_problem)}</dd>
                            </div>
                        )}
                    </dl>
                    </Facts>
                </div>
            )}

            {/*
                ورسالةُ ميتا تُعرض كما قالتها.

                «الرقم غير مؤهّل» و«الحساب موقوف» جملٌ تقولها ميتا للتاجر في
                لوحتها، وإخفاؤها يترك من يقرأ «حدث خطأ» بلا طريق. ولا شيء
                منها سرٌّ: لا رمزَ فيها ولا مفتاح.
            */}
            {link.error_message && (
                <p data-testid="meta-error" dir="auto" className="mt-2 text-[12px] leading-relaxed text-[#9ca3af]">
                    {t('ميتا تقول')}: {link.error_message}
                </p>
            )}

            {/* ٢ · ما رُبط — يُقرأ بعد النجاح: الرقم واسمه وحساب الأعمال */}
            {/*
                ١ج · تفعيلُ رقمٍ جديد — ميتا تطلبه بعد التسجيل المدمج لرقمٍ لم يُسجَّل
                في Cloud API. ورقمٌ مسجَّلٌ أصلًا لا يصل هذه الحال (`WhatsAppOnboarding`).
            */}
            {state === 'needs_registration' && mayManage && (
                <form
                    className="mt-3 flex flex-wrap items-end gap-2"
                    data-testid="register-number"
                    onSubmit={(e) => {
                        e.preventDefault();
                        registration.post(route('admin.integrations.whatsapp.register'), {
                            preserveScroll: true,
                            onFinish: () => registration.reset('pin'),
                        });
                    }}
                >
                    <label className="flex flex-col gap-1 text-[12px] text-[#6b7280]">
                        {t('رمز التحقّق بخطوتين')}
                        <Input
                            dir="ltr"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            value={registration.data.pin}
                            onChange={(e) => registration.setData('pin', e.target.value.replace(/\D/g, ''))}
                            className="w-32 tabular-nums"
                            data-testid="register-pin"
                        />
                    </label>
                    <Button type="submit" loading={registration.processing} disabled={registration.data.pin.length !== 6} data-testid="register-submit">
                        <KeyRound />
                        {t('تفعيل الرقم')}
                    </Button>
                    <p className="basis-full text-[12px] leading-relaxed text-[#6b7280]">
                        {t('إن كان لرقمك رمزٌ مضبوط فاكتبه هو، وإلّا صار ما تكتبه رمزَه. لا يُحفظ عندنا.')}
                    </p>
                    {registration.errors.pin && (
                        <p className="basis-full text-[12px] text-[#b91c1c]" data-testid="register-error">
                            {registration.errors.pin}
                        </p>
                    )}
                </form>
            )}

            {(connected || state === 'connecting' || state === 'billing_unproven' || state === 'needs_registration' || state === 'reauthorization_required') && (
                <dl className="mt-4 space-y-2 rounded-[12px] bg-[#fafafa] p-4 text-[13px]" data-testid="link-facts">
                    {link.display_phone_number && (
                        <div className="flex flex-wrap justify-between gap-3">
                            <dt className="text-[#6b7280]">{t('الرقم')}</dt>
                            <dd dir="ltr" className="font-medium text-[#111]">{link.display_phone_number}</dd>
                        </div>
                    )}
                    {link.waba_id && ! plain && (
                        <div className="flex flex-wrap justify-between gap-3">
                            <dt className="text-[#6b7280]">{t('حساب واتساب للأعمال (WABA ID)')}</dt>
                            <dd dir="ltr" className="font-medium tabular-nums text-[#111]">{link.waba_id}</dd>
                        </div>
                    )}
                    {link.coexistence && (
                        <div className="flex flex-wrap justify-between gap-3">
                            <dt className="text-[#6b7280]">{t('تطبيق واتساب للأعمال')}</dt>
                            <dd className="font-medium text-[#047857]">{t('يعمل مع النظام على الرقم نفسه')}</dd>
                        </div>
                    )}
                    {link.expires_at && (
                        <div className="flex flex-wrap justify-between gap-3">
                            <dt className="text-[#6b7280]">{t('ينتهي التفويض')}</dt>
                            <dd dir="ltr" className="font-medium text-[#111]">{link.expires_at}</dd>
                        </div>
                    )}
                    {link.last_webhook_at && ! plain && (
                        <div className="flex flex-wrap justify-between gap-3">
                            <dt className="text-[#6b7280]">{t('آخر إشعار من ميتا')}</dt>
                            <dd dir="ltr" className="font-medium text-[#111]">{link.last_webhook_at}</dd>
                        </div>
                    )}
                </dl>
            )}

            {/*
                ٢ب · مزامنةُ تطبيق واتساب للأعمال — ما وصل من جهات التاجر ومحادثاته السابقة، وما
                يُطلب منه (أن يبقى التطبيقُ مفتوحًا)، أو لماذا انفصل الرقم.
            */}
            {link.sync && (state !== 'disconnected' || link.sync.unlinked) && <CoexistenceSyncBox sync={link.sync} />}

            {/*
                ٣ · إعدادُ الخادم ناقص — يُقال ولا يُترك الزرُّ يفتح نافذةً تفشل.

                ومن يقرأ هذا ليس التاجرَ وحده: هو خبرٌ لمن يُدير الخادم.
            */}
            {/* ٢ · الربطُ بتطبيق التاجر — دليلُه ونموذجُه وعنوانُ إشعاراته */}
            {own && ownApp && <OwnAppLink ownApp={ownApp} mayManage={mayManage} />}

            {! own && ! config.configured && (
                <p className="mt-4 rounded-[10px] bg-[#f5f3ff] px-3 py-2 text-[12px] leading-relaxed text-[#5b21b6]">
                    {t('الربط بضغطة غير مهيّأ على الخادم بعد — استعمل الطريقة اليدوية أدناه، أو راجع أبعاد.')}
                </p>
            )}

            {/* ٤ · كيف يربط رقمه — بطاقتان يختار منهما، ثمّ ما ستطلبه Meta (`LinkKinds`) */}
            {! own && ! fixedKind && mayManage && config.configured && <LinkKinds config={config} kind={kind} onKind={setKind} keepApi={keepApi} />}
            {/* ‏‏و«واتساب بزنس» بنوعه الواحد يقول قبل الربط ما ستطلبه Meta — وكانت خطواتُه لا تظهر */}

            {/* والرقمُ على واتساب العادي لا يُربط: يُقال قبل النافذة، ويبقى ظاهرًا إن لم يكتمل الربط */}
            {! own && mayManage && config.configured && ! offer && kind === 'coexistence' && (refused || (state === 'disconnected' && ! plain)) && (
                <BusinessAccountNotice channel="whatsapp" problem={refused ?? 'before'} className="mt-4" />
            )}

            <PageActions className={offer ? 'mt-1' : 'mt-5'}>
                {! own && mayManage && config.configured && (
                    <EmbeddedSignup
                        config={config}
                        kind={kind}
                        onCode={submit}
                        onCancel={() => {
                            setRefused('maybe');
                            toast.message(t('أُلغي الربط قبل أن يكتمل.'));
                        }}
                        preload
                        onError={(m, code) => {
                            const known = problemOf(code);
                            setRefused(known);
                            if (known) return;
                            toast.error(t(m === 'popup_blocked' ? 'لم تنفتح نافذة ميتا — منعها المتصفّح. اسمح بالنوافذ المنبثقة لهذا الموقع (Safari: الإعدادات ← المواقع ← النوافذ المنبثقة) ثم اضغط مرّة أخرى.' : 'تعذّر فتح نافذة ميتا — أعد المحاولة.'));
                        }}
                    >
                        {({ open, busy }) => offer ? (
                            <>
                                <Button type="button" onClick={() => { setMethod(null); setRefused(null); setChoosing(true); }} data-testid="open-link">
                                    <PlugZap />
                                    {t('ربط واتساب')}
                                </Button>
                                <LinkDialog open={choosing} onOpenChange={setChoosing} method={method} onMethod={(m) => { setRefused(null); setMethod(m); }}
                                    withApp={withApp} refused={refused} error={failed} onLink={open} busy={busy || sending} />
                            </>
                        ) : (
                            <Button type="button" variant={plain && connected ? 'outline' : 'primary'} onClick={open} loading={busy || sending} data-testid="connect-whatsapp">
                                {state === 'disconnected' ? <PlugZap /> : <RefreshCw />}
                                {t(state !== 'disconnected' ? 'إعادة تفويض واتساب' : kind === 'coexistence' ? 'ربط واتساب مع التطبيق' : 'ربط واتساب API')}
                            </Button>
                        )}
                    </EmbeddedSignup>
                )}

                {connected || state === 'reauthorization_required' ? (
                    <Button
                        type="button"
                        variant="outline"
                        loading={checking}
                        onClick={() =>
                            router.post(route('admin.integrations.whatsapp.test'), disconnectKind ? { kind: disconnectKind } : {}, {
                                preserveScroll: true,
                                onStart: () => setChecking(true),
                                onFinish: () => setChecking(false),
                            })
                        }
                        data-testid="test-whatsapp"
                    >
                        <MessageSquare />
                        {t('فحص الربط')}
                    </Button>
                ) : null}

                {/*
                    والفصلُ محلّيّ — ولا يُحذف رقمٌ عند ميتا ولا يُفكّ تسجيلُه.

                    من فصل عندنا يبقى رقمُه في حسابه وفي تطبيقه كما هو، ويعود
                    بضغطةٍ متى شاء. وحذفُ الرقم عند ميتا فعلٌ لا رجعةَ فيه، ولا
                    يقع من زرٍّ في لوحتنا.
                */}
                {mayManage && state !== 'disconnected' && (
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={async () => {
                            const yes = await ask({
                                title: 'فصل التكامل',
                                message: 'فصل التكامل من أبعاد فقط — يبقى رقمك في حسابك على ميتا وفي تطبيق واتساب للأعمال. متابعة؟',
                                danger: true,
                                action: 'فصل التكامل',
                            });

                            if (yes) router.delete(route('admin.integrations.whatsapp.disconnect'), disconnectKind ? { data: { kind: disconnectKind }, preserveScroll: true } : { preserveScroll: true });
                        }}
                        data-testid="disconnect-whatsapp"
                    >
                        <Unplug />
                        {t('فصل التكامل')}
                    </Button>
                )}
            </PageActions>

            {offer && <p className="mt-3 text-[12px] leading-relaxed text-[#6b7280]" data-testid="link-short">{t('أول 1,000 رد مجاني كل شهر. ورسوم Meta على حسابك أنت، لا على أبعاد.')}</p>}

            {dialog}
        </SettingsSection>
    );
}
