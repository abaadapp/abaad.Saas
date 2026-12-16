import { useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { Link2, Pencil, Plus, Trash2, Unlink } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import BackLink from '@/Components/BackLink';
import SmartLink from '@/Components/SmartLink';
import StatCard from '@/Components/StatCard';
import { Select } from '@/Components/Field';
import { useConfirm } from '@/Components/ConfirmDialog';
import { Button } from '@/Components/ui/button';
import { money, number } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';
import ProjectDialog, { projectTone, type ProjectRow } from './partials/ProjectDialog';
import type { ProjectSummary } from './Index';
import { quotationTone } from '../Quotations/Index';
import { useTenantLink } from '@/lib/exportLink';

interface Props {
    project: ProjectRow;
    summary: ProjectSummary;
    statuses: string[];
    kinds: string[];
    customers: { id: number; name: string }[];
    quotations: { id: number; number: string; subject: string | null; issued_at: string | null; state: string; total: number }[];
    invoices: { id: number; number: string | null; status: string; state: string; issued_at: string | null; total: number; paid: number; outstanding: number }[];
    deliveries: { id: number; number: string; status: string; delivered_at: string | null; invoice: string | null; items_count: number; cancelled: boolean }[];
    attachable: { id: number; label: string }[];
}

/**
 * مشروعٌ واحد — أرقامُه من أوراقه، وأوراقُه في ثلاث قوائم.
 */
export default function ProjectShow({ project, summary, statuses, kinds, customers, quotations, invoices, deliveries, attachable }: Props) {
    // ورابطُ الورقة يحمل نشاطَ الصفحة — تبويبٌ قديمٌ لا يفتح ورقةَ نشاطٍ آخر (`TenantExportGuard`)
    const tenant = useTenantLink();
    const { context, errors } = usePage<PageProps<{ errors: Record<string, string> }>>().props;
    const t = useTranslate();
    const m = (v: number) => money(v, context!.currency);
    const [editing, setEditing] = useState(false);
    const [attach, setAttach] = useState('');
    const [ask, confirmDialog] = useConfirm();

    const remove = async () => {
        if (await ask({ message: 'يُحذف المشروع نهائيًا. المشروع الذي له أوراق لا يُحذف — غيّر حالته إلى «ملغى».', action: 'حذف', danger: true })) {
            router.delete(route('admin.projects.destroy', project.id));
        }
    };

    const link = (invoiceId: number | string, detach = false) =>
        router.post(route('admin.projects.invoices', project.id), { invoice_id: invoiceId, detach }, { preserveScroll: true, onSuccess: () => setAttach('') });

    return (
        <AdminLayout title={project.name}>
            {confirmDialog}
            <BackLink routeName="admin.projects.index" href={route('admin.projects.index')} label="المشاريع" />
            <PageHeader
                title={project.name}
                subtitle={[project.number, project.kind, project.customer?.name, project.location].filter(Boolean).join(' · ')}
                actions={
                    <>
                        <Button variant="outline" onClick={() => setEditing(true)}>
                            <Pencil />
                            {t('تعديل')}
                        </Button>
                        <Button asChild>
                            <SmartLink
                                routeName="admin.quotations.create"
                                href={route('admin.quotations.create', { project_id: project.id, customer_id: project.customer_id ?? undefined })}
                            >
                                <Plus />
                                {t('عرض سعر للمشروع')}
                            </SmartLink>
                        </Button>
                    </>
                }
            />

            {(errors?.project || errors?.invoice_id) && (
                <p className="mb-4 rounded-lg bg-[#fef2f2] px-3 py-2 text-[13px] text-[#b91c1c]">{errors.project ?? errors.invoice_id}</p>
            )}

            <div className="mb-3 flex flex-wrap items-center gap-2 text-[12px] text-[#6b7280]">
                <span className={'rounded-full px-3 py-1 font-medium ' + projectTone(project.status)}>{t(project.status)}</span>
                {project.starts_at && (
                    <span>
                        {t('من')} <bdi dir="ltr">{project.starts_at}</bdi>
                    </span>
                )}
                {project.ends_at && (
                    <span>
                        {t('إلى')} <bdi dir="ltr">{project.ends_at}</bdi>
                    </span>
                )}
                {summary.budget !== null && <span>{t('قيمة المشروع')}: {m(summary.budget)}</span>}
            </div>

            <div className="mb-5 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-5">
                <StatCard stat={{ label: t('المعروض'), value: m(summary.quoted), icon: 'clipboard-list', color: 'info' }} index={0} />
                <StatCard stat={{ label: t('المفوتر'), value: m(summary.invoiced), icon: 'receipt', color: 'primary' }} index={1} />
                <StatCard stat={{ label: t('المحصّل'), value: m(summary.collected), icon: 'banknote', color: 'success' }} index={2} />
                <StatCard stat={{ label: t('المتبقي'), value: m(summary.outstanding), icon: 'wallet', color: 'warning' }} index={3} />
                <StatCard stat={{ label: t('مذكرات التسليم'), value: number(summary.deliveries), icon: 'truck', color: 'info' }} index={4} />
            </div>

            {summary.budget_used !== null && (
                <div className="mb-5 rounded-xl border border-[#e5e7eb] bg-white p-4">
                    <div className="mb-1 flex justify-between text-[12px] text-[#6b7280]">
                        <span>{t('ما فُوتر من قيمة المشروع')}</span>
                        <span className="tabular-nums">{summary.budget_used}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#f1f5f9]">
                        <div className="h-full rounded-full bg-[#4f46e5]" style={{ width: `${Math.min(100, summary.budget_used)}%` }} />
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <Panel title="عروض الأسعار" empty={quotations.length === 0}>
                    {quotations.map((q) => (
                        <ListRow
                            key={q.id}
                            href={route('admin.quotations.show', q.id)}
                            routeName="admin.quotations.show"
                            title={q.number}
                            sub={[q.issued_at, q.subject].filter(Boolean).join(' · ')}
                            amount={m(q.total)}
                            badge={<span className={'rounded-full px-2 py-0.5 text-[11px] ' + quotationTone(q.state)}>{t(q.state)}</span>}
                        />
                    ))}
                </Panel>

                <Panel title="الفواتير" empty={invoices.length === 0}>
                    {invoices.map((i) => (
                        <ListRow
                            key={i.id}
                            href={route('admin.customerInvoices.show', i.id)}
                            routeName="admin.customerInvoices.show"
                            title={i.number ?? `${t('مسودة')} #${i.id}`}
                            sub={`${i.issued_at ?? ''} · ${t('المدفوع')} ${m(i.paid)} · ${t('المتبقي')} ${m(i.outstanding)}`}
                            amount={m(i.total)}
                            badge={
                                <span className="flex items-center gap-1">
                                    <span className="rounded-full bg-[#f4f4f5] px-2 py-0.5 text-[11px]">{t(i.status === 'صادرة' ? i.state : i.status)}</span>
                                    <button type="button" aria-label={t('فك الربط')} title={t('فك الربط')} onClick={() => link(i.id, true)} className="text-[#9ca3af] hover:text-[#b91c1c]">
                                        <Unlink className="size-3.5" />
                                    </button>
                                </span>
                            }
                        />
                    ))}
                    {attachable.length > 0 && (
                        <div className="flex items-center gap-2 border-t border-[#f1f5f9] pt-3">
                            <Select
                                value={attach}
                                placeholder="ربط فاتورة قائمة للعميل…"
                                options={attachable.map((a) => ({ label: a.label, value: a.id }))}
                                onChange={(e) => setAttach(e.target.value)}
                            />
                            <Button size="sm" variant="outline" disabled={!attach} onClick={() => link(attach)}>
                                <Link2 />
                                {t('ربط')}
                            </Button>
                        </div>
                    )}
                </Panel>

                <Panel title="مذكرات التسليم" empty={deliveries.length === 0} className="xl:col-span-2">
                    {deliveries.map((d) => (
                        <div key={d.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                            <div>
                                <a href={tenant(route('admin.deliveryNotes.pdf', d.id))} target="_blank" rel="noreferrer" className={'font-medium ' + (d.cancelled ? 'text-[#9ca3af] line-through' : 'text-[#1d4ed8]')}>
                                    {d.number}
                                </a>
                                <div className="text-[11px] text-[#9ca3af]">
                                    {d.delivered_at} · {t('الفاتورة')} {d.invoice} · {t(':n بنود', { n: String(d.items_count) })}
                                </div>
                            </div>
                            <span className="rounded-full bg-[#f4f4f5] px-2 py-0.5 text-[11px]">{t(d.status)}</span>
                        </div>
                    ))}
                </Panel>
            </div>

            <div className="mt-6 flex justify-end">
                <Button variant="ghost" className="text-[#b91c1c]" onClick={remove}>
                    <Trash2 />
                    {t('حذف المشروع')}
                </Button>
            </div>

            {editing && <ProjectDialog open onClose={() => setEditing(false)} project={project} customers={customers} statuses={statuses} kinds={kinds} />}
        </AdminLayout>
    );
}

function Panel({ title, empty, className, children }: { title: string; empty: boolean; className?: string; children: React.ReactNode }) {
    const t = useTranslate();
    return (
        <section className={'rounded-xl border border-[#e5e7eb] bg-white p-4 ' + (className ?? '')}>
            <h2 className="mb-2 text-[14px] font-semibold">{t(title)}</h2>
            {empty ? <p className="py-4 text-center text-[12px] text-[#9ca3af]">{t('لا شيء بعد')}</p> : null}
            <div className="divide-y divide-[#f4f4f5]">{children}</div>
        </section>
    );
}

function ListRow({ href, routeName, title, sub, amount, badge }: { href: string; routeName: string; title: string; sub: string; amount: string; badge: React.ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-3 py-2 text-[13px]">
            <div className="min-w-0">
                <SmartLink routeName={routeName} href={href} className="font-medium text-[#1d4ed8]">
                    {title}
                </SmartLink>
                <div className="truncate text-[11px] text-[#9ca3af]">{sub}</div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
                <span className="tabular-nums font-semibold">{amount}</span>
                {badge}
            </div>
        </div>
    );
}
