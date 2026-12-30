import SmartLink from '@/Components/SmartLink';
import { Card } from '@/Components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/Components/ui/table';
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
    statement: null | { matched: boolean };
    behind: number;
    refunds: Refund[];
}

const KIND: Record<Refund['kind'], string> = { refund: 'استُرجع', void: 'أُلغيت العملية', marked: 'مستردّة بلا مبلغ', other: 'محاولة دفع أخرى', unsure: 'استُرجع — الأصل غير مؤكد' };
const HANDLED: Record<Refund['handled'], { label: string; className: string }> = {
    none: { label: 'لم يُعالَج بعد', className: 'bg-[#fef3c7] text-[#92400e]' },
    part: { label: 'عولج جزء منه', className: 'bg-[#fef3c7] text-[#92400e]' },
    done: { label: 'عولج', className: 'bg-[#dcfce7] text-[#166534]' },
    over: { label: 'أُرجع هنا أكثر مما ردّته Paymob', className: 'bg-[#fee2e2] text-[#991b1b]' },
    unknown: { label: '—', className: 'text-[#9ca3af]' },
};

const Badge = ({ className, children, ...rest }: { className: string; children: React.ReactNode; 'data-testid'?: string }) => (
    <span className={cn('inline-block rounded-full px-2 py-0.5 text-[12px] font-bold', className)} {...rest}>
        {children}
    </span>
);

/**
 * لماذا رصيدُ «Paymob تحت التسوية» بهذا الرقم، وما الذي ردّته Paymob.
 *
 * قراءةٌ وحدها: لا زرَّ هنا يكتب في الدفتر. و«مفسَّر داخليًّا» ليست «مطابقًا لكشف Paymob» —
 * تُعرضان شارتين، والثانيةُ لا تصير خضراء إلّا بعد مقارنةٍ بكشفها.
 */
export default function PaymobPosition({ data, money }: { data: PaymobPositionData; money: (v: number) => string }) {
    const t = useTranslate();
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
                    <Badge className="bg-[#f3f4f6] text-[#4b5563]" data-testid="paymob-position-statement">
                        {t('لم يُطابَق بكشف Paymob بعد')}
                    </Badge>
                </div>
                <p className="mb-2 text-[12px] text-[#6b7280]" data-testid="paymob-position-not-matched">
                    {t('هذا تفسير من سجلاتك وحدها، ولا يعني أن الرصيد مطابق. لا يُعدّ مطابقًا حتى يُقارن بكشف Paymob.')}
                </p>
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
            </Card>

            {data.refunds.length > 0 && (
                <Card className="overflow-x-auto no-scrollbar p-0">
                    <div className="px-4 pt-3">
                        <h3 className="text-[14px] font-bold text-[#111]">{t('استرجاعات Paymob')}</h3>
                        <p className="text-[12px] text-[#6b7280]">{t('وصول الاسترجاع لا يغيّر مبيعاتك ولا ضريبتك ولا مخزونك. عالجه من الطلب أو الفاتورة.')}</p>
                    </div>
                    <Table data-testid="paymob-refunds-table">
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t('التاريخ')}</TableHead>
                                <TableHead>{t('المبلغ')}</TableHead>
                                <TableHead>{t('العملية الأصلية')}</TableHead>
                                <TableHead>{t('رقم الاسترجاع')}</TableHead>
                                <TableHead>{t('عند Paymob')}</TableHead>
                                <TableHead>{t('في متجرك')}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {data.refunds.map((r) => (
                                <TableRow key={r.id} data-testid="paymob-refund">
                                    <TableCell dir="ltr" className="text-start text-[12px]">
                                        {r.at}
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
                                        {r.kind !== 'other' && <span className="block text-[12px] text-[#6b7280]">{r.settled ? t('بعد التسوية') : t('قبل التسوية')}</span>}
                                    </TableCell>
                                    <TableCell>
                                        <Badge className={HANDLED[r.handled].className} data-testid="paymob-refund-handled">
                                            {t(HANDLED[r.handled].label)}
                                        </Badge>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </Card>
            )}
        </div>
    );
}
