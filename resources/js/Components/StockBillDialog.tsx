import { useEffect, useMemo } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import { Check, Plus, Trash2 } from 'lucide-react';
import Field, { Select } from '@/Components/Field';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { money } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import { stockBillTotals, stockLineError, stockLineNet, type StockLine } from '@/lib/supplier-bills';
import type { PageProps } from '@/types';

interface Option {
    value: string | number;
    label: string;
}

interface Props {
    open: boolean;
    onClose: () => void;
    suppliers: Option[];
    branches: Option[];
    /** أصنافُ المتجر — تُجلب عند الفتح (`stockProducts`) */
    products: (Option & { cost: number })[] | undefined;
    today: string;
    /** نسبةُ ضريبة المتجر — يُظهرها المعاينُ وتُحسب على الخادم بقاعدة أوامر الشراء نفسِها */
    taxRate: number;
}

const blank = (): StockLine => ({ product_id: '', quantity: '1', cost: '', discount: '' });

const MESSAGE: Record<NonNullable<ReturnType<typeof stockLineError>>, string> = {
    product: 'اختر الصنف',
    quantity: 'الكمية يجب أن تكون عددًا صحيحًا أكبر من صفر',
    cost: 'تكلفة الوحدة غير صحيحة',
    discount: 'خصم البند أكبر من قيمته',
};

/**
 * سندُ مشترياتٍ مخزونية — بنودُه (صنف، كمّية، تكلفة وحدة، خصم) وفرعُه ومورّدُه.
 *
 * الحفظُ لا يحرّك رفًّا ولا كمّيةً ولا تكلفة: السندُ ينتظر الاعتماد، والاستلامُ الفعليّ المعتمَد وحدَه يغيّر المخزون
 * والتكلفة (`StockPurchases`). والضريبةُ بنسبة المتجر تُحسب على الخادم بقاعدة أوامر الشراء نفسِها، والمعاينةُ هنا
 * نسخةٌ منها. ولا يتغيّر سعرُ بيعٍ من هنا أبدًا.
 */
