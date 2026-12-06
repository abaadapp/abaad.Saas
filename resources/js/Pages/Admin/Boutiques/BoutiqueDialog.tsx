import { useEffect } from 'react';
import { useForm } from '@inertiajs/react';
import Field from '@/Components/Field';
import { Button } from '@/Components/ui/button';
import {
    Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { useTranslate } from '@/lib/i18n';

export interface BoutiqueFields {
    name: string;
    name_en: string | null;
    phone: string | null;
    contact_person: string | null;
    /** باسم الخادم لا باسم العرض: به تصل رسالةُ الخطأ إلى حقلها */
    commission_rate: number;
    active: boolean;
    notes?: string | null;
    /** شرطُ المرتجع في الاتّفاقية: `sellable` أو `all`، والفراغُ غيرُ موثَّق — انظر `BoutiqueReturns` */
    returns_terms?: string | null;
    returns_terms_ref?: string | null;
    /** عرضُ حصّته المحاسبيّ: `agent` أو `principal` — لا يصل إلا لمتجرٍ شغّل قيدَ الحصّة يومَ البيع، وغيابُه يُخفي الحقل */
    presentation?: string;
    /** باسم من يبيع: `shop` (الافتراضيّ) أو `boutique` — لا يصل إلا لمتجرٍ شغّل أحدَ بابَي الاعتراف، وغيابُه يُخفي الحقل */
    sold_in_name?: string;
}

interface Props {
    open: boolean;
    onOpenChange: (v: boolean) => void;
    /** المعرّف حين يكون تعديلًا — وغيابُه يعني إنشاءً */
    id?: number | null;
    initial?: BoutiqueFields | null;
    /**
     * أيغيّر الجالسُ النسبةَ وشرطَ المرتجع؟ — فعلُهما `boutique.terms`.
     *
     * ومن لا يملكه يراهما ولا يغيّرهما، ولا يُرسلان منه: الخادمُ يردّ قيمةً
     * تختلف عمّا حُفظ، فلا يُرسَل ما لا يُقبل.
     */
    canTerms?: boolean;
}

const EMPTY: BoutiqueFields = {
    name: '', name_en: '', phone: '', contact_person: '', commission_rate: 0, active: true, notes: '',
    returns_terms: '', returns_terms_ref: '',
};

/**
 * نافذةُ البوتيك — اسمُه ونسبةُ المحلّ منه.
 *
 * ونافذةٌ واحدة للإنشاء والتعديل: شاشتان تفترقان عند أوّل حقلٍ يُضاف في
 * إحداهما، فيُنشأ بحقلٍ لا يُعدَّل به.
 */
export default function BoutiqueDialog({ open, onOpenChange, id = null, initial = null, canTerms = true }: Props) {
    const t = useTranslate();
    const form = useForm<BoutiqueFields>(initial ?? EMPTY);

    // والنافذةُ تُملأ بما فُتحت عليه — لا بما فُتحت عليه أوّلَ مرّة
    useEffect(() => {
        if (open) form.setDefaults(), form.setData(initial ?? EMPTY), form.clearErrors();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, id]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();

        const done = { onSuccess: () => onOpenChange(false), preserveScroll: true };

        // ومن لا يملك فعلَ الشروط لا يُرسل النسبةَ ولا الشرط — يبقيان كما حُفظا
        form.transform((data) => {
            if (canTerms) return data;

            const { commission_rate: _rate, returns_terms: _terms, returns_terms_ref: _ref, presentation: _presentation, sold_in_name: _soldInName, ...rest } = data;

            return rest as typeof data;
        });

        if (id) form.put(route('admin.boutiques.update', id), done);
        else form.post(route('admin.boutiques.store'), done);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>{t(id ? 'تعديل البوتيك' : 'بوتيك جديد')}</DialogTitle>
                </DialogHeader>

                <form onSubmit={submit} className="space-y-4 px-5 pb-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field label="اسم البوتيك" required error={form.errors.name}>
                            <Input
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
                                autoFocus
                            />
                        </Field>
                        <Field label="الاسم بالإنجليزية" hint="يُعرض لمن لغتُه إنجليزية" error={form.errors.name_en}>
                            <Input
                                value={form.data.name_en ?? ''}
                                onChange={(e) => form.setData('name_en', e.target.value)}
                                dir="ltr"
                            />
                        </Field>
                        <Field label="رقم التواصل" error={form.errors.phone}>
                            <Input
                                value={form.data.phone ?? ''}
                                onChange={(e) => form.setData('phone', e.target.value)}
                                dir="ltr"
                                inputMode="tel"
                            />
                        </Field>
                        <Field label="المسؤول" error={form.errors.contact_person}>
                            <Input
                                value={form.data.contact_person ?? ''}
                                onChange={(e) => form.setData('contact_person', e.target.value)}
                            />
                        </Field>
                    </div>

                    {/*
                        النسبةُ أهمُّ حقلٍ في النافذة — وتُشرح لا تُترك رقمًا.
                        وتغييرُها يسري على ما يأتي: بنودُ ما بِيع تحمل نسبتَها
                        ساعتَها، فكشفُ الشهر الماضي لا يتبدّل تحت يد أحد.
                    */}
                    <Field
                        label="نسبة المتجر"
                        required
                        hint="تُطبَّق على ما يُباع بعد حفظها — وكشوف الشهور الماضية تبقى بنسبتها"
                        error={form.errors.commission_rate}
                    >
                        <div className="flex items-center gap-2">
                            <Input
                                type="number"
                                min={0}
                                max={100}
                                step="0.01"
                                value={form.data.commission_rate}
                                onChange={(e) => form.setData('commission_rate', Number(e.target.value))}
                                disabled={!canTerms}
                                className="w-32"
                                dir="ltr"
                            />
                            <span className="text-sm text-[#6b7280]">%</span>
                        </div>
                    </Field>

                    <Field label="ملاحظات" error={form.errors.notes}>
                        <textarea
                            value={form.data.notes ?? ''}
                            onChange={(e) => form.setData('notes', e.target.value)}
                            rows={2}
                            className="w-full rounded-[10px] border border-[var(--ui-border,#e8e8e8)] px-3 py-2 text-sm"
                        />
                    </Field>

                    {/*
                        وشرطُ المرتجع كما في الاتّفاقية بمرجعه. وبلا شرطٍ لا يُفترض
                        أنّ البوتيك يتحمّل: يُعرض كلُّ مرتجعٍ بعد ورقته للمراجعة.
                    */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field
                            label="من يتحمّل المرتجع بعد الورقة"
                            hint="كما تنصّ الاتفاقية — وبلا شرطٍ يُعرض المرتجع للمراجعة المحاسبية"
                            error={form.errors.returns_terms}
                        >
                            <select
                                value={form.data.returns_terms ?? ''}
                                onChange={(e) => form.setData('returns_terms', e.target.value)}
                                disabled={!canTerms}
                                className="h-10 w-full rounded-[10px] border border-[var(--ui-border,#e8e8e8)] bg-white px-3 text-sm"
                                data-testid="boutique-returns-terms"
                            >
                                <option value="">{t('غير موثّق في الاتفاقية')}</option>
                                <option value="sellable">{t('البوتيك — إن عادت القطعة سليمة')}</option>
                                <option value="all">{t('البوتيك — كلّ مرتجع')}</option>
                            </select>
                        </Field>
                        <Field
                            label="مرجع الاتفاقية"
                            hint="رقمها وبند المرتجع فيها"
                            required={!!form.data.returns_terms}
                            error={form.errors.returns_terms_ref}
                        >
                            <Input
                                value={form.data.returns_terms_ref ?? ''}
                                onChange={(e) => form.setData('returns_terms_ref', e.target.value)}
                                disabled={!canTerms}
                            />
                        </Field>
                    </div>

                    {/* عرضُ حصّته في الدفتر — يظهر لمتجرٍ شغّل قيدَها يومَ البيع وحده، ويسري على ما يُباع بعد حفظه */}
                    {initial?.presentation !== undefined && (
                        <Field
                            label="عرض حصة البوتيك"
                            hint="يُطبَّق على ما يُباع بعد اليوم فقط، ولا يغيّر ما قُيّد."
                            error={form.errors.presentation}
                        >
                            <select
                                value={form.data.presentation ?? 'agent'}
                                onChange={(e) => form.setData('presentation', e.target.value)}
                                disabled={!canTerms}
                                className="h-10 w-full rounded-[10px] border border-[var(--ui-border,#e8e8e8)] bg-white px-3 text-sm"
                                data-testid="boutique-presentation"
                            >
                                <option value="agent">{t('وكيل — حصّته مقابل الإيراد (4190)')}</option>
                                <option value="principal">{t('أصيل — تكلفة بضاعة الأمانة (5110)')}</option>
                            </select>
                        </Field>
                    )}

                    {/* باسم من يبيع — يظهر لمتجرٍ شغّل قيدَ الحصّة يومَ البيع أو مع الفاتورة وحده؛ والمُباع باسم البوتيك يبقى على الورقة */}
                    {initial?.sold_in_name !== undefined && (
                        <Field
                            label="يُباع باسم"
                            hint="لا يُقيَّد يومَ البيع ولا مع الفاتورة إلا ما يبيعه المتجرُ باسمه. ومعالجةُ ضريبة ما يبيعه البوتيكُ باسمه غيرُ مبنيّة بعد: يبقى على الورقة."
                            error={form.errors.sold_in_name}
                        >
                            <select
                                value={form.data.sold_in_name ?? 'shop'}
                                onChange={(e) => form.setData('sold_in_name', e.target.value)}
                                disabled={!canTerms}
                                className="h-10 w-full rounded-[10px] border border-[var(--ui-border,#e8e8e8)] bg-white px-3 text-sm"
                                data-testid="boutique-sold-in-name"
                            >
                                <option value="shop">{t('المتجر — وكيلٌ مستتر')}</option>
                                <option value="boutique">{t('البوتيك — بوكالة رسمية (يبقى على الورقة)')}</option>
                            </select>
                        </Field>
                    )}

                    <label className="flex cursor-pointer items-center gap-2.5">
                        <input
                            type="checkbox"
                            checked={form.data.active}
                            onChange={(e) => form.setData('active', e.target.checked)}
                            className="size-4 rounded border-[#d1d5db] accent-[#111]"
                        />
                        <span className="text-sm text-[#374151]">{t('نشط')}</span>
                    </label>

                    <DialogFooter>
                        <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                            {t('إلغاء')}
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {t('حفظ')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
