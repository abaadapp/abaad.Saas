import { useState } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import { FolderKanban, Truck, XCircle } from 'lucide-react';
import SmartLink from '@/Components/SmartLink';
import Field, { Select } from '@/Components/Field';
import { useConfirm } from '@/Components/ConfirmDialog';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { number } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import { useTenantLink } from '@/lib/exportLink';

export interface DeliveryPanel {
    project: { id: number; name: string; number: string } | null;
    projects: { id: number; label: string }[];
    can_deliver: boolean;
    lines: { id: number; description: string; quantity: number; remaining: number }[];
    notes: {
        id: number;
        number: string;
        status: string;
        delivered_at: string | null;
        driver: string | null;
        recipient: string | null;
        items_count: number;
        cancelled: boolean;
    }[];
    recipient: string | null;
    address: string | null;
}

const qty = (v: number) => number(v, 3).replace(/\.?0+$/, '');

/**
 * التسليمُ والمشروع في صفحة الفاتورة.
 *
 * ما بقي دون تسليمٍ من كلّ بند، ومذكّراتُه بأوراقها، وزرٌّ يكتب مذكّرةً بما
 * يُسلَّم الآن — والخادمُ يردّ ما يتجاوز الباقي أو رصيدَ المخزن (`InvoiceDeliveries`).
 */
