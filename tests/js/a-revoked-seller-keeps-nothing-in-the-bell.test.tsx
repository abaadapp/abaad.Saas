import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Topbar from '@/Components/Topbar';
import { pageProps } from './setup';

/**
 * موظّفُ مبيعات المنصّة أُوقف أو سُحب دورُه والصفحةُ مفتوحة.
 *
 * الخادمُ يمنع أبوابَ CRM كلَّها (`tenant` و`role`) — وهذا يحرس ما يبقى على
 * الشاشة: الجرسُ يستطلع كلَّ ثلاثين ثانية، فإن رُدّ بالمنع لا يبقى فيه ما
 * لم يعد له، وتُفتح الصفحةُ من الخادم فيرى المنعَ أو الدخول. وجرسُ غيره على حاله.
 */
describe('الجرسُ بعد سحب الصلاحيّة', () => {
    const feed = {
        items: [{ key: 'lead-9', text: 'عميلٌ محتمل جديد: محل الياسمين', url: '/super-admin/crm/leads/9', kind: 'info', resolve: 'manual' }],
        count: 1,
        snoozed: [],
        done: [],
        at: '/super-admin/crm/notifications',
    };

    const original = window.location;
    let reloadPage: ReturnType<typeof vi.fn>;
    let status = 200;

    const mount = (crmOnly: boolean) => {
        Object.assign(pageProps, {
            auth: {
                abilities: [],
                mayActions: [],
                isEmployee: false,
                user: crmOnly
                    ? { name: 'مريم', avatar: null, roleLabel: 'مبيعات المنصة', role: 'platform_sales', businessId: null, crmOnly: true }
                    : { name: 'المالك', avatar: null, roleLabel: 'مالك', role: 'admin', businessId: 1 },
            },
            context: { website: null, branches: [], branchId: null, branchName: '', currency: { code: 'OMR', symbol: 'ر.ع', decimals: 3 }, currencies: [] },
            notifications: feed,
            reportPages: [],
            locale: 'ar',
            csrf: 'x',
            flash: {},
        });
        const base = globalThis.route as unknown as (...a: unknown[]) => string;
        globalThis.route = ((...a: unknown[]) => (a.length ? base(...a) : { current: () => 'super-admin.crm.dashboard' })) as never;

        return render(<Topbar onMenuClick={() => {}} />);
    };

    beforeEach(() => {
        vi.useFakeTimers();
        status = 200;
        reloadPage = vi.fn();
        Object.defineProperty(window, 'location', { configurable: true, value: { ...original, reload: reloadPage } });
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => ({ ok: status === 200, status, json: async () => (status === 200 ? feed : { ok: false }) }) as Response),
        );
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        Object.defineProperty(window, 'location', { configurable: true, value: original });
    });

    const tick = async () => {
        await act(async () => {
            await vi.advanceTimersByTimeAsync(30000);
        });
    };

    it.each([401, 403, 419])('يُفرَغ الجرسُ وتُفتح الصفحةُ من الخادم حين يُرَدّ الموظّف بـ%i', async (code) => {
        mount(true);
        expect(screen.getByRole('button', { name: /الإشعارات/ }).textContent).toContain('1');

        status = code;
        await tick();

        expect(reloadPage).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole('button', { name: /الإشعارات/ })).toBeNull();
    });

    it('ويبقى ما دام الخادمُ يفتح له', async () => {
        mount(true);
        await tick();
        expect(reloadPage).not.toHaveBeenCalled();
        expect(screen.getByRole('button', { name: /الإشعارات/ })).toBeTruthy();
    });

    it('وجرسُ التاجر على حاله — المنعُ لا يعيد فتحَ صفحته', async () => {
        mount(false);
        status = 403;
        await tick();
        expect(reloadPage).not.toHaveBeenCalled();
        expect(screen.getByRole('button', { name: /الإشعارات/ })).toBeTruthy();
    });
});
