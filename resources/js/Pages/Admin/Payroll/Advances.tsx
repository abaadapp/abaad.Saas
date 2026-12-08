import { useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import { Check, Plus } from 'lucide-react';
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

interface Installment {
    period: string | null;
    amount: number;
    approved: boolean;
}

interface Advance {
    id: number;
    employee: string | null;
    granted_on: string;
    amount: number;
    repaid: number;
    left: number;
    note: string | null;
    installments: Installment[];
}

interface Props {
    advances: Advance[];
    employees: { id: number; name: string }[];
    /** مطفأةٌ لكل متجر حتى يعتمد المحاسب معالجتها — فلا يُصرف مالٌ بلا استرداد معالَج */
    enabled: boolean;
    canGrant: boolean;
    today: string;
}

export default function EmployeeAdvances() {
    const { advances, employees, enabled, canGrant, today, context } = usePage<PageProps<Props>>().props;
    const t = useTranslate();
    const m = (v: number) => money(v, context!.currency);
    const [open, setOpen] = useState(false);
    const form = useForm({ user_id: '', amount: '', granted_on: today, note: '' });

    return (
        <AdminLayout title="سلف الموظفين">
            <PageHeader
                title="سلف الموظفين"
                subtitle={t('سلفةٌ تُصرف وتُستردّ أقساطًا من المسيرة — بلا إيرادٍ ولا مصروف')}
                actions={
                    canGrant && (
                        <Button onClick={() => setOpen(true)} disabled={!enabled}>
                            <Plus />
                            {t('صرف سلفة')}
                        </Button>
                    )
                }
            />

            <SectionTabs tabs={EMPLOYEE_TABS} current="admin.payroll.advances" />

            {!enabled && (
                <Card className="mb-4 px-5 py-4 text-sm text-[#6b7280]">
                    {t('صرف السلف غير مفعّل لهذا المتجر — يُفعَّل بعد اعتماد المحاسب لمعالجة استردادها.')}
                </Card>
            )}

            <Card className="overflow-hidden">
                <Table>
                    <TableHeader>
                        <TableRow className="hover:bg-transparent">
                            <TableHead>{t('الموظّف')}</TableHead>
                            <TableHead>{t('التاريخ')}</TableHead>
                            <TableHead className="text-end">{t('المبلغ')}</TableHead>
                            <TableHead className="text-end">{t('المُسترَد')}</TableHead>
                            <TableHead className="text-end">{t('الباقي')}</TableHead>
                            <TableHead>{t('الأقساط')}</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {advances.length === 0 ? (
                            <TableEmpty colSpan={6}>{t('لا سلف')}</TableEmpty>
                        ) : (
                            advances.map((a) => (
                                <TableRow key={a.id}>
                                    <TableCell>
                                        <span className="font-medium text-[#111]">{a.employee}</span>
                                        {a.note && <span className="block text-[12px] text-[#9ca3af]">{a.note}</span>}
                                    </TableCell>
                                    <TableCell className="tabular-nums">{a.granted_on}</TableCell>
                                    <TableCell className="text-end tabular-nums">{m(a.amount)}</TableCell>
                                    <TableCell className="text-end tabular-nums">{m(a.repaid)}</TableCell>
                                    <TableCell className="text-end font-semibold tabular-nums">
                                        {a.left <= 0 ? <Badge variant={'success' as never}>{t('مُسدَّدة')}</Badge> : m(a.left)}
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-wrap gap-1">
                                            {a.installments.length === 0 && <span className="text-[#9ca3af]">—</span>}
                                            {a.installments.map((i, k) => (
                                                <Badge key={k} variant={(i.approved ? 'info' : 'neutral') as never}>
                                                    {i.period} · {m(i.amount)}
                                                </Badge>
                                            ))}
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </Card>

            <Dialog open={open} onOpenChange={(o) => !o && setOpen(false)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{t('صرف سلفة')}</DialogTitle>
                    </DialogHeader>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post(route('admin.payroll.advances.store'), {
                                preserveScroll: true,
                                onSuccess: () => {
                                    form.reset();
                                    setOpen(false);
                                },
                            });
                        }}
                        className="space-y-4 px-5 pb-5"
                    >
                        <Field label="الموظف" required error={form.errors.user_id}>
                            <Select
                                value={form.data.user_id}
                                onChange={(e) => form.setData('user_id', e.target.value)}
                                options={[
                                    { value: '', label: t('اختر موظفًا') },
                                    ...employees.map((u) => ({ value: String(u.id), label: u.name })),
                                ]}
                            />
                        </Field>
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
                            <Field label="التاريخ" required error={form.errors.granted_on}>
                                <Input
                                    type="date"
                                    dir="ltr"
                                    value={form.data.granted_on}
                                    onChange={(e) => form.setData('granted_on', e.target.value)}
                                />
                            </Field>
                        </div>
                        <Field label="ملاحظة" error={form.errors.note}>
                            <Input value={form.data.note} onChange={(e) => form.setData('note', e.target.value)} />
                        </Field>
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                                {t('إلغاء')}
                            </Button>
                            <Button type="submit" loading={form.processing}>
                                <Check />
                                {t('حفظ')}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        </AdminLayout>
    );
}
