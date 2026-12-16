import { router, usePage } from '@inertiajs/react';
import { Check, FileText, Pencil, Send, Trash2, Undo2, X } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import BackLink from '@/Components/BackLink';
import SmartLink from '@/Components/SmartLink';
import PdfDownloadButton from '@/Components/PdfDownloadButton';
import { useConfirm } from '@/Components/ConfirmDialog';
import { Button } from '@/Components/ui/button';
import { money, number } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';
import { quotationTone, type QuotationRow } from './Index';

interface Props {
    quotation: QuotationRow & {
        attention_to: string | null;
        notes: string | null;
        terms: string | null;
        subtotal: number;
        discount_total: number;
        tax_total: number;
        open: boolean;
        decided_at: string | null;
        customer_phone: string | null;
        invoice: { id: number; number: string | null; status: string } | null;
        items: {
            id: number;
            description: string;
            quantity: number;
            unit: string | null;
            unit_price: number;
            discount: number;
            tax_rate: number;
            tax_amount: number;
            line_total: number;
        }[];
    };
}

/**
 * عرضُ سعرٍ واحد — وما يُفعل به: إرسالٌ، قبولٌ أو رفض، وتحويلٌ إلى فاتورة.
 */
export default function QuotationShow({ quotation: q }: Props) {
    const { context, errors } = usePage<PageProps<{ errors: Record<string, string> }>>().props;
    const t = useTranslate();
    const m = (v: number) => money(v, context!.currency);
    const [ask, confirmDialog] = useConfirm();

    const mark = (status: string) => router.post(route('admin.quotations.status', q.id), { status }, { preserveScroll: true });

    const convert = async () => {
        if (await ask({ message: 'تُكتب فاتورة مسودّة بهذه البنود والأسعار، ويُعلَّم العرض «مُفوتر». تراجعها ثم تصدرها من شاشتها.', action: 'تحويل إلى فاتورة' })) {
            router.post(route('admin.quotations.convert', q.id));
        }
    };

    const remove = async () => {
        if (await ask({ message: 'تُحذف مسودّة عرض السعر نهائيًا.', action: 'حذف', danger: true })) {
            router.delete(route('admin.quotations.destroy', q.id));
        }
    };

    const canConvert = !q.invoice && q.status !== 'مرفوض';

    return (
        <AdminLayout title={q.number}>
            {confirmDialog}
            <BackLink routeName="admin.quotations.index" href={route('admin.quotations.index')} label="عروض الأسعار" />
            <PageHeader
                title={`${t('عرض سعر')} ${q.number}`}
                subtitle={q.subject ?? undefined}
                actions={
                    <>
                        <PdfDownloadButton url={route('admin.quotations.pdf', q.id)} filename={`${q.number}.pdf`} />
                        {q.open && (
                            <Button variant="outline" asChild>
                                <SmartLink routeName="admin.quotations.edit" href={route('admin.quotations.edit', q.id)}>
                                    <Pencil />
                                    {t('تعديل')}
                                </SmartLink>
                            </Button>
                        )}
                        {canConvert && (
                            <Button onClick={convert}>
                                <FileText />
                                {t('تحويل إلى فاتورة')}
                            </Button>
                        )}
                    </>
                }
            />

            {errors?.quotation && <p className="mb-4 rounded-lg bg-[#fef2f2] px-3 py-2 text-[13px] text-[#b91c1c]">{errors.quotation}</p>}

            <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className={'rounded-full px-3 py-1 text-[12px] font-medium ' + quotationTone(q.state)}>{t(q.state)}</span>
                {q.status === 'مسودة' && (
                    <Button size="sm" variant="outline" onClick={() => mark('مُرسل')}>
                        <Send />
                        {t('تعليم كمُرسل')}
                    </Button>
                )}
                {q.open && (
                    <>
                        <Button size="sm" variant="outline" onClick={() => mark('مقبول')}>
                            <Check />
                            {t('قبِله العميل')}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => mark('مرفوض')}>
                            <X />
                            {t('رفضه العميل')}
                        </Button>
                    </>
                )}
                {q.status === 'مرفوض' && (
                    <Button size="sm" variant="outline" onClick={() => mark('مسودة')}>
                        <Undo2 />
                        {t('إعادته مسودّة')}
                    </Button>
                )}
                {q.status === 'مسودة' && (
                    <Button size="sm" variant="ghost" className="text-[#b91c1c]" onClick={remove}>
                        <Trash2 />
                        {t('حذف')}
                    </Button>
                )}
                {q.invoice && (
                    <SmartLink routeName="admin.customerInvoices.show" href={route('admin.customerInvoices.show', q.invoice.id)} className="text-[13px] font-medium text-[#1d4ed8]">
                        {t('الفاتورة')}: {q.invoice.number ?? `${t('مسودة')} #${q.invoice.id}`} ({t(q.invoice.status)})
                    </SmartLink>
                )}
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <section className="rounded-xl border border-[#e5e7eb] bg-white p-4 text-[13px] lg:col-span-1">
                    <dl className="space-y-2">
                        <Row label="العميل" value={q.customer} />
                        {q.customer_phone && <Row label="الهاتف" value={<bdi dir="ltr">{q.customer_phone}</bdi>} />}
                        {q.attention_to && <Row label="عناية" value={q.attention_to} />}
                        {q.project && (
                            <Row
                                label="المشروع"
                                value={
                                    <SmartLink routeName="admin.projects.show" href={route('admin.projects.show', q.project.id)} className="text-[#1d4ed8]">
                                        {q.project.name}
                                    </SmartLink>
                                }
                            />
                        )}
                        <Row label="تاريخ العرض" value={<span dir="ltr">{q.issued_at}</span>} />
                        <Row label="صالح حتى" value={<span dir="ltr">{q.valid_until ?? '—'}</span>} />
                        {q.decided_at && <Row label="تاريخ القرار" value={<span dir="ltr">{q.decided_at}</span>} />}
                    </dl>
                </section>

                <section className="no-scrollbar overflow-x-auto rounded-xl border border-[#e5e7eb] bg-white p-4 lg:col-span-2">
                    <table className="w-full text-[13px]">
                        <thead>
                            <tr className="border-b border-[#e5e7eb] text-start text-[12px] text-[#6b7280]">
                                <th className="py-2 text-start">{t('البيان')}</th>
                                <th className="py-2 text-end">{t('الكمية')}</th>
                                <th className="py-2 text-end">{t('سعر الوحدة')}</th>
                                <th className="py-2 text-end">{t('الخصم')}</th>
                                <th className="py-2 text-end">{t('الضريبة')}</th>
                                <th className="py-2 text-end">{t('الإجمالي')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {q.items.map((i) => (
                                <tr key={i.id} className="border-b border-[#f4f4f5]">
                                    <td className="py-2">{i.description}</td>
                                    <td className="py-2 text-end tabular-nums">
                                        {number(i.quantity, 3).replace(/\.?0+$/, '')} {i.unit ?? ''}
                                    </td>
                                    <td className="py-2 text-end tabular-nums">{m(i.unit_price)}</td>
                                    <td className="py-2 text-end tabular-nums">{i.discount > 0 ? m(i.discount) : '—'}</td>
                                    <td className="py-2 text-end tabular-nums">{m(i.tax_amount)}</td>
                                    <td className="py-2 text-end tabular-nums font-semibold">{m(i.line_total)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <dl className="ms-auto mt-4 w-full max-w-xs space-y-1 text-[13px]">
                        <div className="flex justify-between"><dt className="text-[#6b7280]">{t('المجموع الفرعي')}</dt><dd className="tabular-nums">{m(q.subtotal)}</dd></div>
                        {q.discount_total > 0 && (
                            <div className="flex justify-between"><dt className="text-[#6b7280]">{t('الخصم')}</dt><dd className="tabular-nums">− {m(q.discount_total)}</dd></div>
                        )}
                        <div className="flex justify-between"><dt className="text-[#6b7280]">{t('ضريبة القيمة المضافة')}</dt><dd className="tabular-nums">{m(q.tax_total)}</dd></div>
                        <div className="flex justify-between border-t border-[#e5e7eb] pt-1 text-[15px] font-bold"><dt>{t('الإجمالي')}</dt><dd className="tabular-nums">{m(q.total)}</dd></div>
                    </dl>
                </section>
            </div>

            {(q.terms || q.notes) && (
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                    {q.terms && (
                        <section className="rounded-xl border border-[#e5e7eb] bg-white p-4 text-[13px]">
                            <h3 className="mb-2 font-semibold">{t('الشروط والأحكام')}</h3>
                            <p className="whitespace-pre-line text-[#374151]">{q.terms}</p>
                        </section>
                    )}
                    {q.notes && (
                        <section className="rounded-xl border border-[#e5e7eb] bg-white p-4 text-[13px]">
                            <h3 className="mb-2 font-semibold">{t('ملاحظات')}</h3>
                            <p className="whitespace-pre-line text-[#374151]">{q.notes}</p>
                        </section>
                    )}
                </div>
            )}
        </AdminLayout>
    );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
    const t = useTranslate();
    return (
        <div className="flex justify-between gap-3">
            <dt className="text-[#6b7280]">{t(label)}</dt>
            <dd className="text-end font-medium">{value}</dd>
        </div>
    );
}
