import { openedFromApp, whatsappAppName, whatsappSettingsRoute, WhatsappTabs } from '@/Components/ChannelTabs';
import { router, useForm, usePage } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, BellOff, Megaphone, MessageSquareText, Pause, Play, Plus, RefreshCw, Send, Trash2, Users, Workflow, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Bubble, BuilderShell, Initial, NumberedSteps, Panel, PreviewFrame, SentencePicker } from '@/Components/ChannelKit';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import BackLink from '@/Components/BackLink';
import Field, { Select } from '@/Components/Field';
import Toggle from '@/Components/Toggle';
import { SettingsPage } from '@/Components/Settings';
import { useConfirm } from '@/Components/ConfirmDialog';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Input, Textarea } from '@/Components/ui/input';
import { csrfHeaders } from '@/lib/csrf';
import { useTranslate } from '@/lib/i18n';
import { toAsciiDigits } from '@/lib/numerals';
import { More } from '@/Pages/Admin/Integrations/partials/AutomationWizard';
import type { PageProps } from '@/types';

type Lang = 'ar' | 'en';

export interface CampaignTemplate {
    id: number;
    title: string;
    language: Lang;
    body: string;
    preview: string;
    footer: string | null;
    button: { title: string; url: string } | null;
    opt_out: string;
    status: string;
    label: string;
    why: string | null;
    usable: boolean;
    checked_at: string | null;
}

export interface CampaignCounts {
    pending: number;
    out: number;
    delivered: number;
    read: number;
    failed: number;
    skipped: number;
}

export interface CampaignRow {
    id: number;
    name: string;
    status: 'scheduled' | 'sending' | 'paused' | 'done' | 'cancelled';
    why: string | null;
    total: number;
    counts: CampaignCounts;
    body: string;
    failures: { why: string; n: number }[];
    scheduled_at: string | null;
    started_at: string | null;
    finished_at: string | null;
}

/** ما يعرضه الخادم — `WhatsAppCampaigns::view` */
export interface CampaignsView {
    may_manage: boolean;
    obstacle: string | null;
    number: string | null;
    /** جودةُ الرقم عند Meta — `null` إن لم تُقرأ (`WhatsAppCampaigns::view`) */
    quality?: 'GREEN' | 'YELLOW' | 'RED' | null;
    /** نوعُ الرقم الذي تخرج منه الحملة — لمحلٍّ برقمين (`WhatsAppCampaigns::view`) */
    number_kind?: 'api' | 'business_app' | null;
    store: string;
    store_link: string | null;
    templates: CampaignTemplate[];
    campaigns: CampaignRow[];
    optouts: { total: number; by: Record<string, number> };
    branches: { id: number; name: string }[];
    limits: {
        body: number; title: number; button: number; templates: number; days: number[]; quiet: number[]; recipients: number;
        per_hour: number; quiet_from: number; quiet_to: number; schedule_days: number;
    };
    footers: Record<Lang, string>;
    opt_out_titles: Record<Lang, string>;
}

interface Audience {
    segment: 'all' | 'recent' | 'away' | 'never';
    days: number;
    min_spent: string;
    branch_id: number | null;
    language: Lang | '';
    quiet_days: number;
    /** ‏‏كم شخصًا على الأكثر — `null` لا حدّ، والنصُّ ما كتبه التاجر */
    limit: string | null;
    skip_sent: boolean;
}

interface CampaignDraft {
    name: string;
    template_id: number | null;
    audience: Audience;
    confirm_count: string;
    consent: boolean;
    scheduled_at: string;
}

interface AudienceCount {
    count: number;
    /** ‏‏كم يطابقون الاختيار قبل الحدّ */
    matched?: number;
    /** ‏‏آخرُ حملةٍ بهذا القالب حين حُسب العدد — يعود مع الإرسال، فلا تخرج دفعةٌ ثانيةٌ بضغطةٍ مكررة */
    last_campaign?: number;
    /** ‏‏حملةٌ عادت من نسخةٍ احتياطية بلا قائمة من استلمها */
    forgotten?: boolean;
    skipped: { no_phone: number; opted_out: number; recent: number; duplicate: number; sent?: number };
}

const STATUS: Record<CampaignRow['status'], { label: string; variant: 'success' | 'neutral' | 'warning' }> = {
    scheduled: { label: 'مجدولة', variant: 'neutral' },
    sending: { label: 'تُرسل الآن', variant: 'success' },
    paused: { label: 'موقوفة', variant: 'warning' },
    done: { label: 'انتهت', variant: 'neutral' },
    cancelled: { label: 'ملغاة', variant: 'neutral' },
};

const SEGMENT: { value: Audience['segment']; label: string; hint: string }[] = [
    { value: 'recent', label: 'من اشترى قريبًا', hint: 'اشتروا في المدة التي تحددها.' },
    { value: 'away', label: 'من غاب عنك', hint: 'اشتروا من قبل، ولم يشتروا في المدة التي تحددها.' },
    { value: 'never', label: 'من لم يشترِ بعد', hint: 'في قائمة عملائك بلا فاتورة.' },
    { value: 'all', label: 'كل من لديه رقم', hint: 'كل عملائك — عدا من طلب الإيقاف.' },
];

export const FEES_URL = 'https://developers.facebook.com/docs/whatsapp/pricing';

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '');

