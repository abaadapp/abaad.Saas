import { Link } from '@inertiajs/react';
import { Check, Server, Smartphone } from 'lucide-react';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const WAYS = [
    { key: 'api', icon: Server, title: 'رقم مخصص للنظام (Cloud API)', line: 'رقم جديد يعمل من أبعاد وحده، ولا يُفتح على تطبيق في هاتفك.', route: 'admin.integrations.whatsapp' },
    { key: 'business', icon: Smartphone, title: 'رقمك الحالي على هاتفك وفي أبعاد معًا', line: 'رقم تطبيق واتساب للأعمال نفسه. لا رقم إضافيًا، ولا ربط مرتين.', route: 'admin.integrations.whatsapp.business' },
] as const;

/** طريقتا الربط قبل أن يربط التاجر — يختار، ولكلٍّ صفحتُها. والأتمتةُ والمحادثاتُ والحملاتُ واحدةٌ فيهما */
export default function LinkWays({ active }: { active: 'api' | 'business' }) {
    const t = useTranslate();

    return (
        <section className="space-y-2" data-testid="link-ways">
            <h2 className="text-[14px] font-semibold text-[#111]">{t('كيف تريد أن تربط واتساب؟')}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
                {WAYS.map(({ key, icon: Icon, title, line, route: name }) => (
                    <Link key={key} href={route(name)} aria-current={key === active ? 'true' : undefined} data-testid={`link-way-${key}`}
                        className={cn('flex items-start gap-3 rounded-[14px] border bg-white p-4', key === active ? 'border-[#111] shadow-[0_0_0_1px_#111]' : 'border-[var(--ui-border,#e8e8e8)] hover:border-[#111]')}>
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#f4f4f5] text-[#111]"><Icon className="size-5" /></span>
                        <span className="min-w-0"><span className="block text-[14px] font-semibold text-[#111]">{t(title)}</span><span className="mt-0.5 block text-[12px] leading-relaxed text-[#6b7280]">{t(line)}</span></span>
                    </Link>
                ))}
            </div>
            <p className="text-[12px] leading-relaxed text-[#6b7280]">{t('الأتمتة والمحادثات والحملات واحدة في الطريقتين، ورسوم Meta في كلتيهما على حسابك أنت.')}</p>
        </section>
    );
}

/** رقمُ التعايش المربوط: يعمل في موضعين، ويُقال ذلك صراحةً */
export function BothPlaces({ number, sends }: { number: string | null; sends: boolean }) {
    const t = useTranslate();
    const places: [typeof Server, string, string, boolean][] = [
        [Smartphone, 'على هاتفك', 'تطبيق واتساب للأعمال كما تعوّدت، ورسائله مجانية', true],
        [Server, 'في أبعاد', sends ? 'المحادثات والأتمتة والإشعارات عبر API' : 'تصلك المحادثات، ويبدأ الإرسال حين تثبت جهة الرسوم', sends],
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
