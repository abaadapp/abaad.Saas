import { useState } from 'react';
import { SelectBox } from '@/Components/ui/device-free';
import { useForm, usePage } from '@inertiajs/react';

import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Input } from '@/Components/ui/input';
import { attemptDone, attemptKey, attemptScope } from '@/lib/collection-attempt';
import { useTranslate } from '@/lib/i18n';
import type { PageProps } from '@/types';

/**
 * «قبض عند التسليم» — مالُ طلبٍ آجلٍ قُبض عند بابه، يُسجَّل بخدمة التحصيل نفسِها.
 *
 * الزرُّ لا يُعدّ الطلبَ مقبوضًا بنفسه: يفتح نافذةً يكتب فيها الموظّفُ ما قبضه ووسيلتَه،
 * والخادمُ يسجّله تحصيلًا على فاتورة الطلب (`CollectOnDelivery`) — ويُصدرها إن لم تكن.
 * ومفتاحُ المحاولة من نافذة التحصيل نفسِها (`lib/collection-attempt`): يبقى حتّى يُرى
 * نجاحُها، فضغطةٌ ثانية أو إعادةٌ بعد تحديث تردّ الأولى ولا تكتب شيئًا. وتحصيلٌ مطابقٌ
 * سُجّل قبل قليل بمفتاحٍ آخر يُسأل عنه — «هذا تحصيل جديد» يكتبه (`confirm_new`).
 */
export interface CollectOffer {
    may: boolean;
    /** لمَ لا يقبضه هذا الموظّف — يُقال قبل الضغط لا بعده */
    refusal: string | null;
    due: number | null;
    invoice: string | null;
    /** لا فاتورةَ له بعد: الزرُّ يُصدرها */
    issues_invoice: boolean;
}

export interface CollectOptions {
    methods: string[];
    bank_methods: string[];
    cheque: string;
    accounts: { id: number; name: string; is_primary: boolean }[];
}

const round3 = (v: number) => Math.round(v * 1000) / 1000;

export function CollectOnDeliveryButton({
    number,
    offer,
    options,
    m,
}: {
    number: string;
    offer: CollectOffer;
    options: CollectOptions;
    m: (v: number) => string;
}) {
    const t = useTranslate();
    const [open, setOpen] = useState(false);

    if (!offer.may) {
        return (
            <p className="mt-2 text-[12px] text-[#6b7280]" data-testid="cod-refusal">
                {offer.refusal}
            </p>
        );
    }

    return open ? (
        <CollectForm number={number} offer={offer} options={options} m={m} onDone={() => setOpen(false)} />
    ) : (
        <Button variant="outline" size="sm" className="mt-2" data-testid="cod-open" onClick={() => setOpen(true)}>
            {t('قبض عند التسليم')}
        </Button>
    );
}

