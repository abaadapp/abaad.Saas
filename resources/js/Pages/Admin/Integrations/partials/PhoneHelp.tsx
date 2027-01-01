import { Laptop } from 'lucide-react';
import CopyButton from '@/Components/CopyButton';
import { useTranslate } from '@/lib/i18n';

/** لم يكتمل الربطُ من الهاتف: لم يُحفظ شيء، والطريقُ الآخر الكمبيوتر — والهاتفُ يبقى في اليد ليؤكّد الرمز */
export default function PhoneHelp({ address }: { address: string }) {
    const t = useTranslate();

    return (
        <div className="mt-4 rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-4 text-[13px] leading-relaxed" data-testid="phone-help">
            <p className="flex items-center gap-2 font-semibold text-[#111]"><Laptop className="size-4" />{t('لم يكتمل الربط من الهاتف؟ أكمله من الكمبيوتر')}</p>
            <ol className="mt-2 list-inside list-decimal space-y-1 text-[#374151]">
                <li>{t('افتح أبعاد على الكمبيوتر وادخل بحسابك نفسه.')}</li>
                <li>{t('افتح هذه الصفحة واضغط زر الربط.')}</li>
                <li>{t('أبقِ هاتفك بجانبك لتؤكّد الرمز من واتساب.')}</li>
            </ol>
            <p className="mt-2 flex flex-wrap items-center gap-2"><bdi dir="ltr" className="break-all text-[12px] text-[#374151]">{address}</bdi><CopyButton text={address} name="انسخ الرابط" size="icon-sm" /></p>
        </div>
    );
}
