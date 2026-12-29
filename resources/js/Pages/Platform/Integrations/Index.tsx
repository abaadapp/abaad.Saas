import { type FormEvent, useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import { Blocks, Pencil, Plus, Settings2 } from 'lucide-react';
import PlatformLayout from '@/Layouts/PlatformLayout';
import PageHeader from '@/Components/PageHeader';
import SmartLink from '@/Components/SmartLink';
import Tabs from '@/Components/Tabs';
import Field, { Select } from '@/Components/Field';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input, Textarea } from '@/Components/ui/input';
import { money } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import type { Currency, PageProps } from '@/types';
import { CYCLE, halfYear, OrdersTab, priceText, SectorPicker, type CatalogAddon, type EntitlementRow, type OrderRow } from '../Subscriptions/Addons';

export type Technical = 'live' | 'open' | 'service' | 'planned';

export interface IntegrationApp extends CatalogAddon {
    technical: Technical;
    sellable: boolean;
    app_status: 'available' | 'paused' | 'coming_soon';
    activation_terms: string | null;
    renewal_terms: string | null;
    companies: EntitlementRow[];
}

interface Props {
    apps: IntegrationApp[];
    plans: { id: number; name: string; sector_id: number | null }[];
    sectors: { id: number; name: string }[];
    orders: OrderRow[];
    currency: Currency;
}

/** ما يقوله الكودُ عن التطبيق — لا يكتبه المدير (`IntegrationApps::technical`) */
export const TECHNICAL: Record<Technical, { label: string; hint: string; variant: 'success' | 'info' | 'neutral' | 'warning' }> = {
    live: { label: 'يعمل في النظام', hint: 'الاشتراك فيه يفتح شاشة ربطه في لوحة التاجر', variant: 'success' },
    open: { label: 'متاح لكل الباقات', hint: 'بنية دفع مفتوحة لكل المتاجر — لا تُباع', variant: 'info' },
    service: { label: 'خدمة يقدّمها الفريق', hint: 'تُفوتَر وتُقدَّم باليد — لا تفتح شيئًا في النظام', variant: 'warning' },
    planned: { label: 'لم يُنفَّذ بعد', hint: 'لا يُعرض متاحًا ولا يُباع حتى يُبنى', variant: 'neutral' },
};

const STATUS: Record<IntegrationApp['app_status'], string> = { available: 'متاح', paused: 'موقوف', coming_soon: 'قريبًا' };

/**
 * التطبيقاتُ التكامليّة — من يحقّ له كلُّ تطبيقٍ وبكم، ومن اشترك فيه وحتى متى.
 *
 * والربطُ التقنيّ (Meta وPaymob) ليس هنا: يضبطه التاجرُ من لوحته، وإعداداتُ المنصّة في «الإعدادات».
 */
