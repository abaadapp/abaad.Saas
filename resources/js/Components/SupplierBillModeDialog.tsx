import { useEffect, useRef, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { Check, Settings2 } from 'lucide-react';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export type BillMode = 'monthly' | 'direct';

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** الطريقة الحالية — `undefined` لم تصل بعد (تُجلب عند الفتح)، و`null` لم تُختر */
    mode: BillMode | null | undefined;
    since: string | null | undefined;
    errors?: Record<string, string>;
}

const OPTIONS: { value: BillMode; title: string; body: string; points: string[] }[] = [
    {
        value: 'monthly',
        title: 'التسوية الشهرية',
        body: 'تُجمع سندات الموردين خلال الشهر في تسوية واحدة، وتُعتمد وتُسدَّد مستحقاتها في بداية الشهر التالي.',
        points: [
            'يُسجَّل السند ويُعتمد من قسم المشتريات، ويظهر في المصروفات والتسويات الشهرية دون مصروف مكرر.',
            'يُسدَّد المستحق كاملًا أو جزئيًا من الصندوق أو حساب بنكي، وتتحدّث حالة كل سند.',
        ],
    },
    {
        value: 'direct',
        title: 'الصرف المباشر',
        body: 'يُسجَّل السند ويُختار الحساب المالي، وبإجراء «اعتماد وسداد» يُسجَّل السداد فورًا.',
        points: [
            'يُخصم المبلغ من رصيد الصندوق أو الحساب البنكي داخل النظام فور السداد.',
            'لا يُنشأ مصروف شهري إضافي لنفس السند.',
        ],
    },
];

/**
 * «إعدادات المشتريات» — اختيارُ طريقة سندات الموردين لهذا المتجر.
 *
 * خطوتان: الاختيارُ ثمّ تأكيدٌ صريح. والتأكيدُ يقول ما يتغيّر وما لا يتغيّر: يسري على السندات **الجديدة** وحدها،
 * وما اعتُمد قبله يبقى كما اعتُمد؛ والخصمُ محاسبيٌّ داخل النظام وليس تحويلًا مصرفيًّا. والخادمُ يتحقّق من صلاحية
 * التغيير والتأكيد ولا يثق بما تُظهره هذه النافذة.
 */
