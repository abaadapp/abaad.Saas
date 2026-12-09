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
let pending: { onFinish?: () => void; onSuccess?: () => void; onCancelToken?: (t: { cancel: () => void }) => void; onHttpException?: (r: { status: number }) => boolean | void } | null = null;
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

    it('a page without a period of its own rolls over at the shop midnight the server sent', async () => {
        (pageProps as Record<string, unknown>).liveStamp = { v: 'v1', at: '23:59:30', now: '2026-12-08T23:59:30+04:00', midnight: '2026-12-09T00:00:00+04:00' };
        renderHook(() => useLiveRefresh({ only: ['rows', 'totals'], interval: 30000 }));
        await act(async () => vi.advanceTimersByTime(29000));
        expect(router.reload).not.toHaveBeenCalled();
        await act(async () => vi.advanceTimersByTime(2000)); // 00:00:01
        await flush();
        expect(router.reload).toHaveBeenCalledTimes(1);
    });

    it('a fixed historical period has no boundary and does not move at midnight', async () => {
        (pageProps as Record<string, unknown>).liveStamp = { v: 'v1', at: '23:59:30', now: '2026-12-08T23:59:30+04:00', midnight: '2026-12-09T00:00:00+04:00' };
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

    /* ═══ سؤالُ الختم نفسُه لا يتداخل — اتّصالٌ بطيءٌ وتنقّلٌ بين الصفحات ═══ */

    /** جوابُ ختمٍ معلَّق يُطلق باليد — كاتّصالٍ بطيء */
    function slowStamp(honoursAbort = true) {
        const calls: { signal?: AbortSignal; answer: (v: string) => void }[] = [];
        const slow = vi.fn((_url: string, init?: RequestInit) => new Promise((resolve, reject) => {
            if (honoursAbort) init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
            calls.push({ signal: init?.signal ?? undefined, answer: (v) => resolve(stamp(v)) });
        }));
        vi.stubGlobal('fetch', slow);
        return { slow, calls };
    }

    it('a slow stamp answer is never doubled: no second ask while the first is out', async () => {
        const { slow, calls } = slowStamp();
        renderHook(() => useLiveRefresh({ only: ['totals'], interval: 15000 }));

        await act(async () => vi.advanceTimersByTime(15000 * 4)); // أربعُ دوراتٍ والجوابُ لم يصل
        await flush();
        expect(slow).toHaveBeenCalledTimes(1);

        await act(async () => calls[0].answer('v1')); // وصل — ولم يتغيّر
        await flush();
        await act(async () => vi.advanceTimersByTime(15000));
        await flush();
        expect(slow).toHaveBeenCalledTimes(2); // والدورةُ التالية تسأل من جديد
        expect(router.reload).not.toHaveBeenCalled();
    });

    it('a user navigation aborts the stamp ask in flight, and its late answer reloads nothing', async () => {
        const { slow, calls } = slowStamp();
        renderHook(() => useLiveRefresh({ only: ['totals'], interval: 15000 }));
        await act(async () => vi.advanceTimersByTime(15000));
        await flush();
        expect(slow).toHaveBeenCalledTimes(1);

        act(() => handlers.start?.forEach((h) => h())); // المستخدمُ اختار فترةً أخرى
        expect(calls[0].signal?.aborted).toBe(true);
        await act(async () => calls[0].answer('v2')); // جوابٌ متأخّرٌ بختمٍ جديد
        await flush();
        expect(router.reload).not.toHaveBeenCalled();
    });

    it('even a connection that ignores the abort cannot land a late answer after a navigation', async () => {
        const { calls } = slowStamp(false);
        renderHook(() => useLiveRefresh({ only: ['totals'], interval: 15000 }));
        await act(async () => vi.advanceTimersByTime(15000));
        await flush();

        act(() => handlers.start?.forEach((h) => h()));
        act(() => handlers.finish?.forEach((h) => h())); // انتهى التنقّل
        await act(async () => calls[0].answer('v2')); // ثمّ وصل جوابُ السؤال القديم
        await flush();
        expect(router.reload).not.toHaveBeenCalled();
    });

    it('midnight does not wait for a hanging stamp ask — the period rolls over anyway', async () => {
        const { slow } = slowStamp();
        renderHook(() => useLiveRefresh({ only: ['totals', 'period'], interval: 15000, boundary: '2026-12-09T00:00:00+04:00' }));
        await act(async () => vi.advanceTimersByTime(15000)); // 23:59:45 — سؤالٌ معلّق
        await flush();
        expect(slow).toHaveBeenCalledTimes(1);

        await act(async () => vi.advanceTimersByTime(17000)); // 00:00:02
        await flush();
        expect(router.reload).toHaveBeenCalledTimes(1);
        expect(slow).toHaveBeenCalledTimes(1);
    });

    it('leaving the page aborts the stamp ask, and nothing reloads after it', async () => {
        const { slow, calls } = slowStamp();
        const view = renderHook(() => useLiveRefresh({ only: ['totals'], interval: 15000 }));
        await act(async () => vi.advanceTimersByTime(15000));
        await flush();
        expect(slow).toHaveBeenCalledTimes(1);

        view.unmount();
        expect(calls[0].signal?.aborted).toBe(true);
        await act(async () => calls[0].answer('v2'));
        await act(async () => vi.advanceTimersByTime(60000));
        await flush();
        expect(router.reload).not.toHaveBeenCalled();
        expect(slow).toHaveBeenCalledTimes(1);
    });

    it('a withdrawn permission or an ended session reopens the page from the server — nothing stale stays behind', async () => {
        const reloadPage = vi.fn();
        const original = window.location;
        Object.defineProperty(window, 'location', { configurable: true, value: { ...original, reload: reloadPage } });
        try {
            renderHook(() => useLiveRefresh({ only: ['payroll'], interval: 15000 }));
            serverStamp = 'v2';
            await act(async () => vi.advanceTimersByTime(15000));
            await flush();
            const opts = vi.mocked(router.reload).mock.calls[0][0] as NonNullable<typeof pending>;

            expect(opts.onHttpException?.({ status: 500 })).toBe(false); // خطأٌ عابر: لا نافذة، والدورةُ التالية
            expect(reloadPage).not.toHaveBeenCalled();

            for (const status of [403, 401, 419]) {
                expect(opts.onHttpException?.({ status })).toBe(false);
            }
            expect(reloadPage).toHaveBeenCalledTimes(3);
        } finally {
            Object.defineProperty(window, 'location', { configurable: true, value: original });
        }
    });

    it('a safety refresh comes after a few quiet minutes even if no write was seen', async () => {
        renderHook(() => useLiveRefresh({ only: ['totals'], interval: 30000 }));
        await act(async () => vi.advanceTimersByTime(SAFETY_MS + 30000));
        await flush();
        expect(router.reload).toHaveBeenCalled();
    });
});
