import { Check } from 'lucide-react';
import type { BillingState } from '@/Components/WhatsappBilling';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/**
 * أين وصل التاجر: رُبط رقمُه، ثمّ بطاقتُه، ثمّ يعمل. يظهر فورَ عودته من نافذة الربط فيُكمل وهو ما زال داخلًا في Meta.
 *
 * ولا خانةَ بطاقةٍ في نافذة الربط نفسها: Meta تضيفها في صفحةٍ لها بعدها. ولا يُقال «يعمل» قبل أن يُفتح القفل.
 */
export default function LinkProgress({ state, self = false, free = false }: { state: BillingState; self?: boolean; free?: boolean }) {
    const t = useTranslate(), at = state === 'pending' && ! self ? 2 : 1;
    const steps = ['رُبط رقمك', 'أضف بطاقتك في Meta', self ? 'تعمل الأتمتة' : 'نراجع الدفع وتعمل الأتمتة'];

    return (
        <section data-testid="link-progress">
            <h2 className="text-[16px] font-bold text-[#111]">{t(free && at === 1 ? 'ردودك تعمل — أضف بطاقتك لتعمل الإشعارات والأتمتة كلها' : at === 1 ? 'بقيت بطاقتك ليعمل رقمك' : 'نراجع دفعك ثم يعمل رقمك')}</h2>
            <ol className="mt-3 grid gap-2 sm:grid-cols-3">
                {steps.map((s, i) => (
                    <li key={s} aria-current={i === at ? 'step' : undefined} className={cn('flex items-center gap-2 rounded-[12px] border px-3 py-2.5 text-[13px]', i === at ? 'border-[#111] font-semibold text-[#111]' : 'border-[var(--ui-border,#e8e8e8)] text-[#6b7280]')}>
                        <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] tabular-nums', i < at ? 'bg-[#ecfdf5] text-[#047857]' : i === at ? 'bg-[#111] text-white' : 'bg-[#f4f4f5]')}>{i < at ? <Check className="size-4" /> : i + 1}</span>
                        {t(s)}
                    </li>
                ))}
            </ol>
        </section>
    );
}
