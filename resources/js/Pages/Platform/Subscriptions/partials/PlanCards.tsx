import { type FormEvent, useState } from 'react';
import { useForm } from '@inertiajs/react';
import { Check, Layers, Pencil, Star } from 'lucide-react';
import Field, { Select } from '@/Components/Field';
import Toggle from '@/Components/Toggle';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input, Textarea } from '@/Components/ui/input';
import { money } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { Currency } from '@/types';

export interface PlanCard {
    id: number;
    name: string;
    name_en?: string | null;
    monthly: number;
    /** سعرُ نصف السنة المكتوب — والفراغُ ستّةُ أشهرٍ بسعر الشهر */
    semiannual?: number | null;
    yearly: number;
    /** نظامُ الإضافات مفتوح: الاشتراكُ الجديد بـ`new_price` وما فوقه للسياسة السابقة */
    addons_policy?: boolean;
    new_price?: { monthly: number; semiannual: number | null; yearly: number } | null;
    businesses?: number;
    /** تُعرض للاشتراكات الجديدة — وإيقافُها لا يمسّ مشتركًا */
    offered?: boolean;
    /** تُعرض لمن اختار أكثر من قطاع */
    combined?: boolean;
    color: string;
    popular: boolean;
    features: string[];
    /** سقوف الباقة — null يعني بلا حدّ */
    max_branches: number | null;
    max_employees: number | null;
    max_products: number | null;
    /**
     * ما تفتحه الباقة فعلًا — و`null` تعني «كلّ شيء» لا «لا شيء».
     *
     * الفرق بينهما هو الفرق بين باقةٍ لم تُضبط بعد وباقةٍ أُغلقت عمدًا.
     */
    capabilities: string[] | null;
    /** قطاعُ الباقة — يُختم عند إنشائها ولا يتبدّل (`Plan::booted`) */
    sector_id?: number | null;
}

type Prices = { monthly: number; semiannual?: number | null; yearly: number };

/** السعرُ الذي يدفعه المشتركُ الجديد — من نظام الإضافات إن فُتح، وإلّا سعرُ الباقة */
const priceOf = (p: PlanCard): Prices => (p.addons_policy && p.new_price ? p.new_price : p);

const halfYearOf = (p: Prices) => p.semiannual ?? Math.round(p.monthly * 6 * 1000) / 1000;

export interface CapabilityOption {
    key: string;
    label: string;
    hint: string;
}

export interface SectorChoice {
    id: number;
    name: string;
    active: boolean;
}

interface Props {
    plans: PlanCard[];
    capabilityOptions: CapabilityOption[];
    currency: Currency;
    /** قطاعُ الباقة الجديدة — من صفحة القطاع يُرسل معها */
    sectorId?: number;
    /** والقطاعاتُ يُختار منها في صفحة الباقات — حين يتعدّد القطاع وحده */
    sectors?: SectorChoice[];
    /** نافذةُ «باقة جديدة» — يفتحها زرُّ الصفحة التي تحمل البطاقات */
    creating: boolean;
    onCreatingChange: (open: boolean) => void;
}

/**
 * بطاقاتُ الباقات ونافذتُها — تقرؤها صفحةُ الباقات وتبويبُ باقات القطاع.
 *
 * مكانٌ واحدٌ لإدارة الباقة: الحفظُ ببابَي `plans.store` و`plans.update` نفسيهما،
 * والقطاعُ وحده ما تزيده صفحةُ القطاع على الباقة الجديدة.
 */
