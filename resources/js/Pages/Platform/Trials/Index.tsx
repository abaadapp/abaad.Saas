import { type FormEvent, useState } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import { ArrowUpCircle, CalendarPlus, Plus } from 'lucide-react';
import PlatformLayout from '@/Layouts/PlatformLayout';
import DataTable, { type Column, type ServerPagination } from '@/Components/DataTable';
import Field from '@/Components/Field';
import PageHeader from '@/Components/PageHeader';
import SmartLink from '@/Components/SmartLink';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';

export interface TrialRow {
    id: number;
    name: string;
    owner: string | null;
    phone: string | null;
    type: string | null;
    sector: string | null;
    plan: string | null;
    source: string | null;
    started: string | null;
    ends: string | null;
    days_left: number | null;
    expired: boolean;
    interests: string[];
    conversion_id: number | null;
}

interface Props {
    rows: TrialRow[];
    pagination: ServerPagination;
    filters: { q?: string; state?: string | null };
    stats: Record<'running' | 'ending' | 'expired', number>;
    maxDays: number;
}

/** يفتح معالجَ الاشتراك المدفوع على الشركة نفسِها — أو يعود إلى ما بدأ منه */
export const convertTrial = (row: { id: number; conversion_id: number | null }) =>
    row.conversion_id ? router.visit(route('super-admin.signup-requests.edit', row.conversion_id)) : router.post(route('super-admin.trials.convert', row.id));

/** التجاربُ المجّانيّة — من فيها، وكم بقي له، وما أبدى اهتمامَه به؛ وترقيتُه في حسابه نفسِه */
export default function TrialsIndex() {
    const { rows, pagination, filters, stats, maxDays } = usePage<PageProps<Props>>().props;
    const t = useTranslate();
    const [extending, setExtending] = useState<TrialRow | null>(null);

    const columns: Column<TrialRow>[] = [
        {
            key: 'name',
            header: 'الشركة',
            cell: (r) => (
                <div className="min-w-0">
                    <SmartLink routeName="super-admin.businesses.show" href={route('super-admin.businesses.show', r.id)} className="font-medium text-[#111] hover:underline">
                        {r.name}
                    </SmartLink>
                    <p className="text-[12px] text-[#6b7280]">{[r.sector && t(r.sector), r.type && t(r.type)].filter(Boolean).join(' · ')}</p>
                </div>
            ),
        },
        {
            key: 'owner',
            header: 'المالك',
            cell: (r) => (
                <div>
                    {r.owner || '—'}
                    <p dir="ltr" className="text-start text-[12px] text-[#6b7280]">
                        {r.phone}
                    </p>
                </div>
            ),
        },
        { key: 'source', header: 'المصدر', cell: (r) => t(r.source === 'self_signup' ? 'تسجيل ذاتي' : 'من المنصة') },
        {
            key: 'ends',
            header: 'نهاية التجربة',
            cell: (r) => (
                <div>
                    <span dir="ltr" className="tabular-nums">
                        {r.ends ?? '—'}
                    </span>
                    <div className="mt-0.5">
                        <Badge variant={r.expired ? 'danger' : (r.days_left ?? 99) <= 3 ? 'warning' : 'success'}>
                            {r.expired ? t('انتهت') : t('بقي :n يومًا', { n: r.days_left ?? 0 })}
                        </Badge>
                    </div>
                </div>
            ),
        },
        { key: 'interests', header: 'محلّ الاهتمام', cell: (r) => <span className="text-[12.5px] text-[#4b4b4b]">{r.interests.map((i) => t(i)).join('، ') || '—'}</span> },
        {
            key: 'actions',
            header: '',
            align: 'end',
            cell: (r) => (
                <div className="flex flex-wrap justify-end gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => setExtending(r)} data-testid={`trial-extend-${r.id}`}>
                        <CalendarPlus />
                        {t('تمديد')}
                    </Button>
                    <Button size="sm" onClick={() => convertTrial(r)} data-testid={`trial-convert-${r.id}`}>
                        <ArrowUpCircle />
                        {t(r.conversion_id ? 'استكمال الترقية' : 'ترقية إلى مدفوع')}
                    </Button>
                </div>
            ),
        },
    ];

    return (
        <PlatformLayout title="التجارب المجانية">
            <PageHeader
                title="التجارب المجانية"
                subtitle={t('بلا فاتورة ولا تحصيل — والترقية إلى اشتراك مدفوع في الحساب نفسه بكل بياناته')}
                actions={
                    <Button asChild>
                        <SmartLink routeName="super-admin.signup-requests.new" href={route('super-admin.signup-requests.new', { mode: 'trial' })}>
                            <Plus />
                            {t('تجربة جديدة')}
                        </SmartLink>
                    </Button>
                }
            />
            <DataTable
                rows={rows}
                columns={columns}
                rowKey={(r) => r.id}
                searchable={() => ''}
                searchPlaceholder="ابحث باسم الشركة أو المالك أو الهاتف…"
                filters={[
                    {
                        label: 'حالة التجربة',
                        param: 'state',
                        options: [
                            { value: 'running', label: t('جارية (:n)', { n: stats.running }) },
                            { value: 'ending', label: t('تنتهي خلال 3 أيام (:n)', { n: stats.ending }) },
                            { value: 'expired', label: t('انتهت (:n)', { n: stats.expired }) },
                        ],
                    },
                ]}
                empty={t('لا تجارب بهذا الترشيح.')}
                server={{ pagination, params: { q: filters.q || undefined, state: filters.state ?? undefined } }}
            />
            {extending && <ExtendDialog trial={extending} max={maxDays} onClose={() => setExtending(null)} />}
        </PlatformLayout>
    );
}

export function ExtendDialog({ trial, max = 60, onClose }: { trial: { id: number; name: string }; max?: number; onClose: () => void }) {
    const t = useTranslate();
    const form = useForm({ days: '7', reason: '' });
    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post(route('super-admin.trials.extend', trial.id), { preserveScroll: true, onSuccess: onClose });
    };

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>{t('تمديد تجربة «:n»', { n: trial.name })}</DialogTitle>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4 px-5 pb-5">
                    <Field label="عدد الأيام" required error={form.errors.days} hint="من آخر يومٍ في التجربة، أو من اليوم إن انتهت">
                        <Input type="number" min={1} max={max} dir="ltr" value={form.data.days} onChange={(e) => form.setData('days', e.target.value)} />
                    </Field>
                    <Field label="السبب" required error={form.errors.reason}>
                        <Input value={form.data.reason} maxLength={255} onChange={(e) => form.setData('reason', e.target.value)} />
                    </Field>
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={onClose}>
                            {t('إلغاء')}
                        </Button>
                        <Button type="submit" loading={form.processing} disabled={form.data.reason.trim().length < 5}>
                            {t('تمديد')}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
