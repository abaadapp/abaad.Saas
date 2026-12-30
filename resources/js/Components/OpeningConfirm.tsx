import { AlertTriangle } from 'lucide-react';
import { useTranslate } from '@/lib/i18n';

/** ردُّ الخادم على رصيدٍ افتتاحيٍّ بعد حركاتٍ في الدفتر: يُقرأ بالرقمين ويُؤكَّد — أو يُصحَّح التاريخ (`Bank::beforeOpening`) */
export default function OpeningConfirm({ message, checked, onChange }: { message?: string; checked: boolean; onChange: (v: boolean) => void }) {
    const t = useTranslate();

    if (!message) {
        return null;
    }

    return (
        <div data-testid="opening-confirm" className="space-y-2 rounded-[10px] border border-[#fde68a] bg-[#fffbeb] p-3 text-[12.5px] leading-6 text-[#92400e]">
            <p className="flex items-start gap-2">
                <AlertTriangle className="mt-1 size-4 shrink-0" />
                {message}
            </p>
            <label className="flex cursor-pointer items-center gap-2 font-medium">
                <input type="checkbox" className="size-4 accent-[#111]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
                {t('قرأت الرقمين وأريد الحفظ بهذا التاريخ')}
            </label>
        </div>
    );
}
