import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { router } from '@inertiajs/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EmbeddedSignup, { resetSdkForTests, RETURN_MS, type EmbeddedConfig } from '@/Pages/Admin/Integrations/partials/EmbeddedSignup';
import WhatsappLinkCard, { type WhatsappLink } from '@/Pages/Admin/Integrations/partials/WhatsappLinkCard';
import WhatsAppMerchantLinkSwitch, { type WhatsAppLinkState } from '@/Pages/Platform/Settings/partials/WhatsAppMerchantLinkSwitch';
import { onPhone } from '@/lib/phone';
import { pageProps } from './setup';

/** من الهاتف يُفتح الدخولُ في التبويب نفسه، والكمبيوترُ على نافذته كما كان، ولا يبقى زرٌّ معلَّقًا */
const AGENTS = {
    'Safari على iPhone': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    'Chrome على iPhone': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1',
    'Chrome على Android': 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36',
};
const COMPUTER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';
const CONFIG: EmbeddedConfig = { configured: true, app_id: '1', config_id: '2', graph_version: 'v26.0', feature_type: 'whatsapp_business_app_onboarding', session_info_version: '3', coexistence_open: true, phone_open: true };
const LINK: WhatsappLink = {
    state: 'disconnected', label: 'غير مربوط', waba_id: null, meta_business_id: null, phone_number_id: null, display_phone_number: null, coexistence: false, connected_at: null, connected_by: null,
    last_webhook_at: null, expires_at: null, days_left: null, alert_days: null, error_code: null, error_message: null,
};
const login = vi.fn();
const agent = (ua: string) => vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua);
const card = (over: Partial<EmbeddedConfig> = {}) => render(<WhatsappLinkCard link={LINK} config={{ ...CONFIG, ...over }} mayManage fixedKind="coexistence" />);
const button = () => screen.getByTestId('connect-whatsapp');
const comeBack = () => act(() => { document.dispatchEvent(new Event('visibilitychange')); vi.advanceTimersByTime(RETURN_MS); });

beforeEach(() => {
    resetSdkForTests(); login.mockReset(); vi.mocked(router.post).mockClear();
    (window as { FB?: unknown }).FB = { init: vi.fn(), login };
    Object.defineProperty(window, 'fbAsyncInit', { configurable: true, set: (fn: () => void) => fn(), get: () => undefined });
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); delete (pageProps as Record<string, unknown>).errors; });

