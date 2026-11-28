import { useRef, useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

/**
 * رمزُ نموذج الإصدار يبقى حتّى يُرى النجاح — من جهة الشاشة.
 *
 * ═══ ما يُحرس ═══
 *
 * الخادمُ يولّد `form_token` مع كلّ عرضٍ للصفحة. فإصدارٌ مع تحصيلٍ ضاع ردُّه، ثمّ
 * تحديثٌ وإعادةُ كتابة، كان يحمل رمزًا جديدًا فيُصدر فاتورةً ثانيةً بتحصيلٍ ثانٍ
 * والموظّفُ لا يعلم أنّ الأولى كُتبت.
 *
 *   - الرمزُ المرسَل يبقى في ذاكرة الجلسة لهذا المتجر والمستخدم، فالإرسالُ بعد
 *     التحديث (وحدةٌ تُحمَّل من جديد برمزٍ جديد من الخادم) يحمل الأوّل.
 *   - ويُمحى حين يُرى ردُّ النجاح، فالفاتورةُ التالية برمزها الجديد.
 *   - وذاكرةُ الجلسة الممنوعة لا توقفه: يبقى في ذاكرة الصفحة.
 *
 * والخادمُ يردّ الفاتورةَ الأولى برمزها (`AnInvoiceIsCollectedOnceAndNeverPastWhatItOwesTest`).
 */

const sent: { url: string; payload: Record<string, unknown>; done: () => void }[] = [];

vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@inertiajs/react');

    const useForm = (initial: Record<string, unknown>) => {
        const [data, setData] = useState(initial);
        const shape = useRef<(d: Record<string, unknown>) => Record<string, unknown>>((d) => d);

        // والردُّ لا يصل حتّى يُنادى `done` — فإن لم يُنادَ فقد ضاع
        const send = (url: string, options?: { onSuccess?: () => void }) => {
            sent.push({ url, payload: shape.current({ ...data }), done: () => options?.onSuccess?.() });
        };

        return {
            data,
            errors: {},
            processing: false,
            setData: (key: unknown, value?: unknown) =>
                setData((d) => (typeof key === 'string' ? { ...d, [key]: value } : { ...d, ...(key as Record<string, unknown>) })),
            transform: (fn: (d: Record<string, unknown>) => Record<string, unknown>) => {
                shape.current = fn;
            },
            post: send,
            put: send,
            reset: () => setData(initial),
            clearErrors: () => {},
            setError: () => {},
        };
    };

    return {
        ...actual,
        usePage: () => ({ props: pageProps, url: '/', component: 'Test' }),
        router: { visit: vi.fn(), get: vi.fn(), post: vi.fn(), reload: vi.fn(), on: vi.fn() },
        Head: () => null,
        useForm,
    };
});

vi.mock('@/Layouts/AdminLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/Components/PaperFrame', () => ({ default: () => null }));

const props = (token: string) => ({
    customers: [],
    products: [{ id: 1, name: 'بوكيه ورد', sku: 'FLW-1', barcode: null, price: 20 }],
    catalog_truncated: false,
    addons: [],
    addons_truncated: false,
    tax_rate: 5,
    tax_inclusive: false,
    today: '2026-10-19',
    may: { issue: true, cancel: true, credit_note: true, pay: true, brand: false, payment_link: false },
    methods: ['آجل', 'نقدي'],
    bank_methods: [],
    bank_accounts: [],
    new_customer_id: null,
    default_customer_id: null,
    branding: { display_name: '', language: 'ar', header: '', footer: '', font: 'md', logo: null, default_customer_id: null, legal_name: 'ورود' },
    payment_links_ready: false,
    form_token: token,
});

const signIn = (businessId: number, userId: number) => {
    for (const k of Object.keys(pageProps)) delete (pageProps as Record<string, unknown>)[k];
    Object.assign(pageProps, {
        translations: {}, context: { currency: { code: 'OMR', symbol: 'ر.ع', decimals: 3 } },
        auth: { abilities: [], mayActions: [], user: { id: userId, businessId } }, flash: { toast: null, status: null }, errors: {},
    });
};

type CreatePage = typeof import('@/Pages/Admin/CustomerInvoices/Create').default;

/** الصفحةُ كما يرسمها الخادم برمزٍ من عنده — وتُصدر */
const issueWith = async (Create: CreatePage, token: string) => {
    const view = render(<Create {...(props(token) as unknown as React.ComponentProps<CreatePage>)} />);
    await userEvent.setup().click(screen.getByRole('button', { name: /^إصدار الفاتورة$/ }));
    view.unmount();

    return sent[sent.length - 1];
};

/** تحديثُ الصفحة: الوحدةُ تُحمَّل من جديد، وذاكرةُ الجلسة باقية */
const reloadPage = async (): Promise<CreatePage> => {
    vi.resetModules();

    return (await import('@/Pages/Admin/CustomerInvoices/Create')).default;
};

beforeAll(() => {
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ html: '' }))) as never;
});

beforeEach(() => {
    sent.length = 0;
    sessionStorage.clear();
    signIn(3, 11);
});

describe('رمزُ نموذج الإصدار بعد ردٍّ ضاع', () => {
    it('أُصدرت وضاع الردّ، ثمّ حُدّثت الصفحة برمزٍ جديد: الإرسالُ التالي يحمل الرمزَ الأوّل', async () => {
        const first = await issueWith(await reloadPage(), 'tok-first');
        expect(first.url).toBe('/admin/customer-invoices');
        expect(first.payload.form_token).toBe('tok-first');

        const again = await issueWith(await reloadPage(), 'tok-after-refresh');
        expect(again.payload.form_token).toBe('tok-first');
    });

    it('ورُئي النجاح: يُمحى، فالفاتورةُ التالية برمزها الجديد', async () => {
        const first = await issueWith(await reloadPage(), 'tok-first');
        first.done();
        expect(Object.keys({ ...sessionStorage }).filter((k) => k.startsWith('abaad.collect.pending'))).toHaveLength(0);

        const next = await issueWith(await reloadPage(), 'tok-next');
        expect(next.payload.form_token).toBe('tok-next');
    });

    it('ولكلّ متجرٍ ومستخدمٍ رمزُه المعلَّق', async () => {
        await issueWith(await reloadPage(), 'tok-shop-3');

        signIn(4, 11);
        const otherShop = await issueWith(await reloadPage(), 'tok-shop-4');
        expect(otherShop.payload.form_token).toBe('tok-shop-4');

        signIn(3, 12);
        const otherUser = await issueWith(await reloadPage(), 'tok-user-12');
        expect(otherUser.payload.form_token).toBe('tok-user-12');
    });

    it('وذاكرةُ الجلسة الممنوعة: يبقى الرمزُ في ذاكرة الصفحة، ولا يتوقّف الإصدار', async () => {
        const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('blocked');
        });
        const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new Error('blocked');
        });

        const Create = await reloadPage();
        const first = await issueWith(Create, 'tok-first');
        const again = await issueWith(Create, 'tok-second-render');

        expect(first.payload.form_token).toBe('tok-first');
        expect(again.payload.form_token).toBe('tok-first');
        get.mockRestore();
        set.mockRestore();
    });
});
