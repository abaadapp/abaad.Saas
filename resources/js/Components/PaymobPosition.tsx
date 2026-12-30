import { useState } from 'react';
import { router, useForm } from '@inertiajs/react';

import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import SmartLink from '@/Components/SmartLink';
import { Card } from '@/Components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/Components/ui/table';
import PaymobRefundDecision, { type Decide } from '@/Components/PaymobRefundDecision';
import { useConfirm } from '@/Components/ConfirmDialog';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';

type Why = 'refund_not_handled' | 'given_back_here_only' | 'no_order' | 'in_bank' | 'amount_unknown' | 'origin_unknown' | 'returned_more_than_paid';

interface Row {
    key: string;
    label: string;
    invoice: string | null;
    paid_at: string | null;
    amount: number;
    /** `null`: قالت Paymob «مستردّة» ولم تقل كم */
    returned: number | null;
    /** ما يحمله الدفتر لها، وما ينبغي أن يكون لها عند Paymob */
    books: number;
    paymob: number | null;
    why: Why | null;
}

interface Refund {
    id: number;
    number: string;
    transaction: string | null;
    kind: 'refund' | 'void' | 'marked' | 'other' | 'unsure';
    amount: number | null;
    at: string | null;
    label: string | null;
    order: string | null;
    invoice: string | null;
    invoice_id: number | null;
    settled: boolean;
    /** رقمُ التسوية التي خُصم فيها */
    deducted?: number | null;
    /** سُوّيت دفعتُه بما بقي منها، فخُصم معها */
    within?: boolean;
    /** لا يُعرف لأيّ الدفعتين هو: مفتاحُ الدفعة المسجّلة، ليُقال */
    ask?: string;
    /** كُتب بيده ولم تحمله تسوية */
    removable?: boolean;
    /** رابطٌ رُدّ جزءٌ منه ولم يُعالَج: رقمُه، وما رُدّ */
    dates?: { refunded: string | null; entered: string | null; settled: string | null };
    treatments?: Array<{ id: number; kind: 'debt' | 'credit' | 'reduction' | 'compensation'; amount: number; tax: number; number: string | null; on: string; reason: string; by: string | null; undone: boolean; undo: boolean; owes?: number; goods?: boolean }>;
    /** ينتظر قرارَ التاجر */
    decide?: Decide;
    /** من قبل فتح الإثبات: يُكتب في الدفتر بطلب صاحبه */
    recognise?: boolean;
    keep?: number;
    back?: number;
    handled: 'none' | 'part' | 'done' | 'over' | 'unknown';
}

export interface PaymobPositionData {
    balance: number;
    waiting: { count: number; amount: number };
    owed: { count: number; amount: number; rows: Row[] };
    apart: { count: number; amount: number; rows: Row[] };
    old_payouts: number;
    unexplained: number;
    explained: boolean;
    /** matched ساوى الكشفُ الدفترَ ولم يتغيّر بعدها شيء · moved ساواه ثمّ تحرّك الحساب · review الفرقُ هو الدفعاتُ التي تحتاج مراجعة · differs فرقٌ لا يُعرف سببُه */
    statement: null | { stated_on: string; stated: number; difference: number; state: 'matched' | 'moved' | 'review' | 'differs' };
    may_check?: boolean;
    behind: number;
    undecided?: { count: number; amount: number };
    refunds: Refund[];
}

const KIND: Record<Refund['kind'], string> = { refund: 'استُرجع', void: 'أُلغيت العملية', marked: 'مستردّة بلا مبلغ', other: 'محاولة دفع أخرى', unsure: 'استُرجع — الأصل غير مؤكد' };
const HANDLED: Record<Refund['handled'], { label: string; className: string }> = {
    none: { label: 'بانتظار المعالجة', className: 'bg-[#fef3c7] text-[#92400e]' },
    part: { label: 'عولج جزء منه', className: 'bg-[#fef3c7] text-[#92400e]' },
    done: { label: 'عولج', className: 'bg-[#dcfce7] text-[#166534]' },
    over: { label: 'أُرجع هنا أكثر مما ردّته Paymob', className: 'bg-[#fee2e2] text-[#991b1b]' },
    unknown: { label: '—', className: 'text-[#9ca3af]' },
};

const TREATED = { debt: 'على العميل', credit: 'إشعار دائن', reduction: 'تخفيض سعر', compensation: 'تعويض' } as const;

const Badge = ({ className, children, ...rest }: { className: string; children: React.ReactNode; 'data-testid'?: string }) => (
    <span className={cn('inline-block rounded-full px-2 py-0.5 text-[12px] font-bold', className)} {...rest}>
        {children}
    </span>
);

