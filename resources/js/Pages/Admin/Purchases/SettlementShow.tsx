import { useMemo, useState } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import { Check, Undo2, Wallet } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import BackLink from '@/Components/BackLink';
import { useConfirm } from '@/Components/ConfirmDialog';
import Field, { Select } from '@/Components/Field';
import PageHeader from '@/Components/PageHeader';
import SmartLink from '@/Components/SmartLink';
import StatCard from '@/Components/StatCard';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from '@/Components/ui/table';
import { attemptDone, attemptKey, attemptScope } from '@/lib/collection-attempt';
import { milli } from '@/lib/baisa';
import { money } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import {
    allocationPayload,
    allocationText,
    checkAllocation,
    defaultAllocation,
    monthLabel,
    natureLabel,
    parseMilli,
    settlementVariant,
    stateLabel,
    stateVariant,
} from '@/lib/supplier-bills';
import type { PageProps } from '@/types';
import type { SettlementRow } from './Settlements';

interface SettlementInvoice {
    id: number;
    supplier: string | null;
    supplier_ref: string;
    issued_at: string | null;
    due_at: string | null;
    nature: string | null;
    branch: string | null;
    total: number;
    paid: number;
    remaining: number;
    cancelled: boolean;
    status: string;
    payable: boolean;
}

interface SettlementPayment {
    id: number;
    paid_at: string | null;
    amount: number;
    from: string | null;
    reversed: boolean;
    lines: { invoice_id: number; amount: number; entry_id: number }[];
}

interface Detail extends SettlementRow {
    stored_status: string;
    approved_at: string | null;
    invoices: SettlementInvoice[];
    oldest_first: number[];
    payments: SettlementPayment[];
    banks: { value: string; label: string; primary: boolean }[];
}

interface Props {
    settlement: Detail;
    canApprove: boolean;
    canPay: boolean;
    canReverse: boolean;
    today: string;
}

/**
 * تسويةُ شهرٍ واحد — سنداتُه، وما سُدّد، وما بقي، واعتمادُها وسدادُ مستحقّها.
 *
 * ثلاثةُ أفعالٍ بصلاحياتٍ مستقلّة: اعتمادُ التسوية (`invoice.approve`) لا يخصم من بنكٍ ولا صندوق، والسدادُ
 * (`invoice.pay`) هو الذي يُخرج المال، وعكسُ الدفعة (`invoice.pay` + `journal.reverse`). والخصمُ محاسبيٌّ داخل النظام
 * وليس تحويلًا مصرفيًّا حقيقيًّا.
 */
