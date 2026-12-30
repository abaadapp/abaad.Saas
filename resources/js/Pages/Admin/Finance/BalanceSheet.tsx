import { router, usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import SectionTabs, { FINANCE_TABS } from '@/Components/SectionTabs';
import Field from '@/Components/Field';
import { Badge } from '@/Components/ui/badge';
import { Card } from '@/Components/ui/card';
import { Input } from '@/Components/ui/input';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/Components/ui/table';
import { money } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';

interface Line {
    id: number;
    code: string;
    name: string;
    amount: number;
}

interface Props {
    asOf: string;
    assets: Line[];
    liabilities: Line[];
    equity: Line[];
    periodResult: number;
    totalAssets: number;
    totalLiabilities: number;
    totalEquity: number;
    totalRight: number;
    balanced: boolean;
    /** رصيدُ Paymob السالب: التزامٌ حين طابق كشفَها — يغيب ما لم يُفتح للمتجر أو لم يكن عليه شيء */
    paymob?: { amount: number; matched: boolean };
}

/** الميزانية العمومية — قراءةٌ من الدفتر حتى تاريخ، لا تكتب ولا تُقفل شيئًا */
export default function BalanceSheet() {
    const p = usePage<PageProps<Props>>().props;
    const t = useTranslate();
    const m = (v: number) => money(v, p.context!.currency);

    const Block = ({ title, rows, total, extra }: { title: string; rows: Line[]; total: number; extra?: Line }) => (
        <Card className="overflow-hidden p-0" data-testid={`bs-${title}`}>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead colSpan={2}>{t(title)}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {rows.length === 0 && !extra && <TableEmpty colSpan={2}>{t('لا أرصدة')}</TableEmpty>}
                    {[...rows, ...(extra ? [extra] : [])].map((r) => (
                        <TableRow key={`${r.id}-${r.code}`}>
                            <TableCell>
                                <span dir="ltr" className="me-2 text-[#6b7280]">{r.code}</span>
                                {t(r.name)}
                            </TableCell>
                            <TableCell className="text-end tabular-nums" dir="ltr">{m(r.amount)}</TableCell>
                        </TableRow>
                    ))}
                    <TableRow className="font-bold">
                        <TableCell>{t('المجموع')}</TableCell>
                        <TableCell className="text-end tabular-nums" dir="ltr">{m(total)}</TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </Card>
    );

    return (
        <AdminLayout title="الميزانية العمومية">
            <PageHeader title="الميزانية العمومية" subtitle="الأصول والخصوم وحقوق الملكية حتى تاريخٍ تختاره — قراءةٌ من الدفتر لا تُغيّر شيئًا" />
            <SectionTabs tabs={FINANCE_TABS} current="admin.finance.balanceSheet" />
            <div className="mb-4 flex flex-wrap items-end gap-3">
                <Field label="حتى تاريخ">
                    <Input
                        type="date"
                        value={p.asOf}
                        onChange={(e) => router.get(route('admin.finance.balanceSheet'), { as_of: e.target.value }, { preserveState: true, replace: true })}
                        data-testid="bs-as-of"
                    />
                </Field>
                <Badge variant={p.balanced ? 'success' : 'danger'} data-testid="bs-balanced">
                    {p.balanced ? t('الميزانية متوازنة') : t('الميزانية غير متوازنة — راجع المحاسب')}
                </Badge>
            </div>
            {p.paymob && !p.paymob.matched && (
                <p className="mb-4 rounded-md bg-[#fffbeb] p-3 text-[13px] text-[#92400e]" data-testid="bs-paymob">
                    {t('رصيد Paymob سالب (:a) ولم يُطابَق بكشفها بعد، فيبقى في مكانه. يظهر التزامًا بعد مطابقته من «روابط الدفع».', { a: m(p.paymob.amount) })}
                </p>
            )}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Block title="الأصول" rows={p.assets} total={p.totalAssets} />
                <div className="space-y-4">
                    <Block title="الخصوم" rows={p.liabilities} total={p.totalLiabilities} />
                    <Block
                        title="حقوق الملكية"
                        rows={p.equity}
                        total={p.totalEquity}
                        extra={{ id: 0, code: '', name: 'نتيجة الفترة (الإيرادات − المصروفات)', amount: p.periodResult }}
                    />
                </div>
            </div>
        </AdminLayout>
    );
}
