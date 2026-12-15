import { WhatsappTabs } from '@/Components/ChannelTabs';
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
    const { view, campaigns, home = 'api' } = usePage<PageProps<{ view: AutomationsView; campaigns?: boolean; home?: 'api' | 'business' }>>().props;
    const t = useTranslate();

    return (
        <AdminLayout title="أتمتة واتساب">
            {/* ‏‏يعود إلى تطبيق التاجر: «واتساب بزنس» لمن لا رقمَ API له، و«واتساب API» لغيره */}
            <BackLink
                routeName={home === 'business' ? 'admin.integrations.whatsapp.business' : 'admin.integrations.whatsapp'}
                href={route(home === 'business' ? 'admin.integrations.whatsapp.business' : 'admin.integrations.whatsapp')}
                label={home === 'business' ? 'واتساب بزنس' : 'واتساب API'}
            />
            <PageHeader title="أتمتة واتساب" subtitle={t('ردود تخرج وحدها حين يكتب زبونك كلمة تحددها')} />
            <SettingsPage width="wide">
                <WhatsappTabs active="automations" campaigns={campaigns === true} automations home={home} />
                <AutomationsScreen view={view} />
            </SettingsPage>
        </AdminLayout>
    );
}
