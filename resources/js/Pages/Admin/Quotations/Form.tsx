import { useForm, usePage } from '@inertiajs/react';
import { Plus, Trash2 } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import BackLink from '@/Components/BackLink';
import Field, { Select } from '@/Components/Field';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { money } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';

interface Line {
    product_id: number | null;
    description: string;
    quantity: number | string;
    unit: string | null;
    unit_price: number | string;
    discount: number | string;
}

interface Props {
    quotation: {
        id: number;
        number: string;
        customer_id: number | null;
        project_id: number | null;
        issued_at: string | null;
        valid_until: string | null;
        attention_to: string | null;
        subject: string | null;
        notes: string | null;
        terms: string | null;
        items: Line[];
    } | null;
    preset?: { customer_id: number | null; project_id: number | null };
    customers: { id: number; name: string; contact_person: string | null }[];
    projects: { id: number; name: string; number: string; customer_id: number | null }[];
    products: { id: number; name: string; sku: string | null; price: number }[];
    vat: { rate: number; inclusive: boolean };
    validity: number;
    units: string[];
}

const blank = (): Line => ({ product_id: null, description: '', quantity: 1, unit: '', unit_price: 0, discount: 0 });

const day = (plus = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + plus);
    return d.toLocaleDateString('en-CA');
};

/**
 * كتابةُ عرض السعر وتعديلُه.
 *
 * والمجاميعُ هنا تقديرٌ للعين — الخادمُ يحسبها عند الحفظ بحساب الفاتورة نفسِه
 * (`Quotations::save`)، وما يُطبع هو ما حسبه هو.
 */
