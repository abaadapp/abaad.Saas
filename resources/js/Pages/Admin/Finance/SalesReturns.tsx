import { router, usePage } from '@inertiajs/react';

import Field from '@/Components/Field';
import PageHeader from '@/Components/PageHeader';
import SectionTabs, { FINANCE_TABS } from '@/Components/SectionTabs';
import SmartLink from '@/Components/SmartLink';
import { Card } from '@/Components/ui/card';
import { Input } from '@/Components/ui/input';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/Components/ui/table';
import AdminLayout from '@/Layouts/AdminLayout';
import { money } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';

interface Return {
    on: string;
    original: string;
    order: string | null;
    invoice_id: number | null;
    document: string | null;
    net: number;
    tax: number;
    total: number;
    refund: string | null;
    reason: string | null;
}
interface Props {
    from: string;
    to: string;
    totals: { gross: number; returns: number; net: number; tax: number };
    rows: Return[];
    more: number;
}

/** مردوداتُ المبيعات وحدَها: ما نقص من كلّ بيعٍ بعد أن كُتب، وفاتورتُه الأصليّة. قراءةٌ من الدفتر، والصافي هو صافيه */
export default function SalesReturns() {
    const p = usePage<PageProps<Props>>().props;
    const t = useTranslate();
    const m = (v: number) => money(v, p.context!.currency);
    const go = (over: Partial<{ from: string; to: string }>) => router.get(route('admin.finance.salesReturns'), { from: p.from, to: p.to, ...over }, { preserveState: true, replace: true });

    return (
        <AdminLayout title={t('مردودات المبيعات')}>
            <PageHeader title="مردودات المبيعات" subtitle={t('ما أُرجع أو خُفّض من مبيعاتك، وفاتورة كل واحد.')} />
            <SectionTabs tabs={FINANCE_TABS} current="admin.finance.paymentLinks" />
            <div className="mb-4 flex flex-wrap gap-3">
                <Field label="من">
                    <Input type="date" value={p.from} onChange={(e) => go({ from: e.target.value })} />
                </Field>
                <Field label="إلى">
                    <Input type="date" value={p.to} onChange={(e) => go({ to: e.target.value })} />
                </Field>
            </div>
            <Card className="mb-4 p-4" data-testid="returns-totals">
                <dl className="divide-y divide-[#f3f4f6] text-[13px]">
                    {[
                        ['المبيعات قبل المردودات (دون ضريبة)', p.totals.gross],
                        ['المردودات', -p.totals.returns],
                        ['صافي المبيعات', p.totals.net],
                    ].map(([label, v]) => (
                        <div key={label as string} className="flex justify-between gap-3 py-2 last:font-bold">
                            <dt>{t(label as string)}</dt>
                            <dd className="tabular-nums">{m(v as number)}</dd>
                        </div>
                    ))}
                </dl>
            </Card>
            <Card className="overflow-x-auto no-scrollbar p-0">
                <Table data-testid="returns-table">
                    <TableHeader>
                        <TableRow>
                            {['التاريخ', 'الفاتورة الأصلية', 'المستند', 'المبلغ دون ضريبة', 'الضريبة', 'السبب', 'استرجاع Paymob'].map((h) => (
                                <TableHead key={h}>{t(h)}</TableHead>
                            ))}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {p.rows.length === 0 && <TableEmpty colSpan={7}>{t('لا مردودات في هذه الفترة.')}</TableEmpty>}
                        {p.rows.map((r, i) => (
                            <TableRow key={i}>
                                <TableCell dir="ltr" className="text-start text-[12px]">{r.on}</TableCell>
                                <TableCell>
                                    {r.order ? (
                                        <SmartLink routeName="admin.orders.show" href={route('admin.orders.show', { number: r.order })} className="underline">{r.original}</SmartLink>
                                    ) : r.invoice_id ? (
                                        <SmartLink routeName="admin.customerInvoices.show" href={route('admin.customerInvoices.show', r.invoice_id)} className="underline">{r.original}</SmartLink>
                                    ) : (
                                        r.original
                                    )}
                                </TableCell>
                                <TableCell dir="ltr" className="text-start">{r.document ?? '—'}</TableCell>
                                <TableCell className="tabular-nums">{m(r.net)}</TableCell>
                                <TableCell className="tabular-nums">{m(r.tax)}</TableCell>
                                <TableCell>{r.reason ? t(r.reason) : '—'}</TableCell>
                                <TableCell dir="ltr" className="text-start text-[12px]">{r.refund ?? '—'}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Card>
            {p.more > 0 && <p className="mt-2 text-[12px] text-[#6b7280]">{t('وغيرها :n — ضيّق الفترة لتراها.', { n: String(p.more) })}</p>}
        </AdminLayout>
    );
}
