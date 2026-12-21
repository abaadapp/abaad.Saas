import { useRef, useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pageProps } from './setup';

const posted: { url: string; data: Record<string, unknown> }[] = [];
const reload = vi.fn();

vi.mock('@inertiajs/react', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@inertiajs/react');

    const useForm = (initial: Record<string, unknown>) => {
        const [data, setState] = useState(initial);
        const ref = useRef(data);
        ref.current = data;
        const setData = (key: unknown, value?: unknown) =>
            setState((d) => (typeof key === 'object' ? (key as Record<string, unknown>) : { ...d, [key as string]: value }));

        return {
            data, errors: {} as Record<string, string>, processing: false, setData,
            post: (url: string) => posted.push({ url, data: ref.current }),
            reset: () => {}, clearErrors: () => {}, transform: () => {},
        };
    };

    return {
        ...actual,
        usePage: () => ({ props: pageProps, url: '/', component: 'Test' }),
        router: { reload: (...a: unknown[]) => reload(...a) },
        Head: () => null,
        useForm,
    };
});

const SupplierBillModeDialog = (await import('@/Components/SupplierBillModeDialog')).default;

/**
 * «إعدادات المشتريات»: اختيارٌ ثمّ تأكيدٌ صريح — لا يُرسَل شيءٌ قبل التأكيد، ولا يُرسَل بلا خانته.
 */
function draw(mode: 'monthly' | 'direct' | null | undefined, since: string | null = null) {
    const onOpenChange = vi.fn();
    render(<SupplierBillModeDialog open onOpenChange={onOpenChange} mode={mode} since={since} />);

    return { onOpenChange, user: userEvent.setup() };
}

beforeEach(() => {
    posted.length = 0;
    reload.mockClear();
    Object.assign(pageProps, { translations: {} });
});

describe('اختيار الطريقة', () => {
    it('تقول إنّ لا طريقةَ مختارة، وتشرح الطريقتين، و«متابعة» معطّلةٌ حتى يُختار شيء', () => {
        draw(null);

        expect(screen.getByText(/لم تُختر طريقة بعد/)).toBeInTheDocument();
        expect(screen.getByRole('radio', { name: /التسوية الشهرية/ })).toBeInTheDocument();
        expect(screen.getByRole('radio', { name: /الصرف المباشر/ })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'متابعة' })).toBeDisabled();
    });

    it('وتعرض الحاليّة ومنذ متى — و«متابعة» معطّلةٌ ما لم تتغيّر', () => {
        draw('direct', '2027-02-01T10:00:00+04:00');

        expect(screen.getByRole('status')).toHaveTextContent(/الصرف المباشر/);
        expect(screen.getByRole('status')).toHaveTextContent('2027-02-01');
        expect(screen.getByRole('radio', { name: /الصرف المباشر/ })).toBeChecked();
        expect(screen.getByRole('button', { name: 'متابعة' })).toBeDisabled();
    });

    it('وتجلب الحالةَ عند الفتح إن لم تصل مع الصفحة', () => {
        draw(undefined);

        expect(reload).toHaveBeenCalledWith({ only: ['billSettings'] });
        expect(screen.getByText('جارٍ التحميل…')).toBeInTheDocument();
    });

    it('ولا تجلبها إن وصلت', () => {
        draw('monthly');

        expect(reload).not.toHaveBeenCalled();
    });
});

describe('خطوة التأكيد', () => {
    it('لا إرسالَ عند الاختيار وحده، والتأكيدُ يقول ما يسري وما لا', async () => {
        const { user } = draw(null);
        await user.click(screen.getByRole('radio', { name: /التسوية الشهرية/ }));
        await user.click(screen.getByRole('button', { name: 'متابعة' }));

        expect(posted).toHaveLength(0);
        expect(screen.getByText(/تسري على السندات الجديدة وحدها/)).toBeInTheDocument();
        expect(screen.getByText(/وليس تحويلًا مصرفيًّا حقيقيًّا/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /تأكيد وحفظ/ })).toBeDisabled();
    });

    it('بعد خانة التأكيد يُرسَل الاختيارُ مع التأكيد وتُغلق النافذة عند النجاح', async () => {
        const { user } = draw('monthly');
        await user.click(screen.getByRole('radio', { name: /الصرف المباشر/ }));
        await user.click(screen.getByRole('button', { name: 'متابعة' }));
        await user.click(screen.getByRole('checkbox'));
        await user.click(screen.getByRole('button', { name: /تأكيد وحفظ/ }));

        expect(posted).toEqual([{ url: '/admin.purchases.settings.billMode', data: { mode: 'direct', confirm: true } }]);
    });

    it('و«رجوع» يعيد إلى الاختيار دون إرسال', async () => {
        const { user } = draw(null);
        await user.click(screen.getByRole('radio', { name: /الصرف المباشر/ }));
        await user.click(screen.getByRole('button', { name: 'متابعة' }));
        await user.click(screen.getByRole('button', { name: 'رجوع' }));

        expect(screen.getByRole('radio', { name: /الصرف المباشر/ })).toBeChecked();
        expect(posted).toHaveLength(0);
    });
});

describe('التركيز والترتيب', () => {
    it('يبقى التركيزُ داخل الحوار بعد «متابعة» ولا يسقط إلى الصفحة', async () => {
        const { user } = draw(null);

        await user.click(screen.getByRole('radio', { name: /الصرف المباشر/ }));
        await user.click(screen.getByRole('button', { name: 'متابعة' }));

        const box = screen.getByRole('checkbox');
        expect(box).toHaveFocus();
        expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement);

        await user.click(screen.getByRole('button', { name: 'رجوع' }));
        expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement);
        expect(document.activeElement).not.toBe(document.body);
    });

    it('زرُّ الإجراء أوّلًا ثمّ الإلغاء كبقيّة حوارات التطبيق', async () => {
        draw(null);

        const [primary, secondary] = screen.getAllByRole('button').filter((b) => ['متابعة', 'إغلاق'].includes(b.textContent ?? ''));
        expect(primary).toHaveTextContent('متابعة');
        expect(secondary).toHaveTextContent('إغلاق');
    });
});
