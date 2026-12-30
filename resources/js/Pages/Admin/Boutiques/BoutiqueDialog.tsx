import { useEffect } from 'react';
import { SelectBox } from '@/Components/ui/device-free';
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
    /**
     * تصنيفُه المحاسبيّ المحسوب (`agent` أو `principal` أو `unclassified`) وإجاباتُه عن الاستبيان — لا يصلان إلا لمتجرٍ شغّل أحدَ بابَي الاعتراف،
     * وغيابُ `accrual_class` يُخفي المجموعة. والتصنيفُ للقراءة فقط: لا يُرسَل.
     */
    accrual_class?: string;
    contract_ref?: string | null;
    accrual_q1?: string | null;
    accrual_q2?: string | null;
    accrual_q3?: string | null;
    accrual_q4?: string | null;
    accrual_q5?: string | null;
    accrual_q6?: string | null;
    accrual_q7?: string | null;
    accrual_q8?: string | null;
    tax_registration_no?: string | null;
    tax_registered_on?: string | null;
    accrual_signoff_ref?: string | null;
    /** سببُ تغيير الإجابات — يُكتب في سجلّ التصنيف مع تاريخ اليوم */
    classification_reason?: string;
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

const CLASSIFICATION_KEYS = [
    'accrual_class', 'contract_ref', 'accrual_q1', 'accrual_q2', 'accrual_q3', 'accrual_q4', 'accrual_q5', 'accrual_q6', 'accrual_q7', 'accrual_q8',
    'tax_registration_no', 'tax_registered_on', 'accrual_signoff_ref', 'classification_reason',
];

/** أسئلةُ الاستبيان — صياغةُ لجنة المحاسبة؛ الجوابُ نعم / لا / لا أعرف (الافتراضيّ) */
const QUESTIONS: Array<[keyof BoutiqueFields, string]> = [
    ['accrual_q1', 'هل تبقى القطعة ملك البوتيك حتى تُباع للعميل، ويستردّ ما لم يُبع، دون أن يلتزم المتجر بدفع ثمن ما لم يُبع؟'],
    ['accrual_q2', 'هل يبيع المتجر للعميل باسمه ويصدر الفاتورة باسمه وحده (لا باسم البوتيك ولا بتوكيل رسمي)؟'],
    ['accrual_q3', 'هل المتجر هو من يقبض الثمن من العميل؟'],
    ['accrual_q4', 'هل البوتيك هو من يحدد سعر البيع للعميل، ولا يحتفظ المتجر بفرق سعر؟'],
    ['accrual_q5', 'هل خطر الكساد والتقادم والتلف والفقد على البوتيك، فلا يتحمل المتجر منها إلا ما وقع بتعدٍّ أو إهمال منه وهي في عهدته؟'],
    ['accrual_q6', 'هل الخصم الذي يمنحه المتجر على حسابه وحده، ونصيب البوتيك يُحسب على السعر قبل الخصم؟'],
    ['accrual_q7', 'هل يدفع المتجر للبوتيك نصيبه ولو لم يحصّل الثمن (آجل أو شيك راجع)؟'],
    ['accrual_q8', 'هل البوتيك مسجّل في ضريبة القيمة المضافة؟'],
];

