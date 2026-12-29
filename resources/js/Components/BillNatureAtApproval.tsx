import Field, { Select } from '@/Components/Field';
import { natureLabel } from '@/lib/supplier-bills';

export interface ApprovalNature {
    purchase_nature: string;
    expense_type: string;
}

/** ما يُرسَل من التصنيف — ونوعُ المصروف للتشغيليّ وحده */
export const natureFields = (v: ApprovalNature) => ({
    purchase_nature: v.purchase_nature,
    ...(v.purchase_nature === 'operating' ? { expense_type: v.expense_type } : {}),
});

/**
 * تصنيفُ سندٍ كُتب معلَّقًا قبل أن يختار المتجرُ طريقتَه — يُسأل عند اعتماده.
 *
 * والمخزونيُّ لا يُعرض: بضاعةٌ تدخل الرفَّ تُسجَّل بسند مشترياتٍ مخزونيّةٍ ببنوده، لا بسطرٍ واحد.
 */
export default function BillNatureAtApproval({ value, onChange, expenseTypes, errors }: {
    value: ApprovalNature;
    onChange: (v: ApprovalNature) => void;
    expenseTypes: string[];
    errors: Record<string, string | undefined>;
}) {
    return (
        <>
            <Field label="طبيعة الشراء" htmlFor="ap-nature" required error={errors.purchase_nature}>
                <Select
                    id="ap-nature"
                    placeholder="اختر طبيعة الشراء"
                    value={value.purchase_nature}
                    onChange={(e) => onChange({ ...value, purchase_nature: e.target.value })}
                    options={['direct_nonstock', 'operating'].map((n) => ({ value: n, label: natureLabel(n)! }))}
                />
            </Field>
            {value.purchase_nature === 'operating' && (
                <Field label="نوع المصروف" htmlFor="ap-expense" required error={errors.expense_type}>
                    <Select
                        id="ap-expense"
                        placeholder="اختر نوع المصروف"
                        value={value.expense_type}
                        onChange={(e) => onChange({ ...value, expense_type: e.target.value })}
                        options={expenseTypes.map((x) => ({ value: x, label: x }))}
                    />
                </Field>
            )}
        </>
    );
}
