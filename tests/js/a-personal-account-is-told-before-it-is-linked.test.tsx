import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InstagramScreen } from '@/Pages/Admin/Integrations/Instagram';
import { readSignupEvent, resetSdkForTests, type EmbeddedConfig } from '@/Pages/Admin/Integrations/partials/EmbeddedSignup';
import WhatsappLinkCard, { type WhatsappLink } from '@/Pages/Admin/Integrations/partials/WhatsappLinkCard';

/**
 * ‏‏الحسابُ الشخصيّ لا يُربط — يُقال للتاجر قبل أن يفتح نافذة Meta، ويُعاد حين لا يكتمل الربط، ومعه كيف يحوّله.
 */

const CONFIG: EmbeddedConfig = {
    configured: true, app_id: '1', config_id: '2', graph_version: 'v26.0', feature_type: 'whatsapp_business_app_onboarding',
    session_info_version: '3', coexistence_open: true,
};

const LINK: WhatsappLink = {
    state: 'disconnected', label: 'غير مربوط', waba_id: null, meta_business_id: null, phone_number_id: null, display_phone_number: null,
    coexistence: false, connected_at: null, connected_by: null, last_webhook_at: null, expires_at: null, days_left: null, alert_days: null,
    error_code: null, error_message: null,
};

const notice = () => screen.queryByTestId('business-account-notice');
const card = (over: Partial<Parameters<typeof WhatsappLinkCard>[0]> = {}) => render(<WhatsappLinkCard link={LINK} config={CONFIG} mayManage fixedKind="coexistence" {...over} />);
/** نافذةُ الربط على الطريقة الأولى: تطبيقُ الهاتف */
const app = () => { card(); fireEvent.click(screen.getByTestId('open-link')); fireEvent.click(screen.getByTestId('link-method-app')); };
const meta = (event: string, data: Record<string, unknown> = {}, origin = 'https://www.facebook.com') =>
    act(() => void window.dispatchEvent(new MessageEvent('message', { origin, data: JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event, data }) })));

beforeEach(resetSdkForTests);
afterEach(() => document.querySelectorAll('script[src*="facebook"]').forEach((s) => s.remove()));

describe('واتساب بزنس', () => {
    it('قبل الربط يقول إنّ واتساب العادي لا يُربط وكيف يُنقل الرقم — والزرُّ يبقى يعمل', () => {
        app();

        expect(screen.getByTestId('link-chosen')).toHaveTextContent('الرقم الذي على واتساب العادي لا يُربط. سجّله في تطبيق واتساب للأعمال أولًا.');
        expect(screen.getByTestId('connect-whatsapp')).toBeEnabled();
    });

    it('Meta قالت إنّ الرقم ليس في واتساب للأعمال: يُقال يقينًا', () => {
        app();
        meta('ERROR', { error_message: 'x', error_code: '2655095' });

        expect(notice()).toHaveAttribute('data-problem', 'sure');
        expect(notice()).toHaveTextContent('رقمك غير مسجّل في واتساب للأعمال');
    });

    it('أُغلقت النافذة بلا سبب: يُقال احتمالًا لا يقينًا', () => {
        app();
        meta('CANCEL', { current_step: 'PHONE_NUMBER_SETUP' });

        expect(notice()).toHaveAttribute('data-problem', 'maybe');
    });

    it('خطأٌ آخر من Meta، ورسالةٌ من غيرها: لا يُتّهم الرقم', () => {
        app();
        meta('ERROR', { error_message: 'x', error_code: '2655094' });
        meta('ERROR', { error_code: '2655095' }, 'https://evil-facebook.com');

        expect(notice()).toBeNull();
    });

    it('ولا يظهر لرقم API المستقلّ، ولا لمن رُبط، ولا لمن لا يملك الربط', () => {
        const seen = [
            () => card({ fixedKind: 'cloud_api' }),
            () => card({ link: { ...LINK, state: 'connected', coexistence: true } }),
            () => card({ mayManage: false }),
        ].map((show) => {
            const { unmount } = show();
            const there = notice() !== null;
            unmount();

            return there;
        });

        expect(seen).toEqual([false, false, false]);
    });

    it('رمزُ الخطأ يُقرأ من حمولة Meta', () => {
        expect(readSignupEvent({ type: 'WA_EMBEDDED_SIGNUP', event: 'ERROR', data: { error_message: 'm', error_code: 2655048 } })).toEqual({ type: 'ERROR', message: 'm', code: '2655048' });
    });
});

describe('إنستقرام', () => {
    it('قبل الربط يقول إنّ الحساب الشخصيّ لا يُربط وكيف يُحوَّل', () => {
        render(<InstagramScreen view={{ link: null, may_manage: true, scopes: [] }} />);
        fireEvent.click(screen.getByTestId('ig-open-link'));

        expect(notice()).toHaveTextContent('يلزم حساب إنستقرام احترافي');
        expect(notice()).toHaveTextContent('التبديل إلى حساب احترافي');
    });

    it('ولا يظهر لمن لا يملك الربط', () => {
        render(<InstagramScreen view={{ link: null, may_manage: false, scopes: [] }} />);

        expect(notice()).toBeNull();
    });
});