/** ‏‏الرسالةُ كما تصل — نصُّها وسطرُها الأخير وزرُّ الإيقاف الذي لا يُحذف */
export function OfferPreview({ store, body, footer, optOut, button }: { store: string; body: string; footer: string; optOut: string; button: string | null }) {
    const t = useTranslate();

    return (
        <PreviewFrame testId="offer-preview" label="معاينة الرسالة" title={<span className="flex items-center gap-2"><Initial name={store} />{store}</span>} note="معاينة تقريبية لما يراه زبونك في واتساب.">
            <div className="space-y-1.5 p-4">
                <Bubble from="store">
                    <span className="block" data-testid="offer-body">{body || t('اكتب نص الرسالة لترى كيف تصل.')}</span>
                    {footer && <span className="mt-1.5 block text-[11px] text-[#6b7280]">{footer}</span>}
                </Bubble>
                {[optOut, button].filter(Boolean).map((b) => (
                    <div key={b} className="ms-auto w-fit min-w-40 max-w-[88%] rounded-[10px] border border-[var(--ui-border,#e8e8e8)] bg-white px-3 py-1.5 text-center text-[13px] font-medium text-[#111]" data-testid="offer-button">{b}</div>
                ))}
            </div>
        </PreviewFrame>
    );
}

const two = (n: number) => String(n).padStart(2, '0');
const dayKey = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

/** ‏‏الأوقاتُ التي تخرج فيها رسالةٌ ذلك اليوم — نصفَ ساعةٍ نصفَ ساعة، وما مضى من اليوم لا يُعرض */
export function sendTimes(day: string, limits: Pick<CampaignsView['limits'], 'quiet_from' | 'quiet_to'>, now = new Date()): string[] {
    const out: string[] = [];

    for (let m = limits.quiet_to * 60; m < limits.quiet_from * 60; m += 30) {
        const at = `${two(Math.floor(m / 60))}:${two(m % 60)}`;

        if (new Date(`${day}T${at}`) > now) {
            out.push(at);
        }
    }

    return out;
}

