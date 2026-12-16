import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PlatformInvoiceWorkbench from '@/Components/PlatformInvoiceWorkbench';
import './setup';

/**
 * مكتبُ فاتورة أبعاد: البياناتُ والمعاينةُ جنبًا إلى جنب، وعلى الجوّال تبديلٌ بينهما.
 * والمعاينةُ من الخادم بعد ٤٠٠ مللي ثانية، والردُّ المتأخّر الأقدمُ يُسقَط.
 */

const currency = { code: 'OMR', symbol: 'ر.ع', decimals: 3 } as never;

let replies: Array<(v: unknown) => void> = [];
const fetchMock = vi.fn((url: string) => {
    if (String(url).includes('preview-paper')) {
        return new Promise((resolve) => replies.push(resolve));
    }

    return Promise.resolve({ ok: true, json: async () => ({ design: { display_name: '', language: 'ar', header: '', footer: '', font: 'عادي', font_scale: 'عادي', logo: null, legal_name: 'أبعاد', primary: '#111827', accent: '' } }) });
});

const answer = (html: string, total = 10) => ({ ok: true, json: async () => ({ html, size: 'A4', totals: { total } }) });

beforeEach(() => {
    replies = [];
    fetchMock.mockClear();
    vi.stubGlobal('fetch', fetchMock);
});

describe('PlatformInvoiceWorkbench', () => {
    it('toggles between the data pane and the preview on a phone', () => {
        render(
            <PlatformInvoiceWorkbench payload={{ a: 1 }} currency={currency}>
                <p>حقول المعالج</p>
            </PlatformInvoiceWorkbench>,
        );

        const data = screen.getByTestId('workbench-data');
        const preview = screen.getByTestId('workbench-preview');
        expect(screen.getByRole('tab', { name: 'البيانات' })).toHaveAttribute('aria-selected', 'true');
        expect(data).toHaveClass('block');
        expect(preview).toHaveClass('hidden');

        fireEvent.click(screen.getByRole('tab', { name: 'المعاينة' }));

        expect(screen.getByRole('tab', { name: 'المعاينة' })).toHaveAttribute('aria-selected', 'true');
        expect(data).toHaveClass('hidden');
        expect(preview).toHaveClass('block');
        expect(screen.getByText('حقول المعالج')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /تخصيص التصميم/ })).toBeInTheDocument();
    });

    it('draws from the server after the debounce and drops a stale reply', async () => {
        const view = (payload: Record<string, unknown>) => (
            <PlatformInvoiceWorkbench payload={payload} currency={currency} requestId={7}>
                <p>x</p>
            </PlatformInvoiceWorkbench>
        );
        const { rerender } = render(view({ n: 1 }));

        // لا طلبَ قبل مضيّ المهلة
        expect(fetchMock).not.toHaveBeenCalled();
        await waitFor(() => expect(replies).toHaveLength(1), { timeout: 2000 });

        const call = fetchMock.mock.calls[0] as unknown as [string, { body: string }];
        expect(call[0]).toBe('/super-admin.signup-requests.preview-paper');
        expect(JSON.parse(call[1].body)).toEqual({ payload: { n: 1 }, request_id: 7 });

        rerender(view({ n: 2 }));
        await waitFor(() => expect(replies).toHaveLength(2), { timeout: 2000 });

        // الأحدثُ يصل أوّلًا ثمّ الأقدمُ — والورقةُ للأحدث
        await act(async () => {
            replies[1](answer('<p>NEW paper</p>', 20));
        });
        await act(async () => {
            replies[0](answer('<p>OLD paper</p>', 10));
        });

        await waitFor(() => expect(screen.getByText(/20/)).toBeInTheDocument());
        expect(document.querySelector('iframe')?.getAttribute('srcdoc')).toContain('NEW paper');
        expect(document.querySelector('iframe')?.getAttribute('srcdoc')).not.toContain('OLD paper');
    });
});
