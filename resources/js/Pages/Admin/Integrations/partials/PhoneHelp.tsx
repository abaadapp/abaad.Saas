import { Laptop } from 'lucide-react';
import CopyButton from '@/Components/CopyButton';
import { Button } from '@/Components/ui/button';
import { useTranslate } from '@/lib/i18n';
import { isInstalledApp } from '@/lib/installed-app';
import { inSafari, onApple } from '@/lib/phone';

/** لم يكتمل الربطُ من الهاتف: لم يُحفظ شيء، والطريقُ الآخر الكمبيوتر — والهاتفُ يبقى في اليد ليؤكّد الرمز */
export default function PhoneHelp({ address }: { address: string }) {
    const t = useTranslate();
    const icon = isInstalledApp() && onApple();

    return (
        <div className="mt-4 rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-4 text-[13px] leading-relaxed" data-testid="phone-help">
            <p className="mb-3 border-b border-[var(--ui-border,#e8e8e8)] pb-3 text-[#374151]">{t('أكملت الخطوات عند Meta ولم تعد إلى هنا؟ اضغط زر الربط مرة ثانية واختر الرقم نفسه، ثم اضغط Finish في آخر صفحة.')}</p>
            {icon && (
                <div className="mb-3 border-b border-[var(--ui-border,#e8e8e8)] pb-3" data-testid="phone-safari">
                    <p className="text-[#374151]">{t('أنت تفتح أبعاد من أيقونته على الشاشة. جرّب الربط من Safari: ادخل بحسابك هناك، ثم اضغط زر الربط. وإن لم يفتح الزر، فانسخ الرابط أدناه والصقه في Safari.')}</p>
                    <Button asChild variant="outline" className="mt-2"><a href={inSafari(address)}>{t('افتح في Safari')}</a></Button>
                </div>
            )}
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
