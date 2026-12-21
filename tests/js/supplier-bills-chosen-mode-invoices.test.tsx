import { useRef, useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

const posted: { url: string; data: Record<string, unknown> }[] = [];

vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@inertiajs/react');

    const useForm = (initial: Record<string, unknown>) => {
        const [data, setState] = useState(initial);
        const shape = useRef<((d: Record<string, unknown>) => Record<string, unknown>) | null>(null);
        const setData = (key: unknown, value?: unknown) =>
            setState((d) => (typeof key === 'object' ? (key as Record<string, unknown>) : { ...d, [key as string]: value }));

        return {
            data, errors: {} as Record<string, string>, processing: false, setData,
            post: (url: string) => posted.push({ url, data: shape.current ? shape.current(data) : data }),
            put: () => {}, delete: () => {}, reset: () => {}, clearErrors: () => {},
            transform: (fn: (d: Record<string, unknown>) => Record<string, unknown>) => {
                shape.current = fn;
            },
        };
    };

    return {
        ...actual,
        usePage: () => ({ props: pageProps, url: '/', component: 'Test' }),
        router: { reload: vi.fn(), get: vi.fn(), post: vi.fn(), delete: vi.fn(), visit: vi.fn(), on: vi.fn(() => () => {}) },
        Head: () => null,
        useForm,
    };
});

vi.mock('@/Components/Field', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@/Components/Field');

    return {
        ...actual,
        Select: ({ options, value, onChange, placeholder, id }: { id?: string; options: { label: string; value: string | number; disabled?: boolean }[]; value?: string | number | null; onChange?: (e: { target: { value: string; name: string } }) => void; placeholder?: string }) => (
            <select id={id} value={value == null ? '' : String(value)} onChange={(e) => onChange?.({ target: { value: e.target.value, name: '' } })}>
                {placeholder !== undefined && <option value="">{placeholder}</option>}
                {options.map((o) => (
                    <option key={o.value} value={String(o.value)} disabled={o.disabled}>{o.label}</option>
                ))}
            </select>
        ),
    };
});

