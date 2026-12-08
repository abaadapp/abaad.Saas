import { useState } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import { Check, Plus, Trash2 } from 'lucide-react';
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
import { useConfirm } from '@/Components/ConfirmDialog';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';

interface Rate {
    id: number;
    branch_code: string;
    party: 'employer' | 'employee';
    rate_percent: string;
    ceiling: string | null;
    wage_basis: 'gross' | 'basic';
    effective_from: string;
    effective_to: string | null;
    notes: string | null;
}

interface Props {
    rates: Rate[];
    /** السياسةُ مشغّلةٌ لهذا المتجر؟ بلاها لا أثر للصفوف في المسيرة */
    policyOn: boolean;
    canEdit: boolean;
    today: string;
}

const EMPTY = {
    branch_code: '',
    party: 'employer',
    rate_percent: '',
    ceiling: '',
    wage_basis: 'gross',
    effective_from: '',
    effective_to: '',
    notes: '',
};

export default function SocialProtectionRates() {
    const { rates, policyOn, canEdit, today } = usePage<PageProps<Props>>().props;
    const t = useTranslate();
    const [ask, confirmDialog] = useConfirm();
    const [editing, setEditing] = useState<Rate | 'new' | null>(null);
    const form = useForm({ ...EMPTY, effective_from: today });

    const open = (r: Rate | 'new') => {
        form.clearErrors();
        form.setData(
            r === 'new'
                ? { ...EMPTY, effective_from: today }
                : {
                      branch_code: r.branch_code,
                      party: r.party,
                      rate_percent: r.rate_percent,
                      ceiling: r.ceiling ?? '',
                      wage_basis: r.wage_basis,
                      effective_from: r.effective_from,
                      effective_to: r.effective_to ?? '',
                      notes: r.notes ?? '',
                  },
        );
        setEditing(r);
    };

    return (
        <AdminLayout title="نسب الحماية الاجتماعية">
            <PageHeader
                title="نسب الحماية الاجتماعية"
                subtitle={t('النسب والسقوف وتواريخ السريان يكتبها المحاسب — لا شيء منها في الكود')}
                actions={
                    canEdit && (
                        <Button onClick={() => open('new')}>
                            <Plus />
                            {t('صف جديد')}
                        </Button>
                    )
                }
            />

            <SectionTabs tabs={EMPLOYEE_TABS} current="admin.payroll.social" />

            <Card className="mb-4 px-5 py-4 text-sm text-[#6b7280]">
                {policyOn
                    ? rates.length === 0
                        ? t('لا صفوف: السياسة مشغّلة لكن لا يُقيَّد ولا يُحجز شيءٌ حتى تُدخَل صفوف سارية.')
                        : t('تُطبَّق الصفوف السارية في آخر يوم من شهر المسيرة عند اعتمادها، على من عُلِّم «مشمول بالحماية الاجتماعية» فقط.')
                    : t('سياسة استحقاق الحماية الاجتماعية مطفأة لهذا المتجر — الصفوف هنا لا أثر لها في المسيرة حتى تُشغَّل.')}
            </Card>

            <Card className="overflow-hidden">
                <Table>
                    <TableHeader>
                        <TableRow className="hover:bg-transparent">
                            <TableHead>{t('الفرع التأميني')}</TableHead>
                            <TableHead>{t('الجهة')}</TableHead>
                            <TableHead className="text-end">{t('النسبة %')}</TableHead>
                            <TableHead className="text-end">{t('السقف')}</TableHead>
                            <TableHead>{t('أساس الأجر')}</TableHead>
                            <TableHead>{t('من')}</TableHead>
                            <TableHead>{t('إلى')}</TableHead>
                            <TableHead className="text-end">{t('إجراءات')}</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rates.length === 0 ? (
                            <TableEmpty colSpan={8}>{t('لا صفوف')}</TableEmpty>
                        ) : (
                            rates.map((r) => (
                                <TableRow key={r.id}>
                                    <TableCell className="font-medium text-[#111]">
                                        {r.branch_code}
                                        {r.notes && <span className="block text-[12px] text-[#9ca3af]">{r.notes}</span>}
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant={(r.party === 'employer' ? 'info' : 'neutral') as never}>
                                            {t(r.party === 'employer' ? 'صاحب العمل' : 'المؤمَّن عليه')}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-end tabular-nums">{r.rate_percent}</TableCell>
                                    <TableCell className="text-end tabular-nums">{r.ceiling ?? '—'}</TableCell>
                                    <TableCell>{t(r.wage_basis === 'basic' ? 'الأساسي' : 'الأساسي + البدلات')}</TableCell>
                                    <TableCell className="tabular-nums">{r.effective_from}</TableCell>
                                    <TableCell className="tabular-nums">{r.effective_to ?? '—'}</TableCell>
                                    <TableCell className="text-end">
                                        {canEdit && (
                                            <div className="flex items-center justify-end gap-1">
                                                <Button variant="ghost" size="sm" onClick={() => open(r)}>
                                                    {t('تعديل')}
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="text-[#b91c1c]"
                                                    aria-label={t('حذف')}
                                                    onClick={async () => {
                                                        if (!(await ask({ message: 'حذف هذا الصف؟', danger: true, action: 'حذف' }))) return;
                                                        router.delete(route('admin.payroll.social.destroy', r.id), {
                                                            preserveScroll: true,
                                                        });
                                                    }}
                                                >
                                                    <Trash2 />
                                                </Button>
                                            </div>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </Card>

            <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{t(editing === 'new' ? 'صف جديد' : 'تعديل الصف')}</DialogTitle>
                    </DialogHeader>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            const opts = { preserveScroll: true, onSuccess: () => setEditing(null) };
                            if (editing === 'new') form.post(route('admin.payroll.social.store'), opts);
                            else if (editing) form.put(route('admin.payroll.social.update', editing.id), opts);
                        }}
                        className="space-y-4 px-5 pb-5"
                    >
                        <Field label="الفرع التأميني" required error={form.errors.branch_code}>
                            <Input
                                value={form.data.branch_code}
                                onChange={(e) => form.setData('branch_code', e.target.value)}
                            />
                        </Field>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field label="الجهة" required error={form.errors.party}>
                                <Select
                                    value={form.data.party}
                                    onChange={(e) => form.setData('party', e.target.value)}
                                    options={[
                                        { value: 'employer', label: t('صاحب العمل') },
                                        { value: 'employee', label: t('المؤمَّن عليه') },
                                    ]}
                                />
                            </Field>
                            <Field label="أساس الأجر" required error={form.errors.wage_basis}>
                                <Select
                                    value={form.data.wage_basis}
                                    onChange={(e) => form.setData('wage_basis', e.target.value)}
                                    options={[
                                        { value: 'gross', label: t('الأساسي + البدلات') },
                                        { value: 'basic', label: t('الأساسي') },
                                    ]}
                                />
                            </Field>
                            <Field label="النسبة المئوية" required error={form.errors.rate_percent}>
                                <Input
                                    type="number"
                                    step="0.001"
                                    min="0"
                                    max="100"
                                    dir="ltr"
                                    value={form.data.rate_percent}
                                    onChange={(e) => form.setData('rate_percent', e.target.value)}
                                />
                            </Field>
                            <Field label="السقف" hint="اتركه فارغًا للفروع التي لا سقف لها" error={form.errors.ceiling}>
                                <Input
                                    type="number"
                                    step="0.001"
                                    min="0"
                                    dir="ltr"
                                    value={form.data.ceiling}
                                    onChange={(e) => form.setData('ceiling', e.target.value)}
                                />
                            </Field>
                            <Field label="تاريخ بدء السريان" required error={form.errors.effective_from}>
                                <Input
                                    type="date"
                                    dir="ltr"
                                    value={form.data.effective_from}
                                    onChange={(e) => form.setData('effective_from', e.target.value)}
                                />
                            </Field>
                            <Field label="تاريخ انتهاء السريان" hint="فارغ = مفتوح" error={form.errors.effective_to}>
                                <Input
                                    type="date"
                                    dir="ltr"
                                    value={form.data.effective_to}
                                    onChange={(e) => form.setData('effective_to', e.target.value)}
                                />
                            </Field>
                        </div>
                        <Field label="ملاحظة" error={form.errors.notes}>
                            <Input value={form.data.notes} onChange={(e) => form.setData('notes', e.target.value)} />
                        </Field>
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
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
            {confirmDialog}
        </AdminLayout>
    );
}
