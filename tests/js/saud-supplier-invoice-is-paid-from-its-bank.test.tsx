import { useRef, useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

/** ما أرسلته نماذجُ الصفحة بعد `transform` — `useForm` يُبدَّل بما يسجّل ولا يرسل */
const posted: { url: string; data: Record<string, unknown> }[] = [];

vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@inertiajs/react');

    const useForm = (initial: Record<string, unknown>) => {
        const [data, setState] = useState(initial);
        const shape = useRef<((d: Record<string, unknown>) => Record<string, unknown>) | null>(null);
        const setData = (key: unknown, value?: unknown) =>
            setState((d) => (typeof key === 'object' ? (key as Record<string, unknown>) : { ...d, [key as string]: value }));

        return {
            data,
            errors: {} as Record<string, string>,
            processing: false,
            setData,
            post: (url: string) => posted.push({ url, data: shape.current ? shape.current(data) : data }),
            put: () => {},
            delete: () => {},
            reset: () => {},
            clearErrors: () => {},
            transform: (fn: (d: Record<string, unknown>) => Record<string, unknown>) => {
                shape.current = fn;
            },
        };
    };

    return {
        ...actual,
        usePage: () => ({ props: pageProps, url: '/', component: 'Test' }),
        Head: () => null,
        useForm,
    };
});

/*
 * ‏قائمةُ Radix تُبدَّل بـ<select> أصليّة بالعقد نفسِه (`value` و`onChange` و`options`
 * و`placeholder`) — كما في `a-product-says-which-boutique-owns-it`.
 */
vi.mock('@/Components/Field', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@/Components/Field');

    return {
        ...actual,
        Select: ({
            options,
            value,
            onChange,
            placeholder,
        }: {
            options: { label: string; value: string | number }[];
            value?: string | number | null;
            onChange?: (e: { target: { value: string; name: string } }) => void;
            placeholder?: string;
        }) => (
            <select
                value={value == null ? '' : String(value)}
                onChange={(e) => onChange?.({ target: { value: e.target.value, name: '' } })}
            >
                {placeholder !== undefined && <option value="">{placeholder}</option>}
                {options.map((o) => (
                    <option key={o.value} value={String(o.value)}>
                        {o.label}
                    </option>
                ))}
            </select>
        ),
    };
});

vi.mock('@/Layouts/AdminLayout', () => ({
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const SupplierInvoices = (await import('@/Pages/Admin/Purchases/Invoices')).default;

/**
 * سدادُ سندٍ آجلٍ من قائمة السندات — في متجر سعود — يخرج من البنك المحفوظ على السند.
 *
 * البنكُ اختير عند الاعتماد وحُفظ عليه. فالقائمةُ لا تُرسل «أوّلَ بنك» من عندها: ما لم يُغيَّر
 * الاختيارُ يُرسَل فارغًا، والخادمُ يقرأ بنكَ السند (`SaudPurchases::pay`).
 */
const row = {
    id: 9, supplier: 'ورد الخليج', supplier_id: 1, reference: 'S-2001', order: null, order_id: null,
    issued_at: '2027-02-10', due_at: null, subtotal: 300, tax: 0, total: 300, paid: 0, outstanding: 300,
    status: 'غير مدفوع', approval_status: 'معتمد', match_status: 'مطابق', match_notes: [], override_reason: null,
    rejection_reason: null, attachment: null, received_value: null, order_total: null, overdue: false, notes: null,
    can_delete: false,
};

beforeEach(() => {
    posted.length = 0;
    Object.assign(pageProps, {
        translations: {},
        invoices: [row],
        pagination: { current_page: 1, last_page: 1, from: 1, to: 1, total: 1, prev_page_url: null, next_page_url: null },
        filters: {},
        sorts: [],
        suppliers: [{ value: 1, label: 'ورد الخليج' }],
        orders: [],
        summary: { count: 1, outstanding: 300, overdue: 0, overdue_value: 0 },
        today: '2027-02-10',
        pendingCount: 0,
        canApprove: true,
        canOverride: true,
        canReject: true,
        canCreate: true,
        canPay: true,
        canSeeAttachment: true,
        saudPurchases: {
            banks: [
                { value: '1', label: 'بنك مسقط', primary: true },
                { value: '2', label: 'بنك ظفار', primary: false },
            ],
        },
    });
});

async function openPay() {
    const user = userEvent.setup();
    render(<SupplierInvoices />);
    await user.click(screen.getByRole('button', { name: 'سداد' }));
    const dialog = screen.getByRole('dialog');
    await user.selectOptions(within(dialog).getAllByRole('combobox')[0], 'bank');

    return { user, dialog };
}

describe('سدادُ سندٍ آجلٍ من القائمة — متجر سعود', () => {
    it('لا يُرسل أوّلَ بنكٍ من عنده: بنكُ السند يختاره الخادم', async () => {
        const { user, dialog } = await openPay();
        await user.click(within(dialog).getByRole('button', { name: /تسجيل السداد/ }));

        expect(posted.at(-1)?.data).toMatchObject({ from: 'bank', bank_account_id: null });
    });

    it('ويُرسل البنكَ الذي اختاره صراحةً', async () => {
        const { user, dialog } = await openPay();
        await user.selectOptions(within(dialog).getAllByRole('combobox').at(-1)!, '2');
        await user.click(within(dialog).getByRole('button', { name: /تسجيل السداد/ }));

        expect(posted.at(-1)?.data).toMatchObject({ from: 'bank', bank_account_id: '2' });
    });
});
