import { useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import SectionTabs, { B2B_TABS } from '@/Components/SectionTabs';
import SmartLink from '@/Components/SmartLink';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { money, number } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';
import ProjectDialog, { projectTone, type ProjectRow } from './partials/ProjectDialog';

export interface ProjectSummary {
    quoted: number;
    invoiced: number;
    collected: number;
    outstanding: number;
    drafts: number;
    deliveries: number;
    budget: number | null;
    budget_used: number | null;
}

interface Props {
    projects: (ProjectRow & { summary: ProjectSummary })[];
    filters: { status?: string; q?: string };
    statuses: string[];
    kinds: string[];
    customers: { id: number; name: string }[];
    counts: Record<string, number>;
}

/**
 * المشاريع — توريدٌ أو عقدٌ أو تركيب: ما عُرض وفُوتر وحُصّل لكلٍّ منها.
 */
export default function ProjectsIndex({ projects, filters, statuses, kinds, customers, counts }: Props) {
    const { context } = usePage<PageProps>().props;
    const t = useTranslate();
    const m = (v: number) => money(v, context!.currency);
    const [creating, setCreating] = useState(false);
    const [q, setQ] = useState(filters.q ?? '');

    const go = (params: Record<string, string | undefined>) =>
        router.get(route('admin.projects.index'), { ...filters, ...params }, { preserveState: true, replace: true });

    const total = Object.values(counts).reduce((s, n) => s + Number(n), 0);

    return (
        <AdminLayout title={t('المشاريع')}>
            <PageHeader
                title={t('المشاريع')}
                subtitle={t('كل مشروع يجمع عروض الأسعار والفواتير ومذكرات التسليم لجهته.')}
                actions={
                    <Button onClick={() => setCreating(true)}>
                        <Plus />
                        {t('مشروع جديد')}
                    </Button>
                }
            />
            <SectionTabs tabs={B2B_TABS} current="admin.projects.index" />

            <div className="mb-4 flex flex-wrap items-center gap-2">
                {[['', 'الكل', total] as const, ...statuses.map((s) => [s, s, Number(counts[s] ?? 0)] as const)].map(([value, label, n]) => (
                    <button
                        key={label}
                        type="button"
                        onClick={() => go({ status: value || undefined })}
                        className={
                            'rounded-full border px-3 py-1 text-[12px] ' +
                            ((filters.status ?? '') === value ? 'border-[#111] bg-[#111] text-white' : 'border-[#e5e7eb] bg-white text-[#374151]')
                        }
                    >
                        {t(label)} <span className="tabular-nums opacity-70">{number(n)}</span>
                    </button>
                ))}
                <form
                    className="ms-auto"
                    onSubmit={(e) => {
                        e.preventDefault();
                        go({ q: q || undefined });
                    }}
                >
                    <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('ابحث باسم المشروع أو رقمه')} className="w-64" />
                </form>
            </div>

            {projects.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#e5e7eb] bg-white p-10 text-center text-[13px] text-[#6b7280]">{t('لا مشاريع بعد')}</div>
            ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {projects.map((p) => (
                        <SmartLink
                            key={p.id}
                            routeName="admin.projects.show"
                            href={route('admin.projects.show', p.id)}
                            className="block rounded-xl border border-[#e5e7eb] bg-white p-4 transition hover:border-[#c7d2fe] hover:shadow-sm"
                        >
                            <div className="mb-2 flex items-start justify-between gap-2">
                                <div>
                                    <div className="text-[11px] text-[#9ca3af]">
                                        {p.number}
                                        {p.kind ? ` · ${p.kind}` : ''}
                                    </div>
                                    <div className="text-[15px] font-semibold text-[#111]">{p.name}</div>
                                    {p.customer && <div className="text-[12px] text-[#6b7280]">{p.customer.name}</div>}
                                </div>
                                <span className={'shrink-0 rounded-full px-2 py-1 text-[11px] ' + projectTone(p.status)}>{t(p.status)}</span>
                            </div>
                            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[12px]">
                                <dt className="text-[#6b7280]">{t('المعروض')}</dt>
                                <dd className="text-end tabular-nums">{m(p.summary.quoted)}</dd>
                                <dt className="text-[#6b7280]">{t('المفوتر')}</dt>
                                <dd className="text-end tabular-nums">{m(p.summary.invoiced)}</dd>
                                <dt className="text-[#6b7280]">{t('المحصّل')}</dt>
                                <dd className="text-end tabular-nums text-[#047857]">{m(p.summary.collected)}</dd>
                                <dt className="text-[#6b7280]">{t('المتبقي')}</dt>
                                <dd className="text-end tabular-nums font-semibold">{m(p.summary.outstanding)}</dd>
                            </dl>
                            {p.summary.budget_used !== null && (
                                <div className="mt-3">
                                    <div className="h-1.5 overflow-hidden rounded-full bg-[#f1f5f9]">
                                        <div className="h-full rounded-full bg-[#4f46e5]" style={{ width: `${Math.min(100, p.summary.budget_used)}%` }} />
                                    </div>
                                    <div className="mt-1 text-[11px] text-[#6b7280]">
                                        {t('فُوتر :p% من قيمة المشروع', { p: String(p.summary.budget_used) })}
                                    </div>
                                </div>
                            )}
                        </SmartLink>
                    ))}
                </div>
            )}

            {creating && <ProjectDialog open onClose={() => setCreating(false)} customers={customers} statuses={statuses} kinds={kinds} />}
        </AdminLayout>
    );
}
