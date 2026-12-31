import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PushToggle } from '@/Components/conversations/PushToggle';

vi.mock('@/lib/i18n', () => ({ useTranslate: () => (s: string) => s }));

type Call = { method: string; url: string; body: Record<string, string> | null };
let calls: Call[];
let server: { ready: boolean; key: string; endpoint: string | null };
let browser: { endpoint: string } | null;
let answer: NotificationPermission;
const KEY = 'B'.repeat(87);

const sub = (endpoint: string) => ({ endpoint, toJSON: () => ({ endpoint, keys: { p256dh: 'p', auth: 'a' } }), unsubscribe: async () => ((browser = null), true) });
const pushManager = {
    getSubscription: async () => (browser ? sub(browser.endpoint) : null),
    subscribe: vi.fn(async () => ((browser = { endpoint: 'https://push/new' }), sub('https://push/new'))),
};
const register = vi.fn(async () => ({ active: {}, installing: null, waiting: null, pushManager }));

function device({ supported = true, agent = 'Mozilla/5.0 (Linux; Android 16)', installed = false } = {}) {
    vi.stubGlobal('navigator', { userAgent: agent, maxTouchPoints: 5, standalone: installed, ...(supported ? { serviceWorker: { register, getRegistration: async () => ({ pushManager }) } } : {}) });
    if (supported) {
        vi.stubGlobal('PushManager', class {});
        vi.stubGlobal('Notification', { get permission() { return answer; }, requestPermission: async () => (answer = answer === 'default' ? 'granted' : answer) });
    }
}
beforeEach(() => {
    calls = [];
    server = { ready: true, key: KEY, endpoint: null };
    browser = null;
    answer = 'default';
    register.mockClear();
    vi.stubGlobal('route', (name: string) => '/' + name);
    vi.stubGlobal('fetch', async (url: string, o: RequestInit) => {
        const body = o.body ? JSON.parse(String(o.body)) : null;
        calls.push({ method: o.method!, url, body });
        if (url.endsWith('store')) server.endpoint = body.endpoint;
        return { ok: true, json: async () => (o.method === 'GET' ? server : { ok: true }) };
    });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('notifications of conversations on this device', () => {
    it('are turned on by a press, tried, and turned off', async () => {
        device();
        render(<PushToggle />);
        await userEvent.click(await screen.findByRole('button', { name: 'تفعيل الإشعارات' }));
        await screen.findByText('الإشعارات مفعّلة');
        expect(register).toHaveBeenCalledWith('/brand/abaad/push-sw.js', { scope: '/brand/abaad/' });
        expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ endpoint: 'https://push/new', p256dh: 'p', auth: 'a' });
        await userEvent.click(screen.getByRole('button', { name: 'إرسال إشعار تجريبي' }));
        await waitFor(() => expect(calls.some((c) => c.url.endsWith('push.test'))).toBe(true));
        await userEvent.click(screen.getByRole('button', { name: 'إيقاف الإشعارات' }));
        await screen.findByRole('button', { name: 'تفعيل الإشعارات' });
        expect(browser).toBeNull();
    });
    it('do not ask for permission by themselves', async () => {
        device();
        render(<PushToggle />);
        await screen.findByRole('button', { name: 'تفعيل الإشعارات' });
        expect(answer).toBe('default');
        expect(register).not.toHaveBeenCalled();
    });
    it('follow a browser that changed its address by itself', async () => {
        device(); answer = 'granted'; browser = { endpoint: 'https://push/moved' }; server.endpoint = 'https://push/old';
        render(<PushToggle />);
        await screen.findByText('الإشعارات مفعّلة');
        expect(server.endpoint).toBe('https://push/moved');
    });
    it('are off after signing out, though the browser still holds its address', async () => {
        device(); answer = 'granted'; browser = { endpoint: 'https://push/old' };
        render(<PushToggle />);
        await screen.findByRole('button', { name: 'تفعيل الإشعارات' });
        expect(calls.filter((c) => c.method === 'POST')).toEqual([]);
    });
    it('say when they are blocked, and on an iPhone outside the installed app where to go', async () => {
        device(); answer = 'denied';
        render(<PushToggle />);
        await screen.findByText(/الإشعارات ممنوعة/);
        cleanup(); vi.unstubAllGlobals();
        vi.stubGlobal('route', (name: string) => '/' + name);
        vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => server }));
        device({ supported: false, agent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)' });
        render(<PushToggle />);
        await screen.findByText(/افتح أبعاد من أيقونته/);
    });
    it('are not offered while the server is not ready for them', async () => {
        device(); server.ready = false;
        const { container } = render(<PushToggle />);
        await waitFor(() => expect(calls).toHaveLength(1));
        expect(container.textContent).toBe('');
    });
});

describe('the worker', () => {
    const events: Record<string, (e: unknown) => void> = {};
    const shown = vi.fn(async (..._: unknown[]) => undefined);
    const opened = vi.fn(async (..._: unknown[]) => null);
    const fire = async (name: string, e: object) => { let work: unknown; events[name]({ ...e, waitUntil: (p: unknown) => (work = p) }); await work; };
    new Function('self', readFileSync(join(process.cwd(), 'public/brand/abaad/push-sw.js'), 'utf8'))({
        addEventListener: (n: string, f: (e: unknown) => void) => (events[n] = f), skipWaiting: () => undefined,
        registration: { showNotification: shown }, clients: { openWindow: opened }, location: { origin: 'https://abaad.test' },
    });
    it('shows the message, and something even when nothing can be read', async () => {
        await fire('push', { data: { json: () => ({ title: 'سالم', body: 'كم السعر؟', tag: 'crm-5', url: '/super-admin/crm/conversations?lead=5' }) } });
        expect(shown.mock.lastCall).toEqual(['سالم', expect.objectContaining({ body: 'كم السعر؟', tag: 'crm-5', renotify: true })]);
        await fire('push', { data: null });
        expect(shown.mock.lastCall).toEqual(['أبعاد', expect.objectContaining({ body: 'رسالة جديدة', renotify: false })]);
    });
    it('opens that conversation, and never another site', async () => {
        const press = (url?: string) => fire('notificationclick', { notification: { close: () => undefined, data: { url } } });
        await press('/super-admin/crm/conversations?lead=5');
        expect(opened).toHaveBeenLastCalledWith('https://abaad.test/super-admin/crm/conversations?lead=5');
        await press('https://example.test/');
        expect(opened).toHaveBeenLastCalledWith('/super-admin/crm/conversations');
    });
});
