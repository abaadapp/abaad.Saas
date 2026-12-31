import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { router } from '@inertiajs/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { FlowsScreen, templateSays } from '@/Pages/Admin/Integrations/WhatsappFlows';
import LinkWays, { BothPlaces } from '@/Pages/Admin/Integrations/partials/LinkWays';
import { payload, render as fill, type FlowRow, type FlowsView } from '@/Pages/Admin/Integrations/partials/flows';

vi.mock('@/Components/Field', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@/Components/Field');

    return {
        ...actual,
        Select: ({ options, value, onChange, 'aria-label': label }: { options: { label: string; value: string | number }[]; value?: string | number | null; onChange?: (e: { target: { value: string; name: string } }) => void; 'aria-label'?: string }) => (
            <select aria-label={label} value={value == null ? '' : String(value)} onChange={(e) => onChange?.({ target: { value: e.target.value, name: '' } })}>
                {options.map((o) => <option key={o.value} value={String(o.value)}>{o.label}</option>)}
            </select>
        ),
    };
});

const FLOW: FlowRow = {
    id: 7, name: 'طلبك جاهز', event: 'board_status', purpose: 'service', line: null, conditions: { statuses: ['جاهز'] }, timing: { delay_minutes: 0 }, body_ar: 'طلبك {رقم_الطلب} جاهز لدينا.', body_en: '',
    status: 'published', stopped: null, templates: { ar: { status: 'PENDING', category: 'UTILITY', reason: null } }, counts: { sent: 3, delivered: 2, failed: 1, skipped: 0, waiting: 0 },
};
const VIEW: FlowsView = {
    may_manage: true, store: { ar: 'محل الورد', en: 'Rose' }, store_link: 'https://rose.test', lines: [{ kind: 'business_app', number: '+968 6000 0002' }], sender: { kind: 'business_app', number: '+968 6000 0002', blocked: null }, flows: [FLOW],
    events: [
        { key: 'board_status', group: 'board', label: 'تغيّرت حالة الطلب في لوحة التجهيز', hint: 'x', clock: 'after', variables: ['name', 'order_number', 'store'], conditions: ['statuses', 'min_total', 'language'], marketing: false },
        { key: 'birthday', group: 'customers', label: 'عيد ميلاد العميل', hint: 'y', clock: 'daily', variables: ['name', 'store'], conditions: ['language'], marketing: true },
    ],
    groups: { board: 'لوحة التجهيز', customers: 'العملاء والولاء' },
    variables: {
        name: { tokens: ['{الاسم}', '{name}'], label: 'اسم العميل', sample: ['سارة', 'Sara'] }, order_number: { tokens: ['{رقم_الطلب}', '{order_number}'], label: 'رقم الطلب', sample: ['1024', '1024'] }, store: { tokens: ['{المتجر}', '{store}'], label: 'اسم المتجر', sample: ['متجرك', 'Your store'] },
    },
    recipes: [{ key: 'ready', name: 'طلبك جاهز', event: 'board_status', description: 'z', conditions: { statuses: ['جاهز'] }, body_ar: 'أهلًا {الاسم}، طلبك {رقم_الطلب} جاهز.', body_en: 'Hi {name}, order {order_number} is ready.' }],
    limits: { flows: 50, name: 80, body: 900, delay: 43200 }, branches: [{ id: 1, name: 'الرئيسي' }],
};

beforeEach(() => { for (const m of ['post', 'put', 'delete'] as const) vi.mocked(router[m]).mockClear(); vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ items: [], more: false }) }))); });
afterEach(() => vi.unstubAllGlobals());