export default function StockBillDialog({ open, onClose, suppliers, branches, products, today, taxRate }: Props) {
    const t = useTranslate();
    const { context } = usePage<PageProps>().props;
    const m = (v: number) => money(v, context!.currency);

    const form = useForm({
        supplier_id: '',
        branch_id: branches[0] ? String(branches[0].value) : '',
        supplier_ref: '',
        issued_at: today,
        due_at: '',
        notes: '',
        items: [blank()] as StockLine[],
    });

    useEffect(() => {
        if (open && products === undefined) router.reload({ only: ['stockProducts'] });
    }, [open, products]);

    const lines = form.data.items;
    const totals = useMemo(() => stockBillTotals(lines, taxRate), [lines, taxRate]);
    const lineErrors = lines.map(stockLineError);
    const valid =
        form.data.supplier_id !== '' && form.data.branch_id !== '' && form.data.supplier_ref.trim() !== '' && lineErrors.every((e) => e === null) && totals.total > 0;

    const setLine = (i: number, patch: Partial<StockLine>) =>
        form.setData('items', lines.map((l, k) => (k === i ? { ...l, ...patch } : l)));

    const serverError = (form.errors as Record<string, string>).items;
    const fieldError = (k: string) => (form.errors as Record<string, string>)[k];

    return (
        <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>{t('سند مشتريات مخزونية')}</DialogTitle>
                    <DialogDescription>
                        {t('لا يتغيّر المخزون ولا التكلفة عند الحفظ — الاستلام الفعليّ المعتمَد وحدَه يغيّرهما.')}
                    </DialogDescription>
                </DialogHeader>

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (!valid) return;
                        form.transform((d) => ({
                            ...d,
                            due_at: d.due_at || null,
                            notes: d.notes || null,
                            items: d.items.map((l) => ({
                                product_id: l.product_id,
                                quantity: l.quantity,
                                cost: l.cost,
                                ...(l.discount.trim() !== '' ? { discount: l.discount } : {}),
                            })),
                        }));
                        form.post(route('admin.purchases.invoices.stock.store'), {
                            preserveScroll: true,
                            onSuccess: () => {
                                form.reset();
                                onClose();
                            },
                        });
                    }}
                    className="space-y-4 px-5 pb-5"
                >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field label="المورّد" htmlFor="sb-supplier" required error={fieldError('supplier_id')}>
                            <Select
                                id="sb-supplier"
                                placeholder="اختر المورّد"
                                value={form.data.supplier_id}
                                onChange={(e) => form.setData('supplier_id', e.target.value)}
                                options={suppliers}
                            />
                        </Field>
                        <Field label="الفرع" htmlFor="sb-branch" required hint="الفرع الذي تُستلم فيه البضاعة" error={fieldError('branch_id')}>
                            <Select
                                id="sb-branch"
                                value={form.data.branch_id}
                                onChange={(e) => form.setData('branch_id', e.target.value)}
                                options={branches}
                            />
                        </Field>
                        <Field label="رقم سند المورّد" htmlFor="sb-ref" required hint="رقمه عند المورّد كما هو على الورقة" error={fieldError('supplier_ref')}>
                            <Input id="sb-ref" dir="ltr" value={form.data.supplier_ref} onChange={(e) => form.setData('supplier_ref', e.target.value)} />
                        </Field>
                        <div className="grid grid-cols-2 gap-4">
                            <Field label="تاريخ السند" htmlFor="sb-date" required error={fieldError('issued_at')}>
                                <Input id="sb-date" type="date" dir="ltr" value={form.data.issued_at} onChange={(e) => form.setData('issued_at', e.target.value)} />
                            </Field>
                            <Field label="تاريخ الاستحقاق" htmlFor="sb-due" error={fieldError('due_at')}>
                                <Input id="sb-due" type="date" dir="ltr" value={form.data.due_at} onChange={(e) => form.setData('due_at', e.target.value)} />
                            </Field>
                        </div>
                    </div>

                    <div>
                        <h3 className="mb-2 text-[13px] font-bold text-[#111]">{t('البنود')}</h3>
                        <ul className="space-y-3">
                            {lines.map((l, i) => {
                                const err = lineErrors[i];
                                const shown = err !== null && (l.product_id !== '' || l.cost !== '');

                                return (
                                    <li key={i} className="rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-3">
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                                            <div className="sm:col-span-5">
                                                <Field label="الصنف" htmlFor={`sb-product-${i}`}>
                                                    <Select
                                                        id={`sb-product-${i}`}
                                                        placeholder={products === undefined ? 'جارٍ التحميل…' : 'اختر الصنف'}
                                                        value={l.product_id}
                                                        onChange={(e) => {
                                                            const p = products?.find((x) => String(x.value) === e.target.value);
                                                            setLine(i, { product_id: e.target.value, ...(l.cost === '' && p && p.cost > 0 ? { cost: String(p.cost) } : {}) });
                                                        }}
                                                        options={products ?? []}
                                                    />
                                                </Field>
                                            </div>
                                            <div className="sm:col-span-2">
                                                <Field label="الكمية" htmlFor={`sb-qty-${i}`}>
                                                    <Input id={`sb-qty-${i}`} type="number" min="1" step="1" dir="ltr" value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} />
                                                </Field>
                                            </div>
                                            <div className="sm:col-span-2">
                                                <Field label="تكلفة الوحدة" htmlFor={`sb-cost-${i}`}>
                                                    <Input id={`sb-cost-${i}`} type="number" min="0" step="0.001" dir="ltr" value={l.cost} onChange={(e) => setLine(i, { cost: e.target.value })} />
                                                </Field>
                                            </div>
                                            <div className="sm:col-span-2">
                                                <Field label="خصم البند" htmlFor={`sb-disc-${i}`}>
                                                    <Input id={`sb-disc-${i}`} type="number" min="0" step="0.001" dir="ltr" value={l.discount} onChange={(e) => setLine(i, { discount: e.target.value })} />
                                                </Field>
                                            </div>
                                            <div className="flex items-end justify-between gap-2 sm:col-span-1 sm:justify-end">
                                                <span className="text-[12px] tabular-nums text-[#6b7280] sm:hidden">{m(stockLineNet(l))}</span>
                                                {lines.length > 1 && (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        className="text-[#b91c1c]"
                                                        aria-label={t('حذف البند')}
                                                        onClick={() => form.setData('items', lines.filter((_, k) => k !== i))}
                                                    >
                                                        <Trash2 />
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                        <div className="mt-1 flex items-center justify-between text-[12px]">
                                            <span className="text-[#b91c1c]" role={shown ? 'alert' : undefined}>
                                                {shown && err ? t(MESSAGE[err]) : fieldError(`items.${i}.cost`) ?? fieldError(`items.${i}.quantity`) ?? ''}
                                            </span>
                                            <span className="hidden tabular-nums text-[#6b7280] sm:inline">{m(stockLineNet(l))}</span>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                        <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => form.setData('items', [...lines, blank()])}>
                            <Plus />
                            {t('إضافة بند')}
                        </Button>
                    </div>

                    <dl className="ms-auto max-w-xs space-y-1 rounded-[12px] bg-[#fafafa] p-3 text-[13px]">
                        <div className="flex justify-between">
                            <dt className="text-[#6b7280]">{t('المجموع قبل الضريبة')}</dt>
                            <dd className="tabular-nums">{m(totals.subtotal)}</dd>
                        </div>
                        <div className="flex justify-between">
                            <dt className="text-[#6b7280]">
                                {t('الضريبة')} ({taxRate}%)
                            </dt>
                            <dd className="tabular-nums">{m(totals.tax)}</dd>
                        </div>
                        <div className="flex justify-between border-t border-[var(--ui-border,#e8e8e8)] pt-1 font-bold">
                            <dt>{t('الإجمالي')}</dt>
                            <dd className="tabular-nums">{m(totals.total)}</dd>
                        </div>
                    </dl>

                    <Field label="ملاحظات" htmlFor="sb-notes" error={fieldError('notes')}>
                        <Input id="sb-notes" value={form.data.notes} onChange={(e) => form.setData('notes', e.target.value)} />
                    </Field>

                    {serverError && (
                        <p className="text-[12px] text-[#b91c1c]" role="alert">
                            {serverError}
                        </p>
                    )}

                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="ghost" onClick={onClose}>
                            {t('إلغاء')}
                        </Button>
                        <Button type="submit" loading={form.processing} disabled={!valid}>
                            <Check />
                            {t('حفظ سند المورّد')}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
