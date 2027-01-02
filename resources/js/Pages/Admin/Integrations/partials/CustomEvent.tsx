import { Plus, Trash2 } from 'lucide-react';
import Field, { Select } from '@/Components/Field';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { useTranslate } from '@/lib/i18n';
import { toAsciiDigits } from '@/lib/numerals';
import { sourceOf, type Conditions, type Custom, type FlowsView, type Rule, type SourceField } from '@/Pages/Admin/Integrations/partials/flows';
import Toggles from '@/Pages/Admin/Integrations/partials/Toggles';

const TRIGGER_HINT: Record<Custom['trigger'], string> = {
    created: 'فور إضافة سجل جديد تنطبق عليه شروطك.', becomes: 'حين يصير السجل مطابقًا لشروطك ولم يكن كذلك، ومرة أخرى إن خرج منها ثم عاد.',
    changed: 'كلما تبدّلت قيمة الحقل الذي تختاره.', date: 'قبل تاريخ في السجل أو بعده بأيام تحددها.',
};
const OP: Record<string, string> = {
    is: 'يساوي', not: 'لا يساوي', has: 'يحتوي على', filled: 'له قيمة', empty: 'فارغ', in: 'واحد من', out: 'ليس واحدًا من', gte: 'أكبر من أو يساوي', lte: 'أقل من أو يساوي', eq: 'يساوي', yes: 'نعم', no: 'لا',
};
type Props = { view: FlowsView; value: Conditions; errors: Record<string, string>; onChange: (next: Conditions, reset?: boolean) => void };

/** أيُّ قسم، وما الذي يحدث فيه، وعلى أيّ شروط */
export function CustomWhen({ view, value, errors, onChange }: Props) {
    const t = useTranslate(), c = view.custom, source = sourceOf(view, value), trigger = value.trigger ?? 'created', rules = value.rules ?? [];
    const dates = source.fields.filter((f) => f.kind === 'date' || f.kind === 'datetime');
    // ‏‏قسمٌ بلا تاريخ لا يُعرض له «اقترب تاريخ»
    const triggers = (Object.entries(c.triggers) as [Custom['trigger'], string][]).filter(([k]) => k !== 'date' || dates.length > 0);
    const first = (tr: Custom['trigger'], s = source) => (tr === 'date' ? s.fields.find((f) => f.kind === 'date' || f.kind === 'datetime')?.key ?? '' : tr === 'changed' ? s.fields[0].key : '');
    const blank = (f: SourceField): Rule => ({ field: f.key, op: c.ops[f.kind][0], ...(['choice', 'branch'].includes(f.kind) ? { value: [] } : f.kind === 'bool' ? {} : { value: '' }) });
    const move = (key: string) => {
        const s = c.sources.find((x) => x.key === key)!, tr = trigger === 'date' && ! s.fields.some((f) => f.kind.startsWith('date')) ? 'created' : trigger;
        onChange({ ...value, source: key, trigger: tr, field: first(tr, s), rules: [], to: s.person ? value.to : 'numbers' }, tr !== trigger);
    };
    const put = (i: number, r: Rule) => onChange({ ...value, rules: rules.map((x, n) => (n === i ? r : x)) });

    return (
        <div className="space-y-3" data-testid="custom-when">
            <div className="grid gap-3 sm:grid-cols-2">
                <Field label="القسم" error={errors['conditions.source']}><Select aria-label={t('القسم')} value={source.key} onChange={(e) => move(e.target.value)} options={c.sources.map((s) => ({ value: s.key, label: t(s.label) }))} /></Field>
                <Field label="ما الذي يحدث؟" hint={TRIGGER_HINT[trigger]} error={errors['conditions.trigger']}>
                    <Select aria-label={t('ما الذي يحدث؟')} value={trigger} onChange={(e) => { const tr = e.target.value as Custom['trigger']; onChange({ ...value, trigger: tr, field: first(tr) }, (tr === 'date') !== (trigger === 'date')); }} options={triggers.map(([k, label]) => ({ value: k, label: t(label) }))} />
                </Field>
            </div>
            {(trigger === 'changed' || trigger === 'date') && (
                <Field label={trigger === 'date' ? 'أي تاريخ؟' : 'أي حقل؟'} error={errors['conditions.field']}>
                    <Select aria-label={t(trigger === 'date' ? 'أي تاريخ؟' : 'أي حقل؟')} value={value.field ?? ''} onChange={(e) => onChange({ ...value, field: e.target.value })} options={(trigger === 'date' ? dates : source.fields).map((f) => ({ value: f.key, label: t(f.label) }))} />
                </Field>
            )}
            <div className="space-y-2" data-testid="custom-rules">
                <p className="text-[13px] font-medium text-[#111]">{t(trigger === 'becomes' ? 'الشروط' : 'الشروط (اختياري)')}</p>
                {rules.map((r, i) => {
                    const f = source.fields.find((x) => x.key === r.field)!, needs = ! ['filled', 'empty', 'yes', 'no'].includes(r.op), list = ['choice', 'branch'].includes(f.kind);

                    return (
                        <div key={i} className="space-y-2 rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-3" data-testid={`custom-rule-${i}`}>
                            <div className="flex items-start gap-2">
                                <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                                    <Select aria-label={t('الحقل')} value={r.field} onChange={(e) => put(i, blank(source.fields.find((x) => x.key === e.target.value)!))} options={source.fields.map((x) => ({ value: x.key, label: t(x.label) }))} />
                                    <Select aria-label={t('المقارنة')} value={r.op} onChange={(e) => put(i, { ...r, op: e.target.value })} options={c.ops[f.kind].map((op) => ({ value: op, label: t(OP[op]) }))} />
                                </div>
                                <Button type="button" variant="outline" aria-label={t('احذف الشرط')} onClick={() => onChange({ ...value, rules: rules.filter((_, n) => n !== i) })}><Trash2 /></Button>
                            </div>
                            {needs && (list
                                ? <Toggles testId={`custom-values-${i}`} value={(r.value as (string | number)[]) ?? []} onChange={(v) => put(i, { ...r, value: v })}
                                    options={f.kind === 'branch' ? view.branches.map((b) => ({ value: b.id as string | number, label: b.name })) : Object.entries(f.choices ?? {}).map(([k, label]) => ({ value: k as string | number, label: t(label) }))} />
                                : <Input aria-label={t('القيمة')} value={String(r.value ?? '')} {...(f.kind === 'text' ? { maxLength: 120 } : { inputMode: 'decimal' as const, dir: 'ltr' as const })} onChange={(e) => put(i, { ...r, value: f.kind === 'text' ? e.target.value : toAsciiDigits(e.target.value) })} data-testid={`custom-value-${i}`} />)}
                        </div>
                    );
                })}
                {errors['conditions.rules'] && <p className="text-[12px] text-[#b91c1c]" data-testid="error-conditions.rules">{errors['conditions.rules']}</p>}
                {rules.length < c.limits.rules && <Button type="button" variant="outline" onClick={() => onChange({ ...value, rules: [...rules, blank(source.fields[0])] })} data-testid="custom-add-rule"><Plus />{t('أضف شرطًا')}</Button>}
                {rules.length > 1 && <p className="text-[12px] text-[#6b7280]">{t('تُرسل حين تصح الشروط كلها معًا.')}</p>}
            </div>
        </div>
    );
}

