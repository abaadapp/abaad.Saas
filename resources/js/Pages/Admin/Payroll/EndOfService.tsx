import { useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import { Check } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import SectionTabs, { EMPLOYEE_TABS } from '@/Components/SectionTabs';
import Field, { Select } from '@/Components/Field';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/Components/ui/table';
import { money } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';

interface Props {
    enabled: boolean;
    employees: { id: number; name: string; covered: boolean; status: string; balance: number }[];
    settlements: {
        id: number;
        employee: string | null;
        paid_on: string;
        amount: number;
        released: number;
        shortfall: number;
        method: string;
        note: string | null;
    }[];
    canSettle: boolean;
    today: string;
}

export default function EndOfService() {
    const { enabled, employees, settlements, canSettle, today, context } = usePage<PageProps<Props>>().props;
    const t = useTranslate();
    const m = (v: number) => money(v, context!.currency);
    const [target, setTarget] = useState<{ id: number; name: string; balance: number } | null>(null);
    const form = useForm({ user_id: '', amount: '', paid_on: today, method: 'نقدي', note: '' });

    return (
        <AdminLayout title="نهاية الخدمة">
            <PageHeader
                title="نهاية الخدمة"
                subtitle={t('مخصّص مكافأة نهاية الخدمة (م61) لمن عُلِّم مشمولًا — وتسويتها عند الانتهاء')}
            />

            <SectionTabs tabs={EMPLOYEE_TABS} current="admin.payroll.eosb" />

            {!enabled && (
                <Card className="mb-4 px-5 py-4 text-sm text-[#6b7280]">
                    {t('استحقاق مكافأة نهاية الخدمة غير مفعّل لهذا المتجر — يُفعَّل بعد اعتماد المحاسب.')}
                </Card>
            )}

            <Card className="mb-4 overflow-hidden">
                <Table>
                    <TableHeader>
                        <TableRow className="hover:bg-transparent">
                            <TableHead>{t('الموظّف')}</TableHead>
                            <TableHead>{t('م61')}</TableHead>
                            <TableHead className="text-end">{t('رصيد المخصّص')}</TableHead>
                            <TableHead className="text-end">{t('إجراءات')}</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {employees.length === 0 ? (
                            <TableEmpty colSpan={4}>{t('لا موظّف مشمول ولا رصيد')}</TableEmpty>
                        ) : (
                            employees.map((e) => (
                                <TableRow key={e.id}>
                                    <TableCell className="font-medium text-[#111]">{e.name}</TableCell>
                                    <TableCell>
                                        <Badge variant={(e.covered ? 'info' : 'neutral') as never}>
                                            {t(e.covered ? 'مشمول' : 'غير مشمول')}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-end font-semibold tabular-nums">{m(e.balance)}</TableCell>
                                    <TableCell className="text-end">
                                        {canSettle && enabled && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => {
                                                    form.clearErrors();
                                                    form.setData({
                                                        user_id: String(e.id),
                                                        amount: e.balance > 0 ? String(e.balance) : '',
                                                        paid_on: today,
                                                        method: 'نقدي',
                                                        note: '',
                                                    });
                                                    setTarget(e);
                                                }}
                                            >
                                                {t('تسوية')}
                                            </Button>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </Card>

            <Card className="overflow-hidden">
                <Table>
                    <TableHeader>
                        <TableRow className="hover:bg-transparent">
                            <TableHead>{t('الموظّف')}</TableHead>
                            <TableHead>{t('التاريخ')}</TableHead>
                            <TableHead className="text-end">{t('المدفوع')}</TableHead>
                            <TableHead className="text-end">{t('محرَّر من المخصّص')}</TableHead>
                            <TableHead className="text-end">{t('زيادة مصروفة')}</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {settlements.length === 0 ? (
                            <TableEmpty colSpan={5}>{t('لا تسويات')}</TableEmpty>
                        ) : (
                            settlements.map((s) => (
                                <TableRow key={s.id}>
                                    <TableCell className="font-medium text-[#111]">{s.employee}</TableCell>
                                    <TableCell className="tabular-nums">{s.paid_on}</TableCell>
                                    <TableCell className="text-end tabular-nums">{m(s.amount)}</TableCell>
                                    <TableCell className="text-end tabular-nums">{m(s.released)}</TableCell>
                                    <TableCell className="text-end tabular-nums">{m(s.shortfall)}</TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </Card>

            <Dialog open={target !== null} onOpenChange={(o) => !o && setTarget(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{target?.name}</DialogTitle>
                    </DialogHeader>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post(route('admin.payroll.eosb.settle'), {
                                preserveScroll: true,
                                onSuccess: () => setTarget(null),
                            });
                        }}
                        className="space-y-4 px-5 pb-5"
                    >
                        <p className="text-sm text-[#6b7280]">
                            {t('رصيد المخصّص')} {m(target?.balance ?? 0)} · {t('ما زاد على الرصيد يُقيَّد مصروفًا')}
                        </p>
                        {form.errors.user_id && <p className="text-xs text-[#dc2626]">{form.errors.user_id}</p>}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="المبلغ" required error={form.errors.amount}>
                                <Input
                                    type="number"
                                    step="0.001"
                                    min="0"
                                    dir="ltr"
                                    value={form.data.amount}
                                    onChange={(e) => form.setData('amount', e.target.value)}
                                />
                            </Field>
                            <Field label="تاريخ التسوية" required error={form.errors.paid_on}>
                                <Input
                                    type="date"
                                    dir="ltr"
                                    value={form.data.paid_on}
                                    onChange={(e) => form.setData('paid_on', e.target.value)}
                                />
                            </Field>
                            <Field label="الطريقة" required error={form.errors.method}>
                                <Select
                                    value={form.data.method}
                                    onChange={(e) => form.setData('method', e.target.value)}
                                    options={[
                                        { value: 'نقدي', label: t('نقدي') },
                                        { value: 'بنكي', label: t('بنكي') },
                                    ]}
                                />
                            </Field>
                        </div>
                        <Field label="ملاحظة" error={form.errors.note}>
                            <Input value={form.data.note} onChange={(e) => form.setData('note', e.target.value)} />
                        </Field>
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="ghost" onClick={() => setTarget(null)}>
                                {t('إلغاء')}
                            </Button>
                            <Button type="submit" loading={form.processing}>
                                <Check />
                                {t('تسوية')}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        </AdminLayout>
    );
}
