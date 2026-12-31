import { router } from '@inertiajs/react';
import { Eye, Send } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { BuilderShell, Bubble, PreviewFrame } from '@/Components/ChannelKit';
import { whatsappAppName } from '@/Components/ChannelTabs';
import Field, { Select } from '@/Components/Field';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { CustomWhen, CustomWho } from '@/Pages/Admin/Integrations/partials/CustomEvent';
import Toggles from '@/Pages/Admin/Integrations/partials/Toggles';
import { CUSTOM, customStart, defaultTiming, payload, render, sourceOf, wordsOf, type Conditions, type FlowDraft, type FlowsView, type Lang } from '@/Pages/Admin/Integrations/partials/flows';

const STATUSES = ['جديد', 'مؤكّد', 'قيد التجهيز', 'جاهز', 'خرج للتوصيل', 'تعذّر التوصيل', 'تم التسليم', 'تم الاستلام', 'ملغي'];
const DELAYS = [[0, 'فورًا'], [5, 'بعد 5 دقائق'], [15, 'بعد 15 دقيقة'], [30, 'بعد 30 دقيقة'], [60, 'بعد ساعة'], [180, 'بعد 3 ساعات'], [1440, 'بعد يوم'], [4320, 'بعد 3 أيام'], [10080, 'بعد أسبوع']] as const;
const BEFORES = [[15, 'قبله بـ15 دقيقة'], [30, 'قبله بـ30 دقيقة'], [60, 'قبله بساعة'], [120, 'قبله بساعتين'], [180, 'قبله بـ3 ساعات'], [1440, 'قبله بيوم'], [2880, 'قبله بيومين']] as const;

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
    const t = useTranslate();

    return (
        <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#111]">
                <span className="flex size-6 items-center justify-center rounded-[8px] border border-[var(--ui-border,#e8e8e8)] text-[12px] tabular-nums">{n}</span>
                {t(title)}
            </h2>
            {children}
        </section>
    );
}
/** قبل التاريخ أو يومَه أو بعده: ‎days‎ موجبٌ قبله وسالبٌ بعده */
function DateTiming({ d, set, errors, hours }: { d: FlowDraft; set: (more: Partial<FlowDraft>) => void; errors: Record<string, string>; hours: { value: number; label: string }[] }) {
    const t = useTranslate(), days = d.timing.days ?? 0, [when, setWhen] = useState<'before' | 'on' | 'after'>(days > 0 ? 'before' : days < 0 ? 'after' : 'on');
    const put = (w: typeof when, n: number) => { setWhen(w); set({ timing: { ...d.timing, days: w === 'on' ? 0 : w === 'before' ? n : -n } }); };

    return (
        <div className="grid gap-3 sm:grid-cols-3">
            <Field label="متى؟"><Select aria-label={t('متى؟')} value={when} onChange={(e) => put(e.target.value as typeof when, Math.abs(days) || 1)} options={[{ value: 'before', label: t('قبل التاريخ') }, { value: 'on', label: t('في اليوم نفسه') }, { value: 'after', label: t('بعد التاريخ') }]} /></Field>
            {when !== 'on' && <Field label="عدد الأيام" error={errors['timing.days']}><Input inputMode="numeric" dir="ltr" value={days === 0 ? '' : String(Math.abs(days))} onChange={(e) => put(when, Number(e.target.value.replace(/\D/g, '')))} data-testid="custom-days" /></Field>}
            <Field label="ساعة الإرسال" error={errors['timing.hour']}><Select aria-label={t('ساعة الإرسال')} value={d.timing.hour ?? 10} onChange={(e) => set({ timing: { ...d.timing, hour: Number(e.target.value) } })} options={hours} /></Field>
        </div>
    );
}

