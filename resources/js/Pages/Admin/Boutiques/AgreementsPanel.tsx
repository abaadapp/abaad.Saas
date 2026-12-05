import { useState } from 'react';
import { useForm } from '@inertiajs/react';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Input } from '@/Components/ui/input';
import Field, { Select } from '@/Components/Field';
import { money } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import type { Currency } from '@/types';

/**
 * الأسعارُ المتّفق عليها مع البوتيك — سطورٌ بتاريخها ومرجعها لا تُعدَّل ولا تُحذف.
 *
 * يُرسم القسمُ حين يرسل الخادمُ `agreements` وحده: السياسةُ مشغّلةٌ لهذا المتجر ولمن يملك
 * فعلَها (`boutique.agreements`). والحسابُ والتحقّقُ في الخادم (`BoutiquePolicy::record`).
 */
export interface PriceAgreement {
    id: number;
    product: string | null;
    variant: string | null;
    price: number;
    starts_on: string;
    ends_on: string | null;
    reference: string;
    by: string | null;
    at: string | null;
    state: 'upcoming' | 'active' | 'ended';
}

const STATE: Record<PriceAgreement['state'], [string, 'warning' | 'success' | 'neutral']> = {
    upcoming: ['لم يبدأ بعد', 'warning'],
    active: ['ساري', 'success'],
    ended: ['انتهى', 'neutral'],
};

const today = () => new Date().toISOString().slice(0, 10);

export default function AgreementsPanel({ boutiqueId, agreements, products, currency }: {
    boutiqueId: number;
    agreements: PriceAgreement[];
    products: { id: number; name: string }[];
    currency: Currency;
}) {
    const t = useTranslate();
    const [open, setOpen] = useState(false);
    const form = useForm({ product_id: '', price: '', starts_on: today(), ends_on: '', reference: '' });
    const m = (v: number) => money(v, currency);

    const save = (e: React.FormEvent) => {
        e.preventDefault();
        if (form.processing) return;
        form.post(route('admin.boutiques.agreements.store', boutiqueId), {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                setOpen(false);
            },
        });
    };

    return (
        <Card className="mb-5 overflow-hidden" data-testid="boutique-agreements">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ui-border,#e8e8e8)] px-4 py-3">
                <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-semibold text-[#111]">{t('الأسعار المتفق عليها')}</h2>
                    <p className="mt-0.5 text-[12px] leading-5 text-[#6b7280]" data-testid="agreements-explain">
                        {t('السعر المتفق عليه هو السعر الذي تُحسب منه حصة البوتيك لصنفٍ من أصنافه، بدل السعر المكتوب في الفاتورة؛ فالخصم على المتجر وما زاد عن المتفق عليه للمتجر. يسري على ما يُباع بعد تسجيله فقط، ولا يغيّر شيئًا مما بيع قبله ولا ما صدر من ورقات. السطر لا يُعدَّل ولا يُحذف: لتغيير السعر سجّل سطرًا جديدًا بتاريخ سريانه، وللعرض المؤقت حدّد تاريخ نهايته عند التسجيل. ولا أثر لهذه الأسعار إلا ما دامت سياسة «السعر المتفق عليه» مشغّلة لمتجرك.')}
                    </p>
                </div>
                {!open && (
                    <Button size="sm" onClick={() => setOpen(true)} data-testid="agreement-add">
                        {t('إضافة سعر متفق عليه')}
                    </Button>
                )}
            </div>

            {open && (
                <form onSubmit={save} className="grid grid-cols-1 gap-4 border-b border-[var(--ui-border,#e8e8e8)] px-4 py-4 sm:grid-cols-2" data-testid="agreement-form">
                    <Field label="الصنف" required error={form.errors.product_id}>
                        <Select
                            value={form.data.product_id}
                            onChange={(e) => form.setData('product_id', e.target.value)}
                            options={products.map((p) => ({ value: String(p.id), label: p.name }))}
                            placeholder={t('اختر صنفًا من أصناف هذا البوتيك')}
                            aria-label={t('الصنف')}
                        />
                    </Field>
                    <Field label="السعر المتفق عليه" required error={form.errors.price}>
                        <Input
                            type="number"
                            min={0}
                            step="0.001"
                            value={form.data.price}
                            onChange={(e) => form.setData('price', e.target.value)}
                            dir="ltr"
                            aria-label={t('السعر المتفق عليه')}
                        />
                    </Field>
                    <Field label="يسري من" required error={form.errors.starts_on}>
                        <Input type="date" value={form.data.starts_on} onChange={(e) => form.setData('starts_on', e.target.value)} dir="ltr" aria-label={t('يسري من')} />
                    </Field>
                    <Field label="حتى" hint="اتركه فارغًا لسعرٍ دائم — وعرضٌ مؤقت يُحدَّد له يوم النهاية" error={form.errors.ends_on}>
                        <Input type="date" value={form.data.ends_on} onChange={(e) => form.setData('ends_on', e.target.value)} dir="ltr" aria-label={t('حتى')} />
                    </Field>
                    <Field label="مرجع الاتفاق" required hint="رقم الاتفاقية أو الرسالة التي اتُّفق فيها على السعر" error={form.errors.reference} className="sm:col-span-2">
                        <Input value={form.data.reference} onChange={(e) => form.setData('reference', e.target.value)} maxLength={255} aria-label={t('مرجع الاتفاق')} />
                    </Field>
                    <div className="flex flex-wrap gap-2 sm:col-span-2">
                        <Button type="submit" size="sm" disabled={form.processing || !form.data.product_id || !form.data.price || !form.data.reference.trim()}>
                            {t('سجّل السعر')}
                        </Button>
                        <Button type="button" size="sm" variant="outline" onClick={() => { form.reset(); form.clearErrors(); setOpen(false); }}>
                            {t('إلغاء')}
                        </Button>
                    </div>
                </form>
            )}

            {agreements.length === 0 ? (
                <p className="px-4 py-6 text-center text-[13px] text-[#6b7280]" data-testid="agreements-empty">{t('لا أسعار متفق عليها لهذا البوتيك بعد.')}</p>
            ) : (
                <ul className="divide-y divide-[var(--ui-border,#e8e8e8)]">
                    {agreements.map((a) => {
                        const [label, tone] = STATE[a.state];

                        return (
                            <li key={a.id} className="space-y-1 px-4 py-3 text-[13px]" data-testid={`agreement-${a.id}`}>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                    <span className="font-medium text-[#111]">{a.product ?? '—'}{a.variant ? ` · ${a.variant}` : ''}</span>
                                    <span className="tabular-nums font-semibold">{m(a.price)}</span>
                                    <Badge variant={tone}>{t(label)}</Badge>
                                </div>
                                <p className="text-[12px] leading-5 text-[#6b7280]">
                                    {a.ends_on
                                        ? t('من :from إلى :to', { from: a.starts_on, to: a.ends_on })
                                        : t('من :from — بلا نهاية', { from: a.starts_on })}
                                    {' · '}{t('المرجع: :ref', { ref: a.reference })}
                                    {' · '}{t('سجّله :by في :at', { by: a.by ?? '—', at: a.at ?? '' })}
                                </p>
                            </li>
                        );
                    })}
                </ul>
            )}
        </Card>
    );
}
