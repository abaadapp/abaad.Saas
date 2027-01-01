import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { router } from '@inertiajs/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WhatsappLinkCard, { type WhatsappLink } from '@/Pages/Admin/Integrations/partials/WhatsappLinkCard';
import WhatsappBilling, { type MerchantBilling } from '@/Components/WhatsappBilling';
import type { EmbeddedConfig } from '@/Pages/Admin/Integrations/partials/EmbeddedSignup';

/**
 * (WA-LAUNCH) «واتساب بزنس» و«واتساب API» تطبيقان مستقلّان: كلٌّ بنوعه وحده، فلا بطاقتا اختيارٍ بينهما،
 * ويُفصل كلٌّ بنوعه فلا يمسّ رقمَ الآخر، وفوترتُه تحمل نوعَه.
 */

const CONFIG: EmbeddedConfig = {
    configured: true, app_id: '1082481610822941', config_id: '2177821789438050', graph_version: 'v26.0',
    feature_type: 'whatsapp_business_app_onboarding', session_info_version: '3', coexistence_open: true,
};

const LINK: WhatsappLink = {
    state: 'connected', label: 'متصل', waba_id: '1001', meta_business_id: null, phone_number_id: 'PN-1', display_phone_number: '+968 7000 0002',
    coexistence: true, connected_at: '2026-12-12 10:00', connected_by: 'المالك', last_webhook_at: null, expires_at: null, days_left: null,
    alert_days: null, error_code: null, error_message: null,
};

const BILLING: MerchantBilling = {
    state: 'unverified', label: 'لم يتم التحقق', account: '1001', owner: null, text: 'لم تثبت جهة رسوم واتساب بعد', who: 'merchant',
    trial: false, may_request: true, may_retry: false, requested_at: null, proven_at: null,
};

beforeEach(() => {
    vi.mocked(router.delete).mockClear();
    vi.mocked(router.post).mockClear();
});

describe('البطاقة بنوعٍ واحد', () => {
    it('«واتساب بزنس»: لا بطاقتا اختيار، ووصفُها تعايشٌ، وزرُّ الفصل يحمل نوعَه', async () => {
        const user = userEvent.setup();
        render(<WhatsappLinkCard link={LINK} config={CONFIG} mayManage fixedKind="coexistence" disconnectKind="business_app" />);

        expect(screen.queryByText(/رقم Cloud API مستقل/)).toBeNull();

        await user.click(screen.getByTestId('disconnect-whatsapp'));
        await user.click(await screen.findByRole('button', { name: 'فصل التكامل' }));

        expect(router.delete).toHaveBeenCalledWith('/admin.integrations.whatsapp.disconnect', expect.objectContaining({ data: { kind: 'business_app' } }));
    });

    it('«واتساب بزنس» قبل الربط: الزرُّ قبل كلّ تفصيل، والرسومُ على التاجر بسطرٍ ظاهر، والخطواتُ مطويّة', () => {
        render(<WhatsappLinkCard link={{ ...LINK, state: 'disconnected' }} config={CONFIG} mayManage fixedKind="coexistence" disconnectKind="business_app" />);

        const button = screen.getByTestId('connect-whatsapp'), more = screen.getByTestId('link-more');
        expect(button.compareDocumentPosition(more) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(more).not.toHaveAttribute('open');
        expect(more).toContainElement(screen.getByTestId('link-steps'));
        expect(more).toContainElement(screen.getByTestId('business-account-notice'));
        expect(screen.getByTestId('link-short')).toHaveTextContent('على حسابك أنت، لا على أبعاد');
    });

    it('«واتساب API»: يفصل بنوع api', async () => {
        const user = userEvent.setup();
        render(<WhatsappLinkCard link={{ ...LINK, coexistence: false }} config={CONFIG} mayManage fixedKind="cloud_api" disconnectKind="api" />);

        await user.click(screen.getByTestId('disconnect-whatsapp'));
        await user.click(await screen.findByRole('button', { name: 'فصل التكامل' }));

        expect(router.delete).toHaveBeenCalledWith('/admin.integrations.whatsapp.disconnect', expect.objectContaining({ data: { kind: 'api' } }));
    });

    it('بلا نوعٍ مثبَّت (بطاقةٌ قديمة) الفصلُ كما كان — بلا kind', async () => {
        const user = userEvent.setup();
        render(<WhatsappLinkCard link={LINK} config={CONFIG} mayManage />);

        await user.click(screen.getByTestId('disconnect-whatsapp'));
        await user.click(await screen.findByRole('button', { name: 'فصل التكامل' }));

        expect(router.delete).toHaveBeenCalledWith('/admin.integrations.whatsapp.disconnect', { preserveScroll: true });
    });
});

describe('فوترةُ واتساب بزنس', () => {
    it('طلبُ التحقّق يحمل نوعَ التطبيق', async () => {
        const user = userEvent.setup();
        render(<WhatsappBilling billing={BILLING} mayManage kind="business_app" />);

        await user.click(screen.getByRole('button', { name: /اطلب التحقق/ }));

        expect(vi.mocked(router.post).mock.calls.at(-1)?.[1]).toEqual({ kind: 'business_app' });
    });
});
