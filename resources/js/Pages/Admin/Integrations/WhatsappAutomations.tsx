import { whatsappAppName, whatsappSettingsRoute, WhatsappTabs } from '@/Components/ChannelTabs';
import { usePage } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import BackLink from '@/Components/BackLink';
import { SettingsPage } from '@/Components/Settings';
import { useTranslate } from '@/lib/i18n';
import { AutomationsScreen, type AutomationsView } from '@/Pages/Admin/Integrations/partials/AutomationsScreen';
import type { PageProps } from '@/types';

export { AutomationsScreen, type AutomationsView } from '@/Pages/Admin/Integrations/partials/AutomationsScreen';

export default function IntegrationsWhatsappAutomations() {
    const { view, campaigns, flows, home = 'api', lines = [] } = usePage<
        PageProps<{ view: AutomationsView; campaigns?: boolean; flows?: boolean; home?: 'api' | 'business'; lines?: { kind: 'api' | 'business_app'; number: string | null }[] }>
    >().props;
    const t = useTranslate();

    return (
        <AdminLayout title="أتمتة واتساب">
            <SettingsPage width="full">
                <AutomationsScreen
                    view={view}
                    home={home}
                    campaigns={campaigns === true ? route('admin.marketing.whatsapp.campaigns', { app: home }) : undefined}
                    tabs={(action) => (
                        <div>
                            {/* ‏‏يعود إلى تطبيق التاجر: «واتساب بزنس» لمن لا رقمَ API له، و«واتساب API» لغيره */}
                            <BackLink routeName={whatsappSettingsRoute(home)} href={route(whatsappSettingsRoute(home))} label={whatsappAppName(home)} />
                            <PageHeader title="أتمتة واتساب" subtitle={t('ردود تخرج وحدها حين يكتب زبونك كلمة تحددها')} />
                            <WhatsappTabs active="automations" campaigns={campaigns === true} automations flows={flows === true} home={home} from action={action} />
                        </div>
                    )}
                    // ‏‏ومن أيّ رقمٍ يخرج الردّ — لمن فتحها من بطاقة تطبيقٍ لم يربطه بعد
                    header={lines.length > 0 && (
                        <p className="text-[13px] text-[#374151]" data-testid="automations-from">
                            {lines.length > 1 ? t('يخرج الرد من الرقم الذي كتب إليه الزبون') : t('تخرج الردود من رقم')}
                            {lines.length === 1 && (
                                <>
                                    : {t(whatsappAppName(lines[0].kind === 'business_app' ? 'business' : 'api'))} {lines[0].number && <span dir="ltr">{lines[0].number}</span>}
                                </>
                            )}
                        </p>
                    )}
                />
            </SettingsPage>
        </AdminLayout>
    );
}