export default function QuotationForm({ quotation, preset, customers, projects, products, vat, validity, units }: Props) {
    const { context } = usePage<PageProps>().props;
    const t = useTranslate();
    const m = (v: number) => money(v, context!.currency);

    const form = useForm({
        customer_id: quotation?.customer_id ?? preset?.customer_id ?? '',
        project_id: quotation?.project_id ?? preset?.project_id ?? '',
        issued_at: quotation?.issued_at ?? day(),
        valid_until: quotation?.valid_until ?? day(validity),
        attention_to: quotation?.attention_to ?? '',
        subject: quotation?.subject ?? '',
        notes: quotation?.notes ?? '',
        terms:
            quotation?.terms ??
            t('الأسعار صالحة حتى التاريخ المذكور أعلاه. التوريد خلال 7 أيام عمل من تأكيد الطلب. الدفع خلال 30 يومًا من تاريخ الفاتورة.'),
        items: (quotation?.items?.length ? quotation.items : [blank()]) as Line[],
    });

    const errors = form.errors as Record<string, string | undefined>;
    const setLine = (i: number, patch: Partial<Line>) =>
        form.setData('items', form.data.items.map((l, k) => (k === i ? { ...l, ...patch } : l)));

    const pickProduct = (i: number, id: string) => {
        const p = products.find((x) => String(x.id) === id);
        setLine(i, p ? { product_id: p.id, description: p.name, unit_price: p.price } : { product_id: null });
    };

    const lineNet = (l: Line) => Math.max(0, Number(l.quantity || 0) * Number(l.unit_price || 0) - Number(l.discount || 0));
    const net = form.data.items.reduce((s, l) => s + lineNet(l), 0);
    const tax = vat.inclusive ? net - net / (1 + vat.rate / 100) : (net * vat.rate) / 100;
    const total = vat.inclusive ? net : net + tax;

    const customerProjects = projects.filter((p) => !form.data.customer_id || !p.customer_id || String(p.customer_id) === String(form.data.customer_id));

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (quotation) form.put(route('admin.quotations.update', quotation.id));
        else form.post(route('admin.quotations.store'));
    };

    const title = quotation ? t('تعديل عرض السعر :n', { n: quotation.number }) : t('عرض سعر جديد');

    return (
        <AdminLayout title={title}>
            <BackLink
                routeName={quotation ? 'admin.quotations.show' : 'admin.quotations.index'}
                href={quotation ? route('admin.quotations.show', quotation.id) : route('admin.quotations.index')}
                label={quotation ? 'عرض السعر' : 'عروض الأسعار'}
            />
            <PageHeader title={title} subtitle={t('أسعارٌ تُعرض على الجهة إلى تاريخٍ محدّد — لا قيد ولا مخزون حتى تصير فاتورة.')} />

            <form onSubmit={submit} className="space-y-5">
                <section className="grid grid-cols-1 gap-4 rounded-xl border border-[#e5e7eb] bg-white p-4 md:grid-cols-3">
                    <Field label="العميل" required error={errors.customer_id}>
                        <Select
                            value={form.data.customer_id}
                            placeholder="اختر العميل"
                            options={customers.map((c) => ({ label: c.name, value: c.id }))}
                            onChange={(e) => {
                                const c = customers.find((x) => String(x.id) === e.target.value);
                                form.setData((d) => ({ ...d, customer_id: e.target.value, attention_to: d.attention_to || c?.contact_person || '' }));
                            }}
                        />
                    </Field>
                    <Field label="المشروع" hint="اختياري — يجمع أوراق الجهة تحت اسم واحد" error={errors.project_id}>
                        <Select
                            value={form.data.project_id}
                            placeholder="بلا مشروع"
                            options={customerProjects.map((p) => ({ label: `${p.number} — ${p.name}`, value: p.id }))}
                            onChange={(e) => form.setData('project_id', e.target.value)}
                        />
                    </Field>
                    <Field label="عناية" error={errors.attention_to}>
                        <Input value={form.data.attention_to} onChange={(e) => form.setData('attention_to', e.target.value)} placeholder={t('مسؤول المشتريات')} />
                    </Field>
                    <Field label="الموضوع" className="md:col-span-1" error={errors.subject}>
                        <Input value={form.data.subject} onChange={(e) => form.setData('subject', e.target.value)} placeholder={t('توريد مواد معالجة المياه')} />
                    </Field>
                    <Field label="تاريخ العرض" error={errors.issued_at}>
                        <Input type="date" dir="ltr" value={form.data.issued_at} onChange={(e) => form.setData('issued_at', e.target.value)} />
                    </Field>
                    <Field label="صالح حتى" error={errors.valid_until}>
                        <Input type="date" dir="ltr" value={form.data.valid_until} onChange={(e) => form.setData('valid_until', e.target.value)} />
                    </Field>
                </section>

                <section className="rounded-xl border border-[#e5e7eb] bg-white p-4">
                    <div className="mb-3 flex items-center justify-between">
                        <h2 className="text-[15px] font-semibold">{t('البنود')}</h2>
                        <Button type="button" variant="outline" onClick={() => form.setData('items', [...form.data.items, blank()])}>
                            <Plus />
                            {t('إضافة بند')}
                        </Button>
                    </div>
                    {errors.items && <p className="mb-3 rounded-lg bg-[#fef2f2] px-3 py-2 text-[13px] text-[#b91c1c]">{errors.items}</p>}

                    <div className="space-y-3">
                        {form.data.items.map((l, i) => (
                            <div key={i} className="grid grid-cols-2 items-end gap-2 rounded-lg border border-[#f1f5f9] p-3 md:grid-cols-12">
                                <Field label="الصنف" className="col-span-2 md:col-span-3">
                                    <Select
                                        value={l.product_id ?? ''}
                                        placeholder="بند حر"
                                        options={products.map((p) => ({ label: p.sku ? `${p.name} · ${p.sku}` : p.name, value: p.id }))}
                                        onChange={(e) => pickProduct(i, e.target.value)}
                                    />
                                </Field>
                                <Field label="البيان" className="col-span-2 md:col-span-3" error={errors[`items.${i}.description`]}>
                                    <Input value={l.description} onChange={(e) => setLine(i, { description: e.target.value })} />
                                </Field>
                                <Field label="الكمية" className="md:col-span-1" error={errors[`items.${i}.quantity`]}>
                                    <Input type="number" step="0.001" min="0" dir="ltr" value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} />
                                </Field>
                                <Field label="الوحدة" className="md:col-span-1">
                                    <Input placeholder={units[0] ?? ''} value={l.unit ?? ''} onChange={(e) => setLine(i, { unit: e.target.value })} />
                                </Field>
                                <Field label="سعر الوحدة" className="md:col-span-1" error={errors[`items.${i}.unit_price`]}>
                                    <Input type="number" step="0.001" min="0" dir="ltr" value={l.unit_price} onChange={(e) => setLine(i, { unit_price: e.target.value })} />
                                </Field>
                                <Field label="الخصم" className="md:col-span-1">
                                    <Input type="number" step="0.001" min="0" dir="ltr" value={l.discount} onChange={(e) => setLine(i, { discount: e.target.value })} />
                                </Field>
                                <div className="flex items-center justify-between gap-2 md:col-span-2">
                                    <span className="tabular-nums text-[13px] font-semibold">{m(lineNet(l))}</span>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        aria-label={t('حذف البند')}
                                        disabled={form.data.items.length === 1}
                                        onClick={() => form.setData('items', form.data.items.filter((_, k) => k !== i))}
                                    >
                                        <Trash2 className="text-[#b91c1c]" />
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>

                    <dl className="ms-auto mt-4 w-full max-w-xs space-y-1 text-[13px]">
                        <div className="flex justify-between"><dt className="text-[#6b7280]">{t('الصافي')}</dt><dd className="tabular-nums">{m(vat.inclusive ? net - tax : net)}</dd></div>
                        <div className="flex justify-between"><dt className="text-[#6b7280]">{t('ضريبة القيمة المضافة')} ({vat.rate}%)</dt><dd className="tabular-nums">{m(tax)}</dd></div>
                        <div className="flex justify-between border-t border-[#e5e7eb] pt-1 text-[15px] font-bold"><dt>{t('الإجمالي')}</dt><dd className="tabular-nums">{m(total)}</dd></div>
                        <p className="text-[11px] text-[#9ca3af]">{t('تقديرٌ للعرض — يُحسب نهائيًا عند الحفظ، وضريبة كل صنف بنسبته.')}</p>
                    </dl>
                </section>

                <section className="grid grid-cols-1 gap-4 rounded-xl border border-[#e5e7eb] bg-white p-4 md:grid-cols-2">
                    <Field label="الشروط والأحكام" hint="تُطبع على العرض: مدة التوريد وطريقة الدفع وما يلتزم به الطرفان" error={errors.terms}>
                        <textarea
                            className="min-h-[110px] w-full rounded-lg border border-[#e5e7eb] p-3 text-[13px]"
                            value={form.data.terms}
                            onChange={(e) => form.setData('terms', e.target.value)}
                        />
                    </Field>
                    <Field label="ملاحظات" error={errors.notes}>
                        <textarea
                            className="min-h-[110px] w-full rounded-lg border border-[#e5e7eb] p-3 text-[13px]"
                            value={form.data.notes}
                            onChange={(e) => form.setData('notes', e.target.value)}
                        />
                    </Field>
                </section>

                <div className="flex justify-end">
                    <Button type="submit" disabled={form.processing}>
                        {t(quotation ? 'حفظ التعديلات' : 'حفظ عرض السعر')}
                    </Button>
                </div>
            </form>
        </AdminLayout>
    );
}
