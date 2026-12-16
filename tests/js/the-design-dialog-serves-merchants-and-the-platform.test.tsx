import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import InvoiceDesignDialog from '@/Components/InvoiceDesignDialog';
import './setup';

/**
 * نافذةُ «تخصيص التصميم» واحدةٌ للتاجر ولأبعاد: مسارُ الحفظ والمعاينةُ والحقولُ خصائصُ.
 *
 * - التاجرُ بلا خصائص زائدةٍ يرى حقولَه الستّة ويحفظ إلى مساره، بلا معاينةٍ ولا ألوان.
 * - أبعادُ تُمرّر مسارَيها وحقولَها: لا شعارَ (يُدار من الفوترة)، وألوانٌ ومقابض، والسجلُّ التجاريّ لا يُقلب.
 */

const posts: { url: string; options: Record<string, any>; data: Record<string, any> }[] = [];

vi.mock('@inertiajs/react', async () => {
    const React = await import('react');

    return {
        usePage: () => ({ props: { translations: {}, auth: { abilities: [], mayActions: [] }, context: {} }, url: '/', component: 'T' }),
        router: { visit: vi.fn(), on: vi.fn(() => () => {}) },
        Head: () => null,
        useForm: (initial: Record<string, any>) => {
            const [data, setData] = React.useState(initial);

            return {
                data,
                errors: {},
                processing: false,
                setData: (k: any, v?: any) => setData((d: any) => (typeof k === 'function' ? k(d) : { ...d, [k]: v })),
                post: (url: string, options: Record<string, any>) => posts.push({ url, options, data }),
            };
        },
    };
});

const merchant = { display_name: 'أبعاد للورود', language: 'ar', header: '', footer: '', font: 'عادي', logo: null, legal_name: 'أبعاد للورود ش.م.م' };
const platform = {
    ...merchant,
    font_scale: 'عادي',
    primary: '#111827',
    accent: '',
    payment_instructions: '',
    show_logo: true,
    show_cr: true,
    show_vat_no: false,
    show_notes: true,
    show_bank: true,
};

beforeEach(() => {
    posts.length = 0;
    vi.restoreAllMocks();
});

describe('InvoiceDesignDialog', () => {
    it('keeps the merchant dialog as it was: six fields, its own route, no preview', () => {
        render(<InvoiceDesignDialog open onOpenChange={() => {}} design={merchant} saveRoute="/merchant/branding" />);

        expect(screen.getByText('شعار الفاتورة')).toBeInTheDocument();
        expect(screen.getByText('حجم الخط')).toBeInTheDocument();
        // التاجرُ يبقى «المتجر» حرفًا
        expect(screen.getByText('اسم المتجر في الفاتورة')).toBeInTheDocument();
        expect(screen.getByText('سطر تحت اسم المتجر')).toBeInTheDocument();
        expect(screen.queryByText('اسم المنصّة في الفاتورة')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('اللون الأساسي')).not.toBeInTheDocument();
        expect(screen.queryByTestId('design-preview')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));

        expect(posts).toHaveLength(1);
        expect(posts[0].url).toBe('/merchant/branding');
        expect(posts[0].options.forceFormData).toBe(true);
        expect(Object.keys(posts[0].data).sort()).toEqual(['display_name', 'font', 'footer', 'header', 'language', 'logo', 'remove_logo']);
    });

    it('serves the platform: its routes, colours, a locked CR switch and a live preview', async () => {
        const fetchMock = vi.fn().mockResolvedValue({ json: async () => ({ html: '<p>sample paper</p>' }) });
        vi.stubGlobal('fetch', fetchMock);
        const saved = vi.fn();

        render(
            <InvoiceDesignDialog
                open
                onOpenChange={() => {}}
                design={platform}
                saveRoute="/platform/design"
                previewRoute="/platform/design/preview"
                fields={['display_name', 'language', 'header', 'font', 'colors', 'toggles']}
                fontField="font_scale"
                platform
                toggles={[
                    { key: 'show_logo', label: 'إظهار الشعار' },
                    { key: 'show_cr', label: 'السجل التجاري', locked: true },
                ]}
                preserveState
                onSaved={saved}
            />,
        );

        expect(screen.queryByText('شعار الفاتورة')).not.toBeInTheDocument();
        // وللمنصّة التسميتان تقولان «المنصّة» لا «المتجر»
        expect(screen.getByText('اسم المنصّة في الفاتورة')).toBeInTheDocument();
        expect(screen.getByText('سطر تحت اسم المنصّة')).toBeInTheDocument();
        expect(screen.queryByText('اسم المتجر في الفاتورة')).not.toBeInTheDocument();
        expect(screen.getByLabelText('اللون الأساسي')).toBeInTheDocument();
        const cr = screen.getByLabelText('السجل التجاري') as HTMLInputElement;
        expect(cr.checked).toBe(true);
        expect(cr.disabled).toBe(true);

        // معاينةٌ حيّةٌ إلى مسار المنصّة بقيم النموذج لا بقيم محفوظة
        await waitFor(() => expect(fetchMock).toHaveBeenCalled(), { timeout: 2000 });
        expect(fetchMock.mock.calls[0][0]).toBe('/platform/design/preview');
        expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ language: 'ar', font_scale: 'عادي', primary: '#111827', show_cr: true });

        fireEvent.click(screen.getByLabelText('إظهار الشعار'));
        fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));

        expect(posts[0].url).toBe('/platform/design');
        expect(posts[0].options.preserveState).toBe(true);
        expect(posts[0].data.show_logo).toBe(false);
        expect(posts[0].data).not.toHaveProperty('logo');

        posts[0].options.onSuccess();
        expect(saved).toHaveBeenCalledTimes(1);
    });
});
