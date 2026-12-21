import { useRef, useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

/** ما أرسلته النماذجُ بعد `transform` — `useForm` يُبدَّل بما يسجّل ولا يرسل */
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
            reset: () => {}, clearErrors: () => {},
            transform: (fn: (d: Record<string, unknown>) => Record<string, unknown>) => {
                shape.current = fn;
            },
        };
    };

    return { ...actual, usePage: () => ({ props: pageProps, url: '/', component: 'Test' }), Head: () => null, useForm };
});

vi.mock('@/Components/Field', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@/Components/Field');

    return {
        ...actual,
        Select: ({ options, value, onChange, id }: { id?: string; options: { label: string; value: string | number }[]; value?: string | number | null; onChange?: (e: { target: { value: string; name: string } }) => void }) => (
            <select id={id} value={value == null ? '' : String(value)} onChange={(e) => onChange?.({ target: { value: e.target.value, name: '' } })}>
                {options.map((o) => (
                    <option key={o.value} value={String(o.value)}>{o.label}</option>
                ))}
            </select>
        ),
    };
});

vi.mock('@/Layouts/AdminLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

const SettlementShow = (await import('@/Pages/Admin/Purchases/SettlementShow')).default;

/**
 * صفحةُ تسوية الشهر: الأفعالُ بصلاحياتها المستقلّة، ونافذةُ السداد بتوزيعها الافتراضيّ والمخصَّص.
 */
const inv = (id: number, ref: string, remaining: number, over: Record<string, unknown> = {}) => ({
    id, supplier: 'ورد', supplier_ref: ref, issued_at: '2027-01-10', due_at: null, nature: 'direct_nonstock', branch: 'الرئيسي',
    total: remaining, paid: 0, remaining, cancelled: false, status: 'غير مدفوع', payable: true, ...over,
});

const base = {
    id: 5, month: '2027-01', sequence: 1, supplementary: false, status: 'معتمدة', stored_status: 'معتمدة', ready: true,
    needs_approval: false, count: 3, total: 300, paid: 0, due: 300, approved_at: '2027-02-01T10:00:00+04:00',
    invoices: [inv(21, 'A-OLD', 100), inv(22, 'B-MID', 100), inv(23, 'C-NEW', 100)],
    oldest_first: [21, 22, 23], payments: [],
    banks: [{ value: '7', label: 'بنك مسقط', primary: true }, { value: '8', label: 'بنك ظفار', primary: false }],
};

function show(over: Record<string, unknown> = {}, may: Record<string, boolean> = {}) {
    Object.assign(pageProps, {
        translations: {}, locale: 'ar', errors: {}, today: '2027-02-10',
        auth: { abilities: [], mayActions: [], user: { id: 3, businessId: 9 } },
        canApprove: true, canPay: true, canReverse: true, ...may,
        settlement: { ...base, ...over },
    });

    return render(<SettlementShow />);
}

beforeEach(() => {
    posted.length = 0;
    sessionStorage.clear();
});

describe('أفعالُ التسوية بصلاحياتها', () => {
    it('تسويةٌ جاهزة: «اعتماد التسوية» لمن يعتمد، ولا سداد قبل الاعتماد', () => {
        show({ status: 'مفتوحة', stored_status: 'مفتوحة', needs_approval: true, paid: 0 });

        expect(screen.getByRole('button', { name: /اعتماد التسوية/ })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /سداد المستحق/ })).not.toBeInTheDocument();
    });

    it('ومن لا يملك الاعتمادَ لا يراه ولو كانت جاهزة', () => {
        show({ status: 'مفتوحة', stored_status: 'مفتوحة', needs_approval: true }, { canApprove: false });

        expect(screen.queryByRole('button', { name: /اعتماد التسوية/ })).not.toBeInTheDocument();
    });

    it('معتمدةٌ وعليها مستحقّ: «سداد المستحق» لمن يسدّد فقط — والاعتمادُ لا يعني السداد', () => {
        show({}, { canApprove: true, canPay: false });
        expect(screen.queryByRole('button', { name: /سداد المستحق/ })).not.toBeInTheDocument();
    });

    it('والمسدَّدة كلُّها بلا زرّ سداد', () => {
        show({ status: 'مسدّدة', due: 0, paid: 300 });

        expect(screen.queryByRole('button', { name: /سداد المستحق/ })).not.toBeInTheDocument();
    });

    it('عكسُ الدفعة لمن يملكه، والمعكوسةُ تُعلَّم بلا زرّ', () => {
        show({ payments: [
            { id: 1, paid_at: '2027-02-02', amount: 50, from: 'بنك مسقط', reversed: false, lines: [{ invoice_id: 21, amount: 50, entry_id: 1 }] },
            { id: 2, paid_at: '2027-02-03', amount: 20, from: 'الصندوق', reversed: true, lines: [{ invoice_id: 22, amount: 20, entry_id: 2 }] },
        ] });

        expect(screen.getAllByRole('button', { name: /عكس الدفعة/ })).toHaveLength(1);
        expect(screen.getByText('معكوسة')).toBeInTheDocument();
    });

    it('ولا زرّ عكسٍ بلا صلاحيته', () => {
        show({ payments: [{ id: 1, paid_at: '2027-02-02', amount: 50, from: 'x', reversed: false, lines: [] }] }, { canReverse: false });

        expect(screen.queryByRole('button', { name: /عكس الدفعة/ })).not.toBeInTheDocument();
    });
});

