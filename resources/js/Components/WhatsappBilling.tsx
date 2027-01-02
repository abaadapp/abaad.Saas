import { router } from '@inertiajs/react';
import { CreditCard, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import CopyButton from '@/Components/CopyButton';
import StatusPill, { type SetupState } from '@/Components/StatusPill';
import { Button } from '@/Components/ui/button';
import { useBillingWatch } from '@/hooks/useBillingWatch';
import { useTranslate } from '@/lib/i18n';

/** إحدى خمس حالاتٍ لجهة رسوم واتساب — انظر `App\Support\WhatsAppBillingLock` */
export type BillingState = 'unverified' | 'pending' | 'proven' | 'problem' | 'recheck';

/** بترتيب ما يحتاج النظر أوّلًا */
export const BILLING_STATES: BillingState[] = ['problem', 'recheck', 'unverified', 'pending', 'proven'];

export const BILLING_PILL: Record<BillingState, SetupState> = {
    unverified: 'action',
    pending: 'progress',
    proven: 'ready',
    problem: 'error',
    recheck: 'action',
};

/** ما يراه التاجرُ عن جهة رسومه — بلا رمزٍ ولا وقائعَ داخليّة (`WhatsAppBillingLock::merchantView`) */
export interface MerchantBilling {
    state: BillingState;
    label: string;
    account: string | null;
    owner: string | null;
    text: string | null;
    who: 'merchant' | 'abaad' | 'meta' | null;
    trial: boolean;
    /** فُتح للتاجر أن يُكمل وحده: لا يرسل صورةً ولا ينتظر مراجعة (`WhatsAppBillingSelf`) */
    self?: boolean;
    /** البداية المجانيّة: يردّ بلا بطاقة حتى حدّ الشهر (`WhatsAppBillingFree`) */
    free?: { used: number; limit: number; stop_at: number } | null;
    /** شغّله التاجرُ بتأكيده: لا يُقال إنّ جهة رسومه ثبتت */
    self_confirmed?: boolean;
    /** قالت Meta إنّ البطاقة على حسابه، ولم يُسأل عنها */
    card_seen?: boolean;
    /** ينتظر بطاقتَه: يُسأل عنها عند Meta وحدها، بلا زرّ (`useBillingWatch`) */
    watch?: boolean;
    may_request: boolean;
    may_retry: boolean;
    requested_at: string | null;
    proven_at: string | null;
    /** لمحلٍّ برقمين: حالُ فوترة كلٍّ منهما على حدة (`WhatsAppBillingLock::merchantView`) */
    lines?: (Omit<MerchantBilling, 'lines'> & { kind: 'api' | 'business_app' })[];
}

/** البطاقةُ تُكتب عند Meta وحدها: لا خانةَ لها هنا، ولا يمرّ رقمُها بأبعاد. ولا يُضاف إلى الرابط معرّفُ الحساب: Meta لا توثّق ذلك، فيُنسخ ويُختار هناك */
const PAYMENT_PAGE = 'https://business.facebook.com/latest/billing_hub/payment_methods/';

/**
 * على من رسومُ واتساب — يدفعها التاجرُ لـMeta مباشرة، ولا تخرج رسالةٌ من رقمه قبل أن يثبت ذلك.
 *
 * ولا يُرفع ملفٌّ هنا: صورةُ صفحة الدفع قد تحمل رقم بطاقة. يُرسلها لفريق أبعاد بعد أن يخفيه.
 */
export default function WhatsappBilling({ billing, mayManage, kind }: { billing: MerchantBilling; mayManage: boolean; kind?: 'api' | 'business_app' }) {
    // ‏‏لمحلٍّ برقمين: بطاقةٌ لكلّ رقم بنوعه — وبرقمٍ واحد البطاقةُ كما كانت
    if (billing.lines && billing.lines.length > 1) {
        return (
            <div className="space-y-3" data-testid="wa-billing-lines">
                {billing.lines.map((line) => (
                    <BillingLine key={line.kind} billing={line} mayManage={mayManage} kind={line.kind} />
                ))}
            </div>
        );
    }

    return <BillingLine billing={billing} mayManage={mayManage} kind={kind} />;
}

/** كم بقي له من ردود الشهر المجانيّة، وما الذي لا تشمله: يعرف قبل أن يتوقّف */
function FreeReplies({ free, phone }: { free: NonNullable<MerchantBilling['free']>; phone: boolean }) {
    const t = useTranslate(), spent = free.used >= free.stop_at, near = free.used >= free.limit * 0.8;

    return (
        <div className={`mt-3 rounded-[12px] p-3 ${spent ? 'bg-[#fef2f2]' : near ? 'bg-[#fffbeb]' : 'bg-[#ecfdf5]'}`} data-testid="wa-free" data-state={spent ? 'spent' : near ? 'near' : 'ok'}>
            <p className="flex flex-wrap justify-between gap-2 text-[13px] font-semibold text-[#111]">
                <span>{t(spent ? 'انتهت ردودك المجانية لهذا الشهر' : 'ردودك تعمل مجانًا الآن')}</span>
                <span className="tabular-nums">{t(':used من :limit هذا الشهر', { used: free.used, limit: free.limit })}</span>
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white" role="progressbar" aria-valuemin={0} aria-valuemax={free.limit} aria-valuenow={free.used} aria-label={t('الردود المجانية')}>
                <div className={`h-full rounded-full ${spent ? 'bg-[#b91c1c]' : near ? 'bg-[#b45309]' : 'bg-[#047857]'}`} style={{ width: `${Math.min(100, (free.used / free.limit) * 100)}%` }} />
            </div>
            <ul className="mt-2 space-y-1 text-[12px] leading-relaxed text-[#374151]">
                <li>{t(spent ? 'توقفت ردودك من أبعاد حتى تضيف بطاقتك أو يبدأ الشهر الجديد.' : 'تتوقف وحدها عند :n رد وتتجدد كل شهر. أضف بطاقتك لتكمل بلا انقطاع.', { n: free.stop_at })}</li>
                <li>{t('المجاني ردّ على من راسلك خلال 24 ساعة. أما إشعارات الطلبات والفواتير والعروض فتحتاج بطاقة من أول رسالة.')}</li>
                {phone && <li>{t('ما تكتبه من تطبيق واتساب على هاتفك مجاني ولا يُحسب من العدد.')}</li>}
            </ul>
        </div>
    );
}

function BillingLine({ billing, mayManage, kind }: { billing: Omit<MerchantBilling, 'lines'>; mayManage: boolean; kind?: 'api' | 'business_app' }) {
    const t = useTranslate();
    const [busy, setBusy] = useState<'request' | 'retry' | null>(null);
    const [error, setError] = useState<string | null>(null);
    // ‏‏فُتحت صفحةُ Meta من هنا: فالزرُّ التالي «أضفتها — أكمل»
    const [went, setWent] = useState(false);
    const asking = useBillingWatch({ kind, enabled: mayManage && billing.watch === true, soon: went });
    // ‏‏ومن طلب التحقّق قبل أن يضيف بطاقته يبقى الطريقُ إليها أمامه
    const self = billing.self === true;
    const payable = billing.may_request || billing.may_retry || billing.state === 'pending' || Boolean(billing.free);

    const send = (what: 'request' | 'retry') =>
        router.post(route(`admin.integrations.whatsapp.billing.${what}`), kind ? { kind } : {}, {
            preserveScroll: true,
            onStart: () => setBusy(what),
            onFinish: () => setBusy(null),
            onSuccess: () => setError(null),
            onError: (e) => setError((e as Record<string, string>).billing ?? null),
        });

    return (
        <div className="rounded-[12px] border border-[var(--ui-border,#e8e8e8)] bg-white p-4 text-[13px]" data-testid="wa-billing" data-state={billing.state} data-kind={kind}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-[#111]">
                    {t('رسوم واتساب')}
                    {kind && <> — {kind === 'business_app' ? t('رقم تطبيق واتساب للأعمال') : t('رقم API')}</>}
                </p>
                <StatusPill state={BILLING_PILL[billing.state]} label={billing.label} />
            </div>
            <p className="mt-1 leading-relaxed text-[#6b7280]">
                {t('تدفع رسوم رسائلك لـMeta مباشرة من وسيلة الدفع في حسابك. أبعاد لا تدفعها عنك ولا تخصمها من رصيد رسائلك لديها.')}
            </p>

            {billing.free && <FreeReplies free={billing.free} phone={kind === 'business_app'} />}

            {billing.text && ! billing.free && (
                <p
                    className={billing.state === 'problem' || billing.state === 'recheck'
                        ? 'mt-2 rounded-[10px] bg-[#fef2f2] px-3 py-2 text-[12px] leading-relaxed text-[#b91c1c]'
                        : 'mt-2 rounded-[10px] bg-[#fffbeb] px-3 py-2 text-[12px] leading-relaxed text-[#92400e]'}
                    data-testid="wa-billing-text"
                >
                    {self && billing.state !== 'problem' ? t('أضف بطاقتك عند Meta — يعمل رقمك وحده بعد أن تؤكدها.') : billing.text}
                    <span className="block">{t('لا تخرج رسالة من رقمك حتى يكتمل ذلك — ولا تخرج من رقم آخر بدلًا منه.')}</span>
                </p>
            )}

            {billing.trial && (
                <p className="mt-2 text-[12px] text-[#1d4ed8]" data-testid="wa-billing-trial">
                    {t('متجرك في تجربة الفوترة — يخرج منه عدد محدود من الرسائل برسوم حقيقية على حسابك.')}
                </p>
            )}

            {payable && (
                <div className="mt-3 space-y-2 rounded-[12px] bg-[#fafafa] p-3" data-testid="wa-billing-steps">
                    <ol className="list-inside list-decimal space-y-1 text-[12px] leading-relaxed text-[#374151]">
                        <li>{t('اضغط الزر، واختر حسابك هذا في صفحة Meta، ثم أضف بطاقتك.')}</li>
                        <li>{t(self ? 'عد إلى هنا — نتحقق من بطاقتك عند Meta تلقائيًا ويعمل رقمك.' : billing.may_retry ? 'عد إلى هنا واضغط «أعد المحاولة».' : billing.may_request ? 'عد إلى هنا واضغط «أضفت بطاقتي — أكمل».' : 'عد إلى هنا — طلبك وصل، ولا تحتاج إلى إعادته.')}</li>
                        {! billing.may_retry && ! self && <li>{t('أرسل لفريق أبعاد صورة صفحة الدفع تُظهر معرّف الحساب ووسيلة الدفع، وأخفِ رقم البطاقة.')}</li>}
                    </ol>
                    {billing.account && (
                        <p className="flex flex-wrap items-center gap-2 text-[12px] text-[#374151]">
                            {t('معرّف حسابك عند Meta')}: <bdi dir="ltr" className="font-semibold">{billing.account}</bdi>
                            <CopyButton text={billing.account} name="انسخ معرّف الحساب" size="icon-sm" />
                        </p>
                    )}
                    <Button asChild variant={went ? 'outline' : undefined} className="w-full sm:w-auto">
                        <a href={PAYMENT_PAGE} target="_blank" rel="noreferrer" onClick={() => setWent(true)} data-testid="wa-billing-pay"><CreditCard />{t('أضف بطاقتك في Meta')}</a>
                    </Button>
                    <p className="text-[12px] leading-relaxed text-[#374151]" data-testid="wa-billing-login">{t('قد تطلب Meta الدخول أولًا: ادخل بالحساب الذي ربطت به الرقم، ولا تنشئ حسابًا جديدًا — الحساب الجديد لا يرى رقمك.')}</p>
                    <p className="text-[12px] text-[#6b7280]">{t('تكتب بطاقتك في صفحة Meta نفسها. أبعاد لا يراها ولا يحفظها.')}</p>
                </div>
            )}

            {billing.watch && mayManage && (
                <p className="mt-3 flex items-center gap-2 text-[12px] leading-relaxed text-[#374151]" role="status" data-testid="wa-billing-watch">
                    <RefreshCw className={`size-3.5 shrink-0 ${asking ? 'animate-spin motion-reduce:animate-none' : ''}`} />
                    {t(went ? 'ننتظر تأكيد بطاقتك من Meta. قد يتأخر ظهورها دقائق، ويمكنك إغلاق الصفحة.' : 'نتحقق من بطاقتك تلقائيًا. إن أضفتها ولم يتغير شيء بعد دقائق فاضغط الزر.')}
                </p>
            )}

            {billing.state === 'pending' && ! self && billing.requested_at && (
                <p className="mt-2 text-[12px] text-[#6b7280]" data-testid="wa-billing-requested">
                    {t('طلبت التحقق في')} <span dir="ltr">{billing.requested_at}</span>
                </p>
            )}

            {billing.state === 'proven' && (
                <p className="mt-2 text-[12px] text-[#047857]" data-testid="wa-billing-proven">
                    {billing.card_seen ? t('بطاقتك مضافة عند Meta') : billing.self_confirmed ? t('أكّدت أن بطاقتك مضافة عند Meta') : billing.owner ? t('تُحتسب على: :owner', { owner: billing.owner }) : t('تُحتسب على حسابك')}
                    {billing.proven_at && <> · <span dir="ltr">{billing.proven_at}</span></>}
                </p>
            )}

            {mayManage && billing.may_request && (
                <Button type="button" variant={went && ! billing.watch ? undefined : 'outline'} className="mt-3 w-full sm:w-auto" loading={busy === 'request'} onClick={() => send('request')} data-testid="wa-billing-request">
                    {t(self ? 'أضفت بطاقتي — تحقق الآن' : went ? 'أضفت بطاقتي — أكمل' : 'اطلب التحقق')}
                </Button>
            )}
            {mayManage && billing.may_retry && (
                <Button type="button" variant={went ? undefined : 'outline'} className="mt-3 w-full sm:w-auto" loading={busy === 'retry'} onClick={() => send('retry')} data-testid="wa-billing-retry">
                    {t('أصلحت وسيلة الدفع — أعد المحاولة')}
                </Button>
            )}
            {error && <p className="mt-2 text-[12px] text-[#b91c1c]" data-testid="wa-billing-error">{error}</p>}
        </div>
    );
}