export default function InvoiceDeliveryCard({ invoiceId }: { invoiceId: number }) {
    // ورابطُ الورقة يحمل نشاطَ الصفحة — تبويبٌ قديمٌ لا يفتح ورقةَ نشاطٍ آخر (`TenantExportGuard`)
    const tenant = useTenantLink();
    const { deliveryPanel: panel } = usePage<{ deliveryPanel?: DeliveryPanel }>().props;
    const t = useTranslate();
    const [open, setOpen] = useState(false);
    const [projectId, setProjectId] = useState('');
    const [ask, confirmDialog] = useConfirm();

    const form = useForm({
        quantities: {} as Record<number, string>,
        delivered_at: new Date().toLocaleDateString('en-CA'),
        recipient: panel?.recipient ?? '',
        driver: '',
        address: panel?.address ?? '',
        notes: '',
    });

    if (!panel) return null;

    const pending = panel.lines.filter((l) => l.remaining > 0);
    const delivered = panel.lines.every((l) => l.remaining <= 0);

    const start = () => {
        form.setData('quantities', Object.fromEntries(pending.map((l) => [l.id, String(l.remaining)])));
        setOpen(true);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post(route('admin.deliveryNotes.store', invoiceId), { preserveScroll: true, onSuccess: () => setOpen(false) });
    };

    const cancelNote = async (id: number) => {
        if (await ask({ message: 'تُلغى المذكرة وتعود كمياتها إلى المخزن، ويُعكس قيد تكلفتها.', action: 'إلغاء المذكرة', danger: true })) {
            router.post(route('admin.deliveryNotes.cancel', id), {}, { preserveScroll: true });
        }
    };

    const linkProject = (id: number | string, detach = false) =>
        router.post(route('admin.projects.invoices', id), { invoice_id: invoiceId, detach }, { preserveScroll: true });

    return (
        <Card className="p-4" data-testid="invoice-deliveries">
            {confirmDialog}
            <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-bold text-[#111]">
                    <Truck className="size-4" />
                    {t('التسليم')}
                </h2>
                {panel.can_deliver && pending.length > 0 && (
                    <Button size="sm" onClick={start}>
                        {t('مذكرة تسليم')}
                    </Button>
                )}
            </div>

            {!panel.can_deliver && <p className="mb-2 text-[12px] text-[#9ca3af]">{t('يُسلَّم من الفاتورة بعد إصدارها.')}</p>}

            <ul className="mb-3 space-y-1 text-[13px]">
                {panel.lines.map((l) => (
                    <li key={l.id} className="flex justify-between gap-3">
                        <span className="truncate">{l.description}</span>
                        <span className={'shrink-0 tabular-nums ' + (l.remaining > 0 ? 'text-[#b45309]' : 'text-[#047857]')}>
                            {l.remaining > 0 ? t('باقٍ :n من :of', { n: qty(l.remaining), of: qty(l.quantity) }) : t('سُلِّم كاملًا')}
                        </span>
                    </li>
                ))}
            </ul>
            {delivered && panel.notes.length > 0 && <p className="mb-2 text-[12px] font-medium text-[#047857]">{t('سُلّمت الفاتورة كاملة.')}</p>}

            {panel.notes.length > 0 && (
                <ul className="divide-y divide-[#f4f4f5] border-t border-[#f4f4f5] text-[13px]">
                    {panel.notes.map((n) => (
                        <li key={n.id} className="flex items-center justify-between gap-2 py-2">
                            <div>
                                <a href={tenant(route('admin.deliveryNotes.pdf', n.id))} target="_blank" rel="noreferrer" className={'font-medium ' + (n.cancelled ? 'text-[#9ca3af] line-through' : 'text-[#1d4ed8]')}>
                                    {n.number}
                                </a>
                                <div className="text-[11px] text-[#9ca3af]">
                                    {[n.delivered_at, n.driver && `${t('السائق')}: ${n.driver}`, t(':n بنود', { n: String(n.items_count) })].filter(Boolean).join(' · ')}
                                </div>
                            </div>
                            {n.cancelled ? (
                                <span className="text-[11px] text-[#9ca3af]">{t('ملغى')}</span>
                            ) : (
                                <button type="button" onClick={() => cancelNote(n.id)} className="text-[#9ca3af] hover:text-[#b91c1c]" aria-label={t('إلغاء المذكرة')} title={t('إلغاء المذكرة')}>
                                    <XCircle className="size-4" />
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            <div className="mt-3 border-t border-[#f4f4f5] pt-3 text-[13px]">
                <div className="mb-1 flex items-center gap-2 font-semibold text-[#111]">
                    <FolderKanban className="size-4" />
                    {t('المشروع')}
                </div>
                {panel.project ? (
                    <div className="flex items-center justify-between gap-2">
                        <SmartLink routeName="admin.projects.show" href={route('admin.projects.show', panel.project.id)} className="text-[#1d4ed8]">
                            {panel.project.number} — {panel.project.name}
                        </SmartLink>
                        <button type="button" className="text-[12px] text-[#9ca3af] hover:text-[#b91c1c]" onClick={() => linkProject(panel.project!.id, true)}>
                            {t('فك الربط')}
                        </button>
                    </div>
                ) : panel.projects.length > 0 ? (
                    <div className="flex items-center gap-2">
                        <Select value={projectId} placeholder="ربط بمشروع…" options={panel.projects.map((p) => ({ label: p.label, value: p.id }))} onChange={(e) => setProjectId(e.target.value)} />
                        <Button size="sm" variant="outline" disabled={!projectId} onClick={() => linkProject(projectId)}>
                            {t('ربط')}
                        </Button>
                    </div>
                ) : (
                    <p className="text-[12px] text-[#9ca3af]">{t('لا مشاريع مفتوحة لهذا العميل.')}</p>
                )}
            </div>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-w-xl">
                    <DialogHeader>
                        <DialogTitle>{t('مذكرة تسليم جديدة')}</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={submit} className="space-y-3 px-5 pb-5">
                        {(form.errors as Record<string, string | undefined>).quantities && (
                            <p className="rounded-lg bg-[#fef2f2] px-3 py-2 text-[13px] text-[#b91c1c]">{(form.errors as Record<string, string>).quantities}</p>
                        )}
                        <div className="space-y-2">
                            {pending.map((l) => (
                                <div key={l.id} className="flex items-center justify-between gap-3 text-[13px]">
                                    <span className="min-w-0 flex-1 truncate">
                                        {l.description}
                                        <span className="ms-1 text-[11px] text-[#9ca3af]">({t('الباقي')} {qty(l.remaining)})</span>
                                    </span>
                                    <Input
                                        type="number"
                                        step="1"
                                        min="0"
                                        max={l.remaining}
                                        dir="ltr"
                                        className="w-28"
                                        value={form.data.quantities[l.id] ?? ''}
                                        onChange={(e) => form.setData('quantities', { ...form.data.quantities, [l.id]: e.target.value })}
                                    />
                                </div>
                            ))}
                        </div>
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                            <Field label="تاريخ التسليم">
                                <Input type="date" dir="ltr" value={form.data.delivered_at} onChange={(e) => form.setData('delivered_at', e.target.value)} />
                            </Field>
                            <Field label="المستلِم">
                                <Input value={form.data.recipient} onChange={(e) => form.setData('recipient', e.target.value)} />
                            </Field>
                            <Field label="السائق / المركبة">
                                <Input value={form.data.driver} onChange={(e) => form.setData('driver', e.target.value)} />
                            </Field>
                            <Field label="عنوان التسليم">
                                <Input value={form.data.address} onChange={(e) => form.setData('address', e.target.value)} />
                            </Field>
                            <Field label="ملاحظات" className="md:col-span-2">
                                <Input value={form.data.notes} onChange={(e) => form.setData('notes', e.target.value)} />
                            </Field>
                        </div>
                        <p className="text-[12px] text-[#6b7280]">{t('تخرج الكميات من مخزن فرع الفاتورة، وتُقيَّد تكلفتها.')}</p>
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                                {t('إلغاء')}
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {t('حفظ المذكرة')}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>
        </Card>
    );
}