describe('أتمتة أحداث واتساب', () => {
    it('تقول من أيّ رقمٍ تخرج وأنّه يعمل في المكانين وعلى من رسومُه، وحالَ القالب والعدد', async () => {
        render(<FlowsScreen view={VIEW} />);
        expect(screen.getByTestId('flows-sender')).toHaveTextContent('الرقم نفسه يعمل على هاتفك وفي أبعاد معًا');
        expect(screen.getByTestId('flows-sender')).toHaveTextContent('رسوم Meta على حسابك أنت');
        expect(screen.getByTestId('flow-7')).toHaveTextContent('قيد مراجعة واتساب');
        expect(screen.getByTestId('flow-7')).toHaveTextContent('أُرسلت 3');
        await screen.findByText(/لا رسائل بعد/);
    });

    it('القالبُ يُعدَّل ويُعاين بمثاله ويُنشر بما اختير وحده', async () => {
        const user = userEvent.setup();
        render(<FlowsScreen view={VIEW} />);
        await user.click(screen.getByTestId('recipe-ready'));
        expect(screen.getByTestId('flow-preview-text')).toHaveTextContent('أهلًا سارة، طلبك 1024 جاهز.');
        await user.click(within(screen.getByTestId('flow-statuses')).getByRole('button', { name: 'ملغي' }));
        await user.click(screen.getByTestId('flow-publish'));
        const [url, data] = vi.mocked(router.post).mock.calls[0];
        expect(url).toContain('admin.integrations.whatsapp.flows.store');
        expect(data).toMatchObject({ publish: true, event: 'board_status', line: null, conditions: { statuses: ['جاهز', 'ملغي'] }, timing: { delay_minutes: 0 } });
    });

    it('حدثُ التسويق يُلزم بالإقرار ويُرى زرُّ الإيقاف في معاينته، وتسقط شروطُ الحدث السابق', async () => {
        const user = userEvent.setup();
        render(<FlowsScreen view={VIEW} />);
        await user.click(screen.getByTestId('recipe-ready'));
        await user.selectOptions(screen.getByLabelText('الحدث'), 'birthday');
        expect(screen.getByTestId('flow-consent')).not.toBeChecked();
        expect(screen.getByTestId('flow-preview-text')).toHaveTextContent('إيقاف الرسائل');
        await user.click(screen.getByTestId('flow-consent'));
        await user.click(screen.getByTestId('flow-publish'));
        expect(vi.mocked(router.post).mock.calls[0][1]).toMatchObject({ event: 'birthday', purpose: 'marketing', consent: true, conditions: {}, timing: { hour: 10 } });
    });

    it('الإيقافُ والحذفُ بعد التأكيد، ومن لا يملك الإدارة لا يرى زرًّا', async () => {
        const user = userEvent.setup();
        const { unmount } = render(<FlowsScreen view={VIEW} />);
        await user.click(screen.getByTestId('flow-flip'));
        expect(vi.mocked(router.post).mock.calls[0].slice(0, 2)).toEqual([expect.stringContaining('flows.status/7'), { status: 'paused' }]);
        await user.click(screen.getByTestId('flow-delete'));
        expect(router.delete).not.toHaveBeenCalled();
        await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'حذف' }));
        expect(vi.mocked(router.delete).mock.calls[0][0]).toContain('flows.destroy/7');
        unmount();
        render(<FlowsScreen view={{ ...VIEW, may_manage: false }} />);
        expect(screen.queryByTestId('flow-new')).toBeNull();
        expect(screen.queryByTestId('flow-delete')).toBeNull();
    });

    it('ما كتبه أحدٌ في قيمةٍ لا يُقرأ متغيّرًا، والفارغُ من الشروط لا يُرسل', () => {
        expect(fill('مرحبًا {المتجر} و{مجهول}', 'ar', { ...VIEW, store: { ar: '{الاسم}', en: '' } })).toBe('مرحبًا {الاسم} و{مجهول}');
        expect(payload({ name: 'x', event: 'board_status', purpose: 'service', line: '', conditions: { statuses: [], min_total: '', language: 'ar' }, timing: {}, body_ar: '', body_en: '', consent: false }, false).conditions).toEqual({ language: 'ar' });
        expect(templateSays(null).label).toBe('لم يُرسل للمراجعة');
    });

    it('طريقتا الربط تُعرضان معًا، ورقمُ التعايش يقول مكانيه ولا يدّعي إرسالًا مقفلًا', () => {
        render(<><LinkWays active="api" /><BothPlaces number="+968 6000 0002" sends={false} /></>);
        expect(screen.getByTestId('link-way-business')).toHaveAttribute('href', expect.stringContaining('whatsapp.business'));
        expect(screen.getByTestId('both-places')).toHaveTextContent('ويبدأ الإرسال حين تثبت جهة الرسوم');
    });

    it('كلُّ نصٍّ في الشاشات الجديدة له إنجليزيّتُه', () => {
        const en = JSON.parse(readFileSync('lang/en.json', 'utf8')) as Record<string, string>, at = 'resources/js/Pages/Admin/Integrations/';
        const missing = ['WhatsappFlows.tsx', 'partials/FlowBuilder.tsx', 'partials/FlowLog.tsx', 'partials/LinkWays.tsx'].flatMap((f) => [...readFileSync(at + f, 'utf8').matchAll(/t\('([^']*[\u0600-\u06ff][^']*)'|(?:title|label|hint|note)="([^"]*[\u0600-\u06ff][^"]*)"|(?:label|title|line): '([^']*[\u0600-\u06ff][^']*)'/g)].map((m) => m[1] ?? m[2] ?? m[3]).filter((s) => ! (s in en)));
        const catalog = [...readFileSync('node-migration/server/app/flows/catalog.ts', 'utf8').matchAll(/(?:label|hint|name|description): '([^']*[\u0600-\u06ff][^']*)'/g)].map((m) => m[1]).filter((s) => ! (s in en));
        expect([...missing, ...catalog]).toEqual([]);
    });
});