function CollectForm({
    number,
    offer,
    options,
    m,
    onDone,
}: {
    number: string;
    offer: CollectOffer;
    options: CollectOptions;
    m: (v: number) => string;
    onDone: () => void;
}) {
    const t = useTranslate();
    const { auth } = usePage<PageProps>().props;
    // مفتاحُ هذه المحاولة لهذا المتجر والمستخدم والطلب — يبقى حتّى يُرى نجاحُها
    const scope = attemptScope(auth?.user?.businessId, auth?.user?.id, `order:${number}`);
    const due = offer.due ?? 0;
    const form = useForm({
        amount: String(due),
        method: options.methods[0] ?? '',
        bank_account_id: options.accounts.length > 0 ? String(options.accounts[0].id) : '',
        cheque_due_at: '',
        notes: '',
        // وتركُ الزائد رصيدًا لا يُختار وحدَه — يختاره من رأى المستحقَّ والزائد
        leave_excess: false,
    });
    const needsAccount = options.bank_methods.includes(form.data.method);
    const isCheque = form.data.method === options.cheque;
    const asked = Number(form.data.amount);
    const excess = Number.isFinite(asked) && due > 0 ? round3(asked - due) : 0;
    const overpaid = excess > 0.0005;

    /*
     * والحفظ: المفتاحُ من بصمة ما يُرسل فعلًا — المحفوظُ إن طابقت، وجديدٌ إن تغيّرت.
     * و`confirmNew` جوابُ سؤال الخادم عن تحصيلٍ مطابقٍ بمفتاحٍ آخر. ويُمحى المفتاحُ حين يُرى النجاح.
     */
    const repeat = (form.errors as Record<string, string | undefined>).duplicate;
    const save = (confirmNew: boolean) => {
        const sent = {
            amount: Number.isFinite(asked) ? asked.toFixed(3) : String(form.data.amount),
            method: form.data.method,
            // وحسابٌ اختير ثمّ رُدَّت الوسيلةُ إلى النقد لا يُرسَل
            bank_account_id: needsAccount ? form.data.bank_account_id : '',
            cheque_due_at: isCheque ? form.data.cheque_due_at : '',
            notes: form.data.notes,
            // وخيارٌ اختير ثمّ نزل المبلغُ إلى الباقي لا يُرسَل
            leave_excess: overpaid ? Boolean(form.data.leave_excess) : false,
            confirm_new: confirmNew,
        };
        const requestKey = attemptKey(scope, sent);

        form.transform(() => ({ ...sent, request_key: requestKey }));
        form.post(route('admin.orders.collectOnDelivery', number), {
            preserveScroll: true,
            onSuccess: () => {
                attemptDone(scope);
                onDone();
            },
        });
    };

    return (
        <Card className="mt-3 space-y-3 p-4" data-testid="cod-form">
            <p className="text-[13px] text-[#374151]">
                {t('المتبقّي على العميل')}: <strong className="tabular-nums" data-testid="cod-due">{m(due)}</strong>
                {offer.invoice && (
                    <span className="text-[#6b7280]"> · {t('يُحصَّل على فاتورة العميل')} {offer.invoice}</span>
                )}
            </p>
            {offer.issues_invoice && (
                <p className="text-[12px] text-[#6b7280]" data-testid="cod-issues-invoice">
                    {t('لا فاتورة لهذا الطلب بعد — تُصدر له فاتورةٌ عند الحفظ، ويُسجَّل التحصيل عليها.')}
                </p>
            )}
            <div className="flex flex-wrap items-end gap-3">
                <label className="text-[13px]">
                    {t('المبلغ المقبوض')}
                    <Input value={form.data.amount} onChange={(e) => form.setData('amount', e.target.value)} data-testid="cod-amount" />
                </label>
                <label className="text-[13px]">
                    {t('وسيلة الدفع')}
                    <SelectBox
                        className="mt-1 block rounded-[8px] border border-[var(--ui-border,#e8e8e8)] p-2"
                        value={form.data.method}
                        onChange={(e) => form.setData('method', e.target.value)}
                        data-testid="cod-method"
                    >
                        {options.methods.map((x) => (
                            <option key={x} value={x}>{t(x)}</option>
                        ))}
                    </SelectBox>
                </label>
                {needsAccount && options.accounts.length > 0 && (
                    <label className="text-[13px]">
                        {t('الحساب البنكي')}
                        <SelectBox
                            className="mt-1 block rounded-[8px] border border-[var(--ui-border,#e8e8e8)] p-2"
                            value={form.data.bank_account_id}
                            onChange={(e) => form.setData('bank_account_id', e.target.value)}
                        >
                            {options.accounts.map((a) => (
                                <option key={a.id} value={String(a.id)}>{a.is_primary ? `${a.name} — ${t('رئيسي')}` : a.name}</option>
                            ))}
                        </SelectBox>
                    </label>
                )}
                {isCheque && (
                    <label className="text-[13px]">
                        {t('استحقاق الشيك')}
                        <Input type="date" value={form.data.cheque_due_at} onChange={(e) => form.setData('cheque_due_at', e.target.value)} />
                    </label>
                )}
                <label className="text-[13px]">
                    {t('ملاحظة')}
                    <Input value={form.data.notes} onChange={(e) => form.setData('notes', e.target.value)} />
                </label>
            </div>
            {overpaid && (
                <div data-testid="cod-leave-excess" className="rounded-[8px] border border-[#fde68a] bg-[#fffbeb] p-3 text-[13px]">
                    <p>
                        {t('المستحق على الفاتورة')}: <strong>{m(due)}</strong> {' — '} {t('الزائد')}: <strong data-testid="cod-excess">{m(excess)}</strong>
                    </p>
                    <label className="mt-2 flex items-center gap-2">
                        <input
                            type="checkbox"
                            checked={Boolean(form.data.leave_excess)}
                            onChange={(e) => form.setData('leave_excess', e.target.checked)}
                            data-testid="cod-leave-excess-box"
                        />
                        {t('اترك المبلغ الزائد رصيدًا للعميل')}
                    </label>
                    {!form.data.leave_excess && (
                        <p className="mt-1 text-[12px] text-[#92400e]">{t('بدون هذا الخيار يُردّ مبلغٌ أكبر من المتبقي على الفاتورة.')}</p>
                    )}
                </div>
            )}
            {form.errors.amount && <p className="text-[12px] text-[#b91c1c]" data-testid="cod-error">{form.errors.amount}</p>}
            {repeat && (
                <div data-testid="cod-repeat" className="rounded-[8px] border border-[#fecaca] bg-[#fef2f2] p-3 text-[13px]">
                    <p>{repeat}</p>
                    <Button className="mt-2" variant="outline" disabled={form.processing} data-testid="cod-confirm-new" onClick={() => save(true)}>
                        {t('هذا تحصيل جديد')}
                    </Button>
                </div>
            )}
            <div className="flex gap-2">
                <Button disabled={form.processing} data-testid="cod-save" onClick={() => save(false)}>
                    {t('سجّل القبض')}
                </Button>
                <Button variant="ghost" onClick={onDone}>{t('إلغاء')}</Button>
            </div>
        </Card>
    );
}