/** من تصله: صاحبُ السجلّ (عميلٌ أو مورّدٌ أو موظّف)، أو أرقامٌ يكتبها صاحبُ المتجر */
export function CustomWho({ view, value, errors, onChange }: Props) {
    const t = useTranslate(), source = sourceOf(view, value), numbers = value.numbers?.length ? value.numbers : [''], max = view.custom.limits.numbers;

    return (
        <div className="space-y-3" data-testid="custom-who">
            <Field label="من تصله الرسالة؟">
                <Select aria-label={t('من تصله الرسالة؟')} value={value.to ?? 'numbers'} onChange={(e) => onChange({ ...value, to: e.target.value as Custom['to'] })}
                    options={[...(source.person ? [{ value: 'person', label: t(':who في السجل نفسه', { who: t(source.person) }) }] : []), { value: 'numbers', label: t('أرقام أكتبها: أنا أو فريقي') }]} />
            </Field>
            {value.to === 'numbers' && (
                <Field label="الأرقام مع رمز الدولة" error={errors['conditions.numbers']}>
                    <div className="space-y-2">
                        {numbers.map((n, i) => (
                            <div key={i} className="flex gap-2">
                                <Input type="tel" dir="ltr" placeholder="+968 9123 4567" aria-label={t('رقم :n', { n: i + 1 })} value={n} onChange={(e) => onChange({ ...value, numbers: numbers.map((x, k) => (k === i ? toAsciiDigits(e.target.value) : x)) })} data-testid={`custom-number-${i}`} />
                                {numbers.length > 1 && <Button type="button" variant="outline" aria-label={t('احذف الرقم')} onClick={() => onChange({ ...value, numbers: numbers.filter((_, k) => k !== i) })}><Trash2 /></Button>}
                            </div>
                        ))}
                        {numbers.length < max && <Button type="button" variant="outline" onClick={() => onChange({ ...value, numbers: [...numbers, ''] })} data-testid="custom-add-number"><Plus />{t('أضف رقمًا')}</Button>}
                        <p className="text-[12px] leading-relaxed text-[#6b7280]">{t('اكتب أرقام من يعلمون أنها ستصلهم. ولكل رقم رسالة تحسبها Meta على حسابك.')}</p>
                    </div>
                </Field>
            )}
        </div>
    );
}