export default function SupplierBillModeDialog({ open, onOpenChange, mode, since, errors }: Props) {
    const t = useTranslate();
    const form = useForm<{ mode: BillMode | ''; confirm: boolean }>({ mode: '', confirm: false });
    const [step, setStep] = useState<1 | 2>(1);
    const loaded = mode !== undefined;
    const content = useRef<HTMLDivElement>(null);
    const stepMoved = useRef(false);

    // الزرُّ الذي نُقر يُزال بتبدّل الخطوة فيسقط التركيزُ إلى الصفحة؛ فيُردّ إلى أوّل عنصرٍ في الخطوة الجديدة (داخل الحوار)
    useEffect(() => {
        if (!stepMoved.current) {
            stepMoved.current = true;

            return;
        }
        content.current
            ?.querySelector<HTMLElement>(step === 2 ? 'input[type=checkbox]' : 'input[type=radio]:checked, input[type=radio]')
            ?.focus();
    }, [step]);

    // الحالةُ الحاليّة تُجلب عند الفتح إن لم تكن في حمولة الصفحة
    useEffect(() => {
        if (open && !loaded) router.reload({ only: ['billSettings'] });
    }, [open, loaded]);

    useEffect(() => {
        if (open) {
            setStep(1);
            form.setData({ mode: mode ?? '', confirm: false });
            form.clearErrors();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, mode]);

    const chosen = OPTIONS.find((o) => o.value === form.data.mode);
    const changed = chosen !== undefined && form.data.mode !== (mode ?? '');
    const current = OPTIONS.find((o) => o.value === mode);

    const save = () =>
        form.post(route('admin.purchases.settings.billMode'), {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        });

    const serverError = form.errors.mode ?? form.errors.confirm ?? errors?.mode ?? errors?.confirm;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent ref={content} className="sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Settings2 className="size-5 text-[#6b7280]" />
                        {t('إعدادات المشتريات')}
                    </DialogTitle>
                    <DialogDescription>{t('طريقة التعامل مع سندات الموردين في هذا المتجر')}</DialogDescription>
                </DialogHeader>

                <div className="space-y-4 px-5 pb-5">
                    <p className="rounded-[10px] bg-[#fafafa] p-3 text-[13px] text-[#4b4b4b]" role="status">
                        {!loaded ? (
                            t('جارٍ التحميل…')
                        ) : current ? (
                            <>
                                {t('الطريقة الحالية')}: <span className="font-semibold">{t(current.title)}</span>
                                {since && (
                                    <span className="text-[#6b7280]">
                                        {' — '}
                                        {t('منذ')} <span dir="ltr">{since.slice(0, 10)}</span>
                                    </span>
                                )}
                            </>
                        ) : (
                            t('لم تُختر طريقة بعد — يستمر النظام بسلوكه الحالي.')
                        )}
                    </p>

                    {step === 1 && (
                        <fieldset className="space-y-3" disabled={!loaded}>
                            <legend className="sr-only">{t('طريقة سندات الموردين')}</legend>
                            {OPTIONS.map((o) => {
                                const on = form.data.mode === o.value;

                                return (
                                    <label
                                        key={o.value}
                                        className={cn(
                                            'block cursor-pointer rounded-[12px] border p-4 transition-colors focus-within:ring-2 focus-within:ring-[#6d28d9]/30',
                                            on ? 'border-[#6d28d9] bg-[#f5f3ff]' : 'border-[var(--ui-border,#e8e8e8)] hover:bg-[#fafafa]',
                                        )}
                                    >
                                        <span className="flex items-center gap-2">
                                            <input
                                                type="radio"
                                                name="bill-mode"
                                                value={o.value}
                                                checked={on}
                                                onChange={() => form.setData('mode', o.value)}
                                            />
                                            <span className="font-semibold text-[#111]">{t(o.title)}</span>
                                            {mode === o.value && (
                                                <span className="rounded-full bg-[#ecfdf5] px-2 py-0.5 text-[11px] text-[#047857]">{t('الحالية')}</span>
                                            )}
                                        </span>
                                        <span className="mt-1 block text-[13px] text-[#4b4b4b]">{t(o.body)}</span>
                                        <ul className="mt-2 list-inside list-disc space-y-0.5 text-[12px] text-[#6b7280]">
                                            {o.points.map((p) => (
                                                <li key={p}>{t(p)}</li>
                                            ))}
                                        </ul>
                                    </label>
                                );
                            })}
                        </fieldset>
                    )}

                    {step === 2 && chosen && (
                        <div className="space-y-3">
                            <p className="text-[14px] font-semibold text-[#111]">
                                {t('ستعتمد طريقة «:m» لهذا المتجر.', { m: t(chosen.title) })}
                            </p>
                            <ul className="list-inside list-disc space-y-1 rounded-[10px] border border-[#fed7aa] bg-[#fffbeb] p-3 text-[13px] text-[#92400e]">
                                <li>{t('تسري على السندات الجديدة وحدها؛ وما اعتُمد سابقًا يبقى كما اعتُمد دون تغيير.')}</li>
                                <li>{t('الخصم من الصندوق أو الحساب البنكي محاسبيٌّ داخل النظام وليس تحويلًا مصرفيًّا حقيقيًّا.')}</li>
                                <li>{t('لا تتغير أسعار البيع ولا الصلاحيات ولا الباقة.')}</li>
                            </ul>
                            <label className="flex items-start gap-2 text-[13px]">
                                <input
                                    type="checkbox"
                                    className="mt-0.5"
                                    checked={form.data.confirm}
                                    onChange={(e) => form.setData('confirm', e.target.checked)}
                                />
                                <span>{t('قرأتُ ما سبق وأؤكد تغيير طريقة سندات الموردين.')}</span>
                            </label>
                        </div>
                    )}

                    {serverError && (
                        <p className="text-[12px] text-[#b91c1c]" role="alert">
                            {serverError}
                        </p>
                    )}

                    <DialogFooter>
                        {step === 1 ? (
                            <>
                                <Button type="button" disabled={!changed} onClick={() => setStep(2)}>
                                    {t('متابعة')}
                                </Button>
                                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                                    {t('إغلاق')}
                                </Button>
                            </>
                        ) : (
                            <>
                                <Button type="button" loading={form.processing} disabled={!form.data.confirm} onClick={save}>
                                    <Check />
                                    {t('تأكيد وحفظ')}
                                </Button>
                                <Button type="button" variant="outline" onClick={() => setStep(1)}>
                                    {t('رجوع')}
                                </Button>
                            </>
                        )}
                    </DialogFooter>
                </div>
            </DialogContent>
        </Dialog>
    );
}
