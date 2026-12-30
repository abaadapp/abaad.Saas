import { useState } from 'react';
import { useForm } from '@inertiajs/react';

import Field from '@/Components/Field';
import SmartLink from '@/Components/SmartLink';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export interface Decide {
    /** ما بقي منه بلا قرار */
    left: number;
    type: 'intent' | 'link';
    /** للدفعة فاتورةُ عميل */
    invoice: boolean;
    /** يستطيع المتجرُ تحصيلَ دينٍ على أصلها */
    debt: boolean;
    order: string | null;
    /** حصّتُه من ضريبة أصله، اقتراحًا — و`null` لمتجرٍ غير مسجَّل في الضريبة */
    tax: number | null;
}
type Choice = 'goods' | 'price' | 'gift' | 'debt';

/**
 * «ماذا كان هذا الاسترجاع؟» — بكلام التاجر، والمحاسبةُ خلفه: مردودٌ أو إشعارٌ دائن، أو تخفيضُ سعر، أو تعويضٌ مصروف، أو دينٌ عاد.
 * الضريبةُ لا تُخفَّض ما لم يطلبها ويؤكّد شرطَها، ولا تُذكر أصلًا لمن ليس مسجَّلًا.
 */
export default function PaymobRefundDecision({ id, decide, money, onClose }: { id: number; decide: Decide; money: (v: number) => string; onClose: () => void }) {
    const t = useTranslate();
    const form = useForm<{ choice: Choice | ''; amount: string; reason: string; lower: boolean; tax: string }>({ choice: '', amount: decide.left.toFixed(3), reason: '', lower: false, tax: (decide.tax ?? 0).toFixed(3) });
    // النافذةُ الواحدة قرارٌ واحد: إعادةُ الإرسال لا تكتب ثانيةً
    const [token] = useState(() => crypto.randomUUID());
    const { choice } = form.data;
    // بضاعةُ الطلب تعود من صفحته: هناك يعود المخزونُ معها
    const byOrder = choice === 'goods' && decide.type === 'intent';
    const lowers = choice === 'price' || (choice === 'goods' && !byOrder);
    const choices: Array<{ key: Choice; title: string; hint: string; show: boolean }> = [
        { key: 'goods', title: 'رجعت البضاعة أو أُلغي البيع', hint: decide.type === 'intent' ? 'ترجع القطعة إلى المخزون من صفحة الطلب' : 'يصدر إشعار دائن على الفاتورة', show: decide.type === 'intent' || decide.invoice },
        { key: 'price', title: 'خفّضت السعر والبضاعة عند العميل', hint: 'يصدر إشعار دائن، ولا يتغيّر المخزون', show: decide.type === 'intent' || decide.invoice },
        { key: 'gift', title: 'تعويض للعميل، والسعر كما هو', hint: 'يُسجَّل مصروفًا', show: true },
        { key: 'debt', title: 'العميل ما زال عليه المبلغ', hint: decide.invoice ? 'يعود المبلغ على فاتورته' : 'يبقى على العميل حتى يدفعه', show: decide.debt },
    ];
    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        const credit = decide.type === 'link' ? 'credit' : 'reduction';
        form.transform((d) => ({
            kind: d.choice === 'gift' ? 'compensation' : d.choice === 'debt' ? 'debt' : credit,
            amount: d.amount,
            reason: d.reason,
            token,
            ...(lowers ? { basis: d.choice === 'goods' ? 'return' : 'discount', confirmed: d.lower, tax: d.lower ? d.tax : null } : {}),
        }));
        form.post(route('admin.finance.paymobRefunds.treat', id), { preserveScroll: true, onSuccess: (page) => Object.keys(page.props.errors ?? {}).length === 0 && onClose() });
    };
    const errors = Object.values(form.errors).filter(Boolean);

    return (
        <Dialog open onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="max-w-lg">
                <DialogHeader>
                    <DialogTitle>{t('ماذا كان هذا الاسترجاع؟')}</DialogTitle>
                </DialogHeader>
                <form onSubmit={submit} className="grid gap-4 px-5 pb-5" data-testid="paymob-decide-form">
                    <p className="text-[13px] text-[#374151]">{t('ردّت Paymob لعميلك :a. اختر السبب ليُسجَّل في مكانه الصحيح.', { a: money(decide.left) })}</p>
                    <div className="grid gap-2" role="radiogroup">
                        {choices
                            .filter((c) => c.show)
                            .map((c) => (
                                <label key={c.key} className={cn('flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-[13px]', choice === c.key ? 'border-[#111]' : 'border-[#e5e7eb]')}>
                                    <input type="radio" name="choice" className="mt-1" checked={choice === c.key} onChange={() => form.setData('choice', c.key)} data-testid={`paymob-decide-${c.key}`} />
                                    <span>
                                        <span className="block font-bold">{t(c.title)}</span>
                                        <span className="text-[12px] text-[#6b7280]">{t(c.hint)}</span>
                                    </span>
                                </label>
                            ))}
                    </div>
                    {byOrder && decide.order && (
                        <SmartLink routeName="admin.orders.show" href={route('admin.orders.show', { number: decide.order })} className="text-[13px] font-bold underline" data-testid="paymob-decide-order">
                            {t('افتح الطلب :n وأرجع القطعة أو ألغِه', { n: decide.order })}
                        </SmartLink>
                    )}
                    {choice !== '' && !byOrder && (
                        <>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <Field label="المبلغ">
                                    <Input dir="ltr" inputMode="decimal" value={form.data.amount} onChange={(e) => form.setData('amount', e.target.value)} aria-label={t('المبلغ')} />
                                </Field>
                                <Field label="السبب">
                                    <Input value={form.data.reason} onChange={(e) => form.setData('reason', e.target.value)} aria-label={t('السبب')} />
                                </Field>
                            </div>
                            {lowers && decide.tax !== null && (
                                <div className="grid gap-2 rounded-lg border border-[#e5e7eb] p-3 text-[13px]" data-testid="paymob-decide-tax">
                                    <label className="flex items-start gap-2">
                                        <input type="checkbox" className="mt-1" checked={form.data.lower} onChange={(e) => form.setData('lower', e.target.checked)} data-testid="paymob-decide-lower" />
                                        <span>
                                            <span className="block font-bold">{t('أخفّض ضريبة القيمة المضافة أيضًا')}</span>
                                            <span className="text-[12px] text-[#6b7280]">
                                                {choice === 'goods' ? t('أؤكد أن البضاعة عادت أو أُلغي التوريد، خلال ثلاثة أشهر من البيع.') : t('أؤكد أن للمتجر سياسة خصم معلنة وثابتة.')}
                                            </span>
                                        </span>
                                    </label>
                                    {form.data.lower && (
                                        <Field label="الضريبة" hint="اقتراح بحسب ضريبة الفاتورة — راجعه">
                                            <Input dir="ltr" inputMode="decimal" value={form.data.tax} onChange={(e) => form.setData('tax', e.target.value)} aria-label={t('الضريبة')} />
                                        </Field>
                                    )}
                                </div>
                            )}
                            {errors.length > 0 && <p className="text-[12px] text-[#b91c1c]">{errors.join(' ')}</p>}
                            <div className="flex gap-2">
                                <Button type="submit" loading={form.processing} disabled={form.data.reason.trim().length < 3} data-testid="paymob-decide-submit">
                                    {t('حفظ')}
                                </Button>
                                <Button type="button" variant="outline" onClick={onClose}>
                                    {t('إلغاء')}
                                </Button>
                            </div>
                        </>
                    )}
                </form>
            </DialogContent>
        </Dialog>
    );
}
