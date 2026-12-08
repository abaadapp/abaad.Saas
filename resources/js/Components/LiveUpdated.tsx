import { RefreshCw } from 'lucide-react';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/**
 * «آخر تحديث» — سطرٌ واحدٌ بشكلٍ واحد تحت بطاقات كلّ صفحةٍ حيّة (`useLiveRefresh`).
 *
 * رقمٌ يتحرّك بلا أن يُعرف عمرُه يُقرأ على أنّه لحظيّ. والوقتُ وقتُ الخادم بتوقيت
 * المتجر، لا ساعةُ المتصفّح.
 */
export default function LiveUpdated({ at, refreshing = false, className }: { at: string | null; refreshing?: boolean; className?: string }) {
    const t = useTranslate();
    if (!at) return null;

    return (
        <p className={cn('mt-2 flex items-center gap-1.5 text-[12px] text-[#9ca3af]', className)} aria-live="polite" data-testid="live-updated">
            <RefreshCw className={cn('size-3', refreshing && 'animate-spin')} aria-hidden="true" />
            {t('آخر تحديث')}: <span dir="ltr">{at}</span>
        </p>
    );
}
