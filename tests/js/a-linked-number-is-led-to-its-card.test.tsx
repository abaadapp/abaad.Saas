import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';
import type { MerchantBilling } from '@/Components/WhatsappBilling';
import IntegrationsWhatsappBusiness from '@/Pages/Admin/Integrations/WhatsappBusiness';

vi.mock('@/Layouts/AdminLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

const BILLING: MerchantBilling = { state: 'unverified', label: 'لم يتم التحقق', account: '1001', owner: null, text: 'لم تثبت', who: 'merchant', trial: false, may_request: true, may_retry: false, requested_at: null, proven_at: null };
const show = (billing: Partial<MerchantBilling>, sends = false) => {
    Object.assign(pageProps, { business_app: {
        embedded: { configured: true, app_id: '1', config_id: '2', graph_version: 'v26.0', feature_type: 'x', session_info_version: '3', coexistence_open: true },
        link: { state: sends ? 'connected' : 'billing_unproven', label: 'x', waba_id: '1001', meta_business_id: null, phone_number_id: 'P', display_phone_number: '+968 7000 0002', coexistence: true, connected_at: null, connected_by: null, last_webhook_at: null, expires_at: null, days_left: null, alert_days: null, error_code: null, error_message: null },
        health: null, billing: { ...BILLING, ...billing }, sends, available: true, may_manage: true, api_url: '/x', campaigns: false, automations: false,
    } });

    return render(<IntegrationsWhatsappBusiness />);
};
const before = (a: HTMLElement, b: HTMLElement) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('بعد نافذة الربط: البطاقةُ أوّلُ ما يُرى', () => {
    it('رُبط ولم تثبت رسومُه: الخطوةُ وزرُّها فوق كلّ شيء', () => {
        show({});
        expect(screen.getByTestId('link-progress').querySelector('[aria-current="step"]')).toHaveTextContent('أضف بطاقتك في Meta');
        expect(before(screen.getByTestId('wa-billing-pay'), screen.getByTestId('both-places'))).toBe(true);
        expect(screen.getAllByTestId('wa-billing')).toHaveLength(1);
    });
    it('وبعد الطلب تصير الخطوةُ المراجعة، ولا يُقال إنّه يعمل', () => {
        show({ state: 'pending', may_request: false });
        expect(screen.getByTestId('link-progress').querySelector('[aria-current="step"]')).toHaveTextContent('نراجع الدفع');
    });
    it('ومن يرسل رقمُه لا تُعرض له الخطوات، وبطاقةُ رسومه في مكانها', () => {
        show({ state: 'proven', may_request: false }, true);
        expect(screen.queryByTestId('link-progress')).toBeNull();
        expect(before(screen.getByTestId('both-places'), screen.getByTestId('wa-billing'))).toBe(true);
    });
});
