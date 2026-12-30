import { type FormEvent, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { Gift, Plus } from 'lucide-react';
import Field, { Select } from '@/Components/Field';
import { useConfirm } from '@/Components/ConfirmDialog';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { money } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import type { Currency } from '@/types';
import { CYCLE, type EntitlementRow, type OrderRow, OrdersTab } from '@/Pages/Platform/Subscriptions/Addons';

export interface BusinessAddons {
    policy: 'legacy' | 'addons_v1';
    entitlements: EntitlementRow[];
    orders: OrderRow[];
    grantable: { id: number; name: string; counted: boolean; kind?: 'addon' | 'integration' }[];
    /** ما يُطلب للتاجر بفاتورة — إضافاتُ باقته المؤهّلة، لسياسة الإضافات وحدها */
    orderable?: OrderableAddon[];
}

export interface OrderableAddon {
    id: number;
    name: string;
    pricing: 'paid' | 'free' | 'quote';
    kind?: 'addon' | 'integration';
    counted: boolean;
    prices: { monthly: number; semiannual: number; yearly: number } | null;
}

/**
 * إضافاتُ متجرٍ في ملفّه — سياستُه، وما يسري له وما انقضى، وطلباتُه، والمنح.
 *
 * كلُّ فعلٍ هنا يمرّ بالخادم (`Addons\AddonOrders`): المنحُ بسببٍ مكتوب، والإنهاءُ
 * بسببٍ مكتوب، والتجديدُ بفاتورة — ولا يُحذف شيءٌ من بيانات المتجر.
 */
export default function AddonsPanel({ businessId, data, currency }: { businessId: number; data: BusinessAddons; currency: Currency }) {
    const t = useTranslate();
    const [confirm, confirmDialog] = useConfirm();
    const [granting, setGranting] = useState(false);
    const [ordering, setOrdering] = useState(false);
    const [ending, setEnding] = useState<EntitlementRow | null>(null);

    const renew = async (row: EntitlementRow) => {
        if (
            await confirm({
                message: 'تصدر فاتورة تجديد «:n» بسعرها المتّفق، وتُمدّ الإضافة بتسجيل سدادها.',
                values: { n: row.addon.name },
                action: 'إصدار فاتورة التجديد',
            })
        ) {
            router.post(route('super-admin.businessAddons.renew', row.id), {}, { preserveScroll: true });
        }
    };

    const renews = (row: EntitlementRow) => router.put(route('super-admin.businessAddons.renews', row.id), { renews: !row.renews }, { preserveScroll: true });

    return (
        <div className="space-y-5 p-5" data-testid="business-addons">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[13px] text-[#4b4b4b]">
                    {t('سياسة التسعير')}:
                    <Badge variant={data.policy === 'addons_v1' ? 'primary' : 'neutral'} data-testid="business-policy">
                        {t(data.policy === 'addons_v1' ? 'سياسة الإضافات' : 'السياسة السابقة')}
                    </Badge>
                </div>
                <div className="flex flex-wrap gap-2">
                    {(data.orderable?.length ?? 0) > 0 && (
                        <Button size="sm" onClick={() => setOrdering(true)} data-testid="order-addon">
                            <Plus />
                            {t('طلب إضافة للتاجر')}
                        </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={() => setGranting(true)}>
                        <Gift />
                        {t('منح إضافة')}
                    </Button>
                </div>
            </div>

            {data.entitlements.length === 0 ? (
                <p className="text-[13px] text-[#9ca3af]">{t('لا إضافات لهذا المتجر.')}</p>
            ) : (
                <div className="divide-y divide-[var(--ui-border,#e8e8e8)] rounded-[12px] border border-[var(--ui-border,#e8e8e8)]">
                    {data.entitlements.map((row) => (
                        <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[13px]" data-testid="business-entitlement">
                            <div className="min-w-0">
                                <p className="font-semibold text-[#111]">
                                    {row.addon.name}
                                    {row.quantity > 1 && <span className="tabular-nums"> × {row.quantity}</span>}
                                </p>
                                <p className="mt-0.5 text-[12px] text-[#6b7280]">
                                    {t(row.source === 'grant' ? 'منحة' : 'شراء')} · {row.starts_at} → {row.ends_at ?? t('بلا نهاية')}
                                    {row.source === 'purchase' && row.cycle && ` · ${money(row.unit_price * row.quantity, currency)} ${t(CYCLE[row.cycle])}`}
                                    {row.reason && ` · ${row.reason}`}
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <Badge variant={row.cancelled_at ? 'danger' : row.active ? 'success' : 'neutral'}>
                                    {t(row.cancelled_at ? 'أُنهيت' : row.active ? 'سارية' : 'منقضية')}
                                </Badge>
                                {!row.cancelled_at && row.source === 'purchase' && row.cycle && (
                                    <>
                                        <Button size="sm" variant="outline" onClick={() => renews(row)}>
                                            {t(row.renews ? 'إيقاف التجديد' : 'إعادة التجديد')}
                                        </Button>
                                        {row.renews && (
                                            <Button size="sm" variant="outline" onClick={() => renew(row)}>
                                                {t('تجديد')}
                                            </Button>
                                        )}
                                    </>
                                )}
                                {!row.cancelled_at && row.active && (
                                    <Button size="sm" variant="outline" onClick={() => setEnding(row)}>
                                        {t('إنهاء')}
                                    </Button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <div>
                <p className="mb-2 text-[13px] font-bold text-[#111]">{t('طلبات الإضافات')}</p>
                <OrdersTab orders={data.orders.filter((o) => o.status === 'requested' || o.status === 'invoiced')} currency={currency} empty="لا طلبات مفتوحة لهذا المتجر." />
            </div>

            {ordering && <OrderDialog businessId={businessId} orderable={data.orderable ?? []} currency={currency} onClose={() => setOrdering(false)} />}
            {granting && <GrantDialog businessId={businessId} grantable={data.grantable} onClose={() => setGranting(false)} />}
            {ending && <EndDialog row={ending} onClose={() => setEnding(null)} />}
            {confirmDialog}
        </div>
    );
}

function GrantDialog({ businessId, grantable, onClose }: { businessId: number; grantable: BusinessAddons['grantable']; onClose: () => void }) {
    const t = useTranslate();
    const form = useForm({
        addon_id: '',
        quantity: '1',
        ends_at: '',
        reason: '',
    });
    const counted = grantable.find((a) => String(a.id) === form.data.addon_id)?.counted ?? false;

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post(route('super-admin.businesses.addons.grant', businessId), {
            preserveScroll: true,
            onSuccess: onClose,
        });
    };

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>{t('منح إضافة أو عرض خاص')}</DialogTitle>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-3 px-5 pb-5" data-testid="grant-form">
                    <Field label="الإضافة" required error={form.errors.addon_id}>
                        <Select
                            value={form.data.addon_id}
                            placeholder="اختر"
                            onChange={(e) => form.setData('addon_id', e.target.value)}
                            options={grantable.map((a) => ({
                                value: String(a.id),
                                label: a.name,
                            }))}
                        />
                    </Field>
                    {counted && (
                        <Field label="العدد" error={form.errors.quantity}>
                            <Input type="number" min="1" max="50" dir="ltr" value={form.data.quantity} onChange={(e) => form.setData('quantity', e.target.value)} />
                        </Field>
                    )}
                    <Field label="حتى تاريخ" required hint="المنحة مؤرّخة: تنتهي في يومها" error={form.errors.ends_at}>
                        <Input type="date" dir="ltr" value={form.data.ends_at} onChange={(e) => form.setData('ends_at', e.target.value)} />
                    </Field>
                    <Field label="السبب" required error={form.errors.reason}>
                        <Input value={form.data.reason} onChange={(e) => form.setData('reason', e.target.value)} />
                    </Field>
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={onClose}>
                            {t('إلغاء')}
                        </Button>
                        <Button type="submit" loading={form.processing}>
                            {t('منح')}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}

/**
 * طلبُ إضافةٍ يكتبه فريقُ أبعاد للتاجر — يُعتمد وتصدر فاتورتُه معًا (`AddonOrders::orderFor`).
 *
 * والإضافةُ تسري بتسجيل سداد فاتورتها، لا بهذا الطلب. و«حسب الطلب» تحتاج سعرًا،
 * وسعرٌ غيرُ سعر الكتالوج يحتاج سببًا.
 */
interface OrderRowDraft {
    addon_id: string;
    cycle: string;
    quantity: string;
    unit_price: string;
    note: string;
}

const emptyRow = (): OrderRowDraft => ({
    addon_id: '',
    cycle: 'monthly',
    quantity: '1',
    unit_price: '',
    note: '',
});

function OrderDialog({ businessId, orderable, currency, onClose }: { businessId: number; orderable: OrderableAddon[]; currency: Currency; onClose: () => void }) {
    const t = useTranslate();
    const form = useForm<{ items: OrderRowDraft[] }>({ items: [emptyRow()] });
    const rows = form.data.items;
    const errors = form.errors as Record<string, string>;
    const many = rows.length > 1;

    const setRow = (i: number, patch: Partial<OrderRowDraft>) =>
        form.setData(
            'items',
            rows.map((r, k) => (k === i ? { ...r, ...patch } : r)),
        );

    /** خطأُ حقلٍ في صفّه: `items.N.field` في الطلب المتعدّد، والحقلُ المسطّح في الطلب الواحد */
    const err = (i: number, field: string) => errors[`items.${i}.${field}`] ?? (!many ? errors[field] : undefined);

    const picked = (r: OrderRowDraft) => orderable.find((a) => String(a.id) === r.addon_id);
    const lineOf = (r: OrderRowDraft) => {
        const addon = picked(r);
        const catalog = addon?.prices ? addon.prices[r.cycle as 'monthly' | 'semiannual' | 'yearly'] : addon?.pricing === 'free' ? 0 : null;
        const unit = r.unit_price !== '' ? Number(r.unit_price) : catalog;
        const qty = addon?.counted ? Math.max(1, Number(r.quantity) || 1) : 1;

        return { addon, catalog, unit, qty };
    };
    const lines = rows.map(lineOf);
    const unpriced = lines.some((l) => l.unit == null);
    const total = lines.reduce((sum, l) => sum + (l.unit != null ? l.unit * l.qty : 0), 0);
    const ready = rows.every((r) => r.addon_id !== '');

    const submit = (e: FormEvent) => {
        e.preventDefault();
        if (!many) {
            // واحدةٌ: الطريقُ الأصليّ بحقوله المسطّحة كما كان
            const r = rows[0];
            form.transform(() => ({ addon_id: r.addon_id, cycle: r.cycle, quantity: r.quantity, unit_price: r.unit_price, note: r.note }) as never);
            form.post(route('super-admin.businesses.addons.order', businessId), { preserveScroll: true, onSuccess: onClose });
            return;
        }
        form.transform(
            (d) =>
                ({
                    items: d.items.map((r) => {
                        const addon = orderable.find((a) => String(a.id) === r.addon_id);

                        return {
                            addon_id: r.addon_id,
                            cycle: r.cycle,
                            ...(addon?.counted ? { quantity: r.quantity } : {}),
                            ...(r.unit_price !== '' ? { unit_price: r.unit_price } : {}),
                            ...(r.note !== '' ? { note: r.note } : {}),
                        };
                    }),
                }) as never,
        );
        form.post(route('super-admin.businesses.addons.order-many', businessId), { preserveScroll: true, onSuccess: onClose });
    };

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>{t('طلب إضافة للتاجر')}</DialogTitle>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-3 px-5 pb-5" data-testid="order-addon-form">
                    {rows.map((r, i) => {
                        const { addon, catalog } = lines[i];
                        // لا تُختار إضافةٌ مرّتين: ما اختير في صفٍّ آخر معطَّلٌ هنا
                        const taken = new Set(rows.filter((_, k) => k !== i).map((x) => x.addon_id));

                        return (
                            <div key={i} className={many ? 'space-y-3 rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-3' : 'space-y-3'} data-testid="order-addon-row">
                                {many && (
                                    <div className="flex items-center justify-between">
                                        <span className="text-[12px] font-semibold text-[#4b4b4b]">{t('إضافة :n', { n: i + 1 })}</span>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                form.setData(
                                                    'items',
                                                    rows.filter((_, k) => k !== i),
                                                )
                                            }
                                            data-testid="order-addon-remove"
                                        >
                                            {t('إزالة')}
                                        </Button>
                                    </div>
                                )}
                                <Field label="الإضافة" required error={err(i, 'addon_id')}>
                                    <Select
                                        value={r.addon_id}
                                        placeholder="اختر"
                                        onChange={(e) =>
                                            setRow(i, {
                                                addon_id: e.target.value,
                                            })
                                        }
                                        options={orderable.map((a) => ({
                                            value: String(a.id),
                                            label: a.name,
                                            disabled: taken.has(String(a.id)),
                                        }))}
                                    />
                                </Field>
                                <Field label="الدورة" required error={err(i, 'cycle')}>
                                    <Select
                                        value={r.cycle}
                                        onChange={(e) => setRow(i, { cycle: e.target.value })}
                                        options={[
                                            { value: 'monthly', label: 'شهري' },
                                            {
                                                value: 'semiannual',
                                                label: 'نصف سنوي',
                                            },
                                            { value: 'yearly', label: 'سنوي' },
                                        ]}
                                    />
                                </Field>
                                {addon?.counted && (
                                    <Field label="العدد" error={err(i, 'quantity')}>
                                        <Input
                                            type="number"
                                            min="1"
                                            max="50"
                                            dir="ltr"
                                            value={r.quantity}
                                            onChange={(e) =>
                                                setRow(i, {
                                                    quantity: e.target.value,
                                                })
                                            }
                                        />
                                    </Field>
                                )}
                                <Field
                                    label="سعر الوحدة"
                                    required={addon?.pricing === 'quote'}
                                    hint={
                                        catalog != null
                                            ? t('سعر الكتالوج: :p — اتركه فارغًا لاعتماده', {
                                                  p: money(catalog, currency),
                                              })
                                            : t('حسب الطلب: اكتب السعر المتّفق')
                                    }
                                    error={err(i, 'unit_price')}
                                >
                                    <Input
                                        type="number"
                                        step="0.001"
                                        min="0"
                                        dir="ltr"
                                        value={r.unit_price}
                                        onChange={(e) =>
                                            setRow(i, {
                                                unit_price: e.target.value,
                                            })
                                        }
                                    />
                                </Field>
                                {r.unit_price !== '' && catalog != null && Number(r.unit_price) !== catalog && (
                                    <Field label="سبب تغيير السعر" required error={err(i, 'note')}>
                                        <Input
                                            value={r.note}
                                            onChange={(e) =>
                                                setRow(i, {
                                                    note: e.target.value,
                                                })
                                            }
                                        />
                                    </Field>
                                )}
                                {err(i, 'addon') && <p className="text-[12px] text-[#b91c1c]">{err(i, 'addon')}</p>}
                            </div>
                        );
                    })}
                    {errors.items && <p className="text-[12px] text-[#b91c1c]">{errors.items}</p>}
                    {errors.addon && <p className="text-[12px] text-[#b91c1c]">{errors.addon}</p>}
                    {rows.length < Math.min(20, orderable.length) && (
                        <Button type="button" size="sm" variant="outline" onClick={() => form.setData('items', [...rows, emptyRow()])} data-testid="order-addon-add-row">
                            <Plus />
                            {t('أضف إضافة أخرى')}
                        </Button>
                    )}
                    {many && <p className="text-[12px] text-[#6b7280]">{t('عدّة إضافات في عملية واحدة: فاتورة واحدة وملحق واحد يوقَّع مرة')}</p>}
                    <p className="text-[13px] text-[#4b4b4b]" data-testid="order-addon-summary">
                        {unpriced
                            ? t('اكتب السعر قبل إصدار الفاتورة.')
                            : total > 0
                              ? t('تصدر فاتورة بمبلغ :a، وتسري الإضافة بتسجيل سدادها.', { a: money(total, currency) })
                              : t('بلا مبلغ — تُفعَّل الإضافة باعتماد هذا الطلب.')}
                    </p>
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={onClose}>
                            {t('إلغاء')}
                        </Button>
                        <Button type="submit" loading={form.processing} disabled={!ready}>
                            {t('إصدار الطلب والفاتورة')}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function EndDialog({ row, onClose }: { row: EntitlementRow; onClose: () => void }) {
    const t = useTranslate();
    const form = useForm({ reason: '' });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post(route('super-admin.businessAddons.end', row.id), {
            preserveScroll: true,
            onSuccess: onClose,
        });
    };

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>{t('إنهاء «:n» الآن', { n: row.addon.name })}</DialogTitle>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-3 px-5 pb-5">
                    <p className="text-[13px] text-[#4b4b4b]">{t('تتوقّف الإضافة اليوم، ولا يُحذف شيءٌ من بيانات المتجر — ولا يُردّ مبلغٌ تلقائيًّا.')}</p>
                    <Field label="السبب" required error={form.errors.reason}>
                        <Input value={form.data.reason} onChange={(e) => form.setData('reason', e.target.value)} />
                    </Field>
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={onClose}>
                            {t('إلغاء')}
                        </Button>
                        <Button type="submit" variant="danger" loading={form.processing}>
                            {t('إنهاء')}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
