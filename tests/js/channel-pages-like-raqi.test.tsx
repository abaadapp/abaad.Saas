import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InstagramTabs, WhatsappTabs } from '@/Components/ChannelTabs';
import type { EmbeddedConfig } from '@/Pages/Admin/Integrations/partials/EmbeddedSignup';
import FirstCampaignSteps from '@/Pages/Admin/Integrations/partials/FirstCampaignSteps';
import WhatsappLinkCard, { type WhatsappLink } from '@/Pages/Admin/Integrations/partials/WhatsappLinkCard';

/** صفحاتُ القناة بتبويباتها، و«قبل حملتك الأولى»، والربطُ بتطبيق الأعمال وحده حين يُفتح */

const CONFIG: EmbeddedConfig = {
    configured: true, app_id: '1', config_id: '2', graph_version: 'v26.0',
    feature_type: 'whatsapp_business_app_onboarding', session_info_version: '3', coexistence_open: true,
};

const LINK: WhatsappLink = {
    state: 'disconnected', label: 'غير مربوط', waba_id: null, meta_business_id: null, phone_number_id: null,
    display_phone_number: null, coexistence: false, connected_at: null, connected_by: null, last_webhook_at: null,
    expires_at: null, days_left: null, alert_days: null, error_code: null, error_message: null,
};

describe('الربط بتطبيق واتساب للأعمال وحده', () => {
    it('حين يُفتح لا تظهر بطاقة API، ويقال إن التطبيق يُفتح كل أسبوعين', () => {
        render(<WhatsappLinkCard link={LINK} config={CONFIG} mayManage />);

        expect(screen.queryByTestId('link-kind-cloud_api')).not.toBeInTheDocument();
        expect(screen.getByTestId('link-kind-coexistence').querySelector('input')).toBeChecked();
        expect(screen.getByTestId('link-keep-open')).toHaveTextContent('كل أسبوعين');
        expect(screen.getByTestId('connect-whatsapp')).toHaveTextContent('ربط واتساب مع التطبيق');
    });

    it('ورقم مربوط رقمَ API تبقى بطاقته مختارة', () => {
        render(<WhatsappLinkCard link={{ ...LINK, state: 'connected' }} config={CONFIG} mayManage />);

        expect(screen.getByTestId('link-kind-cloud_api').querySelector('input')).toBeChecked();
    });
});

describe('قبل حملتك الأولى', () => {
    it('تعدّ ما اكتمل وتعرض باب الناقص', () => {
        render(<FirstCampaignSteps steps={{ connected: true, template: false, customers: false }} />);

        expect(screen.getByText('1/3')).toBeInTheDocument();
        expect(screen.getByTestId('first-campaign-template').querySelector('a')).toHaveAttribute('href', '/admin.marketing.whatsapp.campaigns/templates');
    });

    it('ورقم مربوط بلا دفع لا يقال له «اربط»', () => {
        render(<FirstCampaignSteps steps={{ connected: false, awaiting_billing: true, template: false, customers: false }} />);

        expect(screen.getByTestId('first-campaign-connected')).toHaveTextContent('رقمك مربوط');
    });

    it('وتختفي حين تكتمل', () => {
        render(<FirstCampaignSteps steps={{ connected: true, template: true, customers: true }} />);

        expect(screen.queryByTestId('first-campaign')).not.toBeInTheDocument();
    });
});

describe('التبويبات', () => {
    it('لا تعرض ما لم يُفتح للمتجر، ولا شريطًا لتبويب وحيد', () => {
        const { unmount } = render(<WhatsappTabs active="settings" campaigns={false} automations />);
        expect(screen.getByTestId('channel-tabs')).not.toHaveTextContent('الحملات');
        expect(screen.getByText('الإعدادات').closest('a')).toHaveAttribute('aria-current', 'page');
        unmount();

        render(<InstagramTabs active="settings" automations={false} />);
        expect(screen.queryByTestId('channel-tabs')).not.toBeInTheDocument();
    });
});
