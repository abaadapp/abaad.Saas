import { useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';

import Field from '@/Components/Field';
import PageHeader from '@/Components/PageHeader';
import SmartLink from '@/Components/SmartLink';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/Components/ui/table';
import AdminLayout from '@/Layouts/AdminLayout';
import { money } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { VAT_WHY, type VatWhy } from '@/lib/vat-review';
import type { PageProps } from '@/types';

type State = 'lowered' | 'held' | 'allowed' | 'kept';
interface Row {
    id: number;
    kind: 'order' | 'invoice' | 'note';
    reference: string;
    order: string | null;
    invoice_id: number | null;
    supplied_on: string | null;
    happened_on: string;
    net: number;
    tax: number;
    why: VatWhy | null;
    state: State;
    number: string | null;
    decided_on: string | null;
    decider: string | null;
    note: string | null;
}
interface Props {
    may: boolean;
    held: { count: number; tax: number };
    rows: Row[];
}
const STATE: Record<State, { label: string; className: string }> = {
    held: { label: 'بانتظار المراجعة', className: 'bg-[#fef3c7] text-[#92400e]' },
    lowered: { label: 'خُفّضت', className: 'bg-[#dcfce7] text-[#166534]' },
    allowed: { label: 'خُفّضت بعد المراجعة', className: 'bg-[#dcfce7] text-[#166534]' },
    kept: { label: 'بقيت على المتجر', className: 'bg-[#f3f4f6] text-[#374151]' },
};
const KIND: Record<Row['kind'], string> = { order: 'إلغاء طلب', invoice: 'إلغاء فاتورة', note: 'إشعار دائن' };

/** ضريبةُ المرتجعات: البيعُ أُلغي وردّ مالُه، وضريبتُه وحدَها تنتظر من يراجعها. القرارُ لمن يملك «إقفال الدفاتر» */
export default function VatReturns() {
    const p = usePage<PageProps<Props>>().props;
    const t = useTranslate();
    const m = (v: number) => money(v, p.context!.currency);
    const [asking, setAsking] = useState<Row | null>(null);

    return (
        <AdminLayout title={t('ضريبة المرتجعات')}>
            <PageHeader title="ضريبة المرتجعات" subtitle={t('الإلغاء ورد المبلغ يتمّان دائمًا. وهنا تُراجع ضريبة القيمة المضافة وحدها.')} />
            {p.held.count > 0 && (
                <p className="mb-4 rounded-md bg-[#fffbeb] p-3 text-[13px] text-[#92400e]" data-testid="vat-held">
                    {t('بانتظار المراجعة: :n بضريبة :a. تبقى مستحقة في تقرير الضريبة حتى تُراجع.', { n: String(p.held.count), a: m(p.held.tax) })}
                </p>
            )}
            <Card className="overflow-x-auto no-scrollbar p-0">
                <Table data-testid="vat-returns-table">
                    <TableHeader>
                        <TableRow>
                            {['التاريخ', 'المستند', 'تاريخ البيع', 'القيمة دون ضريبة', 'الضريبة', 'الحالة'].map((h) => (
                                <TableHead key={h}>{t(h)}</TableHead>
                            ))}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {p.rows.length === 0 && <TableEmpty colSpan={6}>{t('لا مرتجعات بضريبة بعد.')}</TableEmpty>}
                        {p.rows.map((r) => (
                            <TableRow key={r.id} data-testid="vat-return">
                                <TableCell dir="ltr" className="text-start text-[12px]">{r.happened_on}</TableCell>
                                <TableCell>
                                    <span className="block text-[12px] text-[#6b7280]">{t(KIND[r.kind])}</span>
                                    {r.order ? (
                                        <SmartLink routeName="admin.orders.show" href={route('admin.orders.show', { number: r.order })} className="underline">{r.reference}</SmartLink>
                                    ) : r.invoice_id ? (
                                        <SmartLink routeName="admin.customerInvoices.show" href={route('admin.customerInvoices.show', r.invoice_id)} className="underline">{r.reference}</SmartLink>
                                    ) : (
                                        r.reference
                                    )}
                                </TableCell>
                                <TableCell dir="ltr" className="text-start text-[12px]">{r.supplied_on ?? '—'}</TableCell>
                                <TableCell className="tabular-nums">{m(r.net)}</TableCell>
                                <TableCell className="font-bold tabular-nums">{m(r.tax)}</TableCell>
                                <TableCell>
                                    <span className={cn('inline-block rounded-full px-2 py-0.5 text-[12px] font-bold', STATE[r.state].className)}>{t(STATE[r.state].label)}</span>
                                    {r.state === 'held' && p.may && (
                                        <Button size="sm" className="ms-2" onClick={() => setAsking(r)} data-testid="vat-decide">{t('راجع')}</Button>
                                    )}
                                    {r.why && <span className="mt-1 block text-[12px] text-[#6b7280]">{t(VAT_WHY[r.why])}</span>}
                                    {r.number && (
                                        <a href={route('admin.finance.vatReturns.paper', r.id)} target="_blank" rel="noreferrer" dir="ltr" className="mt-1 block text-start text-[12px] underline">{r.number}</a>
                                    )}
                                    {r.note && <span className="mt-1 block text-[12px] text-[#6b7280]">{r.note} · {r.decider} · <span dir="ltr">{r.decided_on}</span></span>}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Card>
            {asking && <Decide row={asking} money={m} onClose={() => setAsking(null)} />}
        </AdminLayout>
    );
}

export function Decide({ row, money: m, onClose }: { row: Pick<Row, 'id' | 'reference' | 'tax' | 'why'>; money: (v: number) => string; onClose: () => void }) {
    const t = useTranslate();
    const form = useForm<{ allow: boolean | null; note: string; confirmed: boolean }>({ allow: null, note: '', confirmed: false });
    return (
        <Dialog open onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="max-w-lg">
                <DialogHeader>
                    <DialogTitle>{t('ضريبة :n', { n: row.reference })}</DialogTitle>
                </DialogHeader>
                <form
                    className="grid gap-4 px-5 pb-5 text-[13px]"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(route('admin.finance.vatReturns.decide', row.id), { preserveScroll: true, onSuccess: onClose });
                    }}
                >
                    <div className="grid gap-2" role="radiogroup">
                        {([
                            [true, 'تُخفَّض :a', 'الشروط مستوفاة. تنقص من إقرار هذا الشهر.'],
                            [false, 'تبقى :a على المتجر', 'لا تُخفَّض، وتُسجَّل مصروفًا.'],
                        ] as const).map(([v, title, hint]) => (
                            <label key={String(v)} className={cn('flex cursor-pointer items-start gap-2 rounded-lg border p-3', form.data.allow === v ? 'border-[#111]' : 'border-[#e5e7eb]')}>
                                <input type="radio" name="allow" className="mt-1" checked={form.data.allow === v} onChange={() => form.setData('allow', v)} data-testid={`vat-${v ? 'lower' : 'keep'}`} />
                                <span>
                                    <span className="block font-bold">{t(title, { a: m(row.tax) })}</span>
                                    <span className="text-[12px] text-[#6b7280]">{t(hint)}</span>
                                </span>
                            </label>
                        ))}
                    </div>
                    <Field label="ملاحظة المراجعة">
                        <Input value={form.data.note} onChange={(e) => form.setData('note', e.target.value)} aria-label={t('ملاحظة المراجعة')} />
                    </Field>
                    <label className="flex items-start gap-2">
                        <input type="checkbox" className="mt-1" checked={form.data.confirmed} onChange={(e) => form.setData('confirmed', e.target.checked)} data-testid="vat-confirmed" />
                        {t('راجعها محاسب الضريبة. القرار نهائي ولا يُتراجع عنه من هنا.')}
                    </label>
                    {Object.values(form.errors).length > 0 && <p className="text-[12px] text-[#b91c1c]">{Object.values(form.errors).join(' ')}</p>}
                    <div className="flex gap-2">
                        <Button type="submit" loading={form.processing} disabled={form.data.allow === null || !form.data.confirmed || form.data.note.trim().length < 3} data-testid="vat-submit">{t('حفظ')}</Button>
                        <Button type="button" variant="outline" onClick={onClose}>{t('إلغاء')}</Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
