import { act, render, screen } from '@testing-library/react';
import { router } from '@inertiajs/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WhatsappBilling, { type MerchantBilling } from '@/Components/WhatsappBilling';
import { GAP_MS, LATER_MS, TRIES } from '@/hooks/useBillingWatch';

/** يضيف التاجرُ بطاقته عند Meta ويعود: يعمل رقمُه بلا زرّ — ولا يُسأل أكثر ممّا يلزم، ولا يُقال «اشتغل» إلّا حين يقوله الخادم */
const WAITS: MerchantBilling = { state: 'problem', label: 'مشكلة', account: '610', owner: null, text: 'لا بطاقة', who: 'merchant', trial: false, self: true, watch: true, may_request: true, may_retry: false, requested_at: null, proven_at: null };
const ask = vi.fn();
const answer = (state: string) => ask.mockResolvedValue({ ok: true, json: async () => ({ state }) });
const hide = (hidden: boolean) => vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden);
const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const back = () => act(async () => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); await vi.advanceTimersByTimeAsync(0); });
const show = (over: Partial<MerchantBilling> = {}, mayManage = true) => render(<WhatsappBilling billing={{ ...WAITS, ...over }} mayManage={mayManage} kind="business_app" />);

beforeEach(() => { vi.useFakeTimers(); ask.mockReset(); vi.stubGlobal('fetch', ask); vi.mocked(router.reload).mockClear(); hide(false); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('البطاقةُ تُعرف وحدها', () => {
    it('يُسأل حين تُفتح الصفحة وحين يعود من Meta، وتتجدّد الصفحةُ حين تقول نعم', async () => {
        answer('waiting');
        show();
        await pass(0);
        expect(ask).toHaveBeenCalledTimes(1);
        expect(JSON.parse(ask.mock.calls[0][1].body)).toEqual({ kind: 'business_app' });
        expect(router.reload).not.toHaveBeenCalled();
        expect(screen.getByTestId('wa-billing-watch')).toHaveTextContent('نتحقق من بطاقتك تلقائيًا');
        expect(screen.getByTestId('wa-billing-request')).toHaveTextContent('تحقق الآن');

        hide(true);
        await pass(GAP_MS);
        answer('ready');
        hide(false);
        await back();
        expect(ask).toHaveBeenCalledTimes(2);
        expect(router.reload).toHaveBeenCalledTimes(1);
    });

    it('لا يُسأل مرّتين متقاربتين، ولا والتبويبُ مخفيّ، ولا بلا نهاية', async () => {
        answer('waiting');
        show();
        await pass(0);
        await back();
        await back();
        expect(ask).toHaveBeenCalledTimes(1);
        hide(true);
        await pass(LATER_MS * 3);
        expect(ask).toHaveBeenCalledTimes(1);
        hide(false);
        await pass(LATER_MS * (TRIES + 10));
        expect(ask).toHaveBeenCalledTimes(TRIES);
    });

    it('انقطع الاتصال أو رُدّ السؤال: لا خطأ ولا تجديد، والزرُّ باقٍ', async () => {
        ask.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ ok: false });
        show();
        await pass(0);
        await pass(LATER_MS);
        expect(ask).toHaveBeenCalledTimes(2);
        expect(router.reload).not.toHaveBeenCalled();
        expect(screen.getByTestId('wa-billing-request')).toBeEnabled();
    });

    it('ترك الصفحة والسؤالُ في الطريق: لا يُبنى على جوابه', async () => {
        let done: (v: unknown) => void = () => {};
        ask.mockReturnValue(new Promise((r) => { done = r; }));
        const { unmount } = show();
        await pass(0);
        unmount();
        done({ ok: true, json: async () => ({ state: 'ready' }) });
        await pass(0);
        expect(router.reload).not.toHaveBeenCalled();
    });

    it.each([['من ثبت', { watch: false, state: 'proven' as const }, true], ['من ليس له أن يدير', {}, false]])('%s: لا يُسأل عنه', async (_, over, manage) => {
        show(over, manage);
        await pass(LATER_MS);
        expect(ask).not.toHaveBeenCalled();
    });
});