/** التصنيفُ المحسوب بالكلمات — للقراءة فقط */
const CLASS_WORDS: Record<string, string> = {
    agent: 'وكيل — تُقيَّد حصته يوم البيع في 4190',
    principal: 'أصيل — تُقيَّد حصته يوم البيع في 5110 (باعتماد المحاسب المرخّص)',
    unclassified: 'غير مصنَّف — لا يُقيَّد له شيء يوم البيع ولا مع الفاتورة، وحصته تبقى على ورقة التسوية',
};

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

        // ومن لا يملك فعلَ الشروط لا يُرسل النسبةَ ولا الشرط — يبقيان كما حُفظا. والتصنيفُ محسوبٌ في الخادم فلا يُرسَل أبدًا
        form.transform((data) => {
            if (canTerms) {
                const { accrual_class: _class, ...sent } = data;

                return sent as typeof data;
            }

            const { commission_rate: _rate, returns_terms: _terms, returns_terms_ref: _ref, sold_in_name: _soldInName, ...rest } = data;
            for (const k of CLASSIFICATION_KEYS) delete (rest as Record<string, unknown>)[k];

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
                            <SelectBox
                                value={form.data.returns_terms ?? ''}
                                onChange={(e) => form.setData('returns_terms', e.target.value)}
                                disabled={!canTerms}
                                className="h-10 w-full rounded-[10px] border border-[var(--ui-border,#e8e8e8)] bg-white px-3 text-sm"
                                data-testid="boutique-returns-terms"
                            >
                                <option value="">{t('غير موثّق في الاتفاقية')}</option>
                                <option value="sellable">{t('البوتيك — إن عادت القطعة سليمة')}</option>
                                <option value="all">{t('البوتيك — كلّ مرتجع')}</option>
                            </SelectBox>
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

                    {/* عقدُ البوتيك وكيفيةُ تسجيل حصّته — يظهر لمتجرٍ شغّل أحدَ بابَي الاعتراف وحده، ولا يغيّر ما قُيّد */}
                    {initial?.accrual_class !== undefined && (
                        <div className="space-y-3 rounded-[10px] border border-[var(--ui-border,#e8e8e8)] p-3" data-testid="boutique-classification">
                            <p className="text-sm font-semibold text-[#111]">{t('عقد البوتيك وكيفية تسجيل حصته')}</p>
                            <Field label="مرجع عقد مكتوب (رقم أو تاريخ)" hint="بلا مرجعٍ مكتوب يبقى البوتيك غير مصنَّف." error={form.errors.contract_ref}>
                                <Input
                                    value={form.data.contract_ref ?? ''}
                                    onChange={(e) => form.setData('contract_ref', e.target.value)}
                                    disabled={!canTerms}
                                />
                            </Field>
                            {QUESTIONS.map(([key, question]) => (
                                <Field key={key} label={question} error={form.errors[key as keyof typeof form.errors]}>
                                    <SelectBox
                                        value={(form.data[key] as string | null | undefined) || 'unknown'}
                                        onChange={(e) => form.setData(key, e.target.value)}
                                        disabled={!canTerms}
                                        className="h-10 w-full rounded-[10px] border border-[var(--ui-border,#e8e8e8)] bg-white px-3 text-sm"
                                        data-testid={`boutique-${String(key).replace('_', '-')}`}
                                    >
                                        <option value="unknown">{t('لا أعرف')}</option>
                                        <option value="yes">{t('نعم')}</option>
                                        <option value="no">{t('لا')}</option>
                                    </SelectBox>
                                </Field>
                            ))}
                            {form.data.accrual_q8 === 'yes' && (
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <Field label="الرقم الضريبي للبوتيك" error={form.errors.tax_registration_no}>
                                        <Input value={form.data.tax_registration_no ?? ''} onChange={(e) => form.setData('tax_registration_no', e.target.value)} dir="ltr" disabled={!canTerms} />
                                    </Field>
                                    <Field label="تاريخ التسجيل" error={form.errors.tax_registered_on}>
                                        <Input type="date" value={form.data.tax_registered_on ?? ''} onChange={(e) => form.setData('tax_registered_on', e.target.value)} dir="ltr" disabled={!canTerms} />
                                    </Field>
                                </div>
                            )}
                            <Field
                                label="مرجع اعتماد المحاسب المرخّص (للأصيل فقط)"
                                hint="لا يُعدّ البوتيك أصيلًا بلا اعتماد مرخّص لعقده."
                                error={form.errors.accrual_signoff_ref}
                            >
                                <Input
                                    value={form.data.accrual_signoff_ref ?? ''}
                                    onChange={(e) => form.setData('accrual_signoff_ref', e.target.value)}
                                    disabled={!canTerms}
                                />
                            </Field>
                            <Field label="سبب تغيير الإجابات (اختياري)" hint="يُسجَّل مع التصنيف وتاريخ اليوم؛ ويسري على ما يُباع بعد الحفظ ولا يغيّر ما قُيّد." error={form.errors.classification_reason}>
                                <Input
                                    value={form.data.classification_reason ?? ''}
                                    onChange={(e) => form.setData('classification_reason', e.target.value)}
                                    disabled={!canTerms}
                                />
                            </Field>
                            <p className="text-xs text-[#6b7280]" data-testid="boutique-classification-note">
                                {t('هذا الاستبيان سجلُّ إجاباتك وليس اعتمادًا مهنيًّا: لا يغني عن تصنيف محاسب مرخّص لعقد البوتيك.')}
                            </p>
                            <p className="rounded-[8px] bg-[#f6f6f6] px-3 py-2 text-sm text-[#374151]" data-testid="boutique-accrual-class">
                                {t('التصنيف الحالي')}: {t(CLASS_WORDS[initial.accrual_class] ?? CLASS_WORDS.unclassified)}
                            </p>
                        </div>
                    )}

                    {/* باسم من يبيع — يظهر لمتجرٍ شغّل قيدَ الحصّة يومَ البيع أو مع الفاتورة وحده؛ والمُباع باسم البوتيك يبقى على الورقة */}
                    {initial?.sold_in_name !== undefined && (
                        <Field
                            label="يُباع باسم"
                            hint="لا يُقيَّد يومَ البيع ولا مع الفاتورة إلا ما يبيعه المتجرُ باسمه. ومعالجةُ ضريبة ما يبيعه البوتيكُ باسمه غيرُ مبنيّة بعد: يبقى على الورقة."
                            error={form.errors.sold_in_name}
                        >
                            <SelectBox
                                value={form.data.sold_in_name ?? 'shop'}
                                onChange={(e) => form.setData('sold_in_name', e.target.value)}
                                disabled={!canTerms}
                                className="h-10 w-full rounded-[10px] border border-[var(--ui-border,#e8e8e8)] bg-white px-3 text-sm"
                                data-testid="boutique-sold-in-name"
                            >
                                <option value="shop">{t('المتجر — وكيلٌ مستتر')}</option>
                                <option value="boutique">{t('البوتيك — بوكالة رسمية (يبقى على الورقة)')}</option>
                            </SelectBox>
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
