import { Link } from '@inertiajs/react';
import { Bot, FileText, Megaphone, SlidersHorizontal, Zap, type LucideIcon } from 'lucide-react';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/**
 * تبويباتُ القناة — صفحاتُ واتساب (وإنستقرام) شاشةٌ واحدة في عين التاجر.
 *
 * وهي روابطُ لا حالة: كلُّ تبويبٍ صفحةٌ قائمة بصلاحيّتها. وما لم يُفتح للمتجر لا يظهر، وتبويبٌ وحيدٌ
 * لا يُرسم له شريط.
 */
interface Tab {
    key: string;
    label: string;
    routeName: string;
    params?: Record<string, string>;
    icon: LucideIcon;
    show: boolean;
}

function Tabs({ tabs, active }: { tabs: Tab[]; active: string }) {
    const t = useTranslate();
    const visible = tabs.filter((tab) => tab.show);

    if (visible.length < 2) {
        return null;
    }

    return (
        <nav className="no-scrollbar flex gap-1 overflow-x-auto border-b border-[var(--ui-border,#e8e8e8)]" data-testid="channel-tabs">
            {visible.map(({ key, label, routeName, params, icon: Icon }) => (
                <Link
                    key={key}
                    href={params ? route(routeName, params) : route(routeName)}
                    aria-current={key === active ? 'page' : undefined}
                    className={cn(
                        '-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-[13px] font-semibold',
                        key === active ? 'border-[#111] text-[#111]' : 'border-transparent text-[#6b7280] hover:text-[#111]',
                    )}
                >
                    <Icon className="size-4" />
                    {t(label)}
                </Link>
            ))}
        </nav>
    );
}

/** ‏‏أفُتحت الصفحةُ المشتركة من «التطبيقات التكاملية»؟ — علامتُها في العنوان (`?app=`)، وبلاها جاء من التسويق */
export const openedFromApp = (url?: string): boolean => /[?&]app=(api|business)(&|#|$)/.test(url ?? '');

/** ‏‏اسمُ التطبيق كما في بطاقته */
export const whatsappAppName = (home?: 'api' | 'business') => (home === 'business' ? 'واتساب بزنس' : 'واتساب API');

/** ‏‏صفحةُ إعدادات التطبيق الذي جاء منه التاجر — موضعٌ واحدٌ تقرؤه كلُّ الروابط */
export const whatsappSettingsRoute = (home?: 'api' | 'business') =>
    home === 'business' ? 'admin.integrations.whatsapp.business' : 'admin.integrations.whatsapp';

/**
 * تبويباتُ واتساب — مشتركةٌ بين «واتساب API» و«واتساب بزنس». و`home` تقول أيَّهما بيتُ التاجر: تبويبُ «الإعدادات»
 * يعود إليه (`WhatsAppBusinessApp::home`)، وبغيابه «واتساب API» كما كان.
 */
export function WhatsappTabs({
    active,
    campaigns,
    automations,
    home = 'api',
    from = home === 'business',
}: {
    active: 'campaigns' | 'templates' | 'automations' | 'settings';
    campaigns: boolean;
    automations: boolean;
    home?: 'api' | 'business';
    /** ‏‏أفُتحت من «التطبيقات التكاملية»؟ — فتبقى الروابطُ تحملها، والرجوعُ والقائمةُ الجانبيّة عندها لا في التسويق */
    from?: boolean;
}) {
    // ‏‏والصفحاتُ المشتركة تحمل من أيّ تطبيقٍ فُتحت — فصاحبُ الرقمين يعود إلى «واتساب بزنس» لا إلى API
    const mark: Record<string, string> = from ? { app: home } : {};
    const params = from ? mark : undefined;

    return (
        <Tabs
            active={active}
            tabs={[
                { key: 'campaigns', label: 'الحملات', routeName: 'admin.marketing.whatsapp.campaigns', params, icon: Megaphone, show: campaigns },
                { key: 'templates', label: 'القوالب', routeName: 'admin.marketing.whatsapp.campaigns', params: { tab: 'templates', ...mark }, icon: FileText, show: campaigns },
                { key: 'automations', label: 'الردود التلقائية', routeName: 'admin.integrations.whatsapp.automations', params, icon: Bot, show: automations },
                { key: 'settings', label: 'الإعدادات', routeName: whatsappSettingsRoute(home), icon: SlidersHorizontal, show: true },
            ]}
        />
    );
}

export function InstagramTabs({ active, automations }: { active: 'automations' | 'settings'; automations: boolean }) {
    return (
        <Tabs
            active={active}
            tabs={[
                { key: 'automations', label: 'الأتمتة', routeName: 'admin.integrations.instagram.automations', icon: Zap, show: automations },
                { key: 'settings', label: 'الإعدادات', routeName: 'admin.integrations.instagram', icon: SlidersHorizontal, show: true },
            ]}
        />
    );
}
