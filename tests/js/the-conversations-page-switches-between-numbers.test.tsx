import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { router } from '@inertiajs/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';
import type { Channel } from '@/Pages/Admin/WhatsAppInbox/partials/ChannelSwitch';

vi.mock('@/Layouts/AdminLayout', () => ({ default: ({ children, title }: { children: React.ReactNode; title: string }) => <div data-title={title}>{children}</div> }));

const { default: Inbox } = await import('@/Pages/Admin/WhatsAppInbox/Index');

/** ‏‏«المحادثات» — ضغطةٌ واحدة بين «واتساب API» و«واتساب بزنس»، ولا مبدّلَ لمن له قناةٌ واحدة. */

const channel = (key: string, over: Partial<Channel> = {}): Channel => ({
    key, provider: 'whatsapp', label: key === 'whatsapp_api' ? 'واتساب API' : 'واتساب بزنس', number: key === 'whatsapp_api' ? '+968 7000 0001' : '+968 7000 0002',
    state: 'connected', state_label: 'متصل', sends: true, unread: 0, settings_url: `/settings/${key}`, ...over,
});

const chat = { id: 5, key: 'c5', url: null, name: 'سارة', phone: '96891234567', at: '2026-12-27 10:00', preview: 'مرحبا', direction: 'in', unread: 1, source: 'business_own', line_kind: 'api' };

const draw = (over: Record<string, unknown> = {}) => {
    Object.assign(pageProps, {
        chats: [chat], pagination: { current_page: 1, last_page: 1, prev_page_url: null, next_page_url: null },
        params: { q: '', c: null, f: 'all', ch: null }, thread: null, canReply: true,
        line: { mode: 'business_own', number: '+968 7000 0001', usable: true, status: 'active', expires_at: null, lines: [{ kind: 'api', status: 'active' }, { kind: 'business_app', status: 'active' }] },
        readiness: { ready: true, connected: true, steps: [] }, mayManage: true, unread: 0, unreadChats: 0, stamp: 's', files: { max: 5, max_kb: 100, accept: '.png' },
        channels: undefined, ...over,
    });

    return render(<Inbox />);
};

const TWO = [channel('whatsapp_api', { unread: 2 }), channel('whatsapp_business', { sends: false, state: 'expired', state_label: 'انتهت الصلاحية' })];

beforeEach(() => vi.mocked(router.get).mockClear());

describe('المبدّل', () => {
    it('لقناتين: لكلٍّ رقمُها وحالُها وما لم يُقرأ، والمختارةُ معلَّمة', () => {
        draw({ channels: TWO, params: { q: '', c: null, f: 'all', ch: 'whatsapp_api' } });
        const api = screen.getByTestId('channel-whatsapp_api');
        const app = screen.getByTestId('channel-whatsapp_business');

        expect(api).toHaveAttribute('aria-pressed', 'true');
        expect(api).toHaveTextContent('+968 7000 0001');
        expect(api).toHaveTextContent('متصل');
        expect(within(api).getByText('2')).toBeTruthy();
        expect(app).toHaveAttribute('aria-pressed', 'false');
        expect(app).toHaveTextContent('+968 7000 0002');
        expect(app).toHaveTextContent('انتهت الصلاحية');
    });

    it('ضغطةٌ واحدة تُبدّل: تُغلق المحادثةَ المفتوحة وتُبقي البحثَ والمرشِّح', async () => {
        draw({ channels: TWO, params: { q: 'سارة', c: '5', f: 'unread', ch: 'whatsapp_api' } });
        await userEvent.click(screen.getByTestId('channel-whatsapp_business'));

        expect(router.get).toHaveBeenCalledTimes(1);
        expect(router.get).toHaveBeenCalledWith('/admin.whatsappInbox.index', { q: 'سارة', f: 'unread', ch: 'whatsapp_business' }, expect.anything());
    });

    it('والضغطُ على المختارة لا يطلب شيئًا', async () => {
        draw({ channels: TWO, params: { q: '', c: null, f: 'all', ch: 'whatsapp_api' } });
        await userEvent.click(screen.getByTestId('channel-whatsapp_api'));

        expect(router.get).not.toHaveBeenCalled();
    });

    it('وفتحُ محادثةٍ يُبقي القناة', async () => {
        draw({ channels: TWO, params: { q: '', c: null, f: 'all', ch: 'whatsapp_api' } });
        await userEvent.click(within(screen.getByTestId('chat-list')).getByText('سارة'));

        expect(router.get).toHaveBeenCalledWith('/admin.whatsappInbox.index', { ch: 'whatsapp_api', c: 5 }, expect.anything());
    });

    it('والتنبيهُ «لا يرسل» عن القناة أمام القارئ لا عن المتجر', () => {
        draw({ channels: TWO, params: { q: '', c: null, f: 'all', ch: 'whatsapp_business' } });
        expect(screen.getByTestId('inbox-line-down')).toBeTruthy();
    });
});

describe('قناةٌ واحدة أو لا قناة', () => {
    it('لا مبدّل — والرقمُ والحالُ في الرأس', () => {
        draw({ channels: [channel('whatsapp_business')] });

        expect(screen.queryByTestId('channel-switch')).toBeNull();
        expect(screen.getByText('+968 7000 0002')).toBeTruthy();
        expect(screen.getByTestId('channel-state-whatsapp_business')).toHaveTextContent('متصل');
    });

    it('وخادمٌ لم يرسل القنوات بعد: الصفحةُ كما كانت بشارات الأرقام', () => {
        draw();

        expect(screen.queryByTestId('channel-switch')).toBeNull();
        expect(screen.getByText('رقم API')).toBeTruthy();
        expect(screen.getByRole('heading', { name: 'المحادثات' })).toBeTruthy();
    });

    it('ورابطُ الربط يفتح صفحةَ القناة نفسِها', () => {
        draw({ channels: [channel('whatsapp_business', { sends: false })], readiness: { ready: false, connected: true, steps: [] } });

        expect(screen.getByText('اذهب إلى ربط واتساب').closest('a')?.getAttribute('href')).toBe('/settings/whatsapp_business');
    });
});
