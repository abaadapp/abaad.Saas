import { router, usePage } from '@inertiajs/react';
import { SelectBox } from '@/Components/ui/device-free';
import { useState } from 'react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import SectionTabs, { INVENTORY_TABS } from '@/Components/SectionTabs';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Input } from '@/Components/ui/input';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';

interface Line {
    product_id: number;
    counted_qty: number;
    book_qty: number;
    delta: number;
    reason: string | null;
    kind: 'own' | 'consigned';
    source_kind: string | null;
    source_note: string | null;
    recounted: boolean | null;
    approver_name: string | null;
}

type Row = { counted: string; reason: string; source_kind: string; source_note: string; recounted: string; approver_name: string };

interface Count {
    id: number;
    branch_id: number | null;
    status: 'counting' | 'approved';
    activated: boolean;
    started_at: string;
    approved_at: string | null;
    lines: Line[];
}

interface Props {
    branches: { id: number; name: string }[];
    counts: Count[];
    products: { id: number; name: string; sku: string | null; boutique_id: number | null }[];
    missing: string[];
    policyOn: boolean;
    mayCount: boolean;
    mayApprove: boolean;
    hours: number;
}

/** أسبابُ الفرق — لا افتراضيّ: يختارها المحاسب لكلّ سطر */
const REASONS_DOWN = ['unrecorded_cost', 'damage', 'loss'];
const REASONS_CONSIGNED_DOWN = ['damage', 'loss'];

