import { Link, router, usePage } from '@inertiajs/react';
import { LayoutTemplate, Pencil, Plus, RefreshCw, Trash2, Workflow } from 'lucide-react';
import { useState } from 'react';
import BackLink from '@/Components/BackLink';
import { Panel } from '@/Components/ChannelKit';
import { whatsappAppName, whatsappSettingsRoute, WhatsappTabs } from '@/Components/ChannelTabs';
import { useConfirm } from '@/Components/ConfirmDialog';
import PageHeader from '@/Components/PageHeader';
import { SettingsPage } from '@/Components/Settings';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import AdminLayout from '@/Layouts/AdminLayout';
import { useTranslate } from '@/lib/i18n';
import FlowBuilder from '@/Pages/Admin/Integrations/partials/FlowBuilder';
import FlowLog from '@/Pages/Admin/Integrations/partials/FlowLog';
import QuickFlows, { isQuick } from '@/Pages/Admin/Integrations/partials/QuickFlows';
import { blank, CUSTOM, customStart, fromRecipe, fromRow, type FlowDraft, type FlowRow, type FlowsView, type FlowTemplate } from '@/Pages/Admin/Integrations/partials/flows';
import type { PageProps } from '@/types';

const STATUS: Record<FlowRow['status'], { label: string; variant: 'success' | 'neutral' | 'warning' }> = { published: { label: 'تعمل', variant: 'success' }, paused: { label: 'موقوفة', variant: 'warning' }, draft: { label: 'مسوّدة', variant: 'neutral' } };
/** حالُ القالب عند Meta بكلام التاجر */
export const templateSays = (tpl: FlowTemplate | null | undefined): { label: string; variant: 'success' | 'neutral' | 'warning' | 'danger' } =>
    ! tpl ? { label: 'لم يُرسل للمراجعة', variant: 'neutral' } : tpl.status === 'APPROVED' ? { label: 'معتمد', variant: 'success' } : tpl.status === 'REJECTED' ? { label: 'مرفوض', variant: 'danger' }
        : ['PENDING', 'IN_APPEAL'].includes(tpl.status) ? { label: 'قيد مراجعة واتساب', variant: 'warning' } : tpl.status === 'PAUSED' ? { label: 'أوقفه واتساب مؤقتًا', variant: 'warning' } : { label: 'عطّله واتساب', variant: 'danger' };

