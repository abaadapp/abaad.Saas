import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { router } from '@inertiajs/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { shown } from '@/Pages/Admin/Integrations/Index';
import { resetSdkForTests, type EmbeddedConfig } from '@/Pages/Admin/Integrations/partials/EmbeddedSignup';
import { LinkedDialog, linkSent, wantsLink } from '@/Pages/Admin/Integrations/partials/LinkDialog';
import WhatsappLinkCard, { type WhatsappLink } from '@/Pages/Admin/Integrations/partials/WhatsappLinkCard';

/** ربطُ واتساب في نافذةٍ واحدة كطريقة راقي: الطريقة، ثمّ ما ستطلبه Meta، ثمّ «تم الربط» وما بعده */
const CONFIG: EmbeddedConfig = { configured: true, app_id: '1', config_id: '2', graph_version: 'v26.0', feature_type: 'whatsapp_business_app_onboarding', session_info_version: '3', coexistence_open: true };
const LINK: WhatsappLink = {
    state: 'disconnected', label: 'غير مربوط', waba_id: null, meta_business_id: null, phone_number_id: null, display_phone_number: null, coexistence: false, connected_at: null, connected_by: null,
    last_webhook_at: null, expires_at: null, days_left: null, alert_days: null, error_code: null, error_message: null,
};
const login = vi.fn();
const card = (over: Partial<Parameters<typeof WhatsappLinkCard>[0]> = {}) => render(<WhatsappLinkCard link={LINK} config={CONFIG} mayManage fixedKind="coexistence" {...over} />);
const tap = (id: string) => fireEvent.click(screen.getByTestId(id));

beforeEach(() => {
    resetSdkForTests(); linkSent(null); login.mockReset(); vi.mocked(router.post).mockClear(); vi.mocked(router.visit).mockClear();
    (window as { FB?: unknown }).FB = { init: vi.fn(), login };
    Object.defineProperty(window, 'fbAsyncInit', { configurable: true, set: (fn: () => void) => fn(), get: () => undefined });
});

describe('نافذةُ الربط', () => {
    it('زرٌّ واحد، ثمّ ثلاثُ طرقٍ أوّلُها موصًى بها، وتُغيَّر قبل الدخول', () => {
        card();
        expect(screen.queryByTestId('link-dialog')).toBeNull();
        expect(screen.getByTestId('link-short')).toHaveTextContent('على حسابك أنت، لا على أبعاد');
        tap('open-link');
        expect(screen.getByTestId('link-method-app')).toHaveTextContent('موصى به');
        tap('link-method-number');
        expect(screen.getByTestId('link-steps')).toHaveAttribute('data-kind', 'cloud_api');
        tap('link-change');
        tap('link-method-existing');
        expect(screen.getByTestId('link-steps')).toHaveTextContent('الرقم الموجود فيه');
    });

    it('كلُّ طريقةٍ تفتح نافذةَ Meta بنوعها، والرمزُ يُرسل بنوعه', () => {
        card();
        for (const [way, feature, type] of [['app', 'whatsapp_business_app_onboarding', 'coexistence'], ['number', undefined, 'cloud_api']] as const) {
            tap('open-link'); tap(`link-method-${way}`); tap('connect-whatsapp');
            const [done, options] = login.mock.calls.at(-1)!;
            expect(options.extras.featureType).toBe(feature);
            act(() => done({ authResponse: { code: 'CODE-0123456789' } }));
            expect(vi.mocked(router.post).mock.calls.at(-1)![1]).toMatchObject({ code: 'CODE-0123456789', type });
            act(() => (vi.mocked(router.post).mock.calls.at(-1)![2] as { onFinish: () => void }).onFinish());
        }
        // رُبط رقمُ API من صفحة «واتساب بزنس»: يُنقل إلى صفحته. وما ردّه الخادمُ لا يُنقل
        const { onSuccess } = vi.mocked(router.post).mock.calls.at(-1)![2] as unknown as { onSuccess: (p: unknown) => void };
        act(() => onSuccess({ props: { errors: { code: 'x' } } }));
        expect(router.visit).not.toHaveBeenCalled();
        act(() => onSuccess({ props: { errors: {} } }));
        expect(vi.mocked(router.visit).mock.calls[0][0]).toMatch(/whatsapp$/);
    });

    it('المتجرُ الذي لم يُفتح له تطبيقُ الهاتف لا تُعرض عليه طريقتُه، ومن لا يدير لا نافذةَ له', () => {
        const { unmount } = card({ fixedKind: 'cloud_api', withApp: false });
        tap('open-link');
        expect(screen.queryByTestId('link-method-app')).toBeNull();
        unmount();
        card({ mayManage: false });
        expect(screen.queryByTestId('open-link')).toBeNull();
    });
});

describe('«تم ربط واتساب»', () => {
    it('بعد ربطٍ نجح وحده، مرّةً واحدة، بما فُتح للمتجر', () => {
        const a = render(<LinkedDialog kind="coexistence" state="connected" number="+968 6000 0002" flows campaigns />);
        expect(screen.queryByTestId('linked-dialog')).toBeNull();
        a.unmount();

        linkSent('coexistence');
        const { rerender, unmount } = render(<LinkedDialog kind="coexistence" state="disconnected" number={null} flows campaigns />);
        expect(screen.queryByTestId('linked-dialog')).toBeNull();
        rerender(<LinkedDialog kind="coexistence" state="billing_unproven" number="+968 6000 0002" flows campaigns />);
        const box = screen.getByTestId('linked-dialog');
        expect(within(box).getByTestId('linked-flows')).toHaveAttribute('href', expect.stringContaining('whatsapp.flows'));
        expect(within(box).getByTestId('linked-templates')).toBeInTheDocument();
        expect(within(box).getByTestId('linked-card')).toHaveTextContent('أضف وسيلة دفع في Meta');
        tap('linked-done');
        expect(screen.queryByTestId('linked-dialog')).toBeNull();
        unmount();
        render(<LinkedDialog kind="coexistence" state="billing_unproven" number={null} flows />);
        expect(screen.queryByTestId('linked-dialog')).toBeNull();
    });
});

describe('قائمة التكاملات', () => {
    const app = (key: string, state: string) => ({ key, name: key, site: '', line: '', category: '', tint: '', route: key, built: true, licensed: true, status: { state, label: '' } });

    it('واتساب بطاقةٌ واحدة قبل الربط، وبطاقتان بعده', () => {
        expect(shown([app('whatsapp', 'off'), app('whatsapp_business', 'off'), app('paymob', 'off')]).map((a) => a.name)).toEqual(['واتساب', 'paymob']);
        expect(shown([app('whatsapp', 'partial'), app('whatsapp_business', 'off')])).toHaveLength(2);
        expect(shown([app('whatsapp', 'off')])[0].name).toBe('whatsapp');
        expect(shown([app('whatsapp_business', 'off')])[0].name).toBe('واتساب');
        expect(shown([app('whatsapp_business', 'ready')])[0].name).toBe('whatsapp_business');
        expect([wantsLink('/x?link=1'), wantsLink('/x?link=12'), wantsLink('/x')]).toEqual([true, false, false]);
    });
});