vi.mock('@/Layouts/AdminLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

const Invoices = (await import('@/Pages/Admin/Purchases/Invoices')).default;

/**
 * قائمةُ سندات الموردين لمتجرٍ اختار طريقتَه — الحالةُ والطبيعةُ والحسابُ والتسوية، ونموذجٌ بطبيعته.
 * ومن لم يختر: لا زرَّ ولا عمودَ جديد (إلّا «إعدادات المشتريات» لمن يملك تغييرها).
 */
const bill = (over: Record<string, unknown> = {}) => ({
    state: 'مستحق', nature: 'operating', branch: 'الرئيسي', branch_id: 1, account: 'بنك مسقط', paid: 0, remaining: 300,
    approved_at: '2027-02-01', last_paid_at: null, settlement: { id: 5, month: '2027-01', sequence: 1, supplementary: false }, ...over,
});

const row = {
    id: 9, supplier: 'ورد الخليج', supplier_id: 1, reference: 'S-2001', order: null, order_id: null,
    issued_at: '2027-01-10', due_at: null, subtotal: 300, tax: 0, total: 300, paid: 0, outstanding: 300,
    status: 'غير مدفوع', approval_status: 'معتمد', match_status: 'مطابق', match_notes: [], override_reason: null,
    rejection_reason: null, attachment: null, received_value: null, order_total: null, overdue: false, notes: null, can_delete: false,
};

const page = (mode: 'monthly' | 'direct') => ({
    mode, since: '2027-02-01T10:00:00+04:00',
    states: ['مسودة', 'معتمد', 'ضمن التسوية الشهرية', 'مستحق', 'مدفوع جزئيًا', 'مدفوع بالكامل', 'ملغى', 'مرفوض'],
    natures: [
        { value: 'stock', label: 'مشتريات مخزونية', available: true, note: null },
        { value: 'operating', label: 'مصروفات تشغيلية', available: true, note: null },
        { value: 'direct_nonstock', label: 'مشتريات مباشرة غير مخزونية', available: true, note: null },
        { value: 'boutique', label: 'بضاعة بوتيك', available: false, note: 'تُسدَّد بورقة البوتيك' },
        { value: 'fixed_asset', label: 'أصول ثابتة', available: false, note: 'سجّلها من الأصول الثابتة' },
    ],
    branches: [{ value: '1', label: 'الرئيسي' }], banks: [{ value: '7', label: 'بنك مسقط', primary: true }],
    expenseTypes: ['إيجار'], taxRate: 5, canReverse: true,
    banner: { id: 5, month: '2027-01', supplementary: false, due: 300, count: 2, needs_approval: true },
});

function props(over: Record<string, unknown>, may: Record<string, boolean> = {}) {
    Object.keys(pageProps).forEach((k) => k !== 'translations' && k !== 'context' && delete (pageProps as Record<string, unknown>)[k]);
    Object.assign(pageProps, {
        translations: {}, locale: 'ar',
        auth: { abilities: [], mayActions: [], user: { id: 3, businessId: 9 } },
        invoices: [{ ...row, bill: bill() }],
        pagination: { current_page: 1, last_page: 1, from: 1, to: 1, total: 1, prev_page_url: null, next_page_url: null },
        filters: {}, sorts: [], suppliers: [{ value: 1, label: 'ورد الخليج' }], orders: [],
        summary: { count: 1, outstanding: 300, overdue: 0, overdue_value: 0 }, today: '2027-02-10', pendingCount: 0,
        canApprove: true, canOverride: true, canReject: true, canCreate: true, canPay: true, canSeeAttachment: true,
        ...may, ...over,
    });
}

beforeEach(() => {
    posted.length = 0;
    sessionStorage.clear();
});

describe('متجرٌ اختار «التسوية الشهرية»', () => {
    beforeEach(() => props({ supplierBills: page('monthly') }));

    it('الحالةُ المعروضة من الخادم والطبيعةُ والفرعُ والحسابُ ورابطُ التسوية', () => {
        render(<Invoices />);

        expect(screen.getByText('مستحق', { selector: 'span' })).toBeInTheDocument();
        expect(screen.getByText('مصروفات تشغيلية')).toBeInTheDocument();
        expect(screen.getByText('بنك مسقط')).toBeInTheDocument();
        const link = screen.getByRole('link', { name: /عرض التسوية الشهرية/ });
        expect(link).toHaveAttribute('href', '/admin.purchases.settlements.show/5');
        // وعمودُها لا يضيق حتى يلتفّ على أسطرٍ كثيرة
        expect(link.className).toMatch(/min-w-\[12rem\]/);
    });

    it('وتنبيهُ تسوية الشهر الماضي الجاهزة برابطها', () => {
        render(<Invoices />);

        expect(screen.getByRole('status')).toHaveTextContent(/جاهزة للاعتماد/);
        expect(screen.getAllByRole('link', { name: /عرض التسوية$/ })[0]).toHaveAttribute('href', '/admin.purchases.settlements.show/5');
    });

    it('وزرّا «سند مشتريات مخزونية» و«التسويات الشهرية» و«إعدادات المشتريات»', () => {
        render(<Invoices />);

        expect(screen.getByRole('button', { name: /سند مشتريات مخزونية/ })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /التسويات الشهرية/ })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /إعدادات المشتريات/ })).toBeInTheDocument();
    });

    it('نموذجُ السند: البوتيكُ والأصولُ الثابتة معطَّلان بإرشادهما، والحفظُ بلا طبيعةٍ معطَّل', async () => {
        const user = userEvent.setup();
        render(<Invoices />);
        await user.click(screen.getByRole('button', { name: /سند جديد/ }));
        const dialog = screen.getByRole('dialog');

        const nature = within(dialog).getByLabelText(/طبيعة الشراء/);
        expect(within(nature).getByRole('option', { name: /بضاعة بوتيك/ })).toBeDisabled();
        expect(within(nature).getByRole('option', { name: /أصول ثابتة/ })).toBeDisabled();
        expect(within(nature).queryByRole('option', { name: 'مشتريات مخزونية' })).not.toBeInTheDocument();
        expect(within(dialog).getByRole('button', { name: 'حفظ' })).toBeDisabled();
        // والشهريُّ لا حسابَ ماليًّا فيه ولا «اعتماد وسداد»
        expect(within(dialog).queryByRole('button', { name: /اعتماد وسداد/ })).not.toBeInTheDocument();
        expect(within(dialog).getByRole('button', { name: /حفظ واعتماد/ })).toBeInTheDocument();
    });

    it('«حفظ واعتماد» يرسل الطبيعةَ والنوعَ مع approve_now — بلا سدادٍ ولا مفتاح', async () => {
        const user = userEvent.setup();
        render(<Invoices />);
        await user.click(screen.getByRole('button', { name: /سند جديد/ }));
        const d = screen.getByRole('dialog');
        await user.selectOptions(within(d).getByLabelText(/^المورّد/), '1');
        await user.type(within(d).getByLabelText(/رقم سند المورّد/), 'R-1');
        await user.type(within(d).getByLabelText(/المبلغ قبل الضريبة/), '120');
        await user.selectOptions(within(d).getByLabelText(/طبيعة الشراء/), 'operating');
        await user.selectOptions(within(d).getByLabelText(/نوع المصروف/), 'إيجار');
        await user.click(within(d).getByRole('button', { name: /حفظ واعتماد/ }));

        expect(posted[0].url).toContain('purchases.invoices.store');
        expect(posted[0].data).toMatchObject({ purchase_nature: 'operating', expense_type: 'إيجار', approve_now: 1, supplier_ref: 'R-1' });
        expect(posted[0].data).not.toHaveProperty('pay_now');
        expect(posted[0].data).not.toHaveProperty('request_key');
    });
});

