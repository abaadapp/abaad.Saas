import { usePage } from '@inertiajs/react';
import { CalendarCheck, FileText } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import BackLink from '@/Components/BackLink';
import PageHeader from '@/Components/PageHeader';
import SmartLink from '@/Components/SmartLink';
import { Badge } from '@/Components/ui/badge';
import { Card } from '@/Components/ui/card';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/Components/ui/table';
import { money, number } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import { monthLabel, settlementVariant } from '@/lib/supplier-bills';
import type { PageProps } from '@/types';

export interface SettlementRow {
    id: number;
    month: string;
    sequence: number;
    supplementary: boolean;
    status: string;
    ready: boolean;
    needs_approval: boolean;
    count: number;
    total: number;
    paid: number;
    due: number;
}

interface Props {
    settlements: SettlementRow[];
    canApprove: boolean;
    canPay: boolean;
    today: string;
}

/**
 * التسوياتُ الشهرية لسندات الموردين — شهرٌ بشهر: ما اجتمع، وما سُدّد، وما بقي.
 *
 * تتجمّع سنداتُ الشهر في تسويةٍ واحدة، وتُعتمد من بداية الشهر التالي بتوقيت مسقط ثمّ يُسدَّد مستحقُّها.
 * وسندٌ متأخّرٌ لشهرٍ سُوّي يدخل «تسويةً تكميلية» لشهره لا شهرًا لاحقًا.
 */
export default function Settlements() {
    const { settlements, context, locale } = usePage<PageProps<Props>>().props;
    const t = useTranslate();
    const m = (v: number) => money(v, context!.currency);
    const waiting = settlements.filter((s) => s.needs_approval).length;

    return (
        <AdminLayout title="التسويات الشهرية">
            <BackLink routeName="admin.purchases.invoices" href={route('admin.purchases.invoices')} label="كل سندات الموردين" />

            <PageHeader
                title="التسويات الشهرية"
                subtitle={t('سندات كل شهر تُجمع في تسوية واحدة، وتُعتمد وتُسدَّد من بداية الشهر التالي')}
            />

            {waiting > 0 && (
                <Card className="mb-4 flex items-center gap-3 border-[#fed7aa] bg-[#fffbeb] p-4" role="status">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#fef3c7] text-[#b45309]">
                        <CalendarCheck className="size-5" />
                    </span>
                    <p className="text-[14px] font-semibold text-[#92400e]">
                        {t(':n تسوية جاهزة للاعتماد', { n: waiting })}
                    </p>
                </Card>
            )}

            <Card className="overflow-hidden">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{t('الشهر')}</TableHead>
                            <TableHead>{t('الحالة')}</TableHead>
                            <TableHead className="text-end">{t('السندات')}</TableHead>
                            <TableHead className="text-end">{t('الإجمالي')}</TableHead>
                            <TableHead className="text-end">{t('المدفوع')}</TableHead>
                            <TableHead className="text-end">{t('المستحق')}</TableHead>
                            <TableHead />
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {settlements.length === 0 && <TableEmpty colSpan={7}>{t('لا تسويات بعد')}</TableEmpty>}
                        {settlements.map((s) => (
                            <TableRow key={s.id}>
                                <TableCell>
                                    <span className="font-semibold">{monthLabel(s.month, locale)}</span>
                                    {s.supplementary && (
                                        <Badge variant="info" className="ms-2">
                                            {t('تسوية تكميلية')} {s.sequence}
                                        </Badge>
                                    )}
                                </TableCell>
                                <TableCell>
                                    <div className="flex flex-wrap items-center gap-1">
                                        <Badge variant={settlementVariant(s.status)}>{t(s.status)}</Badge>
                                        {s.needs_approval && <Badge variant="warning">{t('جاهزة للاعتماد')}</Badge>}
                                        {!s.ready && s.status === 'مفتوحة' && <Badge variant="neutral">{t('تتجمّع')}</Badge>}
                                    </div>
                                </TableCell>
                                <TableCell className="text-end tabular-nums">{number(s.count)}</TableCell>
                                <TableCell className="text-end tabular-nums">{m(s.total)}</TableCell>
                                <TableCell className="text-end tabular-nums text-[#047857]">{m(s.paid)}</TableCell>
                                <TableCell
                                    className={`text-end font-semibold tabular-nums ${s.due > 0 ? 'text-[#b45309]' : 'text-[#047857]'}`}
                                >
                                    {s.due > 0 ? m(s.due) : '—'}
                                </TableCell>
                                <TableCell className="text-end">
                                    <SmartLink
                                        routeName="admin.purchases.settlements.show"
                                        href={route('admin.purchases.settlements.show', s.id)}
                                        className="inline-flex items-center gap-1 text-[13px] font-medium text-[#6d28d9] hover:underline"
                                    >
                                        <FileText className="size-4" />
                                        {t('عرض')}
                                    </SmartLink>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Card>
        </AdminLayout>
    );
}
