import { AlertTriangle } from 'lucide-react';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/**
 * ‏‏ما تقوله Meta حين يُكتب رقمٌ ليس في واتساب للأعمال (Embedded Signup Flow Errors).
 * ولا يصل الرمزُ إلّا إن أبلغ التاجرُ عن الخطأ من نافذتها؛ وإن أغلقها وصل إلغاءٌ بلا سبب.
 */
const NOT_BUSINESS = ['2655095', '2655048'];

/** قبل الربط: الشرط. وبعد إلغاءٍ بلا سبب: احتمال. وبعد رمزٍ من Meta: يقين */
export type BusinessProblem = 'before' | 'maybe' | 'sure';

export const problemOf = (code?: string | null): BusinessProblem | null => (code && NOT_BUSINESS.includes(code) ? 'sure' : null);

const COPY = {
    instagram: {
        title: { before: 'يلزم حساب إنستقرام احترافي', maybe: 'قد يكون حسابك شخصيًا', sure: 'حسابك شخصي، وليس احترافيًا' },
        line: 'الحساب الشخصي لا يُربط. حوّله مجانًا من تطبيق إنستقرام: الإعدادات ← نوع الحساب والأدوات ← التبديل إلى حساب احترافي، ثم ارجع واربطه.',
    },
    whatsapp: {
        title: { before: 'يلزم رقم على تطبيق واتساب للأعمال', maybe: 'قد يكون رقمك على واتساب العادي', sure: 'رقمك غير مسجّل في واتساب للأعمال' },
        line: 'الرقم الذي على واتساب العادي لا يُربط. نزّل تطبيق واتساب للأعمال على هاتفك وسجّل فيه الرقم نفسه — ويعرض عليك نقل محادثاتك — ثم ارجع واربطه.',
    },
};

/**
 * ‏‏الحسابُ الشخصيّ لا يُربط — يُقال قبل أن يفتح التاجرُ نافذة Meta، ويُعاد حين لا يكتمل الربط.
 *
 * Meta هي التي تعرف نوعَ الحساب، ولا يُعرف عندنا قبل أن يدخل نافذتها: فلا يُمنع الزرّ، ويُقال الشرطُ وطريقتُه.
 */
export default function BusinessAccountNotice({ channel, problem = 'before', className }: { channel: keyof typeof COPY; problem?: BusinessProblem; className?: string }) {
    const t = useTranslate();
    const failed = problem !== 'before';

    return (
        <div
            role={failed ? 'alert' : 'note'}
            data-testid="business-account-notice"
            data-problem={problem}
            className={cn('flex items-start gap-2.5 rounded-[12px] px-3.5 py-3 text-[13px] leading-relaxed', failed ? 'bg-[#fef2f2] text-[#b91c1c]' : 'bg-[#fffbeb] text-[#92400e]', className)}
        >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0">
                <p className="font-bold">{t(COPY[channel].title[problem])}</p>
                <p className="mt-0.5 text-[12px]">{t(COPY[channel].line)}</p>
            </div>
        </div>
    );
}