describe('من الهاتف', () => {
    it.each(Object.entries(AGENTS))('%s: إلى صفحة Meta عبر الخادم، بنوع الرقم، بلا نافذة', (_, ua) => {
        agent(ua);
        card();
        fireEvent.click(button());
        expect(login).not.toHaveBeenCalled();
        const [url, body] = vi.mocked(router.post).mock.calls[0];
        expect(url).toContain('whatsapp.embedded.start');
        expect(body).toEqual({ type: 'coexistence' });
    });

    it('ذهب وعاد بلا نتيجة: الزرُّ يُفكّ ويُدلّ على الكمبيوتر، ولا يُقال قبل أن يعود', () => {
        vi.useFakeTimers();
        agent(AGENTS['Safari على iPhone']);
        card();
        fireEvent.click(button());
        expect(button()).toBeDisabled();
        expect(screen.queryByTestId('phone-help')).toBeNull();
        comeBack();
        expect(button()).toBeEnabled();
        expect(screen.getByTestId('phone-help')).toHaveTextContent('أكمله من الكمبيوتر');
        fireEvent.click(button());
        expect(vi.mocked(router.post)).toHaveBeenCalledTimes(2);
        expect(screen.queryByTestId('phone-help')).toBeNull();
    });

    it('رجع بزرّ المتصفّح إلى الصفحة المحفوظة: لا زرَّ يدور', () => {
        agent(AGENTS['Safari على iPhone']);
        card();
        fireEvent.click(button());
        act(() => { window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true })); });
        expect(button()).toBeEnabled();
    });

    it.each(['onError', 'onHttpException', 'onNetworkError', 'onSuccess'])('لم يصل إلى Meta (%s): الزرُّ يعود', (how) => {
        agent(AGENTS['Chrome على Android']);
        card();
        fireEvent.click(button());
        act(() => (vi.mocked(router.post).mock.calls[0][2] as unknown as Record<string, () => void>)[how]());
        expect(button()).toBeEnabled();
    });

    it('قبل أن يفتحه المالك: نافذةُ الأداة كما كانت، ولا تعلّق الزرّ، والرمزُ المتأخّر يُسلَّم', async () => {
        agent(AGENTS['Safari على iPhone']);
        const onCode = vi.fn(), onError = vi.fn();
        render(<EmbeddedSignup config={{ ...CONFIG, phone_open: false }} kind="coexistence" preload onCode={onCode} onError={onError} onPhoneStart={vi.fn()}>{({ open, busy }) => <button type="button" disabled={busy} onClick={open}>x</button>}</EmbeddedSignup>);
        await waitFor(() => expect(window.FB).toBeDefined());
        vi.useFakeTimers();
        fireEvent.click(screen.getByRole('button'));
        expect(login).toHaveBeenCalledTimes(1);
        comeBack();
        expect(screen.getByRole('button')).toBeEnabled();
        expect(onError).toHaveBeenCalledExactlyOnceWith('returned');
        act(() => login.mock.calls[0][0]({ authResponse: { code: 'C' } }));
        expect(onCode).toHaveBeenCalledExactlyOnceWith('C', {});
    });
});

describe('على الكمبيوتر', () => {
    it('النافذةُ كما كانت ولو فُتح الهاتف، والانتقالُ بين التبويبات لا يقطع الانتظار', () => {
        vi.useFakeTimers();
        agent(COMPUTER);
        expect(onPhone()).toBe(false);
        card();
        fireEvent.click(button());
        expect(login).toHaveBeenCalledTimes(1);
        expect(router.post).not.toHaveBeenCalled();
        vi.spyOn(document, 'hasFocus').mockReturnValue(false);
        comeBack();
        expect(button()).toBeDisabled();
    });
});

it('ما ردّه الخادمُ عن الربط يظهر بسببه، ولمن يجدّد تفويضَ رقمه أيضًا', () => {
    (pageProps as Record<string, unknown>).errors = { code: 'هذا الرقم ليس على تطبيق واتساب للأعمال' };
    const { unmount } = card();
    expect(screen.getByTestId('link-refusal')).toHaveTextContent('ليس على تطبيق واتساب للأعمال');
    unmount();
    render(<WhatsappLinkCard link={{ ...LINK, state: 'expired' }} config={CONFIG} mayManage fixedKind="coexistence" />);
    expect(screen.getByTestId('link-refusal')).toBeInTheDocument();
});

it('مديرُ المنصّة يرى عنوان الرجوع ويفتح الهاتف بعد تأكيد', async () => {
    const state = { mode: 'own_app', default: 'own_app', platform: null, readable: true, config_id: '', config_source: 'none', app_id_ready: true, app_secret_ready: true, ready: true, history: [], phone: { open: false, redirect_uri: 'https://app.test/return' } } as WhatsAppLinkState;
    render(<WhatsAppMerchantLinkSwitch state={state} />);
    expect(screen.getByTestId('wa-phone-uri')).toHaveTextContent('https://app.test/return');
    fireEvent.click(screen.getByTestId('wa-phone-flip'));
    expect(router.post).not.toHaveBeenCalled();
    fireEvent.click((await screen.findAllByRole('button', { name: 'فتح' })).at(-1)!);
    await waitFor(() => expect(vi.mocked(router.post).mock.calls[0]?.slice(0, 2)).toEqual([expect.stringContaining('merchant-link.phone'), { enabled: true }]));
});
