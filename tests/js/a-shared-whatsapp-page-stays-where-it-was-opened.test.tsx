import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

const at = vi.hoisted(() => ({ url: '/' }));

vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@inertiajs/react');

    return {
        ...actual,
        usePage: () => ({ props: pageProps, url: at.url, component: 'Test' }),
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), delete: vi.fn(), on: vi.fn(() => () => {}) },
        Head: () => null,
    };
});
vi.mock('@/Layouts/AdminLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

const { default: Sidebar } = await import('@/Components/Sidebar');
const { default: Campaigns } = await import('@/Pages/Admin/Marketing/WhatsappCampaigns');
const { default: Automations } = await import('@/Pages/Admin/Integrations/WhatsappAutomations');
const { default: Business } = await import('@/Pages/Admin/Integrations/WhatsappBusiness');

/**
 * صفحاتُ الحملات والقوالب والردود مشتركةٌ بين «واتساب API» و«واتساب بزنس» — ومن فتحها من بطاقة تطبيقه كان يُنقل إلى
 * «أدوات التسويق»: القائمةُ تقفز، و«رجوع» لا يعود إلى حيث كان، ولا كلمةَ تقول من أيّ رقمٍ تخرج (قرارُ المالك 2026-12-29).
 */
const CAMPAIGNS = '/admin/marketing/whatsapp/campaigns';
const view = {
    may_manage: true, obstacle: null, number: '+968 7000 0001', number_kind: 'api', quality: null, store: 'متجر', store_link: 'https://x.test', templates: [], campaigns: [],
    optouts: { total: 0, rows: [] }, limits: {}, audience: {}, branches: [], variables: {},
};
const app = (state: string) => ({
    embedded: { configured: false }, health: null, billing: null, sends: state === 'connected', available: false, may_manage: true, api_url: '/', campaigns: true, automations: true,
    link: { state, label: state, coexistence: true },
});
const set = (more: Record<string, unknown>) => {
    for (const k of Object.keys(pageProps)) delete (pageProps as Record<string, unknown>)[k];
    Object.assign(pageProps, {
        translations: {}, context: { currency: { code: 'OMR', symbol: 'ر.ع', decimals: 3 }, hosted: [] },
        auth: { abilities: ['marketing', 'integrations'], mayActions: [], planFeatures: { whatsapp: true, integrations: true, loyalty: true, marketing_tools: true } }, ...more,
    });
};
const realRoute = globalThis.route;
const on = (name: string) => {
    globalThis.route = ((n?: string) => (n === undefined ? { current: () => name } : `/${n}`)) as never;
};

beforeEach(() => set({}));
afterEach(() => {
    globalThis.route = realRoute;
    at.url = '/';
});

describe('القائمةُ الجانبيّة', () => {
    const lit = () => [...document.querySelectorAll('.ui-nav-link.is-active')].map((e) => e.textContent);

    it('فُتحت من بطاقة التطبيق: تبقى على «التطبيقات التكاملية»', () => {
        on('admin.marketing.whatsapp.campaigns');
        for (const q of ['?app=api', '?tab=templates&app=business']) {
            at.url = CAMPAIGNS + q;
            const { unmount } = render(<Sidebar open onClose={() => {}} />);
            expect([...new Set(lit())], q).toEqual(['التطبيقات التكاملية']);
            unmount();
        }
    });

    it('ومن التسويق: على «إشعارات واتساب» كما كانت', () => {
        on('admin.marketing.whatsapp.campaigns');
        at.url = CAMPAIGNS;
        render(<Sidebar open onClose={() => {}} />);
        expect([...new Set(lit())]).toEqual(['إشعارات واتساب']);
    });

    it('ومن لا يملك «التطبيقات التكاملية» لا يضيع مكانُه', () => {
        set({ auth: { abilities: ['marketing'], mayActions: [], planFeatures: { whatsapp: true, integrations: true, loyalty: true, marketing_tools: true } } });
        on('admin.marketing.whatsapp.campaigns');
        at.url = CAMPAIGNS + '?app=api';
        render(<Sidebar open onClose={() => {}} />);
        expect([...new Set(lit())]).toEqual(['إشعارات واتساب']);
    });
});

describe('الرجوعُ ورقمُ الإرسال', () => {
    const back = (label: string) => screen.queryAllByText(label).map((e) => e.closest('a')?.getAttribute('href')).filter(Boolean);

    it.each([['?app=business', 'business', 'واتساب بزنس', '/admin.integrations.whatsapp.business'], ['?app=api', 'api', 'واتساب API', '/admin.integrations.whatsapp'], ['', 'api', 'إشعارات واتساب', '/admin.marketing.whatsapp']])(
        'الحملات %s: يعود إلى حيث فُتحت، وتقول من أيّ رقمٍ تخرج',
        (q, home, label, href) => {
            set({ view, automations: true, home });
            at.url = CAMPAIGNS + q;
            render(<Campaigns />);
            expect(back(label)).toContain(href);
            expect(screen.getByTestId('campaigns-from').textContent).toBe('تخرج الحملات من رقم: واتساب API +968 7000 0001');
        },
    );

    it('الردود: رقمٌ واحدٌ يُسمّى، ورقمان: من الذي كتب إليه الزبون، وبلا رقمٍ لا يُقال شيء', () => {
        const v = { available: true, may_manage: true, automations: [], welcome: null, templates: [], products: [], context: {}, variables: {}, limits: { automations: 10 } };
        const said = (lines: unknown) => {
            set({ view: v, campaigns: true, home: 'business', lines });
            const { unmount } = render(<Automations />);
            const text = screen.queryByTestId('automations-from')?.textContent ?? null;
            unmount();
            return text;
        };
        expect(said([{ kind: 'api', number: '+968 1' }])).toBe('تخرج الردود من رقم: واتساب API +968 1');
        expect(said([{ kind: 'api', number: '1' }, { kind: 'business_app', number: '2' }])).toBe('يخرج الرد من الرقم الذي كتب إليه الزبون');
        expect(said([])).toBeNull();
    });
});

describe('بطاقةُ «واتساب بزنس»', () => {
    it('قبل ربط رقمها لا تبويباتِ فيها، وبعده تظهر', () => {
        set({ business_app: app('disconnected') });
        const { unmount } = render(<Business />);
        expect(screen.queryByTestId('channel-tabs')).toBeNull();
        unmount();

        set({ business_app: app('connected') });
        render(<Business />);
        expect(screen.getByTestId('channel-tabs')).toBeTruthy();
    });
});