/** الرصيدُ كما يقوله كشفُ Paymob: يُقارن ويُحفظ، ولا يُكتب به قيد */
function StatementCheck() {
    const t = useTranslate();
    const form = useForm({ stated_on: new Date().toISOString().slice(0, 10), stated: '' });
    return (
        <form
            className="mt-3 flex flex-wrap items-end gap-2 border-t border-[#f3f4f6] pt-3 text-[12px]"
            data-testid="paymob-statement-check"
            onSubmit={(e) => {
                e.preventDefault();
                form.post(route('admin.finance.paymobStatementChecks.store'), { preserveScroll: true, onSuccess: () => form.reset('stated') });
            }}
        >
            <label className="grid gap-1">
                {t('الرصيد في كشف Paymob')}
                <Input dir="ltr" inputMode="decimal" className="w-32" value={form.data.stated} onChange={(e) => form.setData('stated', e.target.value)} />
            </label>
            <label className="grid gap-1">
                {t('تاريخ الكشف')}
                <Input dir="ltr" type="date" className="w-40" value={form.data.stated_on} onChange={(e) => form.setData('stated_on', e.target.value)} />
            </label>
            <Button type="submit" size="sm" variant="outline" loading={form.processing} disabled={form.data.stated === ''}>
                {t('قارن')}
            </Button>
            {(form.errors.stated || form.errors.stated_on) && <span className="text-[#b91c1c]">{form.errors.stated || form.errors.stated_on}</span>}
        </form>
    );
}

/** استرجاعٌ في كشف Paymob لا يظهر هنا: برقم عمليّته، فلا يتكرّر إن وصل إشعارُه بعدها */
function AddRefund() {
    const t = useTranslate();
    const form = useForm({ payment: '', number: '', amount: '' });
    const field = (name: 'payment' | 'number' | 'amount', label: string, width: string) => (
        <label className="grid gap-1">
            {t(label)}
            <Input dir="ltr" inputMode={name === 'payment' ? 'text' : 'decimal'} className={width} value={form.data[name]} onChange={(e) => form.setData(name, e.target.value)} />
            {form.errors[name] && <span className="text-[#b91c1c]">{form.errors[name]}</span>}
        </label>
    );
    return (
        <details className="mt-3 border-t border-[#f3f4f6] pt-3 text-[12px]" data-testid="paymob-add-refund">
            <summary className="cursor-pointer font-medium">{t('استرجاع في كشف Paymob لا يظهر هنا؟')}</summary>
            <form
                className="mt-2 flex flex-wrap items-start gap-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(route('admin.finance.paymobRefunds.store'), { preserveScroll: true, onSuccess: () => form.reset() });
                }}
            >
                {field('payment', 'رقم الطلب أو الفاتورة', 'w-40')}
                {field('number', 'رقم عملية الاسترجاع في Paymob', 'w-48')}
                {field('amount', 'المبلغ', 'w-28')}
                <Button type="submit" size="sm" variant="outline" className="mt-5" loading={form.processing} disabled={!form.data.payment || !form.data.number || !form.data.amount}>
                    {t('إضافة')}
                </Button>
            </form>
        </details>
    );
}

/**
 * لماذا رصيدُ «Paymob تحت التسوية» بهذا الرقم، وما الذي ردّته Paymob.
 *
 * قراءةٌ وحدها: لا زرَّ هنا يكتب في الدفتر. و«مفسَّر داخليًّا» ليست «مطابقًا لكشف Paymob» —
 * تُعرضان شارتين، والثانيةُ لا تصير خضراء إلّا بعد مقارنةٍ بكشفها.
 */