describe('متجرٌ اختار «الصرف المباشر»', () => {
    beforeEach(() => props({ supplierBills: page('direct'), saudPurchases: { banks: [{ value: '7', label: 'بنك مسقط', primary: true }] } }));

    async function fill() {
        const user = userEvent.setup();
        render(<Invoices />);
        await user.click(screen.getByRole('button', { name: /سند جديد/ }));
        const d = screen.getByRole('dialog');
        await user.selectOptions(within(d).getByLabelText(/^المورّد/), '1');
        await user.type(within(d).getByLabelText(/رقم سند المورّد/), 'D-1');
        await user.type(within(d).getByLabelText(/المبلغ قبل الضريبة/), '80');
        await user.selectOptions(within(d).getByLabelText(/طبيعة الشراء/), 'direct_nonstock');

        return { user, d };
    }

    it('«اعتماد وسداد» يرسل الحسابَ ومفتاحَ المحاولة', async () => {
        const { user, d } = await fill();
        await user.click(within(d).getByRole('button', { name: /اعتماد وسداد/ }));

        expect(posted[0].data).toMatchObject({ purchase_nature: 'direct_nonstock', approve_now: 1, pay_now: 1, pay_from: 'bank', bank_account_id: '7' });
        expect(typeof posted[0].data.request_key).toBe('string');
    });

    it('والمفتاحُ نفسُه عند إعادة الإرسال بالمدخلات نفسِها', async () => {
        const { user, d } = await fill();
        await user.click(within(d).getByRole('button', { name: /اعتماد وسداد/ }));
        await user.click(within(d).getByRole('button', { name: /اعتماد وسداد/ }));

        expect(posted[0].data.request_key).toBe(posted[1].data.request_key);
    });

    it('ومن لا يملك السدادَ لا يرى «اعتماد وسداد» — الاعتمادُ لا يعني السداد', async () => {
        props({ supplierBills: page('direct'), saudPurchases: { banks: [] } }, { canPay: false });
        const user = userEvent.setup();
        render(<Invoices />);
        await user.click(screen.getByRole('button', { name: /سند جديد/ }));
        const d = screen.getByRole('dialog');

        expect(within(d).queryByRole('button', { name: /اعتماد وسداد/ })).not.toBeInTheDocument();
        expect(within(d).getByRole('button', { name: /حفظ واعتماد/ })).toBeInTheDocument();
    });
});

describe('متجرٌ لم يختر', () => {
    it('لا عمودَ ولا زرَّ جديد — و«إعدادات المشتريات» لمن يملك التغيير فقط', () => {
        props({ invoices: [row] });
        const { unmount } = render(<Invoices />);

        expect(screen.queryByRole('button', { name: /سند مشتريات مخزونية/ })).not.toBeInTheDocument();
        expect(screen.queryByRole('link', { name: /التسويات الشهرية/ })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /إعدادات المشتريات/ })).not.toBeInTheDocument();
        expect(screen.getByText('الاعتماد')).toBeInTheDocument();
        unmount();

        props({ invoices: [row], auth: { abilities: [], mayActions: ['accountingPolicy.toggle'], user: { id: 3, businessId: 9 } } });
        render(<Invoices />);
        expect(screen.getByRole('button', { name: /إعدادات المشتريات/ })).toBeInTheDocument();
    });

    it('ونموذجُه يحتفظ بحقل أمر الشراء ولا يحمل حقول الطبيعة', async () => {
        props({ invoices: [row] });
        const user = userEvent.setup();
        render(<Invoices />);
        await user.click(screen.getByRole('button', { name: /سند جديد/ }));
        const d = screen.getByRole('dialog');

        expect(within(d).getByText('أمر الشراء')).toBeInTheDocument();
        expect(within(d).queryByText('طبيعة الشراء')).not.toBeInTheDocument();
        expect(within(d).queryByRole('button', { name: /حفظ واعتماد/ })).not.toBeInTheDocument();
    });
});

describe('الجوّال والتسمية', () => {
    beforeEach(() => props({ supplierBills: page('monthly') }));

    it('المبلغ والحالة بلا إخفاء، والأعمدة الثانويّة تُخفى تحت sm', () => {
        render(<Invoices />);

        const head = (name: RegExp) => screen.getAllByRole('columnheader').find((h) => name.test(h.textContent ?? '')) ?? (() => { throw new Error(String(name) + ' in ' + screen.getAllByRole('columnheader').map((h) => h.textContent).join('|')); })();
        for (const secondary of [/^المورّد/, /^التاريخ/, /الاستحقاق/, /الطبيعة والفرع/, /الحساب المالي/, /المدفوع/, /الاعتماد والسداد/, /التسوية/]) {
            expect(head(secondary).className).toContain('hidden');
            expect(head(secondary).className).toContain('sm:table-cell');
        }
        for (const primary of [/الإجمالي/, /المستحقّ/, /الحالة/]) {
            expect(head(primary).className).not.toContain('hidden');
        }
    });

    it('ملغى يُعرض Cancelled لا Revoked ولا يُغيَّر المفتاحُ المشترك', async () => {
        const { stateLabel } = await import('@/lib/supplier-bills');

        expect(stateLabel('ملغى')).toBe('ملغي');
        expect(stateLabel('مرفوض')).toBe('مرفوض');
    });
});
