import { useState } from 'react';
import { SelectBox } from '@/Components/ui/device-free';
import { router, useForm, usePage } from '@inertiajs/react';
import { Check, FileText, Paperclip, Wallet, X } from 'lucide-react';

import BillNatureAtApproval, { natureFields, type ApprovalNature } from '@/Components/BillNatureAtApproval';
import AdminLayout from '@/Layouts/AdminLayout';
import { attemptDone, attemptKey, attemptScope } from '@/lib/collection-attempt';
import BackLink from '@/Components/BackLink';
import DocumentMeta from '@/Components/DocumentMeta';
import DocumentPanel, { DocumentAside } from '@/Components/DocumentPanel';
import PageHeader from '@/Components/PageHeader';
import SmartLink from '@/Components/SmartLink';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import Field from '@/Components/Field';
import { money } from '@/lib/format';
import { monthLabel, natureLabel, stateLabel, stateVariant } from '@/lib/supplier-bills';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';

interface Invoice {
    id: number;
    reference: string;
    supplier: string | null;
    supplier_id: number | null;
    issued_at: string | null;
    due_at: string | null;
    subtotal: number;
    tax: number;
    total: number;
    paid: number;
    outstanding: number;
    status: string;
    approval_status: string;
    match_status: string | null;
    match_notes: string[];
    override_reason: string | null;
    rejection_reason: string | null;
    overdue: boolean;
    notes: string | null;
    submitted_by: string | null;
    approved_at: string | null;
    approved_by: string | null;
    rejected_at: string | null;
    rejected_by: string | null;
    has_attachment: boolean;
    attachment: string | null;
    attachment_name: string | null;
    /** حقولُ الطريقة المختارة — لمتجرٍ اختارها وحده (`SupplierBillView::rows`) */
    bill?: {
        state: string;
        nature: string | null;
        branch: string | null;
        account: string | null;
        paid: number;
        remaining: number;
        approved_at: string | null;
        last_paid_at: string | null;
        settlement: { id: number; month: string; sequence: number; supplementary: boolean } | null;
    };
}

interface Payment {
    number: string;
    at: string | null;
    amount: number;
}

/** دفعةٌ كما يقرؤها متجرُ سعود — ومن أين خرجت، وهل عُكست */
interface SaudPayment extends Payment {
    id: number;
    from: string | null;
    reversed: boolean;
}

/**
 * مشترياتُ الموردين وبنكُها — لمتجر سعود وحده (`SaudPurchases`).
 *
 * لا تصل غيرَه، فتبقى صفحتُه كما كانت حرفًا.
 */
interface SaudPurchases {
    banks: { value: string; label: string; primary: boolean }[];
    bank_account_id: string | null;
    payments: SaudPayment[];
    category: string;
}

interface Props {
    invoice: Invoice;
    payments: Payment[];
    saudPurchases?: SaudPurchases;
    order: { id: number; number: string; total: number; received_value: number | null } | null;
    paper: { html: string; size: string; url: string };
    can: { approve: boolean; reject: boolean; pay: boolean; reverse?: boolean };
    today: string;
    /** لمتجرٍ اختار طريقتَه وحده — وسداداتُ التسوية الشهرية تُقرأ من الدفتر وتُعكس من صفحة التسوية */
    supplierBills?: { mode: 'monthly' | 'direct'; canReverse: boolean; payments: SaudPayment[]; /** لسندٍ معلَّقٍ بلا طبيعةٍ وحده */ expenseTypes?: string[] };
}

const PENDING = 'بانتظار الاعتماد';
const APPROVED = 'معتمد';

/**
 * سندُ مورّدٍ واحد — ما فيه، ومن اعتمده، وما سُدّد منه.
 *
 * ═══ والبابُ الذي لم يكن ═══
 *
 * كان السندُ صفًّا في جدولٍ لا يُفتح: مرجعُ المورّد نصٌّ رماديّ، وكلُّ فعلٍ
 * عليه يقع في نافذةٍ فوق القائمة. فلا عنوانَ له يُرسَل إلى محاسب، ولا موضعَ
 * يقول من اعتمده ومتى، ولا كشفًا بما سُدّد منه ومن أيّ صندوق.
 *
 * وهو أكثرُ مستندات المشتريات حاجةً إلى صفحة: عليه تنشأ الذمّة، وبه تُراجَع
 * المطابقةُ مع أمر الشراء وما وصل فعلًا.
 *
 * ═══ وورقتُه ورقةُ أمره ═══
 *
 * السندُ ورقةُ المورّد لا ورقتُنا — انظر `SupplierInvoiceController::show`.
 * فما يُعرض إلى جانبه أمرُ الشراء المرتبط به، مسمًّى باسمه، ومرفقُ المورّد
 * يُفتح من الترويسة كما رُفع.
 */