/** ‏‏«الآن» أو يومٌ وساعة — من قوائم النظام، لا من منتقي الجهاز. والقيمةُ كما كانت: `2026-12-30T18:00` بوقت الجهاز، وفارغةٌ للآن */
function SendTime({ value, onChange, limits }: { value: string; onChange: (value: string) => void; limits: CampaignsView['limits'] }) {
    const t = useTranslate();
    const locale = `${document.documentElement.lang || 'ar'}-u-nu-latn-ca-gregory`;
    const [day = '', time = ''] = value.split('T');
    const days = Array.from({ length: limits.schedule_days }, (_, i) => {
        const d = new Date();
        d.setHours(12, 0, 0, 0);
        d.setDate(d.getDate() + i);

        return { value: dayKey(d), label: i === 0 ? t('هذا اليوم') : i === 1 ? t('غدًا') : d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' }) };
    }).filter((d) => sendTimes(d.value, limits).length > 0);
    const pick = (next: string) => {
        const times = next === '' ? [] : sendTimes(next, limits);
        onChange(next === '' ? '' : `${next}T${times.includes(time) ? time : times[0]}`);
    };

    return (
        <div className="grid gap-2 sm:grid-cols-2" data-testid="campaign-at">
            <Select value={day} onChange={(e) => pick(e.target.value)} options={[{ value: '', label: 'تبدأ الآن' }, ...days]} aria-label={t('اليوم')} />
            {day !== '' && (
                <Select value={time} onChange={(e) => onChange(`${day}T${e.target.value}`)} aria-label={t('الساعة')}
                    options={sendTimes(day, limits).map((at) => ({ value: at, label: new Date(`${day}T${at}`).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' }) }))} />
            )}
        </div>
    );
}

/** ‏‏ما رفضه الخادم في المُنشئ — القائمةُ التي كانت تقوله تحته مغلقة */
const Refusal = ({ errors }: { errors: Record<string, string> }) => {
    const said = errors.campaign ?? errors.templates;

    return said ? <p className="rounded-[10px] bg-[#fef2f2] px-3 py-2 text-[13px] text-[#b91c1c]" data-testid="campaigns-error">{said}</p> : null;
};

function NewTemplate({ view, onClose }: { view: CampaignsView; onClose: () => void }) {
    const t = useTranslate();
    const form = useForm<{ title: string; language: Lang; body: string; button: { title: string; url: string } }>({ title: '', language: 'ar', body: '', button: { title: '', url: '' } });
    const d = form.data;
    const errors = form.errors as Record<string, string>;
    const tokens: [string, string][] = d.language === 'en' ? [['{name}', 'اسم العميل'], ['{store}', 'اسم المتجر']] : [['{الاسم}', 'اسم العميل'], ['{المتجر}', 'اسم المتجر']];
    const shown = d.body
        .replaceAll('{الاسم}', 'سارة').replaceAll('{name}', 'Sara')
        .replaceAll('{المتجر}', view.store).replaceAll('{store}', view.store);

    const send = () => {
        form.transform((data) => ({ ...data, button: data.button.title.trim() === '' ? { title: '', url: '' } : data.button }));
        form.post(route('admin.marketing.whatsapp.campaigns.templates.store'), { preserveScroll: true, onSuccess: onClose });
    };

    return (
        <BuilderShell
            testId="template-form"
            title="قالب جديد"
            onBack={onClose}
            preview={<OfferPreview store={view.store} body={shown} footer={view.footers[d.language]} optOut={view.opt_out_titles[d.language]} button={d.button.title || null} />}
            footer={(
                <div className="flex justify-end">
                    <Button type="button" onClick={send} disabled={form.processing || d.title.trim() === '' || d.body.trim() === ''} data-testid="template-send">
                        <Send />
                        {t('أرسل للمراجعة')}
                    </Button>
                </div>
            )}
        >
            <Refusal errors={errors} />
            <Field label="اسم القالب" hint="يراه فريقك وحده." error={errors.title} required>
                <Input value={d.title} maxLength={view.limits.title} onChange={(e) => form.setData('title', e.target.value)} data-testid="template-title" />
            </Field>
            <div className="flex gap-2" role="radiogroup" aria-label={t('لغة القالب')}>
                {(['ar', 'en'] as const).map((l) => (
                    <button key={l} type="button" role="radio" aria-checked={d.language === l} onClick={() => form.setData('language', l)}
                        className={`rounded-full px-3 py-1 text-[12px] font-medium ${d.language === l ? 'bg-[#111] text-white' : 'bg-[#f3f4f6] text-[#4b4b4b]'}`}>
                        {l === 'ar' ? t('بالعربية') : t('بالإنجليزية')}
                    </button>
                ))}
            </div>
            <Field label="نص الرسالة" hint="لا يبدأ بالاسم أو المتجر ولا ينتهي بهما — واتساب يرفضه." error={errors.body} required>
                <Textarea value={d.body} maxLength={view.limits.body} dir={d.language === 'ar' ? 'rtl' : 'ltr'} className="min-h-28"
                    onChange={(e) => form.setData('body', e.target.value)} data-testid="template-body" />
            </Field>
            <div className="flex flex-wrap gap-1.5">
                {tokens.map(([token, label]) => (
                    <button key={token} type="button" onClick={() => form.setData('body', `${d.body}${d.body && ! /\s$/.test(d.body) ? ' ' : ''}${token}`.slice(0, view.limits.body))}
                        className="rounded-full border border-[#e5e7eb] px-2.5 py-1 text-[12px] text-[#4b4b4b] hover:border-[#111]">
                        + {t(label)}
                    </button>
                ))}
            </div>
            <Field label="زر رابط (اختياري)" error={errors['button.title'] ?? errors['button.url']}>
                <div className="grid gap-2 sm:grid-cols-2">
                    <Input value={d.button.title} maxLength={view.limits.button} placeholder={t('مثل: اطلب الآن')} onChange={(e) => form.setData('button', { ...d.button, title: e.target.value })} data-testid="template-button" />
                    <Input value={d.button.url} dir="ltr" placeholder={view.store_link ?? 'https://'} onChange={(e) => form.setData('button', { ...d.button, url: e.target.value })} data-testid="template-url" />
                </div>
                {view.store_link && d.button.title !== '' && d.button.url === '' && (
                    <button type="button" className="mt-1 text-[12px] text-[#1d4ed8]" onClick={() => form.setData('button', { ...d.button, url: view.store_link ?? '' })}>{t('استعمل رابط متجري')}</button>
                )}
            </Field>
            <p className="rounded-[10px] bg-[#f9fafb] px-3 py-2 text-[12px] leading-relaxed text-[#6b7280]">
                {t('يُضاف زر «إيقاف الرسائل» لكل قالب، فمن لا يريد عروضك يوقفها بضغطة. ويراجع واتساب القالب قبل أن تستعمله، غالبًا خلال ساعات.')}
            </p>
        </BuilderShell>
    );
}

function NewCampaign({ view, onClose }: { view: CampaignsView; onClose: () => void }) {
    const t = useTranslate();
    const [ask, dialog] = useConfirm();
    const usable = view.templates.filter((x) => x.usable);
    const form = useForm<CampaignDraft>({
        name: '', template_id: usable[0]?.id ?? null, confirm_count: '', consent: false, scheduled_at: '',
        audience: { segment: 'recent', days: 90, min_spent: '', branch_id: null, language: '', quiet_days: 3, limit: null, skip_sent: false },
    });
    const d = form.data;
    const a = d.audience;
    const errors = form.errors as Record<string, string>;
    const [found, setFound] = useState<AudienceCount | null>(null);
    const [failed, setFailed] = useState(false);
    const [step, setStep] = useState<1 | 2>(1);
    const seq = useRef(0);
    const chosen = usable.find((x) => x.id === d.template_id) ?? null;

    const set = (patch: Partial<Audience>) => form.setData({ ...d, audience: { ...a, ...patch }, confirm_count: '' });

    const limited = a.limit !== null;
    // ‏‏ما يقبله الخادم نفسُه: أرقامٌ وحدها (`WhatsAppCampaignAudience::limit`)
    const badLimit = limited && ! /^0*[1-9]\d{0,8}$/.test(toAsciiDigits(a.limit ?? '').trim());
    const [again, setAgain] = useState(0);

    // ‏‏العددُ يُسأل عنه بعد أن يهدأ الاختيار — وجوابٌ متأخّرٌ لاختيارٍ سابق لا يُعرض
    useEffect(() => {
        const mine = ++seq.current;
        setFound(null);
        setFailed(false);

        if (badLimit) {
            return;
        }

        const timer = window.setTimeout(() => {
            fetch(route('admin.marketing.whatsapp.campaigns.preview'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...csrfHeaders() },
                body: JSON.stringify({ audience: a, template_id: d.template_id }),
            })
                .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
                .then((r: AudienceCount) => { if (mine === seq.current) { setFound(r); } })
                .catch(() => { if (mine === seq.current) { setFailed(true); } });
        }, 300);

        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [JSON.stringify(a), d.template_id, again]);

    const count = found?.count ?? 0;
    const tooMany = count > view.limits.recipients;
    const auto = t('حملة :date', { date: new Date().toLocaleDateString(`${document.documentElement.lang || 'ar'}-u-nu-latn-ca-gregory`, { day: 'numeric', month: 'long', year: 'numeric' }) });
    const reachable = found !== null && count > 0 && ! tooMany;
    const ready = chosen !== null && reachable && d.consent && d.confirm_count.trim() === String(count);

    const launch = async () => {
        const ok = await ask({
            title: 'إرسال الحملة',
            message: d.scheduled_at === ''
                ? 'تخرج :n رسالة من رقم متجرك، وتُحتسب كل رسالة تصل على حسابك عند Meta. ما خرج لا يُسترجع. متابعة؟'
                : 'تُجدول :n رسالة من رقم متجرك، وتُحتسب كل رسالة تصل على حسابك عند Meta. متابعة؟',
            values: { n: count },
            action: 'أرسل',
        });

        if (ok) {
            form.transform((data) => ({
                ...data,
                name: data.name.trim() === '' ? auto : data.name,
                confirm_count: Number(data.confirm_count),
                last_campaign: found?.last_campaign ?? null,
                // ‏‏وقتُ الجهاز بتوقيته — والخادمُ يقرؤه لحظةً لا نصًّا
                scheduled_at: data.scheduled_at === '' ? null : new Date(data.scheduled_at).toISOString(),
            }) as never);
            form.post(route('admin.marketing.whatsapp.campaigns.store'), {
                preserveScroll: true,
                onSuccess: onClose,
                // ‏‏رفضَ الخادمُ: يُعاد الحساب ويُكتب العددُ من جديد
                onError: () => { form.setData('confirm_count', ''); setAgain((n) => n + 1); },
            });
        }
    };

    if (usable.length === 0) {
        return (
            <BuilderShell title="حملة جديدة" onBack={onClose} footer={<div className="flex justify-end"><Button type="button" variant="outline" onClick={onClose}>{t('إغلاق')}</Button></div>}>
                <p className="text-[13px] text-[#6b7280]" data-testid="campaign-no-template">{t('لا قالب معتمد بعد — أنشئ قالبًا وانتظر موافقة واتساب عليه.')}</p>
            </BuilderShell>
        );
    }

    return (
        <BuilderShell
            testId="campaign-form"
            title="حملة جديدة"
            onBack={step === 2 ? () => setStep(1) : onClose}
            preview={chosen && <OfferPreview store={view.store} body={chosen.preview} footer={chosen.footer ?? ''} optOut={chosen.opt_out} button={chosen.button?.title ?? null} />}
            footer={(
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12px] text-[#6b7280] tabular-nums">{t('الخطوة :n من 2', { n: step })}</p>
                    {step === 1 ? (
                        <Button type="button" onClick={() => setStep(2)} disabled={! reachable} data-testid="campaign-next">
                            {t('التالي')}
                            <ArrowLeft className="ltr:rotate-180" />
                        </Button>
                    ) : (
                        <Button type="button" onClick={launch} disabled={! ready || form.processing} data-testid="campaign-launch">
                            <Send />
                            {d.scheduled_at === '' ? t('أرسل الحملة') : t('جدول الحملة')}
                        </Button>
                    )}
                </div>
            )}
        >
            {dialog}
            <Refusal errors={errors} />
            {step === 1 && (
                <>
                    <Field label="الاسم" hint="يراه فريقك وحده." error={errors.name}>
                        <Input value={d.name} maxLength={80} placeholder={auto} onChange={(e) => form.setData('name', e.target.value)} data-testid="campaign-name" />
                    </Field>
                    <Field label="القالب" error={errors.template_id}>
                        <Select value={d.template_id ?? ''} onChange={(e) => form.setData({ ...d, template_id: Number(e.target.value), confirm_count: '' })} options={usable.map((x) => ({ value: x.id, label: x.title }))} />
                    </Field>
                    <div className="space-y-4" data-testid="campaign-audience">
                        <SentencePicker lead="أرسلها إلى" value={a.segment} options={SEGMENT} onChange={(segment) => set({ segment })} testId="campaign-segment" optionTestId={(v) => `segment-${v}`} />
                        {(a.segment === 'recent' || a.segment === 'away') && (
                            <Field label="خلال مدة" className="max-w-56">
                                <Select value={a.days} onChange={(e) => set({ days: Number(e.target.value) })} options={view.limits.days.map((n) => ({ value: n, label: t('آخر :n يومًا', { n }) }))} />
                            </Field>
                        )}
                        {errors.audience && <p className="text-[12px] text-[#b91c1c]">{errors.audience}</p>}
                    </div>
                    <div className="rounded-[14px] border border-[var(--ui-border,#e8e8e8)] px-4 py-2" data-testid="campaign-limit">
                        <Toggle on={limited} onChange={(on) => set({ limit: on ? '' : null, skip_sent: on })} label="أرسل إلى عدد محدد فقط" hint="حدّد كم شخصًا تصلهم هذه المرة، والباقي في حملة أخرى." />
                        {limited && (
                            <div className="space-y-2 border-t border-[#f0f0f0] py-3">
                                <Field label="كم شخصًا؟" className="max-w-56" error={badLimit && a.limit !== '' ? t('اكتب عدد الأشخاص: رقمًا من 1 فأكثر.') : undefined}>
                                    <Input value={a.limit ?? ''} inputMode="numeric" dir="ltr" placeholder="100" onChange={(e) => set({ limit: e.target.value })} data-testid="limit-number" />
                                </Field>
                                <Toggle on={a.skip_sent} onChange={(on) => set({ skip_sent: on })} label="تخطَّ من أُرسلت إليه من قبل" hint="من خرج إليه هذا القالب في حملة سابقة لا يُعاد إليه، فتصل الحملة من يليهم." />
                            </div>
                        )}
                    </div>
                    <div className="rounded-[14px] border border-[var(--ui-border,#e8e8e8)] p-4" data-testid="campaign-count" aria-live="polite">
                        {badLimit ? (
                            <p className="text-[13px] text-[#6b7280]">{t('اكتب كم شخصًا لنحسب العدد.')}</p>
                        ) : failed ? (
                            <p className="text-[13px] text-[#b45309]">{t('تعذّر حساب العدد — غيّر الاختيار أو حدّث الصفحة.')}</p>
                        ) : found === null ? (
                            <p className="text-[13px] text-[#9ca3af]">{t('نحسب العدد…')}</p>
                        ) : (
                            <>
                                <p className="flex items-center gap-2 text-[18px] font-bold text-[#111] tabular-nums"><Users className="size-4 text-[#6b7280]" />{t(':n رسالة', { n: count })}</p>
                                {a.skip_sent && found.forgotten && (
                                    <p className="mt-1 text-[12px] text-[#b45309]" data-testid="campaign-forgotten">{t('حملة سابقة بهذا القالب استُرجعت من نسخة احتياطية بلا قائمة من استلمها، فقد تصل بعضهم مرة ثانية.')}</p>
                                )}
                                {limited && (
                                    <p className="mt-1 text-[12px] text-[#4b4b4b] tabular-nums" data-testid="campaign-left">
                                        {(found.matched ?? count) > count
                                            ? t('من :all يطابقون اختيارك، ويبقى :left لحملة أخرى.', { all: found.matched ?? count, left: (found.matched ?? count) - count })
                                            : count > 0 && t('هؤلاء كل من بقي في اختيارك.')}
                                        {(found.skipped.sent ?? 0) > 0 && <> {t('تخطّينا :n أُرسل إليهم هذا القالب من قبل.', { n: found.skipped.sent ?? 0 })}</>}
                                    </p>
                                )}
                                <p className="mt-1 text-[12px] text-[#6b7280] tabular-nums">
                                    {t('خارجها: :phone بلا رقم، و:out طلبوا الإيقاف، و:recent وصلتهم حملة قريبًا، و:dup رقم مكرر.', {
                                        phone: found.skipped.no_phone, out: found.skipped.opted_out, recent: found.skipped.recent, dup: found.skipped.duplicate,
                                    })}
                                </p>
                                {tooMany && <p className="mt-2 text-[12px] text-[#b91c1c]">{t('أكثر من :max — ضيّق الاختيار.', { max: view.limits.recipients })}</p>}
                            </>
                        )}
                        <p className="mt-3 text-[12px] leading-relaxed text-[#6b7280]">
                            {t('كل رسالة تصل تُحتسب على حسابك عند Meta بسعر رسائل العروض في بلد العميل.')}{' '}
                            <a href={FEES_URL} target="_blank" rel="noreferrer" className="text-[#1d4ed8]">{t('أسعار Meta')}</a>
                        </p>
                    </div>


                    <More label="خيارات الجمهور" open={Boolean(errors.audience)}>
                        <div className="grid gap-3 sm:grid-cols-2">
                            {a.segment !== 'never' && (
                                <Field label="اشترى بمبلغ لا يقل عن (اختياري)">
                                    <Input value={a.min_spent} inputMode="decimal" dir="ltr" placeholder="0" onChange={(e) => set({ min_spent: e.target.value })} data-testid="audience-min" />
                                </Field>
                            )}
                            {view.branches.length > 1 && (
                                <Field label="الفرع">
                                    <Select value={a.branch_id ?? ''} onChange={(e) => set({ branch_id: e.target.value === '' ? null : Number(e.target.value) })} options={[{ value: '', label: t('كل الفروع') }, ...view.branches.map((b) => ({ value: b.id, label: b.name }))]} />
                                </Field>
                            )}
                            <Field label="لغة العميل">
                                <Select value={a.language} onChange={(e) => set({ language: e.target.value as Lang | '' })} options={[{ value: '', label: t('كل اللغات') }, { value: 'ar', label: t('العربية') }, { value: 'en', label: t('الإنجليزية') }]} />
                            </Field>
                            <Field label="لا ترسل لمن وصلته حملة في آخر">
                                <Select value={a.quiet_days} onChange={(e) => set({ quiet_days: Number(e.target.value) })} options={view.limits.quiet.map((n) => ({ value: n, label: n === 0 ? t('أرسل للجميع') : t(':n يوم', { n }) }))} />
                            </Field>
                        </div>
                    </More>
                </>
            )}

            {step === 2 && (
                <>
                    {(errors.name || errors.template_id || errors.audience) && <p className="text-[12px] text-[#b91c1c]">{errors.name ?? errors.template_id ?? errors.audience}</p>}
                    <Field label="متى؟" hint="لا تخرج رسالة بين العاشرة مساءً والثامنة صباحًا." error={errors.scheduled_at}>
                        <SendTime value={d.scheduled_at} onChange={(v) => form.setData('scheduled_at', v)} limits={view.limits} />
                    </Field>

                    <p className="rounded-[10px] bg-[#fffbeb] px-3 py-2 text-[12px] leading-relaxed text-[#b45309]" data-testid="campaign-warning">
                        {t('راسل فقط من وافق على استلام عروضك. إن اشتكى عملاء، تنخفض جودة رقمك عند واتساب وقد يُقيَّد — فتقف رسائل طلباتك وردودك أيضًا، لا الحملات وحدها.')}
                    </p>

                    <label className="flex items-start gap-2 text-[13px] text-[#111]">
                        <input type="checkbox" className="mt-1" checked={d.consent} onChange={(e) => form.setData('consent', e.target.checked)} data-testid="campaign-consent" />
                        <span>{t('أقرّ بأن هؤلاء العملاء وافقوا على استلام عروض متجري، وأن كلفة الرسائل على حسابي عند Meta، وأن الشكاوى قد تقيّد رقمي.')}</span>
                    </label>
                    {errors.consent && <p className="text-[12px] text-[#b91c1c]">{errors.consent}</p>}

                    <Field label="اكتب عدد الرسائل لتأكيدها" error={errors.confirm_count}>
                        <Input value={d.confirm_count} inputMode="numeric" dir="ltr" placeholder={found ? String(count) : ''} onChange={(e) => form.setData('confirm_count', e.target.value)} data-testid="campaign-confirm" />
                    </Field>

                </>
            )}
        </BuilderShell>
    );
}

/**
 * ‏‏حملاتُ واتساب — قالبٌ يعتمده واتساب، ثمّ لمن يُرسل، ثمّ العددُ والإقرار.
 *
 * والعددُ يُكتب بيد التاجر: كلُّ رسالةٍ تُحتسب عليه، وما خرج لا يُسترجع.
 */
/** `section` يحدّده التبويب: الحملاتُ وحدها، أو القوالبُ وحدها — وبلا تبويبٍ الشاشةُ كلُّها */
export function CampaignsScreen({ view, section, tabs }: {
    view: CampaignsView;
    section?: 'campaigns' | 'templates';
    /** ‏‏شريطُ التبويبات وعليه زرُّ الصفحة — يغيب حين يُفتح المُنشئ */
    tabs?: (action: ReactNode) => ReactNode;
}) {
    const t = useTranslate();
    const [ask, dialog] = useConfirm();
    const [open, setOpen] = useState<'campaign' | 'template' | null>(null);
    const [phone, setPhone] = useState('');
    const errors = (usePage().props.errors ?? {}) as Record<string, string>;
    const can = view.may_manage && view.obstacle === null;

    const act = async (c: CampaignRow, name: 'pause' | 'resume' | 'cancel') => {
        const routes = {
            pause: 'admin.marketing.whatsapp.campaigns.pause',
            resume: 'admin.marketing.whatsapp.campaigns.resume',
            cancel: 'admin.marketing.whatsapp.campaigns.cancel',
        } as const;

        if (name === 'cancel' && ! (await ask({ message: 'إلغاء الحملة «:name»؟ ما خرج منها لا يُسترجع، وما بقي لا يخرج.', values: { name: c.name }, danger: true, action: 'ألغِ الحملة' }))) {
            return;
        }

        router.post(route(routes[name], c.id), {}, { preserveScroll: true });
    };

    const removeTemplate = async (x: CampaignTemplate) => {
        if (await ask({ message: 'حذف القالب «:name»؟ يُحذف من واتساب أيضًا.', values: { name: x.title }, danger: true, action: 'حذف' })) {
            router.delete(route('admin.marketing.whatsapp.campaigns.templates.destroy', x.id), { preserveScroll: true });
        }
    };

    if (open === 'campaign') {
        return <NewCampaign view={view} onClose={() => setOpen(null)} />;
    }

    if (open === 'template') {
        return <NewTemplate view={view} onClose={() => setOpen(null)} />;
    }

    const action = view.may_manage ? (
        <>
            {section !== 'campaigns' && (
                <>
                    {view.templates.length > 0 && (
                        <Button type="button" variant="outline" onClick={() => router.post(route('admin.marketing.whatsapp.campaigns.templates.sync'), {}, { preserveScroll: true })} data-testid="template-sync">
                            <RefreshCw />
                            {t('حدّث حالها')}
                        </Button>
                    )}
                    <Button type="button" variant={section === undefined ? 'outline' : 'primary'} onClick={() => setOpen('template')} disabled={! can || view.templates.length >= view.limits.templates} data-testid="template-new">
                        <Plus />
                        {t('قالب جديد')}
                    </Button>
                </>
            )}
            {section !== 'templates' && (
                <Button type="button" onClick={() => setOpen('campaign')} disabled={! can} data-testid="campaign-new">
                    <Plus />
                    {t('حملة جديدة')}
                </Button>
            )}
        </>
    ) : null;

    const how = (
        <Panel key="how" title="طريقة العمل" icon={Workflow}>
            <NumberedSteps
                testId="campaigns-how"
                steps={[
                    ['اكتب قالب العرض', 'يراجعه واتساب مرة واحدة، ثم تستعمله في حملات كثيرة.'],
                    ['اختر لمن يُرسل', 'من اشترى قريبًا، أو غاب، أو الكل — ومن طلب الإيقاف لا تصله.'],
                    ['راجع العدد وأرسل', 'تخرج من رقم متجرك دفعة بعد دفعة، وترى ما وصل وما قُرئ.'],
                ]}
            />
        </Panel>
    );

    const list = (
        <Panel key="list" title="الحملات" icon={Megaphone}>
            <ul className="divide-y divide-[#f0f0f0]" data-testid="campaign-list">
                {view.campaigns.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 py-3" data-testid={`campaign-${c.id}`}>
                        <div className="min-w-0 space-y-1">
                            <p className="flex flex-wrap items-center gap-2 font-bold text-[#111]">
                                {c.name}
                                <Badge variant={STATUS[c.status].variant}>{t(STATUS[c.status].label)}</Badge>
                            </p>
                            <p className="truncate text-[12px] text-[#6b7280]">{c.body}</p>
                            <p className="text-[12px] text-[#4b4b4b] tabular-nums" data-testid="campaign-counts">
                                {t('خرجت :out من :total', { out: c.counts.out + c.counts.failed, total: c.total })} · {t('وصلت :n', { n: c.counts.delivered })} · {t('قُرئت :n', { n: c.counts.read })}
                                {c.counts.failed > 0 && <> · <span className="text-[#b91c1c]">{t('فشلت :n', { n: c.counts.failed })}</span></>}
                                {c.counts.skipped > 0 && <> · {t('تُخطّيت :n', { n: c.counts.skipped })}</>}
                            </p>
                            {c.failures.length > 0 && (
                                <p className="text-[12px] text-[#6b7280]" data-testid="campaign-failures">{c.failures.slice(0, 3).map((f) => `${f.why}: ${f.n}`).join(' · ')}</p>
                            )}
                            {c.why && <p className="text-[12px] text-[#b45309]" data-testid="campaign-why">{c.why}</p>}
                            <p className="text-[11px] text-[#9ca3af]">
                                {c.status === 'scheduled' ? t('تبدأ :when', { when: when(c.scheduled_at) }) : c.finished_at ? t('انتهت :when', { when: when(c.finished_at) }) : when(c.started_at)}
                            </p>
                        </div>
                        {view.may_manage && ['scheduled', 'sending', 'paused'].includes(c.status) && (
                            <div className="flex items-center gap-2">
                                {c.status === 'paused' ? (
                                    <Button type="button" variant="outline" onClick={() => act(c, 'resume')} disabled={view.obstacle !== null} data-testid="campaign-resume"><Play />{t('استأنف')}</Button>
                                ) : (
                                    <Button type="button" variant="outline" onClick={() => act(c, 'pause')} data-testid="campaign-pause"><Pause />{t('أوقف')}</Button>
                                )}
                                <Button type="button" variant="outline" onClick={() => act(c, 'cancel')} aria-label={t('ألغِ الحملة')} data-testid="campaign-cancel"><X /></Button>
                            </div>
                        )}
                    </li>
                ))}
            </ul>
            {view.campaigns.length === 0 && <p className="text-[13px] text-[#6b7280]" data-testid="campaign-empty">{t('لا حملة بعد — ابدأ بزر «حملة جديدة».')}</p>}
        </Panel>
    );

    return (
        <>
            {dialog}
            {tabs ? tabs(action) : action && <div className="flex flex-wrap justify-end gap-2">{action}</div>}
            {view.quality && (
                <p
                    className={view.quality === 'GREEN' ? 'text-[13px] text-[#047857]' : view.quality === 'YELLOW' ? 'rounded-[10px] bg-[#fffbeb] px-3 py-2 text-[13px] text-[#b45309]' : 'rounded-[10px] bg-[#fef2f2] px-3 py-2 text-[13px] text-[#b91c1c]'}
                    data-testid="campaigns-quality"
                    data-quality={view.quality}
                >
                    {t('جودة رقمك عند واتساب')}: {view.quality === 'GREEN' ? t('ممتازة') : view.quality === 'YELLOW' ? t('متوسطة — راسل فقط من وافق على عروضك') : t('منخفضة — الحملات موقوفة لحماية رقمك')}
                </p>
            )}

            {view.number && view.number_kind && (
                <p className="text-[13px] text-[#374151]" data-testid="campaigns-from">
                    {t('تخرج الحملات من رقم')}: {t(whatsappAppName(view.number_kind === 'business_app' ? 'business' : 'api'))} <span dir="ltr">{view.number}</span>
                </p>
            )}

            {view.obstacle && (
                <p className="flex items-center gap-2 rounded-[12px] bg-[#fffbeb] px-4 py-3 text-[13px] text-[#b45309]" data-testid="campaigns-obstacle">
                    <AlertTriangle className="size-4 shrink-0" />{view.obstacle}
                </p>
            )}
            {(errors.campaign || errors.templates) && (
                <p className="rounded-[10px] bg-[#fef2f2] px-3 py-2 text-[13px] text-[#b91c1c]" data-testid="campaigns-error">{errors.campaign ?? errors.templates}</p>
            )}

            {section !== 'templates' && (view.campaigns.length === 0 ? [how, list] : [list, how])}

            {section !== 'campaigns' && (
                <Panel title="قوالب العروض" icon={MessageSquareText}>
                    <p className="mb-2 text-[13px] text-[#6b7280]">{t('يراجعها واتساب قبل استعمالها.')}</p>
                    <ul className="divide-y divide-[#f0f0f0]">
                        {view.templates.map((x) => (
                            <li key={x.id} className="flex flex-wrap items-start justify-between gap-3 py-3" data-testid={`template-${x.id}`}>
                                <div className="min-w-0 space-y-1">
                                    <p className="flex flex-wrap items-center gap-2 font-bold text-[#111]">
                                        {x.title}
                                        <Badge variant={x.status === 'APPROVED' ? 'success' : x.status === 'PENDING' ? 'neutral' : 'warning'}>{t(x.label)}</Badge>
                                    </p>
                                    <p className="line-clamp-2 whitespace-pre-line text-[12px] text-[#6b7280]">{x.preview}</p>
                                    {x.why && <p className="text-[12px] text-[#b91c1c]">{x.why}</p>}
                                    {x.status === 'APPROVED' && ! x.usable && <p className="text-[12px] text-[#b45309]">{t('من رقم رُبط قبل هذا — لا يُرسل من رقمك الآن.')}</p>}
                                </div>
                                {view.may_manage && (
                                    <Button type="button" variant="outline" aria-label={t('حذف')} onClick={() => removeTemplate(x)} data-testid="template-delete"><Trash2 /></Button>
                                )}
                            </li>
                        ))}
                    </ul>
                    {view.templates.length === 0 && <p className="text-[13px] text-[#6b7280]">{t('لا قالب بعد — ابدأ بواحد.')}</p>}
                </Panel>
            )}

            {section !== 'templates' && (
                <Panel title="من طلب الإيقاف" icon={BellOff}>
                    <p className="mb-2 text-[13px] text-[#6b7280]">{t('لا تصلهم حملة. وتصلهم رسائل طلباتهم كالمعتاد.')}</p>
                    <p className="text-[13px] text-[#111] tabular-nums" data-testid="optouts-total">{t(':n رقم', { n: view.optouts.total })}</p>
                    {view.may_manage && (
                        <form
                            className="mt-3 flex flex-wrap gap-2"
                            onSubmit={(e) => {
                                e.preventDefault();
                                router.post(route('admin.marketing.whatsapp.campaigns.optouts.store'), { phone }, { preserveScroll: true, onSuccess: () => setPhone('') });
                            }}
                        >
                            <Input className="max-w-[220px]" value={phone} dir="ltr" inputMode="tel" placeholder="9123 4567" onChange={(e) => setPhone(e.target.value)} data-testid="optout-phone" />
                            <Button type="submit" variant="outline" disabled={phone.trim() === ''} data-testid="optout-add">{t('أضف رقمًا')}</Button>
                        </form>
                    )}
                    {errors.phone && <p className="mt-2 text-[12px] text-[#b91c1c]">{errors.phone}</p>}
                </Panel>
            )}

            {! view.may_manage && <p className="text-[12px] text-[#9ca3af]">{t('إنشاء الحملات وإرسالها لصاحب الحساب.')}</p>}
        </>
    );
}

export default function MarketingWhatsappCampaigns() {
    const page = usePage<PageProps<{ view: CampaignsView; automations?: boolean; flows?: boolean; home?: 'api' | 'business' }>>();
    const { view, automations, flows, home = 'api' } = page.props;
    const section = page.url?.includes('tab=templates') ? 'templates' : 'campaigns';
    const t = useTranslate();
    // ‏‏من جاء من بطاقة تطبيقه يعود إليها، ومن جاء من التسويق يعود إليه
    const from = openedFromApp(page.url);
    const back = from ? { route: whatsappSettingsRoute(home), label: whatsappAppName(home) } : { route: 'admin.marketing.whatsapp', label: 'إشعارات واتساب' };

    return (
        <AdminLayout title="حملات واتساب">
            <SettingsPage width="full">
                {/* ‏‏و`key` بالتبويب: المُنشئُ المفتوح لا يبقى حين يُنتقل */}
                <CampaignsScreen
                    key={section}
                    view={view}
                    section={section}
                    tabs={(action) => (
                        <div>
                            <BackLink routeName={back.route} href={route(back.route)} label={back.label} />
                            <PageHeader title="حملات واتساب" subtitle={t('عرض يصل عملاءك من رقم متجرك — بقالب يعتمده واتساب')} />
                            <WhatsappTabs active={section} campaigns automations={automations === true} flows={flows === true} home={home} from={from} action={action} />
                        </div>
                    )}
                />
            </SettingsPage>
        </AdminLayout>
    );
}
