import { Link, usePage } from '@inertiajs/react';
import { ArrowLeft, ChevronLeft, CreditCard, Info, Link2, Plus, ShieldCheck, Smartphone, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { ToolMark } from '@/Components/BrandMarks';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { useTranslate } from '@/lib/i18n';
import BusinessAccountNotice, { type BusinessProblem } from '@/Pages/Admin/Integrations/partials/BusinessAccountNotice';
import type { OnboardingKind } from '@/Pages/Admin/Integrations/partials/EmbeddedSignup';
import { LinkSteps } from '@/Pages/Admin/Integrations/partials/LinkKinds';

/**
 * ربطُ واتساب في نافذةٍ واحدة: تختار الطريقة، ثمّ ترى ما ستطلبه Meta وتربط، ثمّ «تم الربط» وما بعده.
 * (طلبُ المالك 2027-01-01: كطريقة راقي، بهويّة أبعاد وكلامه.)
 */
export type LinkMethod = 'app' | 'number' | 'existing';

interface Way { key: LinkMethod; kind: OnboardingKind; icon: LucideIcon; title: string; line: string; note: string; button: string; steps?: string[] }

export const WAYS: Way[] = [
    {
        key: 'app', kind: 'coexistence', icon: Smartphone, title: 'استمر في استخدام تطبيق واتساب للأعمال', button: 'الربط مع التطبيق',
        line: 'لمن يرد على عملائه من الهاتف اليوم. يبقى هاتفك يعمل كما هو، ويرى أبعاد المحادثات نفسها.',
        note: 'الرقم الذي على واتساب العادي لا يُربط. سجّله في تطبيق واتساب للأعمال أولًا.',
    },
    {
        key: 'number', kind: 'cloud_api', icon: Plus, title: 'استخدم رقمًا مخصصًا لأبعاد فقط', button: 'ربط الرقم',
        line: 'لرقم جديد، أو رقم حذفته من واتساب. تتحقق منه Meta برمز يصلك برسالة أو مكالمة.',
        note: 'لا يبقى هذا الرقم في تطبيق واتساب ولا واتساب للأعمال. ترد منه من أبعاد.',
    },
    {
        key: 'existing', kind: 'cloud_api', icon: Link2, title: 'رقمي مُعدّ مسبقًا عند Meta', button: 'ربط الرقم',
        line: 'لرقم موجود في حسابك على منصة واتساب للأعمال.',
        note: 'يعمل هذا الرقم من أبعاد، وليس في تطبيق واتساب.',
        steps: [
            'سجّل الدخول بفيسبوك واختر حساب نشاطك.',
            'اختر حساب واتساب للأعمال والرقم الموجود فيه.',
            'ارجع إلى هنا. وإن طلبنا رمز التحقّق بخطوتين فاكتبه لتفعيل الرقم.',
        ],
    },
];

/** رأسُ النافذة في خطواتها كلِّها */
export function LinkHead({ tool, name, title, line }: { tool: string; name: string; title: string; line?: ReactNode }) {
    return (
        <DialogHeader className="flex-row items-start gap-3 pe-12">
            <ToolMark tool={tool} name={name} tint="#111111" size={40} className="shrink-0" />
            <div className="min-w-0 space-y-1 text-start">
                <DialogTitle className="leading-snug">{title}</DialogTitle>
                {line && <DialogDescription className="leading-relaxed">{line}</DialogDescription>}
            </div>
        </DialogHeader>
    );
}

export function HelpLine() {
    const t = useTranslate();

    return (
        <Link href={route('admin.help.index')} className="block px-5 text-[13px] font-semibold text-[#111] hover:underline" data-testid="link-help">
            {t('واجهتك مشكلة؟ راسل دعم أبعاد ونربطه معك.')}
        </Link>
    );
}

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    method: LinkMethod | null;
    onMethod: (method: LinkMethod | null) => void;
    /** أمفتوحٌ الربطُ مع تطبيق الهاتف؟ */
    withApp: boolean;
    refused: BusinessProblem | null;
    error?: string | null;
    onLink: () => void;
    busy: boolean;
}