describe('نافذة السداد', () => {
    async function open() {
        const user = userEvent.setup();
        show();
        await user.click(screen.getByRole('button', { name: /سداد المستحق/ }));

        return { user, dialog: screen.getByRole('dialog') };
    }

    it('تفتح بكامل المستحقّ وتوزيعٍ أقدمَ فأقدم، وتُرسل بلا allocations (يوزّع الخادم)', async () => {
        const { user, dialog } = await open();
        await user.click(within(dialog).getByRole('button', { name: /تسجيل السداد/ }));

        expect(posted).toHaveLength(1);
        expect(posted[0].url).toContain('purchases.settlements.pay');
        expect(posted[0].data).toMatchObject({ amount: '300', from: 'bank', bank_account_id: '7', paid_at: '2027-02-10' });
        expect(posted[0].data).not.toHaveProperty('allocations');
        expect(typeof posted[0].data.request_key).toBe('string');
    });

    it('جزئيٌّ: الأقدمُ يُسدَّد أوّلًا ويُعرض', async () => {
        const { user, dialog } = await open();
        const amount = within(dialog).getByLabelText(/^المبلغ/, { selector: '#sp-amount' });
        await user.clear(amount);
        await user.type(amount, '150');

        const rows = within(dialog).getAllByRole('row');
        expect(within(rows[1]).getByText('A-OLD')).toBeInTheDocument();
        expect(rows[1].textContent).toContain('100');
        expect(rows[2].textContent).toContain('50');
        expect(rows[3].textContent).toContain('—');
    });

    it('مبلغٌ فوق القابل للسداد يمنع الزرّ', async () => {
        const { user, dialog } = await open();
        const amount = within(dialog).getByLabelText(/^المبلغ/, { selector: '#sp-amount' });
        await user.clear(amount);
        await user.type(amount, '999');

        expect(within(dialog).getByRole('button', { name: /تسجيل السداد/ })).toBeDisabled();
    });

    it('تخصيصٌ ينقص مجموعُه يمنع ويقول كم ينقص، فإذا استقام أُرسل بالتوزيع', async () => {
        const { user, dialog } = await open();
        const amount = within(dialog).getByLabelText(/^المبلغ/, { selector: '#sp-amount' });
        await user.clear(amount);
        await user.type(amount, '120');
        await user.click(within(dialog).getByRole('checkbox'));

        const fields = within(dialog).getAllByLabelText(/^المبلغ [A-Z]-/);
        // الافتراضيُّ يملأ A-OLD=100 وB-MID=20 — نُنقص الثاني فيختلّ المجموع
        await user.clear(fields[1]);
        await user.type(fields[1], '10');
        expect(within(dialog).getByRole('status')).toHaveTextContent(/ينقص التوزيع/);
        expect(within(dialog).getByRole('button', { name: /تسجيل السداد/ })).toBeDisabled();

        await user.clear(fields[1]);
        await user.type(fields[1], '5');
        await user.clear(fields[2]);
        await user.type(fields[2], '15');
        expect(within(dialog).getByRole('status')).toHaveTextContent(/يساوي المبلغ/);

        await user.click(within(dialog).getByRole('button', { name: /تسجيل السداد/ }));
        expect(posted[0].data.allocations).toEqual([
            { invoice_id: 21, amount: 100 },
            { invoice_id: 22, amount: 5 },
            { invoice_id: 23, amount: 15 },
        ]);
    });

    it('وسندٌ فوق متبقّيه يُعلَّم ويمنع', async () => {
        const { user, dialog } = await open();
        const amount = within(dialog).getByLabelText(/^المبلغ/, { selector: '#sp-amount' });
        await user.clear(amount);
        await user.type(amount, '120');
        await user.click(within(dialog).getByRole('checkbox'));
        const fields = within(dialog).getAllByLabelText(/^المبلغ [A-Z]-/);
        await user.clear(fields[0]);
        await user.type(fields[0], '120');

        expect(within(dialog).getByText('أكبر من متبقّي السند')).toBeInTheDocument();
        expect(within(dialog).getByRole('button', { name: /تسجيل السداد/ })).toBeDisabled();
    });

    it('المفتاحُ نفسُه عند إعادة الإرسال بالمدخلات نفسِها (نقرتان / ردٌّ ضاع)', async () => {
        const { user, dialog } = await open();
        const submit = within(dialog).getByRole('button', { name: /تسجيل السداد/ });
        await user.click(submit);
        await user.click(submit);

        expect(posted).toHaveLength(2);
        expect(posted[0].data.request_key).toBe(posted[1].data.request_key);
    });

    it('ومبلغٌ آخر مفتاحٌ آخر', async () => {
        const { user, dialog } = await open();
        await user.click(within(dialog).getByRole('button', { name: /تسجيل السداد/ }));
        const amount = within(dialog).getByLabelText(/^المبلغ/, { selector: '#sp-amount' });
        await user.clear(amount);
        await user.type(amount, '100');
        await user.click(within(dialog).getByRole('button', { name: /تسجيل السداد/ }));

        expect(posted[0].data.request_key).not.toBe(posted[1].data.request_key);
    });

    it('من الصندوق: لا حسابَ بنكيّ في الطلب', async () => {
        const { user, dialog } = await open();
        await user.selectOptions(within(dialog).getAllByRole('combobox')[0], 'cash');
        await user.click(within(dialog).getByRole('button', { name: /تسجيل السداد/ }));

        expect(posted[0].data.from).toBe('cash');
        expect(posted[0].data).not.toHaveProperty('bank_account_id');
    });
});