export default function SupplierInvoiceShow() {
    const { invoice, payments, order, paper, can, today, context, saudPurchases, errors, auth, supplierBills, locale } =
        usePage<PageProps<Props>>().props;
    const t = useTranslate();
    const m = (v: number) => money(v, context!.currency);

    const [previewing, setPreviewing] = useState(false);
    const [rejecting, setRejecting] = useState(false);
    const [reason, setReason] = useState('');
    const [paying, setPaying] = useState(false);

    const pay = useForm({ amount: '', paid_at: today, from: 'cash' });

    // ولمتجر سعود: البنكُ الذي يُخصم منه — المحفوظُ على السند، أو الرئيسيّ
    const saudBank = saudPurchases?.bank_account_id ?? saudPurchases?.banks[0]?.value ?? '';
    const [saudPayBank, setSaudPayBank] = useState(saudBank);
    const [approving, setApproving] = useState(false);
    // وفي «الصرف المباشر» «اعتماد وسداد» هو الافتراضيّ لمن يملك السداد
    const approval = useForm({ pay_now: supplierBills?.mode === 'direct' && can.pay, pay_from: 'bank', bank_account_id: saudBank, pay_amount: '', override_reason: '' });
    const [nature, setNature] = useState<ApprovalNature>({ purchase_nature: '', expense_type: '' });
    const unclassified = supplierBills?.expenseTypes !== undefined;
    const [reversing, setReversing] = useState<SaudPayment | null>(null);
    const [reverseReason, setReverseReason] = useState('');

    const pending = invoice.approval_status === PENDING;
    const approved = invoice.approval_status === APPROVED;

    const approve = () =>
        saudPurchases || unclassified
            ? setApproving(true)
            : router.post(
                  route('admin.purchases.invoices.approve', invoice.id),
                  {},
                  // وإن رفض الخادمُ الاعتماد (عدم مطابقة) يُفتح الحوار: يُقرأ الرفض ويُكتب سببُ التجاوز
                  { preserveScroll: true, onError: (e) => e.approve && setApproving(true) },
              );

    const reverse = () => {
        if (!reversing) return;
        router.post(
            route('admin.purchases.invoices.payments.reverse', [invoice.id, reversing.id]),
            { reason: reverseReason },
            {
                preserveScroll: true,
                onFinish: () => {
                    setReversing(null);
                    setReverseReason('');
                },
            },
        );
    };

    const reject = () =>
        router.post(
            route('admin.purchases.invoices.reject', invoice.id),
            { reason },
            { preserveScroll: true, onFinish: () => setRejecting(false) },
        );

    return (
        <AdminLayout title={invoice.reference}>
            {/* الرجوعُ طريقٌ لا فعل: فوق الترويسة لا بين أزرارها */}
            <BackLink
                routeName="admin.purchases.invoices"
                href={route('admin.purchases.invoices')}
                label="كل سندات الموردين"
            />

            <PageHeader
                title={invoice.reference}
                subtitle={`${t('سند مورّد')}${invoice.supplier ? ` — ${invoice.supplier}` : ''}`}
                actions={
                    <>
                        {pending && can.approve && (
                            <Button variant="success" onClick={approve}>
                                <Check />
                                {supplierBills?.mode === 'direct' && can.pay ? t('اعتماد وسداد') : t('اعتماد السند')}
                            </Button>
                        )}
                        {pending && can.reject && (
                            <Button variant="outline" className="text-[#b91c1c]" onClick={() => setRejecting(true)}>
                                <X />
                                {t('رفض')}
                            </Button>
                        )}
                        {/* والسدادُ بعد الاعتماد وحده — لا يخرج مالٌ مقابل دَينٍ لم يُقرّ */}
                        {approved && can.pay && invoice.outstanding > 0 && (
                            <Button onClick={() => setPaying(true)}>
                                <Wallet />
                                {t('سداد')}
                            </Button>
                        )}

                        {/* و«معاينة» على الشاشة الضيّقة وحدها — الورقةُ هناك أسفل البطاقات */}
                        <Button variant="outline" className="xl:hidden" onClick={() => setPreviewing(true)}>
                            <FileText />
                            {t('معاينة الورقة')}
                        </Button>

                        {/* وفاتورةُ المورّد نفسُها — الورقةُ التي رُفعت، لا ورقةٌ تُولَّد */}
                        {invoice.attachment && (
                            <Button variant="outline" asChild>
                                <a href={invoice.attachment} target="_blank" rel="noreferrer">
                                    <Paperclip />
                                    {invoice.attachment_name || t('فاتورة المورّد')}
                                </a>
                            </Button>
                        )}
                    </>
                }
            />

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
                <div className="min-w-0 space-y-4 xl:col-span-3">
                    {/* ومرفقٌ موجودٌ لا يُقرأ يُقال، لا يُكتم */}
                    {invoice.has_attachment && !invoice.attachment && (
                        <Card className="border-[#fde68a] bg-[#fffbeb] p-3 text-[13px] text-[#92400e]">
                            {t('مع هذا السند فاتورة مورّد — وفتحُ المرفقات صلاحيةٌ لا تملكها')}
                        </Card>
                    )}

                    {/* وسببُ الرفض يُقرأ أوّلًا: هو الخبرُ كلُّه على ورقةٍ مرفوضة */}
                    {invoice.rejection_reason && (
                        <Card className="border-[#fecaca] bg-[#fef2f2] p-3 text-[13px] leading-relaxed text-[#b91c1c]">
                            <span className="font-bold">{t('سبب الرفض')}: </span>
                            {invoice.rejection_reason}
                        </Card>
                    )}

                    {/*
                        وملاحظاتُ المطابقة تُقرأ قبل الاعتماد لا بعده.

                        هي ما يقول إنّ السند يطلب أكثرَ ممّا وصل، أو يخالف سعرَ
                        الأمر. ومن يعتمد بلا قراءتها يُقرّ دَينًا لم يُقابَل بشيء.
                    */}
                    {invoice.match_notes.length > 0 && (
                        <Card className="border-[#fde68a] bg-[#fffbeb] p-3 text-[13px] leading-relaxed text-[#92400e]">
                            <p className="font-bold">{t('مطابقة السند')}</p>
                            <ul className="mt-1 list-inside list-disc space-y-0.5">
                                {invoice.match_notes.map((n, i) => (
                                    <li key={i}>{n}</li>
                                ))}
                            </ul>
                            {invoice.override_reason && (
                                <p className="mt-2">
                                    <span className="font-bold">{t('سبب التجاوز')}: </span>
                                    {invoice.override_reason}
                                </p>
                            )}
                        </Card>
                    )}

                    <DocumentMeta
                        cells={[
                            {
                                label: 'حالة الاعتماد',
                                value: (
                                    <Badge
                                        variant={
                                            approved ? 'success' : invoice.approval_status === 'مرفوض' ? 'danger' : 'warning'
                                        }
                                    >
                                        {t(invoice.approval_status)}
                                    </Badge>
                                ),
                            },
                            {
                                label: 'حالة السداد',
                                value: (
                                    <Badge
                                        variant={
                                            invoice.status === 'مدفوع'
                                                ? 'success'
                                                : invoice.overdue
                                                  ? 'danger'
                                                  : 'neutral'
                                        }
                                    >
                                        {t(invoice.status)}
                                    </Badge>
                                ),
                            },
                            { label: 'المورّد', value: invoice.supplier || '—' },
                            {
                                label: 'أمر الشراء',
                                value: order ? (
                                    <SmartLink
                                        routeName="admin.purchases.show"
                                        href={route('admin.purchases.show', order.id)}
                                        className="font-mono text-[#6d28d9] hover:underline"
                                    >
                                        {order.number}
                                    </SmartLink>
                                ) : (
                                    '—'
                                ),
                            },
                            { label: 'تاريخ السند', value: invoice.issued_at || '—', ltr: true },
                            {
                                label: 'تاريخ الاستحقاق',
                                value: invoice.due_at ? (
                                    <span className={invoice.overdue ? 'font-bold text-[#b91c1c]' : undefined}>
                                        {invoice.due_at}
                                    </span>
                                ) : (
                                    '—'
                                ),
                                ltr: true,
                            },
                            invoice.match_status !== null && { label: 'المطابقة', value: t(invoice.match_status) },
                            invoice.submitted_by !== null && { label: 'سجّل السند', value: invoice.submitted_by },
                            invoice.approved_at !== null && {
                                label: 'اعتُمد',
                                value: `${invoice.approved_at}${invoice.approved_by ? ` — ${invoice.approved_by}` : ''}`,
                            },
                            invoice.rejected_at !== null && {
                                label: 'رُفض',
                                value: `${invoice.rejected_at}${invoice.rejected_by ? ` — ${invoice.rejected_by}` : ''}`,
                            },
                            invoice.notes !== null && { label: 'ملاحظات', value: invoice.notes, wide: true },
                            // وللطريقة المختارة: الحالةُ المعروضة والطبيعةُ والفرعُ والحسابُ والتواريخُ ورابطُ التسوية
                            invoice.bill && {
                                label: 'حالة السند',
                                value: <Badge variant={stateVariant(invoice.bill.state)}>{t(stateLabel(invoice.bill.state))}</Badge>,
                            },
                            invoice.bill && { label: 'طبيعة الشراء', value: natureLabel(invoice.bill.nature) ? t(natureLabel(invoice.bill.nature)!) : '—' },
                            invoice.bill && { label: 'الفرع', value: invoice.bill.branch ?? '—' },
                            invoice.bill && { label: 'الحساب المالي', value: invoice.bill.account ?? '—' },
                            invoice.bill && { label: 'آخر سداد', value: invoice.bill.last_paid_at ?? '—', ltr: true },
                            invoice.bill?.settlement && {
                                label: 'التسوية الشهرية',
                                wide: true,
                                value: (
                                    <SmartLink
                                        routeName="admin.purchases.settlements.show"
                                        href={route('admin.purchases.settlements.show', invoice.bill.settlement.id)}
                                        className="font-medium text-[#6d28d9] hover:underline"
                                    >
                                        {t('عرض التسوية الشهرية — :month', { month: monthLabel(invoice.bill.settlement.month, locale) })}
                                    </SmartLink>
                                ),
                            },
                        ]}
                    />

                    {/*
                        والمبالغُ من الخادم كما هي — لا يُعاد حسابُ شيءٍ هنا.

                        «المتبقّي» يأتي محسوبًا من `outstanding()`، وهو المصدرُ
                        نفسُه الذي يمنع السدادَ بأكثر منه. ونسخةٌ ثانيةٌ في
                        JavaScript تفترق عنه عند أوّل كسر.
                    */}
                    <Card className="p-4 sm:p-5">
                        <h2 className="mb-3 font-bold text-[#111]">{t('المبالغ')}</h2>

                        <dl className="ms-auto max-w-sm space-y-2 text-[13px]">
                            <div className="flex items-center justify-between gap-3">
                                <dt className="text-[#6b7280]">{t('المجموع الفرعي')}</dt>
                                <dd className="tabular-nums">{m(invoice.subtotal)}</dd>
                            </div>
                            {invoice.tax > 0 && (
                                <div className="flex items-center justify-between gap-3">
                                    <dt className="text-[#6b7280]">{t('الضريبة')}</dt>
                                    <dd className="tabular-nums">{m(invoice.tax)}</dd>
                                </div>
                            )}
                            <div className="flex items-center justify-between gap-3 border-t border-[var(--ui-border,#e8e8e8)] pt-2">
                                <dt className="font-bold text-[#111]">{t('الإجمالي')}</dt>
                                <dd className="font-bold tabular-nums text-[#111]">{m(invoice.total)}</dd>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                <dt className="text-[#6b7280]">{t('المسدَّد')}</dt>
                                <dd className="tabular-nums text-[#047857]">{m(invoice.paid)}</dd>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                <dt className="font-bold text-[#111]">{t('المتبقّي')}</dt>
                                <dd
                                    className={`font-bold tabular-nums ${
                                        invoice.outstanding > 0 ? 'text-[#b91c1c]' : 'text-[#047857]'
                                    }`}
                                >
                                    {/* لا ذمّةَ على سندٍ لم يُعتمد أو أُلغي أو رُفض: يقولها الخادم صفرًا، فتُعرض شَرطةً لا «٠٫٠٠٠» */}
                                    {approved || invoice.outstanding > 0 ? m(invoice.outstanding) : '—'}
                                </dd>
                            </div>
                        </dl>

                        {/*
                            وقيمةُ ما وصل على الأمر بجانب إجمالي السند.

                            هو المقياسُ الذي يُراجَع به: سندٌ بألفٍ على بضاعةٍ
                            وصل منها بستّمئة يُسأل عنه قبل أن يُعتمد.
                        */}
                        {order && order.received_value !== null && (
                            <p className="mt-4 border-t border-[var(--ui-border,#e8e8e8)] pt-3 text-[12px] leading-relaxed text-[#9ca3af]">
                                {t('قيمة ما استُلم على أمره')}:{' '}
                                <span className="font-semibold text-[#6b7280]">{m(order.received_value)}</span>
                                {' · '}
                                {t('إجمالي الأمر')}:{' '}
                                <span className="font-semibold text-[#6b7280]">{m(order.total)}</span>
                            </p>
                        )}
                    </Card>

                    {/*
                        وكشفُ السداد من الدفتر لا من عمودٍ واحد.

                        «سُدّد ٣٠ من ١٠٠» لا يكفي في مراجعة: متى، وبأيّ قيد،
                        ومن أيّ صندوق. وهذه الأسطرُ هي القيودُ نفسُها.
                    */}
                    {saudPurchases && saudPurchases.payments.length > 0 && (
                        <Card className="p-4 sm:p-5">
                            <h2 className="mb-3 font-bold text-[#111]">{t('السدادات')}</h2>
                            {errors?.amount && <p className="mb-2 text-[12px] text-[#b91c1c]">{errors.amount}</p>}
                            <div className="no-scrollbar overflow-x-auto">
                                <table className="w-full text-[13px] sm:min-w-[420px]">
                                    <thead className="text-[12px] text-[#71717a]">
                                        <tr>
                                            <th className="p-2 text-start">{t('التاريخ')}</th>
                                            <th className="hidden p-2 text-start sm:table-cell">{t('رقم القيد')}</th>
                                            <th className="p-2 text-start">{t('من')}</th>
                                            <th className="p-2 text-end">{t('المبلغ')}</th>
                                            <th className="p-2" />
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {saudPurchases.payments.map((p) => (
                                            <tr key={p.id} className="border-t border-[var(--ui-border,#e8e8e8)]">
                                                <td className="p-2" dir="ltr">
                                                    {p.at ?? '—'}
                                                </td>
                                                <td className="hidden p-2 font-mono text-[12px] text-[#6b7280] sm:table-cell">{p.number}</td>
                                                <td className="p-2">{p.from ?? '—'}</td>
                                                <td
                                                    className={`p-2 text-end font-semibold tabular-nums ${p.reversed ? 'text-[#9ca3af] line-through' : ''}`}
                                                >
                                                    {m(p.amount)}
                                                </td>
                                                <td className="p-2 text-end">
                                                    {p.reversed ? (
                                                        <Badge variant="warning">{t('معكوسة')}</Badge>
                                                    ) : (
                                                        can.reverse && (
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                className="text-[#b91c1c]"
                                                                onClick={() => setReversing(p)}
                                                            >
                                                                {t('عكس الدفعة')}
                                                            </Button>
                                                        )
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </Card>
                    )}

                    {!saudPurchases && supplierBills && supplierBills.payments.length > 0 && (
                        <Card className="p-4 sm:p-5">
                            <h2 className="mb-3 font-bold text-[#111]">{t('السدادات')}</h2>
                            <div className="no-scrollbar overflow-x-auto">
                                <table className="w-full text-[13px] sm:min-w-[420px]">
                                    <thead className="text-[12px] text-[#71717a]">
                                        <tr>
                                            <th className="p-2 text-start">{t('التاريخ')}</th>
                                            <th className="hidden p-2 text-start sm:table-cell">{t('رقم القيد')}</th>
                                            <th className="p-2 text-start">{t('من')}</th>
                                            <th className="p-2 text-end">{t('المبلغ')}</th>
                                            <th className="p-2" />
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {supplierBills.payments.map((p) => (
                                            <tr key={p.id} className="border-t border-[var(--ui-border,#e8e8e8)]">
                                                <td className="p-2" dir="ltr">{p.at ?? '—'}</td>
                                                <td className="hidden p-2 font-mono text-[12px] text-[#6b7280] sm:table-cell">{p.number}</td>
                                                <td className="p-2">{p.from ?? '—'}</td>
                                                <td className={`p-2 text-end font-semibold tabular-nums ${p.reversed ? 'text-[#9ca3af] line-through' : ''}`}>{m(p.amount)}</td>
                                                <td className="p-2 text-end">{p.reversed && <Badge variant="warning">{t('معكوسة')}</Badge>}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            {invoice.bill?.settlement && (
                                <p className="mt-2 text-[12px] text-[#6b7280]">
                                    {t('سداد التسوية الشهرية يُعكس من صفحة التسوية.')}
                                </p>
                            )}
                        </Card>
                    )}

                    {!saudPurchases && !supplierBills && payments.length > 0 && (
                        <Card className="p-4 sm:p-5">
                            <h2 className="mb-3 font-bold text-[#111]">{t('السدادات')}</h2>
                            <table className="w-full text-[13px]">
                                <thead className="text-[12px] text-[#71717a]">
                                    <tr>
                                        <th className="p-2 text-start">{t('التاريخ')}</th>
                                        <th className="p-2 text-start">{t('رقم القيد')}</th>
                                        <th className="p-2 text-end">{t('المبلغ')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {payments.map((p, i) => (
                                        <tr key={i} className="border-t border-[var(--ui-border,#e8e8e8)]">
                                            <td className="p-2" dir="ltr">
                                                {p.at ?? '—'}
                                            </td>
                                            <td className="p-2 font-mono text-[12px] text-[#6b7280]">{p.number}</td>
                                            <td className="p-2 text-end font-semibold tabular-nums">{m(p.amount)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </Card>
                    )}
                </div>

                {/*
                    وورقةُ السند نفسِه إلى جانبه.

                    وكانت ورقةَ أمر الشراء: قاربت الغرضَ ولم تكن هي، وتغيب
                    حين يُسجَّل سندٌ بلا أمر — فيبقى نصفُ السندات بلا ورقة.
                    وأمرُ الشراء على بُعد نقرةٍ من بطاقة «أمر الشراء» أعلاه.
                */}
                <DocumentAside className="xl:col-span-2">
                    <DocumentPanel
                        html={paper.html}
                        size={paper.size}
                        url={paper.url}
                        filename={`${invoice.reference}.pdf`}
                        label={`${t('فاتورة مورّد')} ${invoice.reference}`}
                        note={t('سندُ ما على المتجر لهذا المورّد — وورقةُ المورّد نفسُها مرفقٌ يُفتح من الأعلى.')}
                        open={previewing}
                        onOpenChange={setPreviewing}
                    />
                </DocumentAside>
            </div>

            <Dialog open={rejecting} onOpenChange={(v) => !v && setRejecting(false)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {t('رفض السند')} — {invoice.reference}
                        </DialogTitle>
                    </DialogHeader>
                    {/* والحشوُ على الجسم: `DialogContent` بلا حشو — انظر ui/dialog */}
                    <div className="space-y-3 px-5 pb-2">
                        <p className="text-[13px] leading-relaxed text-[#6b7280]">
                            {t('السببُ يُقرأ في سجلّ السند بعد اليوم — اكتبه كما تقوله للمورّد.')}
                        </p>
                        <Input
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder={t('سبب الرفض')}
                            aria-label={t('سبب الرفض')}
                        />
                    </div>
                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setRejecting(false)}>
                            {t('إلغاء')}
                        </Button>
                        <Button variant="danger" disabled={reason.trim() === ''} onClick={reject}>
                            {t('رفض السند')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={paying} onOpenChange={(v) => !v && setPaying(false)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {t('سداد')} — {invoice.reference}
                        </DialogTitle>
                    </DialogHeader>
                    {/* والحشوُ على الجسم كأختها */}
                    <form
                        className="space-y-3 px-5 pb-2"
                        onSubmit={(e) => {
                            e.preventDefault();
                            // مفتاحُ المحاولة يُرسل خفيًّا ويبقى حتّى يُرى النجاح — فالإعادةُ لا تُكتب مرّتين
                            // ولمتجر سعود وحده: البنكُ المختار يُرسل معه وداخلَ بصمته — وغيرُه يُرسل ما يُرسله main
                            const scope = attemptScope(auth?.user?.businessId, auth?.user?.id, `supplier-pay:${invoice.id}`);
                            const bank: Record<string, string | null> = saudPurchases ? { bank_account_id: pay.data.from === 'bank' ? saudPayBank : null } : {};
                            const requestKey = attemptKey(scope, { ...pay.data, ...bank });
                            pay.transform((d) => ({ ...d, ...bank, request_key: requestKey }));
                            pay.post(route('admin.purchases.invoices.pay', invoice.id), {
                                preserveScroll: true,
                                onSuccess: () => {
                                    attemptDone(scope);
                                    pay.reset();
                                    setPaying(false);
                                },
                            });
                        }}
                    >
                        <label className="block text-[13px]">
                            <span className="text-[#6b7280]">
                                {t('المبلغ')} — {t('المتبقّي')} {m(invoice.outstanding)}
                            </span>
                            <Input
                                type="number"
                                step="0.001"
                                min="0.001"
                                max={invoice.outstanding}
                                value={pay.data.amount}
                                onChange={(e) => pay.setData('amount', e.target.value)}
                                required
                            />
                        </label>
                        {pay.errors.amount && <p className="text-[12px] text-[#b91c1c]">{pay.errors.amount}</p>}

                        <label className="block text-[13px]">
                            <span className="text-[#6b7280]">{t('تاريخ السداد')}</span>
                            <Input
                                type="date"
                                value={pay.data.paid_at}
                                onChange={(e) => pay.setData('paid_at', e.target.value)}
                                required
                            />
                        </label>

                        <label className="block text-[13px]">
                            <span className="text-[#6b7280]">{t('من')}</span>
                            <SelectBox
                                className="mt-1 h-9 w-full rounded-md border border-[var(--ui-border,#e8e8e8)] px-2 text-[13px]"
                                value={pay.data.from}
                                onChange={(e) => pay.setData('from', e.target.value)}
                            >
                                <option value="cash">{t('الصندوق')}</option>
                                <option value="bank">{t('البنك')}</option>
                            </SelectBox>
                        </label>

                        {/* ولمتجر سعود: أيُّ حسابٍ بنكيٍّ يُخصم منه — لا الرئيسيُّ دائمًا */}
                        {saudPurchases && pay.data.from === 'bank' && (
                            <label className="block text-[13px]">
                                <span className="text-[#6b7280]">{t('الحساب البنكي')}</span>
                                <SelectBox
                                    className="mt-1 h-9 w-full rounded-md border border-[var(--ui-border,#e8e8e8)] px-2 text-[13px]"
                                    value={saudPayBank}
                                    onChange={(e) => setSaudPayBank(e.target.value)}
                                >
                                    {saudPurchases.banks.map((b) => (
                                        <option key={b.value} value={b.value}>
                                            {b.label}
                                        </option>
                                    ))}
                                </SelectBox>
                            </label>
                        )}

                        <DialogFooter>
                            <Button type="button" variant="ghost" onClick={() => setPaying(false)}>
                                {t('إلغاء')}
                            </Button>
                            <Button type="submit" disabled={pay.processing}>
                                {t('تسجيل السداد')}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/*
                الاعتمادُ في متجر سعود: يُسدَّد الآن من بنكٍ يُختار، أو يبقى آجلًا مستحقًّا.

                ولا يُخصم شيءٌ قبل هذه الضغطة، ولا يُخصم من الآجل شيءٌ حتّى يُسدَّد.
            */}
            {(saudPurchases || approving) && (
                <Dialog open={approving} onOpenChange={(v) => !v && setApproving(false)}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>
                                {t('اعتماد السند')} — {invoice.reference}
                            </DialogTitle>
                        </DialogHeader>
                        <form
                            className="space-y-3 px-5 pb-2"
                            onSubmit={(e) => {
                                e.preventDefault();
                                // ولمن اختار طريقتَه: مفتاحُ محاولةٍ للسداد عند الاعتماد — الإعادةُ بعد ردٍّ ضاع تُجاب بما كُتب
                                const scope = attemptScope(auth?.user?.businessId, auth?.user?.id, `supplier-bill-approve:${invoice.id}`);
                                const key = supplierBills && approval.data.pay_now && can.pay
                                    ? { request_key: attemptKey(scope, { ...approval.data, total: invoice.total }) }
                                    : {};
                                approval.transform((d) => ({ ...d, ...(supplierBills && !can.pay ? { pay_now: false } : {}), ...(unclassified ? natureFields(nature) : {}), ...key }));
                                // ولمتجرٍ لا يُسدَّد فيه عند الاعتماد (القائمةُ القديمة و«التسوية الشهريّة»): السببُ وحده — البنكُ والسدادُ ليسا من اعتمادِه
                                if (!saudPurchases) approval.transform((d) => ({ override_reason: d.override_reason, ...(unclassified ? natureFields(nature) : {}) }));
                                approval.post(route('admin.purchases.invoices.approve', invoice.id), {
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        attemptDone(scope);
                                        setApproving(false);
                                    },
                                });
                            }}
                        >
                            {unclassified && (
                                <BillNatureAtApproval value={nature} onChange={setNature} expenseTypes={supplierBills?.expenseTypes ?? []} errors={(errors ?? {}) as Record<string, string>} />
                            )}
                            {saudPurchases && (
                                <>
                                <p className="text-[13px] leading-relaxed text-[#6b7280]">
                                    {t('يظهر السند في المصروفات الشهرية تحت «مشتريات الموردين».')}
                                </p>

                                {supplierBills && !can.pay && (
                                    <p className="rounded-[10px] bg-[#fffbeb] p-3 text-[12px] text-[#92400e]">
                                        {t('الاعتماد لا يعني السداد: السداد يحتاج صلاحية سداد السندات، ويبقى المستحق على الذمم حتى يُسدَّد.')}
                                    </p>
                                )}
                                <label className={`flex items-center gap-2 text-[13px] ${supplierBills && !can.pay ? 'hidden' : ''}`}>
                                    <input
                                        type="checkbox"
                                        checked={approval.data.pay_now}
                                        onChange={(e) => approval.setData('pay_now', e.target.checked)}
                                    />
                                    <span>{t('دُفع الآن')}</span>
                                </label>
                                {!approval.data.pay_now && (
                                    <p className="text-[12px] text-[#92400e]">
                                        {t('آجل: يبقى مستحقًّا ولا يُخصم من أيّ حسابٍ حتّى يُسدَّد.')}
                                    </p>
                                )}

                                {approval.data.pay_now && (
                                    <label className="block text-[13px]">
                                        <span className="text-[#6b7280]">{t('من')}</span>
                                        <SelectBox
                                            className="mt-1 h-9 w-full rounded-md border border-[var(--ui-border,#e8e8e8)] px-2 text-[13px]"
                                            value={approval.data.pay_from}
                                            onChange={(e) => approval.setData('pay_from', e.target.value)}
                                        >
                                            <option value="bank">{t('البنك')}</option>
                                            <option value="cash">{t('الصندوق')}</option>
                                        </SelectBox>
                                    </label>
                                )}

                                {(approval.data.pay_from === 'bank' || !approval.data.pay_now) && (
                                    <label className="block text-[13px]">
                                        <span className="text-[#6b7280]">{t('الحساب البنكي')}</span>
                                        <SelectBox
                                            className="mt-1 h-9 w-full rounded-md border border-[var(--ui-border,#e8e8e8)] px-2 text-[13px]"
                                            value={approval.data.bank_account_id}
                                            onChange={(e) => approval.setData('bank_account_id', e.target.value)}
                                        >
                                            {!approval.data.pay_now && <option value="">{t('يُحدَّد عند السداد')}</option>}
                                            {saudPurchases.banks.map((b) => (
                                                <option key={b.value} value={b.value}>
                                                    {b.label}
                                                </option>
                                            ))}
                                        </SelectBox>
                                    </label>
                                )}

                                {approval.data.pay_now && (
                                    <label className="block text-[13px]">
                                        <span className="text-[#6b7280]">
                                            {t('المبلغ')} — {t('فارغٌ يعني كامل السند')} {m(invoice.total)}
                                        </span>
                                        <Input
                                            type="number"
                                            step="0.001"
                                            min="0.001"
                                            max={invoice.total}
                                            value={approval.data.pay_amount}
                                            onChange={(e) => approval.setData('pay_amount', e.target.value)}
                                        />
                                    </label>
                                )}
                                </>
                            )}

                            {/* وإن رفض الخادمُ الاعتماد لعدم المطابقة: سببُ التجاوز يُكتب ويُنسب، ولا يقع صامتًا — في كلّ طريقة */}
                            {errors?.approve && (
                                <Field label="سبب التجاوز">
                                    <Input
                                        value={approval.data.override_reason}
                                        onChange={(e) => approval.setData('override_reason', e.target.value)}
                                        placeholder={t('مثال: وافقتُ على رفع السعر هاتفيًّا')}
                                    />
                                </Field>
                            )}

                            {(errors?.approve || approval.errors.bank_account_id || approval.errors.pay_amount) && (
                                <p className="text-[12px] text-[#b91c1c]">
                                    {errors?.approve ?? approval.errors.bank_account_id ?? approval.errors.pay_amount}
                                </p>
                            )}

                            <DialogFooter>
                                <Button type="button" variant="ghost" onClick={() => setApproving(false)}>
                                    {t('إلغاء')}
                                </Button>
                                <Button type="submit" variant="success" disabled={approval.processing || (unclassified && nature.purchase_nature === '')}>
                                    {t('اعتماد السند')}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            )}

            {saudPurchases && (
                <Dialog open={reversing !== null} onOpenChange={(v) => !v && setReversing(null)}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>
                                {t('عكس الدفعة')} — {reversing?.number}
                            </DialogTitle>
                        </DialogHeader>
                        <div className="space-y-3 px-5 pb-2">
                            <p className="text-[13px] leading-relaxed text-[#6b7280]">
                                {t('يعود المبلغ إلى مصدره بقيدٍ عكسيّ، ويبقى القيدان في الدفتر.')}
                            </p>
                            <Input
                                value={reverseReason}
                                onChange={(e) => setReverseReason(e.target.value)}
                                placeholder={t('سبب العكس')}
                                aria-label={t('سبب العكس')}
                            />
                        </div>
                        <DialogFooter>
                            <Button variant="ghost" onClick={() => setReversing(null)}>
                                {t('إلغاء')}
                            </Button>
                            <Button variant="danger" disabled={reverseReason.trim() === ''} onClick={reverse}>
                                {t('عكس الدفعة')}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            )}
        </AdminLayout>
    );
}
