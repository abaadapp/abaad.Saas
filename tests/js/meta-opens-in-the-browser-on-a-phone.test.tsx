import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AFTER_TAP_MS, afterTap, catchMetaWindow, forPhone, keepInBrowser } from '@/lib/metaWindow';
import { isMetaOrigin } from '@/Pages/Admin/Integrations/partials/EmbeddedSignup';

/**
 * من عنده تطبيقُ فيسبوك كان هاتفُه يفتح التطبيقَ بدل نافذة الربط. تُفتح النافذةُ فارغةً في الضغطة ثمّ تنتقل وحدها.
 */

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
const PHONE = 'https://m.facebook.com/v26.0/dialog/oauth?app_id=1&display=touch&extras=%7B%22setup%22%3A%7B%7D%7D';
const DIALOG = 'https://www.facebook.com/v26.0/dialog/oauth?app_id=1&display=popup&extras=%7B%22setup%22%3A%7B%7D%7D';
const agent = (ua: string) => vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua);

function popup() {
    const replace = vi.fn();
    const win = { document: document.implementation.createHTMLDocument(''), location: { replace, href: '' }, setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms), opener: window } as unknown as Window;

    return { win, replace };
}

let open: ReturnType<typeof vi.fn>;
const real = window.open;
beforeEach(() => {
    vi.useFakeTimers();
    open = vi.fn();
    window.open = open as unknown as typeof window.open;
});
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    window.open = real;
});

describe('على الهاتف', () => {
    it('نافذةُ الربط تُفتح فارغةً في الضغطة، وتنتقل بعد أن ينتهي أثرُها، وتبقى الصفحةُ صاحبتَها', () => {
        agent(IPHONE);
        const { win, replace } = popup();
        open.mockReturnValue(win);
        let got: Window | null = null;
        catchMetaWindow(() => { got = window.open(DIALOG, 'f1', 'width=600'); }, isMetaOrigin, 'جارٍ');

        expect(open).toHaveBeenCalledExactlyOnceWith('', 'f1', 'width=600');
        expect(got).toBe(win);
        expect(win.opener).toBe(window);
        vi.advanceTimersByTime(1000);
        expect(replace).not.toHaveBeenCalled();
        vi.advanceTimersByTime(AFTER_TAP_MS - 1000);
        expect(replace).toHaveBeenCalledExactlyOnceWith(PHONE);
        expect(window.open).toBe(open);
    });

    it('ومن نطاق الهاتف الذي لا يخطفه التطبيق، وما عدا نافذةَ الدخول لا يُمسّ', () => {
        expect(forPhone(DIALOG)).toBe(PHONE);
        expect(forPhone(PHONE)).toBe(PHONE);
        for (const other of ['https://business.facebook.com/billing_hub?x=1', 'https://facebook.com.evil.test/dialog/oauth?x=1']) expect(forPhone(other)).toBe(other);
    });

    it('وما ليس لـMeta يُفتح كما هو، ويعود الفتحُ كما كان ولو لم تُفتح نافذة', () => {
        agent(IPHONE);
        catchMetaWindow(() => { window.open('https://facebook.com.evil.test/x'); }, isMetaOrigin, 'جارٍ');
        expect(open.mock.calls[0][0]).toBe('https://facebook.com.evil.test/x');
        vi.advanceTimersByTime(AFTER_TAP_MS);
        expect(window.open).toBe(open);
    });

    it('وربطُ إنستقرام ينتقل بعد أثر الضغطة، وعلى الكمبيوتر حالًا', () => {
        const go = vi.fn();
        const phone = agent(IPHONE);
        afterTap(go);
        vi.advanceTimersByTime(1000);
        expect(go).not.toHaveBeenCalled();
        vi.advanceTimersByTime(AFTER_TAP_MS - 1000);
        expect(go).toHaveBeenCalledTimes(1);
        phone.mockReturnValue('Mozilla/5.0 (Windows NT 10.0) Chrome/140');
        afterTap(go);
        expect(go).toHaveBeenCalledTimes(2);
    });

    it('ونافذةٌ منعها المتصفّح تُردّ كما هي', () => {
        agent(IPHONE);
        open.mockReturnValue(null);
        let got: Window | null | undefined;
        catchMetaWindow(() => { got = window.open(DIALOG); }, isMetaOrigin, 'جارٍ');
        expect(got).toBeNull();
    });

    it('ورابطُ البطاقة مثلها، ولا يبقى له صاحب', () => {
        agent(IPHONE);
        const { win, replace } = popup();
        open.mockReturnValue(win);
        render(<a href="https://business.facebook.com/billing_hub" onClick={(e) => keepInBrowser(e, 'جارٍ')}>بطاقة</a>);
        expect(fireEvent.click(screen.getByText('بطاقة'))).toBe(false);
        vi.advanceTimersByTime(AFTER_TAP_MS);
        expect(replace).toHaveBeenCalledWith('https://business.facebook.com/billing_hub');
        expect(win.opener).toBeNull();
    });
});

describe('على الكمبيوتر', () => {
    it('كما كان: النافذةُ بعنوانها، والرابطُ رابط', () => {
        agent('Mozilla/5.0 (Windows NT 10.0) Chrome/140');
        catchMetaWindow(() => { window.open(DIALOG, 'f1'); }, isMetaOrigin, 'جارٍ');
        expect(open).toHaveBeenCalledExactlyOnceWith(DIALOG, 'f1');
        render(<a href="https://business.facebook.com/billing_hub" onClick={(e) => { keepInBrowser(e, 'جارٍ'); expect(e.isDefaultPrevented()).toBe(false); e.preventDefault(); }}>بطاقة</a>);
        fireEvent.click(screen.getByText('بطاقة'));
        expect(open).toHaveBeenCalledTimes(1);
    });
});
