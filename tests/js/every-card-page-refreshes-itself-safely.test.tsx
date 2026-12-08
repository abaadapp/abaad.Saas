import { router } from '@inertiajs/react';
import { act, render, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import useLiveRefresh, { SAFETY_MS } from '@/hooks/useLiveRefresh';
import { pageProps } from './setup';

/**
 * الآليّةُ الموحّدة لتحديث البطاقات (`useLiveRefresh`) — ما وعد به المالك:
 *
 *   - تُعاد الخصائصُ المسمّاة وحدها حين يتغيّر ختمُ المتجر (بيعٌ، تحصيلٌ، مصروف…)، ولا شيءَ وهو ثابت.
 *   - التبويبُ المخفيّ لا يطلب شيئًا، والعودةُ إليه تسأل فورًا.
 *   - منتصفُ الليل (حدُّ الفترة) يعيد الحساب بلا ختمٍ متغيّر ولا لمسة.
 *   - نافذةٌ مفتوحة تؤجّل التحديث، وتنقّلُ المستخدم يُلغي تحديثًا جاريًا (لا ردَّ قديمًا فوق فترةٍ جديدة).
 *   - طلبٌ واحدٌ في كلّ لحظة، ولا إعادةَ تحميلٍ للصفحة كلّها، وما يكتبه المستخدم باقٍ.
 */

type Handler = () => void;
const handlers: Record<string, Handler[]> = {};
let pending: { onFinish?: () => void; onSuccess?: () => void; onCancelToken?: (t: { cancel: () => void }) => void } | null = null;
const cancelled = vi.fn();

const stamp = (v: string) => ({ ok: true, json: async () => ({ v, at: '10:00:05', now: new Date(Date.now()).toISOString() }) });
let serverStamp = 'v1';
const fetched = vi.fn(async () => stamp(serverStamp));

function hide(hidden: boolean) {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
}

/** يُنهي التحديثَ الجاري كما ينهيه Inertia */
function finish() {
    const p = pending;
    pending = null;
    p?.onSuccess?.();
    p?.onFinish?.();
}

const flush = () => act(async () => {
    await Promise.resolve();
    await Promise.resolve();
});

describe('every card page refreshes itself safely', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-08T19:59:30Z')); // 23:59:30 بتوقيت مسقط
        serverStamp = 'v1';
        fetched.mockClear();
        cancelled.mockClear();
        vi.stubGlobal('fetch', fetched);
        hide(false);
        for (const k of Object.keys(handlers)) delete handlers[k];
        (pageProps as Record<string, unknown>).liveStamp = { v: 'v1', at: '23:59:30', now: '2026-12-08T23:59:30+04:00' };
        vi.mocked(router.reload).mockReset();
        vi.mocked(router.reload).mockImplementation(((opts: typeof pending) => {
            pending = opts;
            opts?.onCancelToken?.({ cancel: cancelled });
        }) as never);
        vi.mocked(router.on).mockImplementation(((event: string, fn: Handler) => {
            (handlers[event] ??= []).push(fn);
            return () => {};
        }) as never);
    });
    afterEach(() => {
        pending = null;
        document.body.innerHTML = '';
        delete (pageProps as Record<string, unknown>).liveStamp;
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });

    it('reloads only the named props when the shop stamp moves, and nothing while it stays', async () => {
        renderHook(() => useLiveRefresh({ only: ['totals', 'rows'], interval: 20000 }));

        await act(async () => vi.advanceTimersByTime(20000));
        await flush();
        expect(fetched).toHaveBeenCalledWith('/admin.live.stamp', expect.anything());
        expect(router.reload).not.toHaveBeenCalled();

        serverStamp = 'v2'; // بيعةٌ سُجّلت في جهازٍ آخر
        await act(async () => vi.advanceTimersByTime(20000));
        await flush();
        expect(router.reload).toHaveBeenCalledTimes(1);
        expect(vi.mocked(router.reload).mock.calls[0][0]).toMatchObject({ only: ['totals', 'rows', 'liveStamp'] });
        expect(router.visit).not.toHaveBeenCalled();
    });

    it('asks nothing while the tab is hidden, and asks at once on return', async () => {
        renderHook(() => useLiveRefresh({ only: ['totals'], interval: 15000 }));
        hide(true);
        await act(async () => vi.advanceTimersByTime(60000));
        await flush();
        expect(fetched).not.toHaveBeenCalled();

        serverStamp = 'v2';
        hide(false);
        await act(async () => {
            document.dispatchEvent(new Event('visibilitychange'));
        });
        await flush();
        expect(fetched).toHaveBeenCalledTimes(1);
        expect(router.reload).toHaveBeenCalledTimes(1);
    });

    it('rolls «today» over at Muscat midnight without a changed stamp or a touch', async () => {
        renderHook(() => useLiveRefresh({ only: ['totals', 'period'], interval: 30000, boundary: '2026-12-09T00:00:00+04:00' }));

        await act(async () => vi.advanceTimersByTime(29000)); // 23:59:59 — قبل الحدّ
        expect(router.reload).not.toHaveBeenCalled();

        await act(async () => vi.advanceTimersByTime(2000)); // 00:00:01
        await flush();
        expect(router.reload).toHaveBeenCalledTimes(1);
        expect(vi.mocked(router.reload).mock.calls[0][0]).toMatchObject({ only: ['totals', 'period', 'liveStamp'] });
    });

    it('a fixed historical period has no boundary and does not move at midnight', async () => {
        renderHook(() => useLiveRefresh({ only: ['totals'], interval: 30000, boundary: null }));
        await act(async () => vi.advanceTimersByTime(31000));
        await flush();
        expect(router.reload).not.toHaveBeenCalled();
    });

    it('waits while a dialog is open, then refreshes — and keeps what the user typed', async () => {
        function Form() {
            const [text, setText] = useState('');
            useLiveRefresh({ only: ['totals'], interval: 20000 });
            return (
                <div role="dialog">
                    <input aria-label="ملاحظة" value={text} onChange={(e) => setText(e.target.value)} />
                </div>
            );
        }
        const view = render(<Form />);
        const input = view.getByLabelText('ملاحظة') as HTMLInputElement;
        act(() => {
            input.focus();
        });
        await act(async () => {
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
            setter.call(input, 'نصٌّ لم يُحفظ');
            input.dispatchEvent(new Event('input', { bubbles: true }));
        });

        serverStamp = 'v2';
        await act(async () => vi.advanceTimersByTime(20000));
        await flush();
        expect(router.reload).not.toHaveBeenCalled(); // النافذةُ مفتوحة
        expect(input.value).toBe('نصٌّ لم يُحفظ');

        view.unmount();
        const after = renderHook(() => useLiveRefresh({ only: ['totals'], interval: 20000 }));
        await act(async () => vi.advanceTimersByTime(20000));
        await flush();
        expect(router.reload).toHaveBeenCalledTimes(1);
        after.unmount();
    });

    it('one request at a time, and a user navigation cancels a refresh in flight', async () => {
        renderHook(() => useLiveRefresh({ only: ['totals'], interval: 15000 }));
        serverStamp = 'v2';
        await act(async () => vi.advanceTimersByTime(15000));
        await flush();
        expect(router.reload).toHaveBeenCalledTimes(1);

        // تحديثُنا يبدأ (حدثُ start الأوّل له)، ثمّ يختار المستخدمُ فترةً أخرى
        act(() => handlers.start?.forEach((h) => h()));
        serverStamp = 'v3';
        await act(async () => vi.advanceTimersByTime(15000));
        await flush();
        expect(router.reload).toHaveBeenCalledTimes(1); // لا طلبَ ثانٍ والأوّل جارٍ

        act(() => handlers.start?.forEach((h) => h())); // تنقّلُ المستخدم
        expect(cancelled).toHaveBeenCalledTimes(1);
        act(() => {
            finish();
            handlers.finish?.forEach((h) => h());
        });
    });

    it('a safety refresh comes after a few quiet minutes even if no write was seen', async () => {
        renderHook(() => useLiveRefresh({ only: ['totals'], interval: 30000 }));
        await act(async () => vi.advanceTimersByTime(SAFETY_MS + 30000));
        await flush();
        expect(router.reload).toHaveBeenCalled();
    });
});
