import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { router } from '@inertiajs/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WhatsappTabs, whatsappSettingsRoute } from '@/Components/ChannelTabs';
import { AutomationsScreen, type AutomationsView } from '@/Pages/Admin/Integrations/partials/AutomationsScreen';
import IntegrationsWhatsappBusiness from '@/Pages/Admin/Integrations/WhatsappBusiness';
import WhatsappLinkCard, { type WhatsappLink } from '@/Pages/Admin/Integrations/partials/WhatsappLinkCard';
import { pageProps } from './setup';
import type { EmbeddedConfig } from '@/Pages/Admin/Integrations/partials/EmbeddedSignup';

vi.mock('@/Layouts/AdminLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

/** ‏‏زرُّ «تعديل» في «واتساب بزنس» كان يفتح «واتساب API» — وكلُّ رابطٍ إلى الإعدادات يعود إلى تطبيقه. */

const CONFIG: EmbeddedConfig = {
    configured: true, app_id: '1', config_id: '2', graph_version: 'v26.0',
    feature_type: 'whatsapp_business_app_onboarding', session_info_version: '3', coexistence_open: true,
};

const LINK: WhatsappLink = {
    state: 'connected', label: 'متصل', waba_id: '1001', meta_business_id: null, phone_number_id: 'PN-1', display_phone_number: '+968 7000 0002',
    coexistence: true, connected_at: '2026-12-12 10:00', connected_by: 'المالك', last_webhook_at: null, expires_at: null, days_left: null,
    alert_days: null, error_code: null, error_message: null,
};

const VIEW = {
    available: true, may_manage: true, automations: [], welcome: { enabled: true, state: { state: 'working', reason: null } }, templates: [], products: [],
    context: {}, variables: {}, limits: { automations: 10 },
} as unknown as AutomationsView;

const href = (name: string) => screen.getByText(name).closest('a')?.getAttribute('href');

beforeEach(() => {
    vi.mocked(router.visit).mockClear();
    vi.mocked(router.post).mockClear();
});

describe('تعديلُ رسالة الترحيب', () => {
    it('من «واتساب بزنس»: يفتح صفحة بزنس لا API', async () => {
        render(<AutomationsScreen view={VIEW} home="business" />);
        await userEvent.click(screen.getByText('تعديل'));

        expect(router.visit).toHaveBeenCalledWith('/admin.integrations.whatsapp.business');
    });

    it('ومن API (أو بلا أصل): صفحة API كما كان', async () => {
        render(<AutomationsScreen view={VIEW} />);
        await userEvent.click(screen.getByText('تعديل'));

        expect(router.visit).toHaveBeenCalledWith('/admin.integrations.whatsapp');
    });
});

describe('التبويبات', () => {
    it('من بزنس تحمل أصلَها في كلّ تبويب', () => {
        const spy = vi.spyOn(globalThis as unknown as { route: (...a: unknown[]) => string }, 'route');
        render(<WhatsappTabs active="settings" campaigns automations home="business" />);

        expect(spy).toHaveBeenCalledWith('admin.marketing.whatsapp.campaigns', { app: 'business' });
        expect(spy).toHaveBeenCalledWith('admin.marketing.whatsapp.campaigns', { tab: 'templates', app: 'business' });
        expect(spy).toHaveBeenCalledWith('admin.integrations.whatsapp.automations', { app: 'business' });
        expect(href('الإعدادات')).toBe('/admin.integrations.whatsapp.business');
        spy.mockRestore();
    });

    it('ومن API لا يتغيّر رابط', () => {
        const spy = vi.spyOn(globalThis as unknown as { route: (...a: unknown[]) => string }, 'route');
        render(<WhatsappTabs active="settings" campaigns automations />);

        expect(spy.mock.calls.some((c) => JSON.stringify(c).includes('"app"'))).toBe(false);
        expect(whatsappSettingsRoute()).toBe('admin.integrations.whatsapp');
        spy.mockRestore();
    });
});

describe('صفحة «واتساب بزنس»', () => {
    const app = {
        embedded: CONFIG, link: LINK, health: null, billing: null, sends: true, available: true, may_manage: true, api_url: '/x', campaigns: false, automations: false,
    };

    it('فيها محرّرُ رسالة الترحيب', () => {
        Object.assign(pageProps, { business_app: { ...app, auto_reply: { enabled: true, ar: '', en: '', branch_id: null, cooldown_hours: 24 }, auto_reply_state: { state: 'working', reason: null }, branches: [] } });
        render(<IntegrationsWhatsappBusiness />);

        expect(screen.getByTestId('autoreply-switch')).toBeTruthy();
    });

    it('وتُرسم بلا الحقول الجديدة (خادمٌ لم يرسلها بعد)', () => {
        Object.assign(pageProps, { business_app: app });
        render(<IntegrationsWhatsappBusiness />);

        expect(screen.queryByTestId('autoreply-switch')).toBeNull();
    });
});

describe('«فحص الربط»', () => {
    it('يفحص رقمَ صفحته', async () => {
        render(<WhatsappLinkCard link={LINK} config={CONFIG} mayManage fixedKind="coexistence" disconnectKind="business_app" />);
        await userEvent.click(screen.getByTestId('test-whatsapp'));

        expect(router.post).toHaveBeenCalledWith('/admin.integrations.whatsapp.test', { kind: 'business_app' }, expect.anything());
    });
});
