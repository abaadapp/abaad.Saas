import { Link } from '@inertiajs/react';
import { Check, Server, Smartphone } from 'lucide-react';
import { useTranslate } from '@/lib/i18n';

/** الطريقةُ الأخرى سطرًا واحدًا تحت الزرّ: لا سؤالَ قبل الربط (قرارُ المالك 2027-01-01) */
const OTHER = {
    api: { key: 'business', question: 'رقمك على تطبيق واتساب للأعمال في هاتفك؟', line: 'اربطه ويبقى على هاتفك', route: 'admin.integrations.whatsapp.business' },
    business: { key: 'api', question: 'تريد رقمًا جديدًا للنظام وحده؟', line: 'اربط رقم API', route: 'admin.integrations.whatsapp' },
} as const;

export default function LinkWays({ active }: { active: 'api' | 'business' }) {
    const t = useTranslate(), other = OTHER[active];

    return (
        <p className="text-[13px] leading-relaxed text-[#6b7280]" data-testid="link-ways">
            {t(other.question)}{' '}
            <Link href={route(other.route)} className="font-semibold text-[#111] underline underline-offset-2" data-testid={`link-way-${other.key}`}>{t(other.line)}</Link>
        </p>
    );
}

/** رقمُ التعايش المربوط: يعمل في موضعين، ويُقال ذلك صراحةً */
export function BothPlaces({ number, sends, free = false }: { number: string | null; sends: boolean; free?: boolean }) {
    const t = useTranslate();
    const places: [typeof Server, string, string, boolean][] = [
        [Smartphone, 'على هاتفك', 'تطبيق واتساب للأعمال كما تعوّدت، ورسائله مجانية', true],
        [Server, 'في أبعاد', sends ? 'المحادثات والأتمتة والإشعارات عبر API' : free ? 'المحادثات والردود تعمل مجانًا. الإشعارات والحملات تحتاج بطاقتك' : 'تصلك المحادثات، ويبدأ الإرسال حين تثبت جهة الرسوم', sends || free],
    ];

    return (
        <section className="rounded-[14px] border border-[var(--ui-border,#e8e8e8)] p-4" data-testid="both-places">
            <h2 className="text-[14px] font-semibold text-[#111]">{t('رقم واحد يعمل في مكانين')} {number && <span dir="ltr" className="font-normal text-[#6b7280]">{number}</span>}</h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {places.map(([Icon, title, line, on]) => (
                    <li key={title} className="flex items-start gap-3">
                        <Icon className="mt-0.5 size-5 shrink-0 text-[#111]" />
                        <span className="min-w-0"><span className="flex items-center gap-1 text-[13px] font-semibold text-[#111]">{t(title)}{on && <Check className="size-4 text-[#047857]" />}</span><span className="block text-[12px] leading-relaxed text-[#6b7280]">{t(line)}</span></span>
                    </li>
                ))}
            </ul>
        </section>
    );
}
