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
        store_link: { tokens: ['{رابط_المتجر}', '{store_link}'], label: 'رابط المتجر', sample: ['https://example.com', 'https://example.com'] },
    },
    custom: {
        triggers: { created: 'أُضيف سجل جديد', becomes: 'تحققت الشروط', changed: 'تغيّرت قيمة', date: 'اقترب تاريخ أو مضى' }, limits: { rules: 8, numbers: 5, days: 365 },
        ops: { text: ['is', 'has'], choice: ['in', 'out'], branch: ['in', 'out'], number: ['gte', 'lte', 'eq'], money: ['gte', 'lte', 'eq'], bool: ['yes', 'no'], date: ['filled', 'empty'], datetime: ['filled', 'empty'] },
        sources: [
            { key: 'quotations', label: 'عروض الأسعار', person: 'العميل', customer: true, marketing: false, comeback: false, variables: { quotation_number: { tokens: ['{رقم_العرض}', '{quotation_number}'], label: 'رقم العرض', sample: ['مثال', 'Example'] } }, fields: [{ key: 'quotation_number', label: 'رقم العرض', kind: 'text', choices: null }, { key: 'valid_until', label: 'صالح حتى', kind: 'date', choices: null }] },
            { key: 'products', label: 'المنتجات والمخزون', person: null, customer: false, marketing: false, comeback: false, variables: { product_name: { tokens: ['{اسم_المنتج}', '{product_name}'], label: 'اسم المنتج', sample: ['مثال', 'Example'] } }, fields: [{ key: 'product_name', label: 'اسم المنتج', kind: 'text', choices: null }, { key: 'quantity', label: 'الكمية المتوفرة', kind: 'number', choices: null }, { key: 'low', label: 'وصل إلى حد التنبيه', kind: 'bool', choices: null }] },
        ],
    },
    recipes: [{ key: 'ready', name: 'طلبك جاهز', event: 'board_status', description: 'z', conditions: { statuses: ['جاهز'] }, body_ar: 'أهلًا {الاسم}، طلبك {رقم_الطلب} جاهز.', body_en: 'Hi {name}, order {order_number} is ready.' }],
    notices: { from: 'own', sends: true, syncs: [], events: [] },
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

    it('قوالبُ النظام بنصّها ومتغيّراتها وحالِ كلّ لغةٍ وسببها، وآخرُ مزامنة — وانقطاعُ الاتصال يُقال ولا يُسمّى رفضًا', async () => {
        const user = userEvent.setup();
        const ar = { lang: 'ar', name: 'abaad_order_ready', body: 'طلبك من {{1}} جاهز.', status: 'APPROVED', category: 'UTILITY', reason: null, note: null };
        const notices: FlowsView['notices'] = { from: 'own', sends: true, syncs: [{ number: '+968 6000 0002', read_at: '2027-01-02 10:00:00', failed_at: '2027-01-02 11:00:00', heard_at: '2027-01-02 09:30:00' }], events: [
            { key: 'order_ready', label: 'جاهزية الطلب', kind: 'auto', on: true, languages: [ar, { ...ar, lang: 'en', body: 'Ready at {{1}}.', status: 'REJECTED', reason: 'صيغة', note: 'Put words between.' }], variables: [{ n: 1, label: 'اسم المتجر' }] },
            { key: 'invoice_send', label: 'إرسال الفاتورة عبر واتساب', kind: 'manual', on: null, languages: [{ ...ar, body: null, status: null }], variables: [] },
        ] };
        render(<FlowsScreen view={{ ...VIEW, notices }} />);
        const row = screen.getByTestId('notice-order_ready');
        expect(within(row).getByTestId('state-ar')).toHaveTextContent('معتمد');
        expect(within(row).getByTestId('state-en')).toHaveTextContent('مرفوض');
        expect(within(row).getByTestId('reason-en')).toHaveTextContent('صيغة');
        expect(within(row).getByTestId('reason-en')).toHaveTextContent('Put words between.');
        expect(within(row).getByTestId('body-ar')).toHaveTextContent('طلبك من {{1}} جاهز.');
        expect(within(row).getByTestId('variables')).toHaveTextContent('{{1}} اسم المتجر');
        expect(screen.getByTestId('notice-invoice_send')).toHaveTextContent('بانتظار أول مزامنة');
        expect(screen.getByTestId('templates-sync')).toHaveTextContent('2027-01-02 10:00');
        expect(screen.getByTestId('sync-failed')).toHaveTextContent('2027-01-02 11:00');
        await user.click(screen.getByTestId('flows-sync'));
        expect(vi.mocked(router.post).mock.calls[0][0]).toContain('sync');
    });

    it('بلا رقمٍ مربوط: القوالبُ تُقرأ ولا تُقال لها حال', () => {
        render(<FlowsScreen view={{ ...VIEW, lines: [], flows: [], notices: { from: 'none', sends: true, syncs: [], events: [{ key: 'order_ready', label: 'جاهزية الطلب', kind: 'auto', on: false, languages: [{ lang: 'ar', name: 'n', body: 'نص', status: null, category: null, reason: null, note: null }], variables: [] }] } }} />);
        expect(screen.getByTestId('system-templates')).toHaveTextContent('اربط رقم متجرك');
        expect(screen.getByTestId('state-ar')).toHaveTextContent(/^العربية$/);
        expect(screen.queryByTestId('flows-sync')).toBeNull();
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

describe('«اختر بنفسك»: أيُّ قسمٍ وأيُّ حقل', () => {
    const start = async () => { const user = userEvent.setup(); render(<FlowsScreen view={VIEW} />); await user.click(screen.getByTestId('recipe-custom')); await user.type(screen.getByTestId('flow-name'), 'مخزون'); return user; };
    const pick = (user: ReturnType<typeof userEvent.setup>, label: string, value: string) => user.selectOptions(screen.getByLabelText(label), value);
    const last = () => vi.mocked(router.post).mock.calls.at(-1)![1] as unknown as Record<string, unknown>;

    it('يختار القسمَ وما يحدث وشرطَه ومن تصله، ويُرسل المفاتيحَ وحدَها', async () => {
        const user = await start();
        await pick(user, 'القسم', 'products'); await pick(user, 'ما الذي يحدث؟', 'becomes');
        await user.click(screen.getByTestId('custom-add-rule')); await pick(user, 'الحقل', 'quantity'); await pick(user, 'المقارنة', 'lte'); await user.type(screen.getByTestId('custom-value-0'), '5');
        // ‏‏المنتجُ لا صاحبَ له: لا يُعرض إلّا أن يكتب أرقامه، ولا يُسأل عن تسويق
        expect(within(screen.getByLabelText('من تصله الرسالة؟')).getAllByRole('option')).toHaveLength(1);
        expect(screen.queryByLabelText('نوع الرسالة')).toBeNull();
        await user.type(screen.getByTestId('custom-number-0'), '+96891234567'); await user.click(screen.getByTestId('custom-add-number'));
        await user.type(screen.getByTestId('flow-body'), 'بقي من  قليل', { initialSelectionStart: 0 }); (screen.getByTestId('flow-body') as HTMLTextAreaElement).setSelectionRange(7, 7); await user.click(within(screen.getByTestId('flow-variables')).getByRole('button', { name: '+ اسم المنتج' }));
        expect(screen.getByTestId('flow-preview-text')).toHaveTextContent('بقي من مثال قليل');
        await user.click(screen.getByTestId('flow-publish'));
        expect(last()).toMatchObject({ event: 'custom', purpose: 'service', body_ar: 'بقي من {اسم_المنتج} قليل', timing: { delay_minutes: 0 }, publish: true });
        expect(last().conditions).toEqual({ source: 'products', trigger: 'becomes', to: 'numbers', rules: [{ field: 'quantity', op: 'lte', value: '5' }], numbers: ['+96891234567'] });
    });
    it('التاريخُ قبله وبعده، ولا يُعرض لقسمٍ لا تاريخَ فيه', async () => {
        const user = await start();
        await pick(user, 'ما الذي يحدث؟', 'date'); await pick(user, 'متى؟', 'after'); const n = screen.getByTestId('custom-days'); await user.clear(n); await user.type(n, '3'); await user.click(screen.getByTestId('flow-draft'));
        expect(last()).toMatchObject({ timing: { hour: 10, days: -3 }, conditions: { source: 'quotations', trigger: 'date', field: 'valid_until', to: 'person' } });
        await pick(user, 'القسم', 'products');
        expect(within(screen.getByLabelText('ما الذي يحدث؟')).queryByRole('option', { name: 'اقترب تاريخ أو مضى' })).toBeNull();
        await user.click(screen.getByTestId('flow-draft')); expect(last()).toMatchObject({ timing: { delay_minutes: 0 }, conditions: { source: 'products', trigger: 'created', to: 'numbers' } });
    });
    it('ما حُفظ يُقال في القائمة ويُفتح كما هو', async () => {
        const user = userEvent.setup(), saved: FlowRow = { ...FLOW, id: 9, event: 'custom', conditions: { source: 'products', trigger: 'becomes', rules: [{ field: 'low', op: 'yes' }], to: 'numbers', numbers: ['96891234567'] }, body_ar: 'بقي من {اسم_المنتج} قليل.' };
        render(<FlowsScreen view={{ ...VIEW, flows: [saved] }} />); expect(screen.getByTestId('flow-9')).toHaveTextContent('المنتجات والمخزون · تحققت الشروط');
        await user.click(screen.getByTestId('flow-edit')); expect(screen.getByLabelText('الحقل')).toHaveValue('low'); expect(screen.getByTestId('custom-number-0')).toHaveValue('96891234567');
    });
});