export default function SettlementShow() {
    const { settlement: s, canApprove, canPay, canReverse, today, context, locale, errors, auth } =
        usePage<PageProps<Props>>().props;
    const t = useTranslate();
    const m = (v: number) => money(v, context!.currency);
    const [ask, confirmDialog] = useConfirm();

    const [paying, setPaying] = useState(false);
    const [reversing, setReversing] = useState<SettlementPayment | null>(null);
    const [reason, setReason] = useState('');

    const approvedState = s.stored_status === 'معتمدة';
    const mayApprove = canApprove && s.needs_approval;
    const mayPay = canPay && approvedState && s.due > 0;
    const byId = useMemo(() => new Map(s.invoices.map((i) => [i.id, i])), [s.invoices]);

    const approve = async () => {
        if (
            !(await ask({
                message: 'اعتماد تسوية :month؟ تُجمَّد سنداتها ومجموعها، ولا يُخصم شيء حتى يُسدَّد المستحق.',
                values: { month: monthLabel(s.month, locale) },
                action: 'اعتماد التسوية',
            }))
        ) {
            return;
        }
        router.post(route('admin.purchases.settlements.approve', s.id), {}, { preserveScroll: true });
    };

    const reverse = () => {
        if (!reversing) return;
        router.post(
            route('admin.purchases.settlements.payments.reverse', [s.id, reversing.id]),
            { reason },
            {
                preserveScroll: true,
                onFinish: () => {
                    setReversing(null);
                    setReason('');
                },
            },
        );
    };

    const month = monthLabel(s.month, locale);
    const title = s.supplementary ? t('تسوية :month — تكميلية :n', { month, n: s.sequence }) : t('تسوية :month', { month });

    return (
        <AdminLayout title={title}>
            <BackLink routeName="admin.purchases.settlements" href={route('admin.purchases.settlements')} label="كل التسويات" />

            <PageHeader
                title={title}
                subtitle={s.approved_at ? `${t('اعتُمدت')} ${s.approved_at.slice(0, 10)}` : t('لم تُعتمد بعد')}
                actions={
                    <>
                        <Badge variant={settlementVariant(s.status)}>{t(s.status)}</Badge>
                        {mayApprove && (
                            <Button variant="success" onClick={approve}>
                                <Check />
                                {t('اعتماد التسوية')}
                            </Button>
                        )}
                        {mayPay && (
                            <Button onClick={() => setPaying(true)}>
                                <Wallet />
                                {t('سداد المستحق')}
                            </Button>
                        )}
                    </>
                }
            />

            {errors?.approve && (
                <Card className="mb-4 border-[#fecaca] bg-[#fef2f2] p-3 text-[13px] text-[#b91c1c]" role="alert">
                    {errors.approve}
                </Card>
            )}

            {!s.ready && s.stored_status === 'مفتوحة' && (
                <Card className="mb-4 border-[#bfdbfe] bg-[#eff6ff] p-3 text-[13px] text-[#1d4ed8]" role="status">
                    {t('الشهر لم ينتهِ بعد — تتجمّع السندات، وتُعتمد التسوية من بداية الشهر التالي بتوقيت مسقط.')}
                </Card>
            )}

            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <StatCard stat={{ label: t('إجمالي السندات'), value: m(s.total), icon: 'file-text', color: 'info', hint: `${s.count} ${t('سند')}` }} index={0} />
                <StatCard stat={{ label: t('المدفوع'), value: m(s.paid), icon: 'wallet', color: 'success', hint: 'رصيد حالي' }} index={1} />
                <StatCard
                    stat={{ label: t('المستحق'), value: m(s.due), icon: 'truck', color: s.due > 0 ? 'warning' : 'success', hint: 'رصيد حالي' }}
                    index={2}
                />
            </div>

            <Card className="mb-6 overflow-hidden">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{t('المورّد')}</TableHead>
                            <TableHead>{t('رقم سند المورّد')}</TableHead>
                            <TableHead className="hidden sm:table-cell">{t('التاريخ')}</TableHead>
                            <TableHead className="hidden sm:table-cell">{t('طبيعة الشراء')}</TableHead>
                            <TableHead className="hidden sm:table-cell">{t('الفرع')}</TableHead>
                            <TableHead className="text-end">{t('الإجمالي')}</TableHead>
                            <TableHead className="hidden text-end sm:table-cell">{t('المدفوع')}</TableHead>
                            <TableHead className="text-end">{t('المتبقّي')}</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {s.invoices.length === 0 && <TableEmpty colSpan={8}>{t('لا سندات في هذه التسوية')}</TableEmpty>}
                        {s.invoices.map((i) => (
                            <TableRow key={i.id} className={i.cancelled ? 'opacity-60' : undefined}>
                                <TableCell>{i.supplier ?? '—'}</TableCell>
                                <TableCell>
                                    <SmartLink
                                        routeName="admin.purchases.invoices.show"
                                        href={route('admin.purchases.invoices.show', i.id)}
                                        className="font-mono text-[12px] font-semibold text-[#4b4b4b] hover:text-[#6d28d9] hover:underline"
                                    >
                                        {i.supplier_ref}
                                    </SmartLink>
                                    {i.cancelled && (
                                        <Badge variant={stateVariant('ملغى')} className="ms-2">
                                            {t(stateLabel('ملغى'))}
                                        </Badge>
                                    )}
                                </TableCell>
                                <TableCell dir="ltr" className="hidden text-end text-[#6b7280] sm:table-cell">
                                    {i.issued_at ?? '—'}
                                </TableCell>
                                <TableCell className="hidden sm:table-cell">{natureLabel(i.nature) ? t(natureLabel(i.nature)!) : '—'}</TableCell>
                                <TableCell className="hidden sm:table-cell">{i.branch ?? '—'}</TableCell>
                                <TableCell className="text-end tabular-nums">{m(i.total)}</TableCell>
                                <TableCell className="hidden text-end tabular-nums text-[#047857] sm:table-cell">{m(i.paid)}</TableCell>
                                <TableCell className="text-end tabular-nums font-semibold">
                                    {i.remaining > 0 ? m(i.remaining) : '—'}
                                    {i.remaining > 0 && !i.payable && (
                                        <span className="block text-[11px] font-normal text-[#92400e]">{t('لم تُستلم بضاعته بعد')}</span>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Card>

            <Card className="overflow-hidden">
                <h2 className="px-4 pt-4 font-bold text-[#111]">{t('السدادات')}</h2>
                {errors?.amount && !paying && <p className="px-4 pt-2 text-[12px] text-[#b91c1c]">{errors.amount}</p>}
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{t('التاريخ')}</TableHead>
                            <TableHead>{t('من')}</TableHead>
                            <TableHead className="hidden sm:table-cell">{t('السندات')}</TableHead>
                            <TableHead className="text-end">{t('المبلغ')}</TableHead>
                            <TableHead />
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {s.payments.length === 0 && <TableEmpty colSpan={5}>{t('لا سدادات بعد')}</TableEmpty>}
                        {s.payments.map((p) => (
                            <TableRow key={p.id}>
                                <TableCell dir="ltr" className="text-end">
                                    {p.paid_at ?? '—'}
                                </TableCell>
                                <TableCell>{p.from ?? '—'}</TableCell>
                                <TableCell className="hidden text-[12px] text-[#6b7280] sm:table-cell">
                                    {p.lines.map((l) => byId.get(l.invoice_id)?.supplier_ref ?? `#${l.invoice_id}`).join(locale === 'ar' ? '، ' : ', ')}
                                </TableCell>
                                <TableCell className={`text-end font-semibold tabular-nums ${p.reversed ? 'text-[#9ca3af] line-through' : ''}`}>
                                    {m(p.amount)}
                                </TableCell>
                                <TableCell className="text-end">
                                    {p.reversed ? (
                                        <Badge variant="warning">{t('معكوسة')}</Badge>
                                    ) : (
                                        canReverse && (
                                            <Button size="sm" variant="outline" className="text-[#b91c1c]" onClick={() => setReversing(p)}>
                                                <Undo2 />
                                                {/* وفي الجوّال تبقى الأيقونةُ ويبقى الاسمُ لقارئ الشاشة، فلا يُقصّ الزرّ */}
                                                <span className="max-sm:sr-only">{t('عكس الدفعة')}</span>
                                            </Button>
                                        )
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Card>

            {paying && (
                <PayDialog
                    settlement={s}
                    today={today}
                    scope={attemptScope(auth?.user?.businessId, auth?.user?.id, `supplier-settlement-pay:${s.id}`)}
                    serverErrors={errors as Record<string, string>}
                    onClose={() => setPaying(false)}
                />
            )}

            <Dialog open={reversing !== null} onOpenChange={(v) => !v && setReversing(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{t('عكس الدفعة')}</DialogTitle>
                        <DialogDescription>
                            {t('يعود المبلغ إلى مصدره بقيدٍ عكسيّ، ويبقى القيدان في الدفتر.')}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3 px-5 pb-2">
                        <Input
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder={t('سبب العكس')}
                            aria-label={t('سبب العكس')}
                        />
                    </div>
                    <DialogFooter>
                        <Button variant="danger" disabled={reason.trim() === ''} onClick={reverse}>
                            {t('عكس الدفعة')}
                        </Button>
                        <Button variant="outline" onClick={() => setReversing(null)}>
                            {t('إلغاء')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {confirmDialog}
        </AdminLayout>
    );
}

/**
 * نافذةُ سداد التسوية: المبلغ والحساب والتاريخ، وتوزيعُه على السندات.
 *
 * التوزيعُ الافتراضيُّ الأقدمُ فالأقدم (بترتيب الخادم)، ويُخصَّص يدويًّا بتحقّقٍ حيّ: مجموعُ الأجزاء = المبلغ،
 * ولا سندَ فوق متبقّيه. ومفتاحُ المحاولة يبقى ما دامت مدخلاتُها كما هي — فالنقرُ مرّتين أو إعادةُ الإرسال بعد ردٍّ ضاع
 * لا يُسدِّد مرّتين (يردّ الخادمُ ما كُتب).
 */
function PayDialog({
    settlement: s,
    today,
    scope,
    serverErrors,
    onClose,
}: {
    settlement: Detail;
    today: string;
    scope: string;
    serverErrors: Record<string, string>;
    onClose: () => void;
}) {
    const t = useTranslate();
    const { context } = usePage<PageProps>().props;
    const m = (v: number) => money(v, context!.currency);

    const payable = useMemo(() => s.invoices.filter((i) => i.payable && !i.cancelled && i.remaining > 0), [s.invoices]);
    const rows = useMemo(() => s.invoices.map((i) => ({ id: i.id, remaining: i.remaining, payable: i.payable && !i.cancelled })), [s.invoices]);
    const payableTotal = payable.reduce((a, i) => a + milli(i.remaining), 0n);

    const primary = s.banks.find((b) => b.primary)?.value ?? s.banks[0]?.value ?? '';
    const form = useForm({ amount: String(s.due), paid_at: today, from: s.banks.length > 0 ? 'bank' : 'cash', bank_account_id: primary });
    const [custom, setCustom] = useState(false);
    const [text, setText] = useState<Record<number, string>>({});

    const amountMilli = parseMilli(form.data.amount);
    const amount = amountMilli ?? 0n;
    const defaults = useMemo(() => defaultAllocation(rows, s.oldest_first, amount), [rows, s.oldest_first, amount]);
    const check = useMemo(() => checkAllocation(rows, amount, text), [rows, amount, text]);

    const amountError =
        amountMilli === null || amount <= 0n
            ? t('أدخل مبلغًا صحيحًا بثلاث منازل كحدٍّ أقصى')
            : amount > payableTotal
              ? t('المبلغ أكبر من المتبقّي القابل للسداد :v', { v: m(Number(payableTotal) / 1000) })
              : null;

    const startCustom = (on: boolean) => {
        setCustom(on);
        if (on) setText(allocationText(defaults));
    };

    const valid = amountError === null && (!custom || check.ok) && (form.data.from === 'cash' || form.data.bank_account_id !== '');

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!valid) return;
        const allocations = custom ? allocationPayload(text) : [];
        const bank = form.data.from === 'bank' ? form.data.bank_account_id : null;
        // المفتاحُ يبقى ما دامت المدخلاتُ كما هي — يولد مرّةً ويُعاد به الإرسال
        const requestKey = attemptKey(scope, {
            amount: form.data.amount,
            paid_at: form.data.paid_at,
            from: form.data.from,
            bank,
            allocations: JSON.stringify(allocations),
        });
        form.transform((d) => ({
            amount: d.amount,
            paid_at: d.paid_at,
            from: d.from,
            ...(bank ? { bank_account_id: bank } : {}),
            request_key: requestKey,
            ...(custom ? { allocations } : {}),
        }));
        form.post(route('admin.purchases.settlements.pay', s.id), {
            preserveScroll: true,
            onSuccess: () => {
                attemptDone(scope);
                onClose();
            },
        });
    };

    const serverError = form.errors.amount ?? serverErrors?.amount ?? Object.entries(form.errors).find(([k]) => k.startsWith('allocations'))?.[1];

    return (
        <Dialog open onOpenChange={(v) => !v && onClose()}>
            <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{t('سداد مستحق التسوية')}</DialogTitle>
                    <DialogDescription>
                        {t('المستحق')} {m(s.due)} — {t('الخصم محاسبيٌّ داخل النظام وليس تحويلًا مصرفيًّا حقيقيًّا.')}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={submit} className="space-y-4 px-5 pb-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field label="المبلغ" htmlFor="sp-amount" required error={form.data.amount !== '' && amountError ? amountError : undefined}>
                            <Input
                                id="sp-amount"
                                type="number"
                                step="0.001"
                                min="0"
                                dir="ltr"
                                value={form.data.amount}
                                onChange={(e) => {
                                    form.setData('amount', e.target.value);
                                    if (custom) setCustom(false);
                                }}
                            />
                        </Field>
                        <Field label="تاريخ السداد" htmlFor="sp-date" required error={form.errors.paid_at}>
                            <Input id="sp-date" type="date" dir="ltr" value={form.data.paid_at} onChange={(e) => form.setData('paid_at', e.target.value)} />
                        </Field>
                        <Field label="دُفع من" htmlFor="sp-from" required>
                            <Select
                                id="sp-from"
                                value={form.data.from}
                                onChange={(e) => form.setData('from', e.target.value)}
                                options={[
                                    { value: 'cash', label: 'الصندوق' },
                                    ...(s.banks.length > 0 ? [{ value: 'bank', label: 'حساب بنكي' }] : []),
                                ]}
                            />
                        </Field>
                        {form.data.from === 'bank' && (
                            <Field label="الحساب البنكي" htmlFor="sp-bank" required error={form.errors.bank_account_id}>
                                <Select
                                    id="sp-bank"
                                    value={form.data.bank_account_id}
                                    onChange={(e) => form.setData('bank_account_id', e.target.value)}
                                    options={s.banks.map((b) => ({ value: b.value, label: b.label }))}
                                />
                            </Field>
                        )}
                    </div>

                    <div>
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-[13px] font-bold text-[#111]">{t('توزيع السداد على السندات')}</h3>
                            <label className="flex items-center gap-2 text-[13px]">
                                <input type="checkbox" checked={custom} onChange={(e) => startCustom(e.target.checked)} disabled={amountError !== null} />
                                <span>{t('تخصيص التوزيع')}</span>
                            </label>
                        </div>
                        {!custom && <p className="mb-2 text-[12px] text-[#6b7280]">{t('افتراضيًّا يُسدَّد الأقدم فالأقدم.')}</p>}

                        <div className="max-h-64 overflow-y-auto rounded-[10px] border border-[var(--ui-border,#e8e8e8)]">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>{t('السند')}</TableHead>
                                        <TableHead className="text-end">{t('المتبقّي')}</TableHead>
                                        <TableHead className="text-end">{t('سيُسدَّد')}</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {payable.map((i) => {
                                        const bad = custom ? check.rows[i.id] : undefined;
                                        return (
                                            <TableRow key={i.id}>
                                                <TableCell>
                                                    <span className="font-mono text-[12px]">{i.supplier_ref}</span>
                                                    <span className="block text-[11px] text-[#6b7280]">{i.supplier}</span>
                                                </TableCell>
                                                <TableCell className="text-end tabular-nums">{m(i.remaining)}</TableCell>
                                                <TableCell className="text-end">
                                                    {custom ? (
                                                        <>
                                                            <Input
                                                                type="number"
                                                                step="0.001"
                                                                min="0"
                                                                dir="ltr"
                                                                className="ms-auto w-32 text-end"
                                                                aria-label={`${t('المبلغ')} ${i.supplier_ref}`}
                                                                aria-invalid={bad ? true : undefined}
                                                                value={text[i.id] ?? ''}
                                                                onChange={(e) => setText((x) => ({ ...x, [i.id]: e.target.value }))}
                                                            />
                                                            {bad && (
                                                                <span className="block text-[11px] text-[#b91c1c]">
                                                                    {bad === 'exceeds' ? t('أكبر من متبقّي السند') : t('مبلغ غير صالح')}
                                                                </span>
                                                            )}
                                                        </>
                                                    ) : (
                                                        <span className="tabular-nums">{defaults[i.id] ? m(Number(defaults[i.id]) / 1000) : '—'}</span>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </div>

                        {custom && (
                            <p className={`mt-2 text-[12px] ${check.diff === 0n ? 'text-[#047857]' : 'text-[#b91c1c]'}`} role="status">
                                {check.diff === 0n
                                    ? t('مجموع التوزيع يساوي المبلغ')
                                    : check.diff > 0n
                                      ? t('ينقص التوزيع :v عن المبلغ', { v: m(Number(check.diff) / 1000) })
                                      : t('يزيد التوزيع :v على المبلغ', { v: m(Number(-check.diff) / 1000) })}
                            </p>
                        )}
                    </div>

                    {serverError && (
                        <p className="text-[12px] text-[#b91c1c]" role="alert">
                            {serverError}
                        </p>
                    )}

                    <DialogFooter>
                        <Button type="submit" loading={form.processing} disabled={!valid}>
                            <Wallet />
                            {t('تسجيل السداد')}
                        </Button>
                        <Button type="button" variant="outline" onClick={onClose}>
                            {t('إلغاء')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