export default function PlanCards({ plans, capabilityOptions, currency, sectorId, sectors = [], creating, onCreatingChange }: Props) {
    const t = useTranslate();
    const [editing, setEditing] = useState<PlanCard | null>(null);
    // اسمُ القطاع تحت اسم الباقة — حين يتعدّد القطاع وحده
    const sectorName = sectors.length > 1 ? (id?: number | null) => sectors.find((s) => s.id === id)?.name : undefined;
    const close = () => {
        setEditing(null);
        onCreatingChange(false);
    };

    return (
        <>
            {plans.length === 0 ? (
                <Card className="px-5 py-16 text-center">
                    <Layers className="mx-auto size-8 text-[#d1d5db]" />
                    <p className="mt-3 font-medium text-[#111]">{t('لا توجد باقات بعد')}</p>
                    <p className="mt-1 text-[13px] text-[#9ca3af]">
                        {t('أضف أول باقة اشتراك لتظهر للشركات عند التسجيل.')}
                    </p>
                </Card>
            ) : (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {plans.map((plan) => (
                        <Card
                            key={plan.id}
                            className={cn(
                                'relative flex flex-col p-6',
                                plan.popular && 'ring-2 ring-[#111]',
                                plan.offered === false && 'opacity-75',
                            )}
                        >
                            {plan.popular && (
                                <span className="absolute -top-3 end-6 inline-flex items-center gap-1 rounded-full bg-[#111] px-3 py-1 text-[12px] font-semibold text-white">
                                    <Star className="size-3.5" />
                                    {t('الأكثر شيوعًا')}
                                </span>
                            )}

                            <div className="mb-4 flex items-center gap-3">
                                <span className="flex size-12 items-center justify-center rounded-[12px] bg-[#f2f2f0] text-[#4b4b4b]">
                                    <Layers className="size-6" />
                                </span>
                                <div className="min-w-0">
                                    <h3 className="text-[18px] font-bold text-[#111]">{t(plan.name)}</h3>
                                    {sectorName?.(plan.sector_id) && (
                                        <p className="text-[12px] text-[#9ca3af]">{t(sectorName(plan.sector_id)!)}</p>
                                    )}
                                    <div className="mt-1 flex flex-wrap gap-1.5">
                                        {plan.offered === false && <Badge variant="neutral">{t('موقوفة عن الاشتراكات الجديدة')}</Badge>}
                                        {plan.combined && <Badge variant="info">{t('تُعرض للقطاعين معًا')}</Badge>}
                                        {plan.businesses !== undefined && (
                                            <span className="text-[12px] text-[#9ca3af]">{t(':n شركة', { n: plan.businesses })}</span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="mb-1">
                                <span className="text-[28px] font-bold tabular-nums text-[#111]">
                                    {money(priceOf(plan).monthly, currency)}
                                </span>
                                <span className="ms-1 text-sm text-[#9ca3af]">{t('/ شهريًا')}</span>
                            </div>
                            <p className="text-sm text-[#6b7280]" data-testid={`plan-${plan.id}-cycles`}>
                                {money(halfYearOf(priceOf(plan)), currency)} {t('نصف سنويًا')} · {money(priceOf(plan).yearly, currency)} {t('سنويًا')}
                            </p>
                            <p className="mb-5 mt-1 text-[12px] text-[#9ca3af]">
                                {plan.addons_policy && plan.new_price
                                    ? t('سعر الاشتراكات الجديدة — ومتاجر السياسة السابقة: :p شهريًا', { p: money(plan.monthly, currency) })
                                    : ' '}
                            </p>

                            <ul className="mb-6 flex-1 space-y-3">
                                {plan.features.map((f) => (
                                    <li key={f} className="flex items-center gap-2 text-sm text-[#4b4b4b]">
                                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#f2f2f0] text-[#111]">
                                            <Check className="size-3.5" />
                                        </span>
                                        {t(f)}
                                    </li>
                                ))}
                            </ul>

                            <Button
                                variant={plan.popular ? 'primary' : 'outline'}
                                className="w-full"
                                onClick={() => setEditing(plan)}
                            >
                                <Pencil />
                                {t('تعديل الباقة')}
                            </Button>
                        </Card>
                    ))}
                </div>
            )}

            {(editing || creating) && (
                <PlanDialog
                    plan={editing}
                    options={capabilityOptions}
                    sectorId={sectorId}
                    sectors={sectors.filter((s) => s.active)}
                    onClose={close}
                />
            )}
        </>
    );
}

/**
 * نافذة الباقة — تُستخدم للإضافة والتعديل.
 *
 * نافذة التعديل في القالب كانت واجهة بلا أثر: قيمها ثابتة (الباقة الاحترافية
 * و24.900 …) مهما كانت الباقة المضغوطة، وبلا action، وزرّ الحفظ يعرض toast
 * نجاح فقط. صارت تُحمَّل من الباقة نفسها وتُرسل إلى plans.update.
 */
function PlanDialog({
    plan,
    options,
    sectorId,
    sectors,
    onClose,
}: {
    plan: PlanCard | null;
    options: CapabilityOption[];
    sectorId?: number;
    sectors: SectorChoice[];
    onClose: () => void;
}) {
    const t = useTranslate();
    // قطاعُ الباقة الجديدة يُختار حين يتعدّد ولم تأتِ من صفحة قطاع — والتعديلُ لا يمسّه
    const pickSector = !plan && !sectorId && sectors.length > 1;
    const form = useForm({
        name: plan?.name ?? '',
        name_en: plan?.name_en ?? '',
        monthly_price: plan ? String(plan.monthly) : '',
        semiannual_price: plan?.semiannual != null ? String(plan.semiannual) : '',
        new_price: {
            monthly: plan?.new_price ? String(plan.new_price.monthly) : '',
            semiannual: plan?.new_price?.semiannual != null ? String(plan.new_price.semiannual) : '',
            yearly: plan?.new_price ? String(plan.new_price.yearly) : '',
        },
        apply_price_to_existing: false,
        confirm_existing: false,
        for_new_subscriptions: plan?.offered ?? true,
        for_combined: plan?.combined ?? false,
        yearly_price: plan ? String(plan.yearly) : '',
        color: plan?.color ?? 'primary',
        features: (plan?.features ?? []).join('\n'),
        is_popular: plan?.popular ?? false,
        max_branches: plan?.max_branches != null ? String(plan.max_branches) : '',
        max_employees: plan?.max_employees != null ? String(plan.max_employees) : '',
        max_products: plan?.max_products != null ? String(plan.max_products) : '',
        /*
         * والباقةُ التي لم تُضبط قدراتُها تُقرأ مفتوحةً كلَّها.
         *
         * فتُملأ المربّعات كما تعمل الباقة اليوم لا فارغة: من فتح النافذة
         * ليُغيّر سعرًا وحفظ، يحفظ ما يراه — ولو رآها فارغةً لأقفل على تجّاره
         * كلَّ شيءٍ بضغطةٍ لم يقصدها.
         */
        capabilities: plan?.capabilities ?? options.map((o) => o.key),
        sector_id: sectorId ? String(sectorId) : '',
    });

    // نظامُ الإضافات مفتوح: للباقة سعران — الجديدُ يُكتب أوّلًا، والسابقُ تحته لمتاجره
    const twoPrices = !!plan?.addons_policy;
    const errs = form.errors as Record<string, string | undefined>;

    const toggleCapability = (key: string, on: boolean) =>
        form.setData(
            'capabilities',
            on ? [...form.data.capabilities, key] : form.data.capabilities.filter((k) => k !== key),
        );

    const submit = (e: FormEvent) => {
        e.preventDefault();
        const done = { onSuccess: () => onClose() };
        if (plan) {
            form.transform(({ sector_id: _sector, new_price, ...data }) => ({
                ...data,
                ...(twoPrices && new_price.monthly && new_price.yearly ? { new_price: { ...new_price, semiannual: new_price.semiannual || null } } : {}),
            }));
            form.put(route('super-admin.plans.update', plan.id), done);
        } else {
            form.transform(({ new_price: _new, apply_price_to_existing: _a, confirm_existing: _c, ...data }) => (data.sector_id ? data : { ...data, sector_id: undefined }));
            form.post(route('super-admin.plans.store'), done);
        }
    };

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-lg">
                <DialogHeader>
                    <DialogTitle>{t(plan ? 'تعديل الباقة' : 'إضافة باقة اشتراك جديدة')}</DialogTitle>
                </DialogHeader>

                <form onSubmit={submit} className="space-y-4 px-5 pb-5">
                    {pickSector && (
                        <Field label="القطاع" required error={(form.errors as Record<string, string | undefined>).sector_id}>
                            <Select
                                value={form.data.sector_id}
                                onChange={(e) => form.setData('sector_id', e.target.value)}
                                options={sectors.map((s) => ({ label: s.name, value: String(s.id) }))}
                                placeholder="اختر القطاع…"
                                aria-label={t('القطاع')}
                            />
                        </Field>
                    )}

                    <Field label="اسم الباقة" required error={form.errors.name}>
                        <Input
                            value={form.data.name}
                            onChange={(e) => form.setData('name', e.target.value)}
                            placeholder={t('مثال: الباقة الاحترافية')}
                            required
                        />
                    </Field>

                    <Field label="اسم الباقة بالإنجليزيّة" error={form.errors.name_en}>
                        <Input
                            value={form.data.name_en}
                            onChange={(e) => form.setData('name_en', e.target.value)}
                            placeholder="Professional plan"
                            dir="ltr"
                            maxLength={100}
                        />
                    </Field>

                    {twoPrices && (
                        <fieldset data-testid="plan-new-price">
                            <legend className="mb-2 text-sm font-medium text-[#374151]">{t('سعر الاشتراكات الجديدة')}</legend>
                            <div className="grid grid-cols-3 gap-3">
                                {(
                                    [
                                        ['monthly', 'شهري'],
                                        ['semiannual', 'نصف سنوي'],
                                        ['yearly', 'سنوي'],
                                    ] as const
                                ).map(([key, label]) => (
                                    <Field key={key} label={label} error={errs[`new_price.${key}`]}>
                                        <Input
                                            type="number"
                                            step="0.001"
                                            min="0"
                                            dir="ltr"
                                            value={form.data.new_price[key]}
                                            placeholder={key === 'semiannual' && form.data.new_price.monthly ? String(Math.round(Number(form.data.new_price.monthly) * 6000) / 1000) : undefined}
                                            onChange={(e) => form.setData('new_price', { ...form.data.new_price, [key]: e.target.value })}
                                        />
                                    </Field>
                                ))}
                            </div>
                        </fieldset>
                    )}

                    {twoPrices && <p className="-mb-2 text-sm font-medium text-[#374151]">{t('سعر متاجر السياسة السابقة')}</p>}
                    <div className="grid grid-cols-3 gap-3">
                        <Field label="السعر الشهري" required error={form.errors.monthly_price}>
                            <Input
                                type="number"
                                step="0.001"
                                min="0"
                                dir="ltr"
                                value={form.data.monthly_price}
                                onChange={(e) => form.setData('monthly_price', e.target.value)}
                                required
                            />
                        </Field>
                        <Field label="نصف السنوي" error={errs.semiannual_price}>
                            <Input
                                type="number"
                                step="0.001"
                                min="0"
                                dir="ltr"
                                value={form.data.semiannual_price}
                                placeholder={form.data.monthly_price ? String(Math.round(Number(form.data.monthly_price) * 6000) / 1000) : undefined}
                                onChange={(e) => form.setData('semiannual_price', e.target.value)}
                            />
                        </Field>
                        <Field label="السعر السنوي" required error={form.errors.yearly_price}>
                            <Input
                                type="number"
                                step="0.001"
                                min="0"
                                dir="ltr"
                                value={form.data.yearly_price}
                                onChange={(e) => form.setData('yearly_price', e.target.value)}
                                required
                            />
                        </Field>
                    </div>

                    <p className="text-[12px] text-[#9ca3af]">{t('نصف السنوي فارغًا = ستّة أشهر بالسعر الشهري.')}</p>
                    {plan && (
                        <label className="flex cursor-pointer items-start justify-between gap-3 rounded-[12px] border border-[var(--ui-border,#e8e8e8)] px-4 py-3">
                            <span>
                                <span className="block text-sm font-medium text-[#374151]">{t('طبّق السعر الجديد على المشتركين الحاليين عند تجديدهم')}</span>
                                <span className="mt-0.5 block text-[12px] text-[#9ca3af]">{t('بدونه يبقى كل مشترك على سعره، والجديد للاشتراكات الجديدة وحدها.')}</span>
                            </span>
                            <input
                                type="checkbox"
                                className="mt-0.5 size-5 rounded accent-[#111]"
                                checked={form.data.apply_price_to_existing}
                                onChange={(e) => form.setData('apply_price_to_existing', e.target.checked)}
                            />
                        </label>
                    )}

                    <div className="divide-y divide-[var(--ui-border,#e8e8e8)] rounded-[12px] border border-[var(--ui-border,#e8e8e8)] px-4 py-1">
                        <Toggle on={form.data.for_new_subscriptions} label="تُعرض للاشتراكات الجديدة" hint="إيقافها لا يمسّ من هو مشترك فيها — يعمل ويجدّد" onChange={(v) => form.setData('for_new_subscriptions', v)} />
                        <Toggle on={form.data.for_combined} label="تُعرض لمن اختار أكثر من قطاع" hint="اشتراك واحد يغطي القطاعين" onChange={(v) => form.setData('for_combined', v)} />
                    </div>

                    {/*
                        السقوف: تُكتب في «المزايا» نصًّا ويقرؤها التاجر وعدًا،
                        وما كان يفرضها شيء لأن الحقول لم تكن في هذه النافذة —
                        فتُولد كل باقةٍ جديدة بلا حدّ.
                    */}
                    <fieldset>
                        <legend className="mb-2 text-sm font-medium text-[#374151]">
                            {t('السقوف — تُفرض عند الإنشاء')}
                        </legend>
                        <div className="grid grid-cols-3 gap-3">
                            {(
                                [
                                    ['max_branches', 'الفروع'],
                                    ['max_employees', 'الموظفون'],
                                    ['max_products', 'المنتجات'],
                                ] as const
                            ).map(([key, label]) => (
                                <Field key={key} label={label} error={form.errors[key]}>
                                    <Input
                                        type="number"
                                        min="1"
                                        dir="ltr"
                                        placeholder={t('بلا حدّ')}
                                        value={form.data[key]}
                                        onChange={(e) => form.setData(key, e.target.value)}
                                    />
                                </Field>
                            ))}
                        </div>
                        <p className="mt-1.5 text-[12px] text-[#9ca3af]">
                            {t('الفراغ يعني بلا حدّ — واكتبه فراغًا عن قصد لا سهوًا.')}
                        </p>
                    </fieldset>

                    <Field label="اللون" error={form.errors.color}>
                        <Select
                            value={form.data.color}
                            onChange={(e) => form.setData('color', e.target.value)}
                            options={[
                                { label: 'أساسي', value: 'primary' },
                                { label: 'ثانوي', value: 'secondary' },
                            ]}
                        />
                    </Field>

                    {/*
                        القدرات فوق المزايا لا تحتها.

                        `features` سطورٌ حرّة تُقرأ في صفحة التسعير ولا يقرؤها
                        حارس: «تقارير متقدمة» كلمةٌ تُكتب ولا تعمل. وهذه هي ما
                        يُفتح ويُغلق فعلًا — فتُوضع قبلها كي لا يُظنّ أنّ كتابة
                        السطر تكفي.
                    */}
                    <fieldset>
                        <legend className="mb-2 text-sm font-medium text-[#374151]">
                            {t('ما تفتحه الباقة — يُفرض في النظام')}
                        </legend>
                        <div className="divide-y divide-[var(--ui-border,#e8e8e8)] rounded-[12px] border border-[var(--ui-border,#e8e8e8)]">
                            {options.map((o) => (
                                <label
                                    key={o.key}
                                    className="flex cursor-pointer items-start justify-between gap-3 px-4 py-3"
                                >
                                    <span className="min-w-0">
                                        <span className="block text-sm font-medium text-[#374151]">
                                            {t(o.label)}
                                        </span>
                                        <span className="mt-0.5 block text-[12px] text-[#9ca3af]">
                                            {t(o.hint)}
                                        </span>
                                    </span>
                                    <input
                                        type="checkbox"
                                        checked={form.data.capabilities.includes(o.key)}
                                        onChange={(e) => toggleCapability(o.key, e.target.checked)}
                                        className="mt-0.5 size-5 shrink-0 rounded accent-[#111]"
                                    />
                                </label>
                            ))}
                        </div>
                        <p className="mt-1.5 text-[12px] text-[#9ca3af]">
                            {t('المرفوعة تُردّ بـ403 عند التاجر مع رسالةٍ تدلّه على الترقية.')}
                        </p>
                    </fieldset>

                    <Field label="المزايا (ميزة في كل سطر)" error={form.errors.features}>
                        <Textarea
                            rows={5}
                            value={form.data.features}
                            onChange={(e) => form.setData('features', e.target.value)}
                            placeholder={`${t('3 فروع')}\n${t('الموقع الإلكتروني')}\n${t('التقارير المتقدّمة')}`}
                        />
                    </Field>

                    <label className="flex cursor-pointer items-center justify-between rounded-[12px] border border-[var(--ui-border,#e8e8e8)] px-4 py-3">
                        <span className="text-sm font-medium text-[#374151]">
                            {t('باقة مميّزة (الأكثر شيوعًا)')}
                        </span>
                        <input
                            type="checkbox"
                            checked={form.data.is_popular}
                            onChange={(e) => form.setData('is_popular', e.target.checked)}
                            className="size-5 rounded accent-[#111]"
                        />
                    </label>

                    {(errs.confirm_existing || form.data.confirm_existing) && (
                        <label className="flex cursor-pointer items-start gap-3 rounded-[12px] border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-[13px] text-[#92400e]" role="alert">
                            <input
                                type="checkbox"
                                className="mt-0.5 size-5 shrink-0 rounded accent-[#111]"
                                checked={form.data.confirm_existing}
                                onChange={(e) => form.setData('confirm_existing', e.target.checked)}
                            />
                            <span>{errs.confirm_existing ?? t('يسري التضييق على الشركات القائمة عليها أيضًا.')}</span>
                        </label>
                    )}

                    <div className="flex justify-end gap-2 pt-1">
                        <Button type="button" variant="outline" onClick={onClose}>
                            {t('إلغاء')}
                        </Button>
                        <Button type="submit" loading={form.processing}>
                            {t(plan ? 'حفظ التغييرات' : 'إضافة الباقة')}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