export default function LinkDialog({ open, onOpenChange, method, onMethod, withApp, refused, error, onLink, busy }: Props) {
    const t = useTranslate();
    const ways = WAYS.filter((w) => w.kind === 'cloud_api' || withApp);
    const way = ways.find((w) => w.key === method);
    const note = (text: string) => <span className="mt-1.5 flex items-start gap-1.5 text-[12px] leading-relaxed text-[#6b7280]"><Info className="mt-0.5 size-3.5 shrink-0" />{t(text)}</span>;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-[calc(100vw-1.5rem)] sm:max-w-xl" data-testid="link-dialog" data-step={way ? 'meta' : 'choose'}>
                {! way ? (
                    <>
                        <LinkHead tool="whatsapp" name="WhatsApp" title={t('كيف تريد استخدام واتساب مع أبعاد؟')} line={t('اختر طريقة واحدة. يمكنك تغييرها قبل تسجيل الدخول.')} />
                        <div className="mx-5 mb-4 divide-y divide-[#f0f0f0] overflow-hidden rounded-[14px] border border-[var(--ui-border,#e8e8e8)]">
                            {ways.map((w) => (
                                <button key={w.key} type="button" onClick={() => onMethod(w.key)} data-testid={`link-method-${w.key}`} className="flex w-full items-start gap-3 p-4 text-start hover:bg-[#fafafa]">
                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#f4f4f5] text-[#111]"><w.icon className="size-4" /></span>
                                    <span className="min-w-0 flex-1">
                                        <span className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-[#111]">
                                            {t(w.title)}
                                            {w.key === 'app' && <span className="rounded-full border border-[var(--ui-border,#e8e8e8)] px-2 py-0.5 text-[11px] font-medium">{t('موصى به')}</span>}
                                        </span>
                                        <span className="mt-1 block text-[13px] leading-relaxed text-[#374151]">{t(w.line)}</span>
                                        {note(w.note)}
                                    </span>
                                    <ChevronLeft className="mt-2 size-4 shrink-0 text-[#6b7280] ltr:rotate-180" />
                                </button>
                            ))}
                        </div>
                        <HelpLine />
                        <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t('إلغاء')}</Button></DialogFooter>
                    </>
                ) : (
                    <>
                        <LinkHead tool="whatsapp" name="WhatsApp" title={t('ربط واتساب')} line={t(way.line)} />
                        <div className="mx-5 mb-4 space-y-3">
                            <div className="flex items-start gap-3 rounded-[14px] border border-[var(--ui-border,#e8e8e8)] p-4" data-testid="link-chosen">
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#f4f4f5] text-[#111]"><way.icon className="size-4" /></span>
                                <span className="min-w-0 flex-1">
                                    <span className="block text-[12px] text-[#6b7280]">{t('طريقتك')}</span>
                                    <span className="block text-[14px] font-semibold text-[#111]">{t(way.title)}</span>
                                    {! refused && note(way.note)}
                                </span>
                                <button type="button" onClick={() => onMethod(null)} disabled={busy} className="shrink-0 text-[13px] font-semibold text-[#111] underline underline-offset-4" data-testid="link-change">{t('تغيير')}</button>
                            </div>
                            {refused && <BusinessAccountNotice channel="whatsapp" problem={refused} />}
                            {error && <p role="alert" className="rounded-[10px] bg-[#fef2f2] px-3 py-2 text-[13px] text-[#b91c1c]" data-testid="link-error">{error}</p>}
                            <LinkSteps kind={way.kind} steps={way.steps} />
                            <p className="flex items-start gap-1.5 text-[12px] leading-relaxed text-[#6b7280]"><ShieldCheck className="mt-0.5 size-3.5 shrink-0" />{t('تسجّل الدخول في صفحة Meta نفسها، ولا يرى أبعاد كلمة المرور.')}</p>
                        </div>
                        <HelpLine />
                        <DialogFooter className="sticky bottom-0 border-t border-[#f0f0f0] bg-white pt-4">
                            <Button type="button" onClick={onLink} loading={busy} data-testid="connect-whatsapp"><way.icon />{t(way.button)}</Button>
                            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{t('إلغاء')}</Button>
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}

/*
 * ربطٌ أُرسل إلى الخادم ولم يُعرف بعدُ كيف انتهى. في ذاكرة الصفحة وحدها: النجاحُ ما قاله الخادم (`state`) لا ما قالته Meta،
 * ويبقى حين تنتقل الشاشةُ إلى صفحة الرقم الذي رُبط.
 */
let sentKind: OnboardingKind | null = null;
export const linkSent = (kind: OnboardingKind | null) => { sentKind = kind; };
const LINKED = ['connected', 'billing_unproven'];

/** «تم ربط واتساب» — تُفتح مرّةً واحدة بعد ربطٍ نجح، لا كلّما فُتحت الصفحة */
export function LinkedDialog({ kind, state, number, flows = false, automations = false, campaigns = false, paid = false }: {
    kind: OnboardingKind; state: string; number: string | null; flows?: boolean; automations?: boolean; campaigns?: boolean;
    /** ثبتت وسيلةُ دفعه: لا تُطلب ثانية */
    paid?: boolean;
}) {
    const t = useTranslate();
    const [open, setOpen] = useState(false);
    useEffect(() => {
        if (sentKind !== kind || ! LINKED.includes(state)) return;
        linkSent(null);
        setOpen(true);
    }, [kind, state]);

    const app = kind === 'coexistence' ? 'business' : 'api';
    const steps = [
        ...(flows ? [{ key: 'flows', href: route('admin.integrations.whatsapp.flows', { app }), title: 'شغّل رسائل متجرك', line: 'استلمنا طلبك، طلبك جاهز، الفاتورة، التذكير: كلٌّ بضغطة.' }]
            : automations ? [{ key: 'automations', href: route('admin.integrations.whatsapp.automations'), title: 'جهّز ردودك التلقائية', line: 'ابدأ من قالب: السعر، ساعات العمل، حالة الطلب.' }] : []),
        ...(campaigns ? [{ key: 'templates', href: route('admin.marketing.whatsapp.campaigns', { tab: 'templates', app }), title: 'أرسل قوالب عروضك للمراجعة', line: 'تستعملها في حملاتك بعد موافقة واتساب عليها.' }] : []),
    ];
    const number_ = (n: number) => <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] border border-[var(--ui-border,#e8e8e8)] bg-white text-[12px] font-semibold tabular-nums">{n}</span>;
    const words = (title: string, line: string) => <span className="min-w-0 flex-1"><span className="block text-[14px] font-semibold text-[#111]">{t(title)}</span><span className="mt-0.5 block text-[12px] leading-relaxed text-[#6b7280]">{t(line)}</span></span>;
    const row = 'flex w-full items-start gap-3 rounded-[10px] p-2 text-start hover:bg-[#f4f4f5]';

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="max-w-[calc(100vw-1.5rem)] sm:max-w-xl" data-testid="linked-dialog">
                <LinkHead tool="whatsapp" name="WhatsApp" title={t('تم ربط واتساب')} line={number && <bdi dir="ltr">{number}</bdi>} />
                <div className="mx-5 mb-4 space-y-4">
                    <p className="text-[13px] leading-relaxed text-[#374151]">{t(kind === 'coexistence'
                        ? 'رقمك مربوط بأبعاد ويبقى على تطبيق واتساب للأعمال. تظهر الردود التي ترسلها من الهاتف في صفحة المحادثات.'
                        : 'رقمك مربوط بأبعاد. ترد على عملائك من صفحة المحادثات.')}</p>
                    {(steps.length > 0 || ! paid) && (
                        <div className="rounded-[14px] border border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] p-3">
                            <p className="px-2 text-[14px] font-semibold text-[#111]">{t('الخطوات التالية')}</p>
                            <p className="mb-2 px-2 text-[12px] text-[#6b7280]">{t('ليبدأ هذا الرقم بالعمل.')}</p>
                            {steps.map((s, i) => <Link key={s.key} href={s.href} className={row} data-testid={`linked-${s.key}`}>{number_(i + 1)}{words(s.title, s.line)}<ArrowLeft className="mt-1.5 size-4 shrink-0 text-[#6b7280] ltr:rotate-180" /></Link>)}
                            {! paid && <button type="button" onClick={() => setOpen(false)} className={row} data-testid="linked-card">{number_(steps.length + 1)}{words('أضف وسيلة دفع في Meta', 'بدونها تتوقف الردود من أبعاد بعد أن تنتهي المجانية لهذا الشهر، ولا تخرج الحملات.')}<CreditCard className="mt-1.5 size-4 shrink-0 text-[#6b7280]" /></button>}
                        </div>
                    )}
                </div>
                <DialogFooter><Button type="button" onClick={() => setOpen(false)} data-testid="linked-done">{t('تم')}</Button></DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

/** جاء من «ربط» في قائمة التكاملات: تُفتح النافذةُ مع الصفحة */
export const wantsLink = (url?: string): boolean => /[?&]link=1(&|#|$)/.test(url ?? '');
/** أوّلُ ما ردّه الخادم عن الربط */
export const useLinkError = (): string | null => Object.values((usePage().props.errors ?? {}) as Record<string, string>)[0] ?? null;