export default function IntegrationsIndex() {
    const { apps, plans, sectors, orders, currency } = usePage<PageProps<Props>>().props;
    const t = useTranslate();
    const [tab, setTab] = useState('apps');
    const [editing, setEditing] = useState<IntegrationApp | 'new' | null>(null);
    const companies = apps.flatMap((a) => a.companies);

    return (
        <PlatformLayout title="التطبيقات التكاملية">
            <PageHeader
                title="التطبيقات التكاملية"
                subtitle={t('استحقاقها التجاري وأسعارها ومشتركوها — والربط التقني يبقى في إعداداته، ولا يُربط شيءٌ من هنا')}
                actions={
                    <>
                        <Button variant="outline" asChild>
                            <SmartLink routeName="super-admin.settings.index" href={route('super-admin.settings.index')}>
                                <Settings2 />
                                {t('إعدادات الربط')}
                            </SmartLink>
                        </Button>
                        <Button onClick={() => setEditing('new')}>
                            <Plus />
                            {t('تطبيق جديد')}
                        </Button>
                    </>
                }
            />

            <Tabs
                className="mb-5"
                current={tab}
                onChange={setTab}
                tabs={[
                    { key: 'apps', label: 'التطبيقات', count: apps.length },
                    { key: 'companies', label: 'الشركات المشتركة', count: companies.length },
                    { key: 'orders', label: 'الطلبات', count: orders.length, alert: orders.some((o) => o.status === 'requested') },
                ]}
            />

            {tab === 'apps' && (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" data-testid="apps">
                    {apps.map((a) => (
                        <Card key={a.id} className="flex flex-col gap-3 p-5" data-testid={`app-${a.code}`}>
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex min-w-0 items-start gap-3">
                                    <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[#f2f2f0]">
                                        <Blocks className="size-5" />
                                    </span>
                                    <div className="min-w-0">
                                        <h3 className="text-[15px] font-bold text-[#111]">{t(a.name)}</h3>
                                        {a.name_en && (
                                            <p dir="ltr" className="text-start text-[12px] text-[#9ca3af]">
                                                {a.name_en}
                                            </p>
                                        )}
                                    </div>
                                </div>
                                <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                                    <Badge variant={TECHNICAL[a.technical].variant}>{t(TECHNICAL[a.technical].label)}</Badge>
                                    {a.app_status !== 'available' && <Badge variant="neutral">{t(STATUS[a.app_status])}</Badge>}
                                </div>
                            </div>
                            <p className="text-[13px] leading-relaxed text-[#6b7280]">{a.description || t(TECHNICAL[a.technical].hint)}</p>
                            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
                                <dt className="text-[#9ca3af]">{t('السعر')}</dt>
                                <dd className="tabular-nums text-[#111]">
                                    {a.technical === 'open' ? t('مشمول') : a.technical === 'planned' ? '—' : priceText(a, currency, t)}
                                    {(a.setup_fee ?? 0) > 0 && ` · ${t('تأسيس')} ${money(a.setup_fee!, currency)}`}
                                </dd>
                                <dt className="text-[#9ca3af]">{t('القطاعات')}</dt>
                                <dd className="text-[#111]">
                                    {(a.sectors?.length ?? 0) === 0
                                        ? t('كل القطاعات')
                                        : sectors
                                              .filter((s) => a.sectors!.includes(s.id))
                                              .map((s) => t(s.name))
                                              .join('، ')}
                                </dd>
                                <dt className="text-[#9ca3af]">{t('المشتركون')}</dt>
                                <dd className="tabular-nums text-[#111]">{a.subscribers}</dd>
                            </dl>
                            <div className="mt-auto flex justify-end">
                                <Button size="sm" variant="outline" onClick={() => setEditing(a)} data-testid={`app-edit-${a.code}`}>
                                    <Pencil />
                                    {t('تعديل')}
                                </Button>
                            </div>
                        </Card>
                    ))}
                </div>
            )}

            {tab === 'companies' && (
                <Card className="divide-y divide-[var(--ui-border,#e8e8e8)]" data-testid="app-companies">
                    {companies.length === 0 && <p className="p-5 text-[13px] text-[#9ca3af]">{t('لا شركة مشتركة في تطبيقٍ بعد.')}</p>}
                    {companies.map((c) => (
                        <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-[13px]">
                            <div className="min-w-0">
                                <SmartLink routeName="super-admin.businesses.show" href={route('super-admin.businesses.show', c.business!.id)} className="font-semibold text-[#111] hover:underline">
                                    {c.business!.name}
                                </SmartLink>
                                <p className="mt-0.5 text-[12px] text-[#6b7280]">
                                    {t(c.addon.name)} · {t(c.source === 'grant' ? 'منحة' : 'شراء')} · {c.starts_at} → {c.ends_at ?? t('بلا نهاية')}
                                    {c.source === 'purchase' && c.cycle && ` · ${money(c.unit_price * c.quantity, currency)} ${t(CYCLE[c.cycle])}`}
                                </p>
                            </div>
                            <Badge variant={c.cancelled_at ? 'danger' : c.active ? 'success' : 'neutral'}>{t(c.cancelled_at ? 'أُنهيت' : c.active ? 'سارية' : 'منقضية')}</Badge>
                        </div>
                    ))}
                </Card>
            )}

            {tab === 'orders' && <OrdersTab orders={orders} currency={currency} empty="لا طلبات مفتوحة للتطبيقات." />}

            {editing && <AppDialog app={editing === 'new' ? null : editing} plans={plans} sectors={sectors} onClose={() => setEditing(null)} />}
        </PlatformLayout>
    );
}

function AppDialog({ app, plans, sectors, onClose }: { app: IntegrationApp | null; plans: Props['plans']; sectors: Props['sectors']; onClose: () => void }) {
    const t = useTranslate();
    const technical: Technical = app?.technical ?? 'service';
    const form = useForm({
        name: app?.name ?? '',
        name_en: app?.name_en ?? '',
        description: app?.description ?? '',
        description_en: app?.description_en ?? '',
        pricing: app?.pricing ?? 'quote',
        monthly_price: app?.monthly_price?.toString() ?? '',
        semiannual_price: app?.semiannual_own?.toString() ?? '',
        yearly_price: app?.yearly_price?.toString() ?? '',
        setup_fee: app?.setup_fee?.toString() ?? '',
        app_status: app?.app_status ?? 'available',
        for_sale: app?.for_sale ?? false,
        activation_terms: app?.activation_terms ?? '',
        renewal_terms: app?.renewal_terms ?? '',
        plans: Object.fromEntries(plans.map((p) => [String(p.id), app?.plans[String(p.id)] ?? (app ? '' : 'eligible')])) as Record<string, string>,
        sectors: app?.sectors ?? [],
    });
    const { data, errors, setData } = form;
    const price = (key: 'monthly_price' | 'semiannual_price' | 'yearly_price' | 'setup_fee', label: string, hint?: string) => (
        <Field label={label} error={errors[key]} hint={hint}>
            <Input
                type="number"
                step="0.001"
                min="0"
                dir="ltr"
                value={data[key]}
                placeholder={key === 'semiannual_price' && data.monthly_price ? String(halfYear(Number(data.monthly_price))) : undefined}
                onChange={(e) => setData(key, e.target.value)}
            />
        </Field>
    );

    const submit = (e: FormEvent) => {
        e.preventDefault();
        const options = { preserveScroll: true, onSuccess: onClose };
        if (app) form.put(route('super-admin.integrations.update', app.id), options);
        else form.post(route('super-admin.integrations.store'), options);
    };

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-xl">
                <DialogHeader>
                    <DialogTitle>{t(app ? 'تعديل التطبيق' : 'تطبيق جديد')}</DialogTitle>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4 px-5 pb-5" data-testid="app-form">
                    <p className="rounded-[12px] bg-[#f7f7f5] px-4 py-3 text-[13px] text-[#4b4b4b]">
                        <Badge className="me-1.5" variant={TECHNICAL[technical].variant}>
                            {t(TECHNICAL[technical].label)}
                        </Badge>
                        {t(TECHNICAL[technical].hint)}
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="الاسم بالعربية" required error={errors.name}>
                            <Input value={data.name} onChange={(e) => setData('name', e.target.value)} />
                        </Field>
                        <Field label="الاسم بالإنجليزية" error={errors.name_en}>
                            <Input dir="ltr" value={data.name_en} onChange={(e) => setData('name_en', e.target.value)} />
                        </Field>
                        <Field label="الوصف" error={errors.description}>
                            <Textarea rows={2} value={data.description} onChange={(e) => setData('description', e.target.value)} />
                        </Field>
                        <Field label="الوصف بالإنجليزية" error={errors.description_en}>
                            <Textarea dir="ltr" rows={2} value={data.description_en} onChange={(e) => setData('description_en', e.target.value)} />
                        </Field>
                        <Field label="حالة التطبيق" error={errors.app_status}>
                            <Select
                                value={data.app_status}
                                onChange={(e) => setData('app_status', e.target.value as IntegrationApp['app_status'])}
                                options={(Object.keys(STATUS) as IntegrationApp['app_status'][]).map((s) => ({ value: s, label: STATUS[s], disabled: s === 'available' && technical === 'planned' }))}
                            />
                        </Field>
                        <Field label="التسعير" error={errors.pricing}>
                            <Select
                                value={data.pricing}
                                onChange={(e) => setData('pricing', e.target.value as IntegrationApp['pricing'])}
                                options={[
                                    { value: 'paid', label: 'مدفوع' },
                                    { value: 'quote', label: 'حسب الطلب' },
                                    { value: 'free', label: 'مجاني' },
                                ]}
                            />
                        </Field>
                    </div>
                    {data.pricing === 'paid' && (
                        <div className="grid grid-cols-3 gap-3">
                            {price('monthly_price', 'شهري')}
                            {price('semiannual_price', 'نصف سنوي', 'فارغًا = 6 أشهر')}
                            {price('yearly_price', 'سنوي')}
                        </div>
                    )}
                    {price('setup_fee', 'رسوم التأسيس (مرة واحدة)', 'لا تتكرّر مع التجديد')}
                    <SectorPicker sectors={sectors} value={data.sectors} onChange={(v) => setData('sectors', v)} />
                    <fieldset className="space-y-2">
                        <legend className="mb-1 text-sm font-medium text-[#374151]">{t('الباقات المسموح لها')}</legend>
                        <div className="grid gap-3 sm:grid-cols-2">
                            {plans.map((p) => (
                                <Field key={p.id} label={p.name}>
                                    <Select
                                        value={data.plans[String(p.id)]}
                                        placeholder="غير متاح"
                                        aria-label={p.name}
                                        onChange={(e) => setData('plans', { ...data.plans, [String(p.id)]: e.target.value })}
                                        options={[
                                            { value: 'eligible', label: 'إضافة مدفوعة' },
                                            // حارسُ واتساب وإنستقرام يقرأ الاشتراكَ وحدَه: «مشمول» لا يفتحهما
                                            { value: 'included', label: 'مشمول', disabled: app?.capability != null },
                                        ]}
                                    />
                                </Field>
                            ))}
                        </div>
                        {errors.plans && (
                            <p role="alert" className="text-[12px] text-[#b91c1c]">
                                {errors.plans}
                            </p>
                        )}
                    </fieldset>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="شروط التفعيل" error={errors.activation_terms}>
                            <Textarea rows={2} value={data.activation_terms} onChange={(e) => setData('activation_terms', e.target.value)} />
                        </Field>
                        <Field label="شروط التجديد" error={errors.renewal_terms}>
                            <Textarea rows={2} value={data.renewal_terms} onChange={(e) => setData('renewal_terms', e.target.value)} />
                        </Field>
                    </div>
                    <label className="flex cursor-pointer items-center justify-between rounded-[12px] border border-[var(--ui-border,#e8e8e8)] px-4 py-3">
                        <span>
                            <span className="block text-sm font-medium text-[#374151]">{t('يُعرض للبيع')}</span>
                            <span className="block text-[12px] text-[#9ca3af]">{t('للشركات ذات الاشتراك الفعّال وحدها — لا يُباع مستقلًّا عن أبعاد')}</span>
                        </span>
                        <input
                            type="checkbox"
                            className="size-5 rounded accent-[#111]"
                            checked={data.for_sale}
                            disabled={technical === 'planned' || technical === 'open' || data.app_status !== 'available'}
                            onChange={(e) => setData('for_sale', e.target.checked)}
                        />
                    </label>
                    {errors.for_sale && <p className="text-[12px] text-[#b91c1c]">{errors.for_sale}</p>}
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={onClose}>
                            {t('إلغاء')}
                        </Button>
                        <Button type="submit" loading={form.processing}>
                            {t('حفظ')}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