export default function StockCount() {
    const { branches, counts, products, missing, policyOn, mayCount, mayApprove, hours, errors } = usePage<PageProps<Props>>().props;
    const refused = Object.values((errors ?? {}) as Record<string, string>).filter(Boolean);
    const t = useTranslate();
    const [branch, setBranch] = useState<string>(branches[0] ? String(branches[0].id) : '');
    const [rows, setRows] = useState<Record<number, Partial<Row>>>({});
    const [note, setNote] = useState('');

    const reasonLabel: Record<string, string> = {
        unrecorded_cost: t('تكلفة مبيعات غير مسجّلة (5100 بسقف الفواتير المطابقة، والباقي 5120)'),
        damage: t('تلف (5120)'),
        loss: t('فقد (5120)'),
        surplus: t('زيادة غير مفسَّرة بتحقيق مكتوب (مدين 1400 دائن 5120)'),
        opening: t('رصيد افتتاحيّ (الدفتري صفر في كل الفروع، بلا تاريخ، بمصدر موثّق)'),
        prior_expense: t('مشتريات قُيّدت مصروفًا سابقًا (مدين 1400 دائن 5900)'),
    };
    const sources: Record<string, string> = {
        purchase_invoice: t('فاتورة شراء'),
        owner_declaration: t('إقرار مالك مؤرَّخ'),
        in_kind: t('مساهمة عينيّة'),
    };

    const open = counts.find((c) => c.status === 'counting');
    const approved = counts.filter((c) => c.status === 'approved' && !c.activated);

    const steps = [t('١ · العدّ'), t('٢ · المراجعة'), t('٣ · الاعتماد'), t('٤ · التشغيل')];
    const current = policyOn ? 4 : open ? (Object.keys(rows).length ? 2 : 1) : approved.length ? 4 : 1;

    const setRow = (id: number, patch: Partial<Row>) => setRows({ ...rows, [id]: { ...rows[id], ...patch } });

    const save = () => {
        if (!open) return;
        router.post(route('admin.inventory.stockCount.lines', open.id), { rows }, { preserveScroll: true });
    };

    const linesOf = (c: Count) => Object.fromEntries(c.lines.map((l) => [l.product_id, l]));

    return (
        <AdminLayout title={t('الجرد المعتمد')}>
            <PageHeader
                title={t('الجرد المعتمد قبل تشغيل خصم المخزون')}
                subtitle={t('عدّ، ثمّ راجع الفروق واختر سبب كلّ فرق، ثمّ اعتمد، ثمّ شغّل السياسة من «السياسات المحاسبية». الجردُ السريع لا يؤهّل للتشغيل.')}
            />
            <SectionTabs tabs={INVENTORY_TABS} current="admin.inventory.stockCount" />

            <Card className="mb-4 p-4">
                <ol className="flex flex-wrap gap-3 text-sm">
                    {steps.map((s, i) => (
                        <li key={s} className={i + 1 === current ? 'font-bold text-[#111]' : 'text-[#9ca3af]'}>
                            {s}
                        </li>
                    ))}
                </ol>
                {missing.length > 0 && !policyOn && (
                    <div className="mt-3 text-[13px]">
                        <p className="font-semibold">{t('ما ينقص قبل التشغيل:')}</p>
                        <ul className="list-disc ps-5">
                            {missing.map((m) => (
                                <li key={m}>{m}</li>
                            ))}
                        </ul>
                        <p className="mt-1 text-[#6b7280]">
                            {t('صلاحية الجرد :h ساعة من بدئه، وبعدها يُعاد. ويُجمَّد إصدارُ الفواتير اليدويّة في الفرع من بدء الجرد حتى التشغيل.').replace(':h', String(hours))}
                        </p>
                    </div>
                )}
                {missing.length === 0 && !policyOn && <p className="mt-3 text-[13px] text-green-700">{t('الشروط مكتملة: يمكن لصاحب النشاط تشغيل السياسة من «السياسات المحاسبية».')}</p>}
            </Card>

            {refused.length > 0 && (
                <Card role="alert" data-testid="count-refused" className="mb-4 border-[#fecaca] bg-[#fef2f2] p-3 text-[13px] text-[#b91c1c]">
                    <ul className="list-disc ps-5">
                        {refused.map((m) => (
                            <li key={m}>{m}</li>
                        ))}
                    </ul>
                </Card>
            )}

            {!open && mayCount && (
                <Card className="mb-4 p-4">
                    <p className="mb-2 text-sm">{t('ابدأ جردًا لفرع. لا يتحرّك شيءٌ في المخزون أو الدفتر حتى الاعتماد.')}</p>
                    <div className="flex gap-2">
                        <SelectBox className="h-9 rounded border px-2" value={branch} onChange={(e) => setBranch(e.target.value)}>
                            {branches.map((b) => (
                                <option key={b.id} value={b.id}>
                                    {b.name}
                                </option>
                            ))}
                        </SelectBox>
                        <Button onClick={() => router.post(route('admin.inventory.stockCount.start'), { branch_id: branch || null })}>{t('بدء جرد')}</Button>
                    </div>
                    {mayApprove && (
                        <div className="mt-4 border-t pt-3">
                            <p className="mb-2 text-sm">{t('متجر أو فرع جديد بلا بضاعة؟ اعتمد جردًا فارغًا في خطوة واحدة (يُرفض إن وُجد رصيد لم يُعدّ). تصله البضاعة لاحقًا بشراء أو تحويل موثّق.')}</p>
                            <div className="flex flex-wrap gap-2">
                                <Input className="w-72" placeholder={t('اسم المحاسب الذي اعتمد')} value={note} onChange={(e) => setNote(e.target.value)} />
                                <Button variant="outline" onClick={() => router.post(route('admin.inventory.stockCount.empty'), { branch_id: branch || null, note })}>
                                    {t('اعتماد جرد فارغ')}
                                </Button>
                            </div>
                        </div>
                    )}
                </Card>
            )}

            {open && (
                <Card className="mb-4 p-4">
                    <p className="mb-2 text-sm">{t('الأرقام تخصّ هذا الفرع. تُؤخذ لقطةُ الدفتر لحظةَ حفظ كلّ سطر، فبيعٌ بعد العدّ لا يصير فرقًا كاذبًا.')}</p>
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-start">
                                <th>{t('الصنف')}</th>
                                <th>{t('الدفتري عند الحفظ')}</th>
                                <th>{t('المعدود')}</th>
                                <th>{t('الفرق')}</th>
                                <th>{t('السبب')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {products.map((p) => {
                                const saved = linesOf(open)[p.id];
                                const row = rows[p.id];
                                const delta = saved ? saved.delta : 0;
                                const consigned = !!p.boutique_id;
                                const options = delta < 0 ? (consigned ? REASONS_CONSIGNED_DOWN : REASONS_DOWN) : delta > 0 ? (consigned ? ['surplus'] : ['opening', 'surplus', 'prior_expense']) : [];
                                return (
                                    <tr key={p.id} className="border-t">
                                        <td>
                                            {p.name} {consigned && <span className="text-[11px] text-[#9ca3af]">{t('بوتيك — كمّيّة فقط')}</span>}
                                        </td>
                                        <td className="tabular-nums">{saved ? saved.book_qty : '—'}</td>
                                        <td>
                                            <Input
                                                inputMode="numeric"
                                                dir="ltr"
                                                className="h-8 w-24"
                                                value={row?.counted ?? (saved ? String(saved.counted_qty) : '')}
                                                onChange={(e) => setRow(p.id, { counted: e.target.value })}
                                            />
                                        </td>
                                        <td className="tabular-nums">{saved ? delta : '—'}</td>
                                        <td>
                                            {options.length > 0 && (
                                                <SelectBox
                                                    className="h-8 rounded border px-1"
                                                    value={row?.reason ?? saved?.reason ?? ''}
                                                    onChange={(e) => setRow(p.id, { reason: e.target.value, counted: row?.counted ?? String(saved?.counted_qty ?? '') })}
                                                >
                                                    <option value="">{t('اختر السبب…')}</option>
                                                    {options.map((o) => (
                                                        <option key={o} value={o}>
                                                            {reasonLabel[o]}
                                                        </option>
                                                    ))}
                                                </SelectBox>
                                            )}
                                            {delta > 0 && !consigned && (row?.reason ?? saved?.reason) && (
                                                <div className="mt-1 flex flex-col gap-1">
                                                    {(row?.reason ?? saved?.reason) === 'opening' && (
                                                        <SelectBox
                                                            className="h-8 rounded border px-1"
                                                            value={row?.source_kind ?? saved?.source_kind ?? ''}
                                                            onChange={(e) => setRow(p.id, { source_kind: e.target.value, counted: row?.counted ?? String(saved?.counted_qty ?? '') })}
                                                        >
                                                            <option value="">{t('مصدر الرصيد…')}</option>
                                                            {Object.entries(sources).map(([k, v]) => (
                                                                <option key={k} value={k}>
                                                                    {v}
                                                                </option>
                                                            ))}
                                                        </SelectBox>
                                                    )}
                                                    {(row?.reason ?? saved?.reason) === 'surplus' && (
                                                        <SelectBox
                                                            className="h-8 rounded border px-1"
                                                            value={row?.recounted ?? (saved?.recounted === null || saved?.recounted === undefined ? '' : saved.recounted ? '1' : '0')}
                                                            onChange={(e) => setRow(p.id, { recounted: e.target.value, counted: row?.counted ?? String(saved?.counted_qty ?? '') })}
                                                        >
                                                            <option value="">{t('أأُعيد العدّ؟')}</option>
                                                            <option value="1">{t('نعم')}</option>
                                                            <option value="0">{t('لا')}</option>
                                                        </SelectBox>
                                                    )}
                                                    <Input
                                                        className="h-8 w-64"
                                                        placeholder={t('التفاصيل / السبب المكتوب')}
                                                        defaultValue={saved?.source_note ?? ''}
                                                        onChange={(e) => setRow(p.id, { source_note: e.target.value, counted: row?.counted ?? String(saved?.counted_qty ?? '') })}
                                                    />
                                                    <Input
                                                        className="h-8 w-64"
                                                        placeholder={t('اسم المعتمِد')}
                                                        defaultValue={saved?.approver_name ?? ''}
                                                        onChange={(e) => setRow(p.id, { approver_name: e.target.value, counted: row?.counted ?? String(saved?.counted_qty ?? '') })}
                                                    />
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                    <div className="mt-3 flex flex-wrap items-end gap-2">
                        <Button onClick={save}>{t('حفظ العدّ والمراجعة')}</Button>
                        <Button variant="outline" onClick={() => router.post(route('admin.inventory.stockCount.void', open.id))}>
                            {t('إلغاء هذا الجرد')}
                        </Button>
                    </div>
                    {mayApprove ? (
                        <div className="mt-4 flex flex-wrap items-end gap-2">
                            <Input className="w-72" placeholder={t('اسم المحاسب الذي اعتمد')} value={note} onChange={(e) => setNote(e.target.value)} />
                            <Button onClick={() => router.post(route('admin.inventory.stockCount.approve', open.id), { note })}>{t('اعتماد الجرد وتطبيق فروقه')}</Button>
                        </div>
                    ) : (
                        <p className="mt-3 text-[12px] text-[#9ca3af]">{t('اعتمادُ الجرد لصاحب النشاط أو لمن مُنح تشغيل السياسات المحاسبية.')}</p>
                    )}
                </Card>
            )}
        </AdminLayout>
    );
}