/** مُنشئ أتمتة الحدث — متى، ولمن، وماذا يصله، والمعاينةُ بجانبه بلغتين */
export default function FlowBuilder({ view, initial, id, onClose }: { view: FlowsView; initial: FlowDraft; id: number | null; onClose: () => void }) {
    const t = useTranslate();
    const [d, setD] = useState<FlowDraft>(initial);
    const [lang, setLang] = useState<Lang>('ar');
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState<'draft' | 'publish' | null>(null);
    const area = useRef<HTMLTextAreaElement>(null);
    const own = d.event === 'custom', events = [CUSTOM, ...view.events];
    const event = events.find((e) => e.key === d.event)!;
    const source = own ? sourceOf(view, d.conditions) : null, customer = ! source || (source.customer && d.conditions.to === 'person');
    const always = event.marketing || (customer && (source?.marketing === true || (source?.comeback === true && d.conditions.trigger === 'date' && (d.timing.days ?? 0) < 0))), marketing = always || (customer && d.purpose === 'marketing');
    const words = wordsOf(view, d, event);
    const set = (more: Partial<FlowDraft>) => setD((was) => ({ ...was, ...more }));
    const cond = (more: Partial<Conditions>) => set({ conditions: { ...d.conditions, ...more } });
    const has = (k: keyof Conditions) => event.conditions.includes(k);
    const body = lang === 'en' ? d.body_en : d.body_ar;
    const write = (text: string) => set(lang === 'en' ? { body_en: text } : { body_ar: text });
    const options = (list: readonly (readonly [number, string])[], now: number | undefined) =>
        [...list.map(([value, label]) => ({ value, label: t(label) })), ...(now !== undefined && ! list.some(([v]) => v === now) ? [{ value: now, label: t(':n دقيقة', { n: now }) }] : [])];

    const insert = (token: string) => {
        const at = area.current?.selectionStart ?? body.length, end = area.current?.selectionEnd ?? at;
        write(body.slice(0, at) + token + body.slice(end));
        requestAnimationFrame(() => { area.current?.focus(); area.current?.setSelectionRange(at + token.length, at + token.length); });
    };
    const pick = (key: string) => {
        const next = events.find((e) => e.key === key)!;
        if (key === 'custom') { if (! own) set({ event: key, conditions: customStart(view), timing: { delay_minutes: 0 } }); return; }
        // ‏‏الشروطُ التي يعرفها الحدثُ الجديد تبقى، وما عداها يسقط
        set({ event: key, purpose: next.marketing ? 'marketing' : d.purpose, timing: ! own && next.clock === event.clock && ! next.days ? d.timing : defaultTiming(next), conditions: Object.fromEntries(Object.entries(d.conditions).filter(([k]) => next.conditions.includes(k as keyof Conditions))) });
    };
    const save = (publish: boolean) => {
        const options_ = {
            preserveScroll: true, onStart: () => setBusy(publish ? 'publish' : 'draft'), onFinish: () => setBusy(null),
            onSuccess: () => onClose(), onError: (e: Record<string, string>) => { setErrors(e); if (e.body_en && ! e.body_ar) setLang('en'); if (e.body_ar) setLang('ar'); },
        };
        const data = payload({ ...d, purpose: marketing ? 'marketing' : 'service' }, publish) as never;
        if (id === null) router.post(route('admin.integrations.whatsapp.flows.store'), data, options_);
        else router.put(route('admin.integrations.whatsapp.flows.update', id), data, options_);
    };
    const hours = Array.from({ length: 24 }, (_, h) => h).filter((h) => ! marketing || (h >= 8 && h < 22)).map((h) => ({ value: h, label: `${String(h).padStart(2, '0')}:00` }));
    const err = (k: string) => errors[k] && <p className="text-[12px] text-[#b91c1c]" data-testid={`error-${k}`}>{errors[k]}</p>;
    const shown = render(body || (lang === 'en' ? d.body_ar : d.body_en), lang, { ...view, variables: words });

    return (
        <BuilderShell title={id === null ? 'أتمتة حدث جديدة' : 'تعديل أتمتة الحدث'} onBack={onClose} testId="flow-builder"
            footer={(
                <div className="space-y-2">
                    {errors.publish && <p className="rounded-[10px] bg-[#fef2f2] px-3 py-2 text-[12px] leading-relaxed text-[#b91c1c]" data-testid="error-publish">{errors.publish}</p>}
                    <div className="flex flex-wrap justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => save(false)} loading={busy === 'draft'} disabled={busy !== null} data-testid="flow-draft">{t('احفظ مسوّدة')}</Button>
                        <Button type="button" onClick={() => save(true)} loading={busy === 'publish'} disabled={busy !== null} data-testid="flow-publish"><Send />{t('انشر الأتمتة')}</Button>
                    </div>
                    <p className="text-end text-[12px] text-[#6b7280]">{t('عند النشر يُرسل النص إلى واتساب ليعتمده، ولا تخرج رسالة خارج نافذة 24 ساعة قبل اعتماده.')}</p>
                </div>
            )}
            preview={(
                <PreviewFrame label="معاينة الرسالة" title={t(customer ? 'ما يصل عميلك' : 'نص الرسالة')} active={lang} onTab={(k) => setLang(k as Lang)} testId="flow-preview" note="القيم هنا أمثلة، وتُملأ من الحدث نفسه عند الإرسال."
                    tabs={[{ key: 'ar', label: 'عربي', icon: Eye }, { key: 'en', label: 'إنجليزي', icon: Eye }]}>
                    <div className="p-4">
                        {shown ? <Bubble from="store" testId="flow-preview-text">{shown}{marketing && <span className="mt-2 block border-t border-[#e5e5e5] pt-2 text-center text-[12px] font-semibold">{t('إيقاف الرسائل')}</span>}</Bubble>
                            : <p className="text-[12px] text-[#6b7280]">{t('اكتب نص الرسالة لتراها هنا.')}</p>}
                    </div>
                </PreviewFrame>
            )}>
            <Field label="اسم الأتمتة" error={errors.name} htmlFor="flow-name"><Input id="flow-name" value={d.name} maxLength={view.limits.name} onChange={(e) => set({ name: e.target.value })} data-testid="flow-name" /></Field>

            <Step n={1} title="متى تُرسل؟">
                <Field label="الحدث" hint={event.hint} error={errors.event}>
                    <Select aria-label={t('الحدث')} value={d.event} onChange={(e) => pick(e.target.value)} options={events.map((e) => ({ value: e.key, label: e.key === 'custom' ? t(e.label) : `${t(view.groups[e.group])} — ${t(e.label)}` }))} />
                </Field>
                {own && <CustomWhen view={view} value={d.conditions} errors={errors} onChange={(conditions, reset) => set({ conditions, ...(reset ? { timing: conditions.trigger === 'date' ? { hour: 10, days: 1 } : { delay_minutes: 0 } } : {}) })} />}
                {has('statuses') && (
                    <Field label="حين تصير الحالة" error={errors['conditions.statuses']}>
                        <Toggles testId="flow-statuses" options={STATUSES.map((s) => ({ value: s, label: t(s) }))} value={d.conditions.statuses ?? []} onChange={(statuses) => cond({ statuses })} />
                    </Field>
                )}
                {has('threshold') && (
                    <Field label={d.event === 'points_reached' ? 'حين يبلغ الرصيد' : 'أقل نقاط مكتسبة (اختياري)'} error={errors['conditions.threshold']}>
                        <Input inputMode="numeric" dir="ltr" value={String(d.conditions.threshold ?? '')} onChange={(e) => cond({ threshold: e.target.value.replace(/\D/g, '') })} data-testid="flow-threshold" />
                    </Field>
                )}
                {event.clock === 'after' && ! (own && d.conditions.trigger === 'date') && (
                    <Field label="متى بعد الحدث؟" error={errors['timing.delay_minutes']}>
                        <Select aria-label={t('متى بعد الحدث؟')} value={d.timing.delay_minutes ?? 0} onChange={(e) => set({ timing: { delay_minutes: Number(e.target.value) } })} options={options(DELAYS, d.timing.delay_minutes)} />
                    </Field>
                )}
                {event.clock === 'before' && (
                    <Field label="وقت التذكير" error={errors['timing.before_minutes']}>
                        <Select aria-label={t('وقت التذكير')} value={d.timing.before_minutes ?? 120} onChange={(e) => set({ timing: { before_minutes: Number(e.target.value) } })} options={options(BEFORES, d.timing.before_minutes)} />
                    </Field>
                )}
                {own && d.conditions.trigger === 'date' && <DateTiming d={d} set={set} errors={errors} hours={hours} />}
                {event.clock === 'daily' && (
                    <div className="grid gap-3 sm:grid-cols-2">
                        {event.days && (
                            <Field label={event.days.label} error={errors['timing.days']}>
                                <Input inputMode="numeric" dir="ltr" value={String(d.timing.days ?? '')} onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); set({ timing: { ...d.timing, days: v === '' ? undefined : Number(v) } }); }} data-testid="flow-days" />
                            </Field>
                        )}
                        <Field label="ساعة الإرسال" error={errors['timing.hour']}>
                            <Select aria-label={t('ساعة الإرسال')} value={d.timing.hour ?? 10} onChange={(e) => set({ timing: { ...d.timing, hour: Number(e.target.value) } })}
                                options={hours} />
                        </Field>
                    </div>
                )}
            </Step>

            <Step n={2} title="لمن تُرسل؟">
                {own ? <CustomWho view={view} value={d.conditions} errors={errors} onChange={(conditions) => set({ conditions })} /> : <p className="text-[12px] leading-relaxed text-[#6b7280]">{t('اتركها كما هي لتشمل الجميع.')}</p>}
                {has('branches') && view.branches.length > 1 && (
                    <Field label="الفروع" error={errors['conditions.branches']}>
                        <Toggles testId="flow-branches" options={view.branches.map((b) => ({ value: b.id, label: b.name }))} value={d.conditions.branches ?? []} onChange={(branches) => cond({ branches })} />
                    </Field>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                    {has('fulfillment') && <Field label="طريقة الاستلام"><Select aria-label={t('طريقة الاستلام')} value={d.conditions.fulfillment ?? ''} onChange={(e) => cond({ fulfillment: e.target.value })} options={[{ value: '', label: t('الكل') }, { value: 'delivery', label: t('توصيل') }, { value: 'pickup', label: t('استلام من الفرع') }]} /></Field>}
                    {has('payment') && <Field label="حالة الدفع"><Select aria-label={t('حالة الدفع')} value={d.conditions.payment ?? ''} onChange={(e) => cond({ payment: e.target.value })} options={[{ value: '', label: t('الكل') }, { value: 'paid', label: t('مدفوع') }, { value: 'unpaid', label: t('غير مدفوع') }]} /></Field>}
                    {has('min_total') && <Field label="من مبلغ" error={errors['conditions.min_total']}><Input inputMode="decimal" dir="ltr" value={String(d.conditions.min_total ?? '')} onChange={(e) => cond({ min_total: e.target.value })} data-testid="flow-min" /></Field>}
                    {has('max_total') && <Field label="إلى مبلغ" error={errors['conditions.max_total']}><Input inputMode="decimal" dir="ltr" value={String(d.conditions.max_total ?? '')} onChange={(e) => cond({ max_total: e.target.value })} data-testid="flow-max" /></Field>}
                    {! own && <Field label="لغة العميل"><Select aria-label={t('لغة العميل')} value={d.conditions.language ?? ''} onChange={(e) => cond({ language: e.target.value })} options={[{ value: '', label: t('الكل') }, { value: 'ar', label: t('العربية') }, { value: 'en', label: t('الإنجليزية') }]} /></Field>}
                    {view.lines.length > 1 && (
                        <Field label="من أي رقم؟" error={errors.line}>
                            <Select aria-label={t('من أي رقم؟')} value={d.line} onChange={(e) => set({ line: e.target.value as FlowDraft['line'] })}
                                options={[{ value: '', label: t('رقم الإشعارات المختار') }, ...view.lines.map((l) => ({ value: l.kind, label: `${t(whatsappAppName(l.kind === 'business_app' ? 'business' : 'api'))} ${l.number ?? ''}` }))]} />
                        </Field>
                    )}
                </div>
            </Step>

            <Step n={3} title="ماذا يصله؟">
                <div className="flex w-fit rounded-[10px] border border-[var(--ui-border,#e8e8e8)] bg-[#f5f5f5] p-1" role="tablist">
                    {(['ar', 'en'] as const).map((l) => (
                        <button key={l} type="button" role="tab" aria-selected={lang === l} onClick={() => setLang(l)} data-testid={`flow-lang-${l}`} className={cn('rounded-[8px] px-3 py-1.5 text-[12px] font-medium touch:py-2.5', lang === l ? 'bg-white text-[#111] shadow-sm' : 'text-[#6b7280]')}>
                            {t(l === 'ar' ? 'العربية' : 'الإنجليزية')}
                        </button>
                    ))}
                </div>
                <textarea ref={area} dir={lang === 'en' ? 'ltr' : 'rtl'} rows={5} value={body} maxLength={view.limits.body} onChange={(e) => write(e.target.value)} aria-label={t('نص الرسالة')} data-testid="flow-body"
                    className="w-full rounded-[10px] border border-[var(--ui-border,#e8e8e8)] p-3 text-[14px] leading-relaxed text-[#111] outline-none focus:border-[#d1d5db]" />
                {err(`body_${lang}`)}
                <div className="flex flex-wrap gap-1.5" data-testid="flow-variables">
                    {Object.entries(words).map(([k, v]) => (
                        <button key={k} type="button" onClick={() => insert(v.tokens[lang === 'en' ? 1 : 0])} className="rounded-full border border-[var(--ui-border,#e8e8e8)] px-2.5 py-1 text-[12px] text-[#111] hover:bg-[#fafafa] touch:py-2.5">
                            + {t(v.label)}
                        </button>
                    ))}
                </div>
                <p className="text-[12px] leading-relaxed text-[#6b7280]">{t('تكفي لغة واحدة. ومن لغته الإنجليزية يصله النص الإنجليزي إن كتبته.')}</p>
                {! always && customer && (
                    <Field label="نوع الرسالة" hint="العروض والدعوات تسويق ولو جاءت بعد طلب — وتصنيفها خدمةً يرفضه واتساب.">
                        <Select aria-label={t('نوع الرسالة')} value={d.purpose} onChange={(e) => set({ purpose: e.target.value as FlowDraft['purpose'] })} options={[{ value: 'service', label: t('إشعار عن طلب أو فاتورة') }, { value: 'marketing', label: t('عرض أو تسويق') }]} />
                    </Field>
                )}
                {marketing && (
                    <div className="rounded-[12px] bg-[#fffbeb] p-3">
                        <label className="flex items-start gap-2 text-[13px] leading-relaxed text-[#111]">
                            <input type="checkbox" className="mt-1 size-4 accent-[#111]" checked={d.consent} onChange={(e) => set({ consent: e.target.checked })} data-testid="flow-consent" />
                            {t('عملائي وافقوا على تلقي رسائلي التسويقية على واتساب.')}
                        </label>
                        <p className="mt-1 text-[12px] leading-relaxed text-[#6b7280]">{t('تُرسل بين 8 صباحًا و10 مساءً، ومعها زر لإيقافها.')}</p>
                        {err('consent')}
                    </div>
                )}
            </Step>
        </BuilderShell>
    );
}