export default function PaymobPosition({ data, money }: { data: PaymobPositionData; money: (v: number) => string }) {
    const t = useTranslate();
    const [ask, confirmDialog] = useConfirm();
    const [deciding, setDeciding] = useState<Refund | null>(null);
    const why = (r: Row): string =>
        ({
            refund_not_handled: t('ردّت Paymob :r ولم يُعالَج هنا بعد', { r: money(r.returned ?? 0) }),
            given_back_here_only: t('أُلغي أو أُنقص هنا، ولم تُبلغ Paymob بردّه'),
            no_order: t('قبضته Paymob ولا طلب له هنا'),
            in_bank: t('قُيّد في البنك يوم البيع'),
            amount_unknown: t('قالت Paymob إنه مستردّ ولم تذكر المبلغ — راجعه في لوحتها'),
            origin_unknown: t('رابط دُفع مرتين، ولا يُعرف أي الدفعتين رُدّت — راجعه في لوحة Paymob'),
            returned_more_than_paid: t('ما أبلغت Paymob بردّه أكبر من الدفعة'),
        })[r.why!];
    const lines = [
        { id: 'waiting', label: t('مدفوعات تنتظر التسوية (:n)', { n: String(data.waiting.count) }), amount: data.waiting.amount, show: data.waiting.count > 0 },
        { id: 'owed', label: t('استرجاعات بعد التسوية، ستُخصم من تحويل قادم (:n)', { n: String(data.owed.count) }), amount: data.owed.amount, show: data.owed.count > 0, rows: data.owed.rows },
        { id: 'apart', label: t('دفعات تحتاج مراجعة (:n)', { n: String(data.apart.count) }), amount: data.apart.amount, show: data.apart.count > 0, rows: data.apart.rows },
        { id: 'old', label: t('تحويلات قديمة لم تُحدَّد مدفوعاتها'), amount: data.old_payouts, show: data.old_payouts !== 0 },
        { id: 'unexplained', label: t('فرق غير مفسَّر'), amount: data.unexplained, show: !data.explained, hint: t('حركة على الحساب لا تعود إلى دفعة Paymob — راجع قيود «Paymob تحت التسوية».') },
    ].filter((l) => l.show);
    // لا شيءَ يُشرح: رصيدٌ من مدفوعاتٍ تنتظر وحدها، بلا استرجاعٍ ولا خلاف — تبقى الشاشةُ كما يعرفها التاجر
    if (data.explained && data.refunds.length === 0 && data.owed.count === 0 && data.apart.count === 0 && data.behind === 0) return null;

    return (
        <div className="mb-4 grid gap-4" data-testid="paymob-position">
            <Card className="p-4">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                    <h3 className="me-auto text-[14px] font-bold text-[#111]">{t('من أين جاء هذا الرصيد؟')}</h3>
                    <Badge className={!data.explained ? 'bg-[#fee2e2] text-[#991b1b]' : data.apart.count > 0 ? 'bg-[#fef3c7] text-[#92400e]' : 'bg-[#eff6ff] text-[#1e40af]'} data-testid="paymob-position-explained">
                        {!data.explained ? t('فيه فرق غير مفسَّر') : data.apart.count > 0 ? t('مفسَّر من سجلاتك، وفيه ما يُراجع') : t('مفسَّر من سجلاتك')}
                    </Badge>
                    <Badge className={data.statement?.state === 'matched' ? 'bg-[#dcfce7] text-[#166534]' : data.statement && data.statement.state !== 'moved' ? 'bg-[#fef3c7] text-[#92400e]' : 'bg-[#f3f4f6] text-[#4b5563]'} data-testid="paymob-position-statement">
                        {!data.statement
                            ? t('لم يُطابَق بكشف Paymob بعد')
                            : data.statement.state === 'matched'
                              ? t('مطابق لكشف Paymob في :d', { d: data.statement.stated_on })
                              : data.statement.state === 'moved'
                                ? t('كان مطابقًا لكشف Paymob في :d، وتحرّك الحساب بعده', { d: data.statement.stated_on })
                                : t('يختلف عن كشف Paymob في :d بـ:a', { d: data.statement.stated_on, a: money(data.statement.difference) })}
                    </Badge>
                </div>
                {data.statement?.state !== 'matched' && (
                    <p className="mb-2 text-[12px] text-[#6b7280]" data-testid="paymob-position-not-matched">
                        {t('هذا تفسير من سجلاتك وحدها، ولا يعني أن الرصيد مطابق. لا يُعدّ مطابقًا حتى تُدخل الرصيد الذي في كشف Paymob ويتساويا.')}
                    </p>
                )}
                {data.statement?.state === 'review' && <p className="mb-2 text-[12px] text-[#92400e]">{t('الفرق هو الدفعات التي تحتاج مراجعة أدناه.')}</p>}
                {data.balance < 0 && data.explained && data.owed.count > 0 && (
                    <p className="mb-2 rounded-md bg-[#eff6ff] p-2 text-[13px] text-[#1e40af]" data-testid="paymob-position-negative">
                        {t('الرصيد السالب حقيقي بحسب سجلاتك: ردّت Paymob لعملائك مالًا بعد أن حوّلته إليك، فتخصمه من تحويل قادم.')}
                    </p>
                )}
                {data.behind > 0 && <p className="mb-2 text-[12px] text-[#b45309]">{t(':n استرجاعًا وصل ولم يُكتب في السجل بعد', { n: String(data.behind) })}</p>}
                <dl className="divide-y divide-[#f3f4f6]">
                    {lines.map((l) => (
                        <div key={l.id} className="py-2" data-testid={`paymob-position-${l.id}`}>
                            <div className="flex items-baseline justify-between gap-3 text-[13px]">
                                <dt className={cn('font-medium', l.id === 'unexplained' && 'text-[#b91c1c]')}>{l.label}</dt>
                                <dd className="font-bold tabular-nums">
                                    {money(l.amount)}
                                </dd>
                            </div>
                            {l.hint && <p className="text-[12px] text-[#6b7280]">{l.hint}</p>}
                            {l.rows?.map((r) => (
                                <div key={r.key} className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 ps-3 text-[12px] text-[#6b7280]">
                                    <span>
                                        {r.label}
                                        {r.why && <span className="ms-2 text-[#b45309]">{why(r)}</span>}
                                    </span>
                                    <span className="tabular-nums">
                                        {r.paymob === null || r.paymob === r.books ? money(r.books) : t('في دفترك :b · عند Paymob :p', { b: money(r.books), p: money(r.paymob) })}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ))}
                </dl>
                {data.may_check && <StatementCheck />}
                {data.may_check && <AddRefund />}
            </Card>

            {(data.undecided?.count ?? 0) > 0 && (
                <p className="rounded-md bg-[#fffbeb] p-3 text-[13px] text-[#92400e]" data-testid="paymob-undecided">
                    {t('بانتظار المعالجة: :n بمبلغ :a. المبلغ في حساب مؤقت، وليس دينًا على العميل. اختر السبب قبل أن تقفل الشهر.', { n: String(data.undecided!.count), a: money(data.undecided!.amount) })}
                </p>
            )}
            {data.refunds.length > 0 && (
                <Card className="overflow-x-auto no-scrollbar p-0">
                    <div className="px-4 pt-3">
                        <h3 className="text-[14px] font-bold text-[#111]">{t('استرجاعات Paymob')}</h3>
                        <p className="text-[12px] text-[#6b7280]">{t('تأكيد Paymob لا يغيّر مبيعاتك ولا ضريبتك ولا مخزونك، ولا يجعل على العميل دينًا. أنت تختار المعالجة.')}</p>
                        {data.undecided && (
                            <SmartLink routeName="admin.finance.salesReturns" href={route('admin.finance.salesReturns')} className="text-[12px] underline">
                                {t('مردودات المبيعات')}
                            </SmartLink>
                        )}
                    </div>
                    <Table data-testid="paymob-refunds-table">
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t('التاريخ')}</TableHead>
                                <TableHead>{t('المبلغ')}</TableHead>
                                <TableHead>{t('العملية الأصلية')}</TableHead>
                                <TableHead>{t('رقم الاسترجاع')}</TableHead>
                                <TableHead>{t('عند Paymob')}</TableHead>
                                <TableHead>{t('المعالجة في أبعاد')}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {data.refunds.map((r) => (
                                <TableRow key={r.id} data-testid="paymob-refund">
                                    <TableCell className="text-[12px]">
                                        <span dir="ltr">{r.at}</span>
                                        {r.dates?.entered && r.dates.entered !== r.at?.slice(0, 10) && (
                                            <span className="block text-[#6b7280]">
                                                {t('سُجّل في :d', { d: r.dates.entered })}
                                            </span>
                                        )}
                                    </TableCell>
                                    <TableCell className="font-bold tabular-nums">{r.amount === null ? '—' : money(r.amount)}</TableCell>
                                    <TableCell>
                                        {r.order ? (
                                            <SmartLink routeName="admin.orders.show" href={route('admin.orders.show', { number: r.order })} className="underline">
                                                {r.label}
                                            </SmartLink>
                                        ) : r.invoice_id ? (
                                            <SmartLink routeName="admin.customerInvoices.show" href={route('admin.customerInvoices.show', r.invoice_id)} className="underline">
                                                {r.label} · {r.invoice}
                                            </SmartLink>
                                        ) : (
                                            (r.label ?? '—')
                                        )}
                                        {r.transaction && (
                                            <span dir="ltr" className="block text-start text-[12px] text-[#9ca3af]">
                                                {r.transaction}
                                            </span>
                                        )}
                                    </TableCell>
                                    <TableCell dir="ltr" className="text-start text-[12px]">
                                        {r.number}
                                    </TableCell>
                                    <TableCell>
                                        {t(KIND[r.kind])}
                                        {r.kind !== 'other' && <span className="block text-[12px] text-[#6b7280]">{r.deducted ? t(r.dates?.settled ? 'خُصم في التسوية #:n بتاريخ :d' : 'خُصم في التسوية #:n', { n: String(r.deducted), d: r.dates?.settled ?? '' }) : r.within ? t('خُصم ضمن صافي دفعته') : r.settled ? t('بعد التسوية') : t('قبل التسوية')}</span>}
                                    </TableCell>
                                    <TableCell>
                                        <Badge className={HANDLED[r.handled].className} data-testid="paymob-refund-handled">
                                            {t(HANDLED[r.handled].label)}
                                        </Badge>
                                        {r.decide && (
                                            <Button size="sm" className="ms-2" data-testid="paymob-decide" onClick={() => setDeciding(r)}>
                                                {t('ماذا كان؟')}
                                            </Button>
                                        )}
                                        {r.recognise && (
                                            <Button size="sm" variant="outline" className="ms-2" data-testid="paymob-recognise" onClick={() => router.post(route('admin.finance.paymobRefunds.recognise', r.id), {}, { preserveScroll: true })}>
                                                {t('سجّل خروج المال')}
                                            </Button>
                                        )}
                                        {r.treatments
                                            ?.filter((d) => !d.undone)
                                            .map((d) => (
                                                <span key={d.id} className="mt-1 block text-[12px] text-[#6b7280]" data-testid="paymob-treatment">
                                                    {t(d.goods ? 'رجعت بضاعة' : TREATED[d.kind])} {money(d.amount)} {d.number && (d.kind === 'reduction' ? <a href={route('admin.finance.paymobTreatments.note', d.id)} target="_blank" rel="noreferrer" dir="ltr" className="underline">{d.number}</a> : <span dir="ltr">{d.number}</span>)} · <span dir="ltr">{d.on}</span>
                                                    {d.owes !== undefined && r.order && (
                                                        <SmartLink routeName="admin.orders.show" href={route('admin.orders.show', { number: r.order })} className="ms-2 font-bold text-[#92400e] underline" data-testid="paymob-owes">
                                                            {t('بقي عليه :a — حصّله', { a: money(d.owes) })}
                                                        </SmartLink>
                                                    )}
                                                    {d.undo && data.may_check && (
                                                        <button
                                                            type="button"
                                                            className="ms-2 underline"
                                                            onClick={async () => {
                                                                if (!(await ask({ message: 'التراجع عن هذا القرار؟ يُعكس قيده، ويعود الاسترجاع ينتظر سببه.', action: 'تراجع' }))) return;
                                                                router.post(route('admin.finance.paymobTreatments.undo', d.id), {}, { preserveScroll: true });
                                                            }}
                                                        >
                                                            {t('تراجع')}
                                                        </button>
                                                    )}
                                                </span>
                                            ))}
                                        {r.ask && data.may_check && (
                                            <span className="mt-1 flex flex-wrap gap-1.5" data-testid="paymob-refund-original">
                                                {[false, true].map((second) => (
                                                    <Button key={String(second)} size="sm" variant="outline" onClick={() => router.post(route('admin.finance.paymobRefunds.store'), { payment: r.ask!, number: r.number, amount: String(r.amount), second }, { preserveScroll: true })}>
                                                        {t(second ? 'للدفعة الثانية' : 'للدفعة المسجّلة')}
                                                    </Button>
                                                ))}
                                            </span>
                                        )}
                                        {r.removable && data.may_check && (
                                            <Button size="sm" variant="outline" className="ms-2" data-testid="paymob-refund-remove" onClick={() => router.post(route('admin.finance.paymobRefunds.remove', r.id), {}, { preserveScroll: true })}>
                                                {t('حذف')}
                                            </Button>
                                        )}
                                        {r.keep && (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="ms-2"
                                                data-testid="paymob-keep-rest"
                                                onClick={async () => {
                                                    if (!(await ask({ message: t('يعود :a دينًا على العميل في فاتورته، ويبقى ما دفعه من الباقي. إن كان جزءٌ من الفاتورة قد أُلغي فأصدر إشعارًا دائنًا بدل هذا.', { a: money(r.back ?? 0) }), action: 'إعادته على الفاتورة' }))) return;
                                                    router.post(route('admin.finance.paymentLinks.keepRest', r.keep), {}, { preserveScroll: true });
                                                }}
                                            >
                                                {t('أعد :a على الفاتورة', { a: money(r.back ?? 0) })}
                                            </Button>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </Card>
            )}
            {confirmDialog}
            {deciding?.decide && <PaymobRefundDecision id={deciding.id} decide={deciding.decide} money={money} onClose={() => setDeciding(null)} />}
        </div>
    );
}