export function FlowsScreen({ view, campaigns = false, automations = false, home = 'api' }: { view: FlowsView; campaigns?: boolean; automations?: boolean; home?: 'api' | 'business' }) {
    const t = useTranslate();
    const [ask, dialog] = useConfirm();
    const [editing, setEditing] = useState<{ draft: FlowDraft; id: number | null } | null>(null);
    const eventOf = (key: string) => (key === 'custom' ? CUSTOM : view.events.find((e) => e.key === key)!);

    if (editing) return <FlowBuilder key={editing.id ?? 'new'} view={view} initial={editing.draft} id={editing.id} onClose={() => setEditing(null)} />;

    const full = view.flows.length >= view.limits.flows;
    const flip = (f: FlowRow) => router.post(route('admin.integrations.whatsapp.flows.status', f.id), { status: f.status === 'published' ? 'paused' : 'published' }, { preserveScroll: true });
    const remove = async (f: FlowRow) => { if (await ask({ message: 'حذف الأتمتة «:name»؟ ما كان ينتظر وقته لن يخرج، ويبقى سجلها.', values: { name: f.name }, danger: true, action: 'حذف' })) router.delete(route('admin.integrations.whatsapp.flows.destroy', f.id), { preserveScroll: true }); };
    const errors = (usePageErrors());
    const action = view.may_manage ? <Button type="button" disabled={full} onClick={() => setEditing({ draft: blank(view.events[0]), id: null })} data-testid="flow-new"><Plus />{t('أتمتة جديدة')}</Button> : null;
    const waits = view.flows.some((f) => Object.values(f.templates).some((x) => x && ['PENDING', 'IN_APPEAL', 'PAUSED'].includes(x.status)));

    return (
        <>
            {dialog}
            <div>
                <BackLink routeName={whatsappSettingsRoute(home)} href={route(whatsappSettingsRoute(home))} label={whatsappAppName(home)} />
                <PageHeader title="أتمتة الأحداث" subtitle={t('رسائل تخرج وحدها حين يحدث شيء في متجرك: طلب، فاتورة، دفعة، موعد')} />
                <WhatsappTabs active="flows" flows campaigns={campaigns} automations={automations} home={home} action={action} />
            </div>
            <div className="rounded-[12px] bg-[#fafafa] px-4 py-3 text-[13px] leading-relaxed text-[#374151]" data-testid="flows-sender">
                {view.sender.number || view.sender.kind
                    ? <p>{t('تخرج من رقم متجرك')}: {t(whatsappAppName(view.sender.kind === 'business_app' ? 'business' : 'api'))} <span dir="ltr">{view.sender.number}</span>. {t('ورسوم Meta على حسابك أنت مباشرة.')}</p>
                    : <p>{t('تخرج من رقم متجرك وحده — اربطه أولًا.')} <Link href={route(whatsappSettingsRoute(home))} className="font-semibold text-[#111] underline underline-offset-2">{t('اربط رقمك')}</Link></p>}
                {view.sender.kind === 'business_app' && <p className="mt-0.5 text-[12px] text-[#047857]">{t('الرقم نفسه يعمل على هاتفك وفي أبعاد معًا، ولا يحتاج رقم API آخر.')}</p>}
                {view.sender.blocked && <p className="mt-1 text-[12px] text-[#b45309]" data-testid="flows-blocked">{view.sender.blocked}</p>}
            </div>
            {Object.values(errors).map((e) => <p key={e} className="rounded-[10px] bg-[#fef2f2] px-3 py-2 text-[13px] text-[#b91c1c]" data-testid="flows-error">{e}</p>)}

            <QuickFlows view={view} onEdit={(r, f) => setEditing(f ? { draft: fromRow(f), id: f.id } : { draft: fromRecipe(r, eventOf(r.event), t), id: null })} />

            {view.flows.length > 0 && (
                <Panel title="أتمتاتك" icon={Workflow} testId="flow-list"
                    action={waits && view.may_manage && <Button type="button" variant="outline" onClick={() => router.post(route('admin.integrations.whatsapp.flows.sync'), {}, { preserveScroll: true })} data-testid="flows-sync"><RefreshCw />{t('حدّث حال القوالب')}</Button>}>
                    <ul className="divide-y divide-[#f0f0f0]">
                        {view.flows.map((f) => (
                            <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-3" data-testid={`flow-${f.id}`}>
                                <div className="min-w-0 space-y-1">
                                    <p className="flex flex-wrap items-center gap-2 font-bold text-[#111]">{f.name}<Badge variant={STATUS[f.status].variant}>{t(STATUS[f.status].label)}</Badge></p>
                                    <p className="text-[12px] text-[#6b7280]">{f.event === 'custom' ? `${t(view.custom.sources.find((s) => s.key === f.conditions.source)?.label ?? '')} · ${t(view.custom.triggers[f.conditions.trigger!] ?? '')}` : t(eventOf(f.event)?.label ?? f.event)}{f.conditions.statuses && <> · {f.conditions.statuses.map((s) => t(s)).join('، ')}</>}</p>
                                    {f.status !== 'draft' && (
                                        <p className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#6b7280]">
                                            {(Object.entries(f.templates) as ['ar' | 'en', FlowTemplate | null][]).map(([l, tpl]) => <span key={l} className="inline-flex items-center gap-1">{t(l === 'ar' ? 'العربية' : 'الإنجليزية')}: <Badge variant={templateSays(tpl).variant}>{t(templateSays(tpl).label)}</Badge></span>)}
                                        </p>
                                    )}
                                    {f.purpose === 'service' && Object.values(f.templates).some((x) => x?.category === 'MARKETING') && <p className="text-[12px] text-[#b45309]">{t('صنّفها واتساب تسويقًا — تُحسب بسعر التسويق. لتستمر اختر «عرض أو تسويق» في نوع الرسالة وأكّد موافقة عملائك.')}</p>}
                                    {f.stopped && <p className="text-[12px] text-[#b91c1c]">{f.stopped}</p>}
                                    <p className="text-[12px] text-[#6b7280] tabular-nums">{t('أُرسلت :n', { n: f.counts.sent })} · {t('وصلت :n', { n: f.counts.delivered })}{f.counts.failed > 0 && <> · <span className="text-[#b91c1c]">{t('فشلت :n', { n: f.counts.failed })}</span></>}{f.counts.waiting > 0 && <> · {t('تنتظر :n', { n: f.counts.waiting })}</>}</p>
                                </div>
                                {view.may_manage && (
                                    <div className="flex items-center gap-2">
                                        {f.status !== 'draft' && <Button type="button" variant="outline" onClick={() => flip(f)} data-testid="flow-flip">{t(f.status === 'published' ? 'أوقف' : 'شغّل')}</Button>}
                                        <Button type="button" variant="outline" aria-label={t('تعديل')} onClick={() => setEditing({ draft: fromRow(f), id: f.id })} data-testid="flow-edit"><Pencil /></Button>
                                        <Button type="button" variant="outline" aria-label={t('حذف')} onClick={() => remove(f)} data-testid="flow-delete"><Trash2 /></Button>
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                </Panel>
            )}

            <Panel title="اصنع أتمتتك" icon={LayoutTemplate} testId="flow-recipes">
                <p className="mb-4 text-[13px] text-[#6b7280]">{t('لأي شيء آخر في متجرك: اختر وعدّل ما تريد قبل تشغيله.')}</p>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    <button type="button" disabled={! view.may_manage || full} onClick={() => setEditing({ draft: { ...blank(CUSTOM), conditions: customStart(view) }, id: null })} data-testid="recipe-custom"
                        className="rounded-[14px] border border-[#111] p-4 text-start disabled:opacity-50">
                        <span className="block text-[14px] font-semibold text-[#111]">{t(CUSTOM.label)}</span>
                        <span className="mt-1 block text-[12px] leading-relaxed text-[#6b7280]">{t('المخزون، المصروفات، الورديات، الموردون، الموظفون… بشروطك، ولمن تريد.')}</span>
                    </button>
                    {view.recipes.filter((r) => ! isQuick(r, view.events)).map((r) => (
                        <button key={r.key} type="button" disabled={! view.may_manage || full} onClick={() => setEditing({ draft: fromRecipe(r, eventOf(r.event), t), id: null })} data-testid={`recipe-${r.key}`}
                            className="rounded-[14px] border border-[var(--ui-border,#e8e8e8)] p-4 text-start hover:border-[#111] disabled:opacity-50">
                            <span className="block text-[14px] font-semibold text-[#111]">{t(r.name)}</span>
                            <span className="mt-1 block text-[12px] leading-relaxed text-[#6b7280]">{t(r.description)}</span>
                        </button>
                    ))}
                </div>
                {! view.may_manage && <p className="mt-3 text-[12px] text-[#6b7280]">{t('إنشاء الأتمتة وتعديلها لصاحب الحساب.')}</p>}
            </Panel>
            {view.flows.length > 0 && <FlowLog flows={view.flows} />}
        </>
    );
}
const usePageErrors = () => (usePage().props.errors ?? {}) as Record<string, string>;

export default function IntegrationsWhatsappFlows() {
    const p = usePage<PageProps<{ view: FlowsView; campaigns?: boolean; automations?: boolean; home?: 'api' | 'business' }>>().props;

    return (
        <AdminLayout title="أتمتة الأحداث">
            <SettingsPage width="full"><FlowsScreen view={p.view} campaigns={p.campaigns} automations={p.automations} home={p.home} /></SettingsPage>
        </AdminLayout>
    );
}
