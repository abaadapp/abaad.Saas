import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { router } from '@inertiajs/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EmbeddedSignup, { resetSdkForTests, RETURN_MS, type EmbeddedConfig } from '@/Pages/Admin/Integrations/partials/EmbeddedSignup';
import WhatsappLinkCard, { type WhatsappLink } from '@/Pages/Admin/Integrations/partials/WhatsappLinkCard';
import WhatsAppMerchantLinkSwitch, { type WhatsAppLinkState } from '@/Pages/Platform/Settings/partials/WhatsAppMerchantLinkSwitch';
import { isMeta, LEAVE_MS, leaveForMeta } from '@/lib/leave';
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
        expect(body).toEqual({ type: 'coexistence', from: 'browser' });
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

describe('الذهابُ إلى Meta لا يرث الضغطة (وإلّا فتح iOS تطبيقَ فيسبوك)', () => {
    const META = new URL('https://www.facebook.com/v26.0/dialog/oauth?state=</script><b>"x');
    afterEach(() => document.querySelectorAll('iframe[data-leave]').forEach((f) => f.remove()));

    it('ينتقل إطارٌ معزولٌ لا يشارك الصفحةَ أصلَها، والعنوانُ لا يكسر برنامجه', () => {
        expect(leaveForMeta(META)).not.toBeNull();
        expect(leaveForMeta(META)).not.toBeNull();
        const frames = document.querySelectorAll<HTMLIFrameElement>('iframe[data-leave]');
        expect(frames).toHaveLength(1);
        expect(frames[0].getAttribute('sandbox')).toBe('allow-scripts allow-top-navigation');
        expect(frames[0].srcdoc.match(/<\/script>/g)).toHaveLength(1);
    });

    it('ولا يذهب إلى غير Meta', () => {
        for (const url of ['https://app.test/x', 'https://facebook.com.evil.test/', 'https://notfacebook.com/', 'http://www.facebook.com/', 'javascript:alert(1)']) {
            expect(isMeta(new URL(url)), url).toBe(false);
            expect(leaveForMeta(new URL(url))).toBeNull();
        }
        expect(document.querySelector('iframe[data-leave]')).toBeNull();
    });

    it('والبطاقةُ تمنع انتقالَ Inertia وتذهب به هي، وما ليس إلى Meta يبقى لها', () => {
        agent(AGENTS['Safari على iPhone']);
        card();
        fireEvent.click(button());
        const [name, heard] = vi.mocked(router.on).mock.calls.at(-1)!;
        expect(name).toBe('location');
        const go = (url: URL) => { const e = new CustomEvent('inertia:location', { cancelable: true, detail: { url } }); (heard as unknown as (e: Event) => void)(e); return e.defaultPrevented; };
        expect(go(new URL('https://app.test/login'))).toBe(false);
        expect(go(META)).toBe(true);
        expect(document.querySelector('iframe[data-leave]')).not.toBeNull();
    });

    it('من ترك الصفحة لا يُسحب إلى Meta، ومهلةُ المحاولة الأولى لا تقطع الثانية، وما لم يذهب يُقال له', () => {
        vi.useFakeTimers();
        agent(AGENTS['Safari على iPhone']);
        const { unmount } = card();
        const press = () => { fireEvent.click(button()); const heard = vi.mocked(router.on).mock.calls.at(-1)![1] as unknown as (e: Event) => void; act(() => heard(new CustomEvent('x', { cancelable: true, detail: { url: META } }))); };
        press();
        act(() => { vi.advanceTimersByTime(LEAVE_MS - 3000); });
        comeBack();
        press();
        act(() => { vi.advanceTimersByTime(5000); });
        expect(button()).toBeDisabled();
        act(() => { vi.advanceTimersByTime(LEAVE_MS); });
        expect(button()).toBeEnabled();
        expect(screen.getByTestId('phone-help')).toBeInTheDocument();
        press();
        expect(document.querySelector('iframe[data-leave]')).not.toBeNull();
        unmount();
        expect(document.querySelector('iframe[data-leave]')).toBeNull();
    });

    it.each([['iPhone', AGENTS['Safari على iPhone'], 0], ['iPad', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15', 5]])('من الأيقونة على %s وعاد بلا نتيجة: يُعرض عليه Safari، ولا يُعرض في المتصفّح', (_, ua, touch) => {
        vi.useFakeTimers();
        agent(ua);
        Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: touch });
        const { unmount } = card();
        fireEvent.click(button());
        comeBack();
        expect(screen.queryByTestId('phone-safari')).toBeNull();
        unmount();
        Object.defineProperty(navigator, 'standalone', { configurable: true, value: true });
        try {
            card();
            fireEvent.click(button());
            expect(vi.mocked(router.post).mock.calls.at(-1)?.[1]).toEqual({ type: 'coexistence', from: 'app' });
            comeBack();
            expect(screen.getByRole('link', { name: 'افتح في Safari' })).toHaveAttribute('href', expect.stringMatching(/^(x-safari-https|http):/));
        } finally { for (const k of ['standalone', 'maxTouchPoints']) delete (navigator as unknown as Record<string, unknown>)[k]; }
    });
});

it('أتمّ عند Meta وأغلق آخر صفحةٍ بلا Finish: يُقال له ما يفعل، لا «أُلغي» ولا «تعذّر»', async () => {
    agent(COMPUTER);
    card();
    expect(screen.getByTestId('wa-finish-hint')).toHaveTextContent('اضغط Finish ولا تغلقها');
    fireEvent.click(button());
    act(() => { window.dispatchEvent(new MessageEvent('message', { origin: 'https://www.facebook.com', data: JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event: 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING', data: { waba_id: '610' } }) })); });
    act(() => login.mock.calls[0][0]({ authResponse: null }));
    expect(button()).toBeEnabled();
    expect(screen.getByTestId('wa-finish-hint')).toHaveAttribute('data-unfinished', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('ثم اضغط Finish في آخر صفحة');
});
