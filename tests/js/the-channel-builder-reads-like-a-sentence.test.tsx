import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { router as core } from '@inertiajs/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AutomationsScreen, type AutomationsView } from '@/Pages/Admin/Integrations/partials/AutomationsScreen';
import { autoName, buttonIn, publicIn, renderReply, untouchedLang } from '@/Pages/Admin/Integrations/partials/AutomationWizard';
import { NextSteps } from '@/Pages/Admin/Integrations/WhatsappBusiness';
import WhatsappLinkCard, { type WhatsappLink } from '@/Pages/Admin/Integrations/partials/WhatsappLinkCard';

/**
 * ‏‏شاشاتُ واتساب وإنستقرام ببساطة راقي (طلبُ المالك 2026-12-30): «أتمتة جديدة» تسأل من أين تبدأ، والمُنشئُ جملةٌ
 * تُقرأ وبجانبها هاتف، والاسمُ يُكتب وحده، ومن اختار «منشورات أختارها» لا يمضي حتى يختار.
 */
const VIEW: AutomationsView = {
    available: true, may_manage: true, automations: [], welcome: null,
    templates: [{ key: 'ig_dm', name: 'ساعات العمل', description: 'وصف', trigger: 'message', match: 'contains', keywords: ['الدوام'], reply_ar: 'نفتح 9', reply_en: '', buttons: [], needs_product: false }],
    products: [], context: { store: 'محل الورد', store_link: null }, variables: {},
    limits: { automations: 50, keywords: 20, keyword: 40, name: 80, text: 900, buttons: 3, button_title: 20, cooldown_max: 10080, posts: 20, public_replies: 5, public_reply: 300, bytes: 1000 },
};
const sent: Record<string, unknown>[] = [];
let refuse: Record<string, string> | null = null;

beforeEach(() => {
    sent.length = 0;
    refuse = null;
    vi.spyOn(core, 'post').mockImplementation(((_url: string, data: Record<string, unknown>, options: { onError?: (e: Record<string, string>) => void }) => {
        sent.push(data);
        if (refuse) options.onError?.(refuse);
    }) as never);
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, posts: [{ id: '1', caption: 'باقة', image: 'https://cdn.test/1.jpg', reel: false, link: null, at: null }], error: null }) })));
});
afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('«أتمتة جديدة»', () => {
    it('من الصفر بنوعها أو من قالب، والقالبُ يفتح المُنشئ مملوءًا', async () => {
        const user = userEvent.setup();
        render(<AutomationsScreen view={VIEW} channel="instagram" />);

        await user.click(screen.getByTestId('automation-new'));
        const dialog = screen.getByTestId('automation-new-dialog');
        expect(within(dialog).getByTestId('new-comment')).toBeInTheDocument();
        expect(within(dialog).queryByTestId('new-campaign')).toBeNull();
        await user.click(within(dialog).getByTestId('new-from-template'));
        await user.click(within(dialog).getByTestId('new-template-ig_dm'));

        expect(screen.queryByTestId('automation-new-dialog')).toBeNull();
        expect(screen.getByTestId('wizard-name')).toHaveValue('ساعات العمل');
        expect(screen.getByTestId('wizard-trigger')).toHaveTextContent('يراسلك أحد');
    });

    it('واتساب: الحملةُ لمن فُتحت له وحده، والترحيبُ لمن له ترحيب', async () => {
        const user = userEvent.setup();
        const { unmount } = render(<AutomationsScreen view={VIEW} campaigns="/campaigns" />);
        await user.click(screen.getByTestId('automation-new'));
        expect(screen.getByTestId('new-campaign')).toBeInTheDocument();
        expect(screen.queryByTestId('new-welcome')).toBeNull();
        unmount();

        render(<AutomationsScreen view={VIEW} />);
        await user.click(screen.getByTestId('automation-new'));
        expect(screen.queryByTestId('new-campaign')).toBeNull();
    });
});

describe('المُنشئ', () => {
    const open = async () => {
        const user = userEvent.setup();
        render(<AutomationsScreen view={VIEW} channel="instagram" />);
        await user.click(screen.getByTestId('automation-new'));
        await user.click(screen.getByTestId('new-comment'));

        return user;
    };

    it('«منشورات أختارها» بلا منشورٍ لا تمضي، وصورةُ المختار في الهاتف، والاسمُ يُكتب وحده', async () => {
        const user = await open();

        await user.click(screen.getByTestId('ig-posts-some'));
        await waitFor(() => expect(screen.getByTestId('wizard-next')).toBeDisabled());
        await user.click(await screen.findByTestId('ig-post-1'));
        expect(screen.getByTestId('wizard-next')).toBeEnabled();
        expect(screen.getByTestId('preview-post').querySelector('img')).toHaveAttribute('src', 'https://cdn.test/1.jpg');

        await user.click(screen.getByTestId('wizard-next'));
        await user.type(within(screen.getByTestId('wizard-keywords')).getByRole('textbox'), 'بكم{Enter}');
        await user.click(screen.getByTestId('wizard-next'));
        await user.type(screen.getByTestId('wizard-reply'), 'السعر 12');
        await user.click(screen.getByTestId('wizard-publish'));

        expect(sent[0].name).toMatch(/^بكم · تعليق على منشور · /);
        expect(sent[0]).toMatchObject({ status: 'published', posts: [{ id: '1' }], keywords: ['بكم'] });
    });

    it('وما رفضه الخادم في خطوةٍ مطويّة يُفتح موضعُه', async () => {
        const user = await open();
        await user.click(screen.getByTestId('wizard-next'));
        await user.type(within(screen.getByTestId('wizard-keywords')).getByRole('textbox'), 'بكم{Enter}');
        await user.click(screen.getByTestId('wizard-next'));
        refuse = { keywords: 'كلمةٌ لأتمتةٍ أخرى' };
        await user.click(screen.getByTestId('wizard-draft'));

        expect(screen.getByTestId('wizard-keywords')).toBeInTheDocument();
        expect(screen.getByText('كلمةٌ لأتمتةٍ أخرى')).toBeInTheDocument();
    });

    it('الاسمُ التلقائيّ لا يجاوز السقف', () => {
        expect(autoName({ keywords: ['س'.repeat(40)], match: 'contains', trigger: 'keyword' }, (k) => k, 20)).toHaveLength(20);
    });
});

describe('«واتساب بزنس»', () => {
    const LINK: WhatsappLink = {
        state: 'disconnected', label: 'غير مربوط', waba_id: null, meta_business_id: null, phone_number_id: null, display_phone_number: null, coexistence: false,
        connected_at: null, connected_by: null, last_webhook_at: null, expires_at: null, days_left: null, alert_days: null, error_code: null, error_message: null,
    };
    const CONFIG = { configured: true, app_id: '1', config_id: '2', graph_version: 'v26.0', feature_type: '', session_info_version: '3', coexistence_open: true };

    it('يقول قبل الربط ما ستطلبه Meta، ولا يقوله لمن رُبط ولا قبل أن يختار', () => {
        const a = render(<WhatsappLinkCard link={LINK} config={CONFIG} mayManage fixedKind="coexistence" />);
        fireEvent.click(screen.getByTestId('open-link'));
        fireEvent.click(screen.getByTestId('link-method-app'));
        expect(within(screen.getByTestId('link-steps')).getAllByRole('listitem')).toHaveLength(3);
        expect(screen.getByTestId('link-billing')).toHaveTextContent('رسوم Meta على حسابك أنت');
        a.unmount();

        const b = render(<WhatsappLinkCard link={{ ...LINK, state: 'connected', coexistence: true }} config={CONFIG} mayManage fixedKind="coexistence" />);
        expect(screen.queryByTestId('link-steps')).toBeNull();
        b.unmount();

        render(<WhatsappLinkCard link={LINK} config={CONFIG} mayManage fixedKind="cloud_api" />);
        expect(screen.queryByTestId('link-steps')).toBeNull();
    });

    it('الخطواتُ التالية لا تعرض ما لم يُفتح', () => {
        const a = render(<NextSteps app={{ campaigns: true, automations: true }} />);
        expect(within(screen.getByTestId('business-next')).getAllByRole('link')).toHaveLength(3);
        a.unmount();

        render(<NextSteps app={{ campaigns: false, automations: false }} />);
        expect(within(screen.getByTestId('business-next')).getAllByRole('link')).toHaveLength(1);
    });
});

describe('القالبُ بلغة الواجهة', () => {
    const HOURS: AutomationsView = { ...VIEW, templates: [{ ...VIEW.templates[0], keywords: ['الدوام', 'hours'], reply_ar: 'دوامنا: [اكتب ساعاتك]', reply_en: 'Our hours: [write your hours]' }] };
    afterEach(() => { document.documentElement.lang = ''; });

    it.each([['ar', 'الدوام', 'دوامنا'], ['en', 'hours', 'Our hours']])('%s: البطاقةُ والمُنشئُ بلغتها', async (lang, word, reply) => {
        document.documentElement.lang = lang;
        const user = userEvent.setup();
        render(<AutomationsScreen view={HOURS} channel="instagram" />);
        expect(screen.getByTestId('template-ig_dm')).toHaveTextContent(word);
        expect(screen.getByTestId('template-ig_dm')).toHaveTextContent(reply);

        await user.click(screen.getByTestId('template-ig_dm'));
        expect(screen.getByTestId('preview-customer')).toHaveTextContent(word);
        expect(screen.getByTestId('preview-reply')).toHaveTextContent(reply);
    });

    it.each([['ar', 'من 9 إلى 5', 'النص الإنجليزي لم يكتمل'], ['en', 'From 9 to 5', 'النص العربي لم يكتمل']])('%s: تكفي لغةٌ واحدة — والأخرى الناقصةُ يُقال إنها لا تُرسل ولا تمنع', async (lang, text, note) => {
        document.documentElement.lang = lang;
        const user = userEvent.setup();
        render(<AutomationsScreen view={HOURS} channel="instagram" />);
        await user.click(screen.getByTestId('template-ig_dm'));
        await user.click(screen.getByTestId('wizard-next'));
        await user.click(screen.getByTestId('wizard-next'));
        expect(screen.getByTestId('wizard-one-language')).toHaveTextContent('تكفي لغة واحدة');
        expect(screen.getByTestId('wizard-publish')).toBeDisabled();

        await user.clear(screen.getByTestId('wizard-reply'));
        await user.type(screen.getByTestId('wizard-reply'), text);
        expect(screen.getByTestId('wizard-one-language')).toHaveTextContent(note);
        expect(screen.getByTestId('wizard-publish')).toBeEnabled();
    });
});

describe('الأزرارُ والردُّ العلنيُّ بلغتين', () => {
    afterEach(() => { document.documentElement.lang = ''; });

    it('عنوانُ الزرّ يُكتب من تبويب لغته، والمعاينةُ تعرضه بلغة النصّ، ويُحفظ العنوانان', async () => {
        document.documentElement.lang = 'ar';
        const user = userEvent.setup();
        render(<AutomationsScreen view={{ ...VIEW, templates: [{ ...VIEW.templates[0], reply_en: 'We open at 9', buttons: [{ type: 'reply', title: 'السعر', title_en: 'Price' }] }] }} channel="instagram" />);
        await user.click(screen.getByTestId('template-ig_dm'));
        await user.click(screen.getByTestId('wizard-next'));
        await user.click(screen.getByTestId('wizard-next'));
        expect(screen.getByTestId('preview-button')).toHaveTextContent('السعر');

        await user.click(screen.getByRole('tab', { name: 'بالإنجليزية' }));
        expect(screen.getByTestId('preview-button')).toHaveTextContent('Price');
        const title = within(screen.getByTestId('wizard-buttons')).getByRole('textbox');
        await user.clear(title);
        await user.type(title, 'How much');
        expect(screen.getByTestId('preview-button')).toHaveTextContent('How much');

        await user.click(screen.getByTestId('wizard-publish'));
        expect(sent[0].buttons).toEqual([{ type: 'reply', title: 'السعر', title_en: 'How much' }]);
    });

    it('بلا عنوانٍ إنجليزيٍّ يُعرض العربيّ، والصيغُ العلنيّةُ تُختار بلغة التعليق وإلّا بقيت كلُّها', () => {
        expect(buttonIn({ type: 'reply', title: 'السعر' }, 'en').title).toBe('السعر');
        expect(publicIn(['على الخاص', '{الاسم} check DM', ' '], 'en')).toEqual(['{الاسم} check DM']);
        expect(publicIn(['على الخاص', '{name} check DM'], 'ar')).toEqual(['على الخاص']);
        expect(publicIn(['على الخاص'], 'en')).toEqual(['على الخاص']);
    });
});

describe('غيّر لغةً وبقيت الأخرى على نصّ القالب', () => {
    afterEach(() => { document.documentElement.lang = ''; });

    it('يُنبَّه بنصّها ولا يُمنع، ويمسحها بضغطة', async () => {
        document.documentElement.lang = 'ar';
        const user = userEvent.setup();
        render(<AutomationsScreen view={{ ...VIEW, templates: [{ ...VIEW.templates[0], reply_en: 'We open at 9' }] }} channel="instagram" />);
        await user.click(screen.getByTestId('template-ig_dm'));
        await user.click(screen.getByTestId('wizard-next'));
        await user.click(screen.getByTestId('wizard-next'));
        expect(screen.queryByTestId('wizard-old-language')).toBeNull();

        await user.type(screen.getByTestId('wizard-reply'), ' صباحًا');
        expect(screen.getByTestId('wizard-old-language')).toHaveTextContent('We open at 9');
        expect(screen.getByTestId('wizard-publish')).toBeEnabled();

        await user.click(screen.getByTestId('wizard-old-open'));
        expect(screen.getByTestId('wizard-reply')).toHaveValue('We open at 9');
        expect(screen.getByTestId('wizard-reply')).toHaveFocus();
        await user.click(screen.getByTestId('wizard-old-clear'));
        expect(screen.queryByTestId('wizard-old-language')).toBeNull();
        await user.click(screen.getByTestId('wizard-publish'));
        expect(sent[0]).toMatchObject({ reply_ar: 'نفتح 9 صباحًا', reply_en: '', status: 'published' });
    });

    it('لا تنبيهَ إن تغيّرتا أو لم يتغيّر شيء، ولا على نصٍّ فارغٍ أو ناقصٍ لا يُرسل أصلًا', () => {
        const from = { reply_ar: 'أ', reply_en: 'a' };
        expect(untouchedLang({ reply_ar: 'أ', reply_en: 'b' }, from)).toBe('ar');
        expect(untouchedLang({ reply_ar: 'ب', reply_en: 'b' }, from)).toBeNull();
        expect(untouchedLang(from, from)).toBeNull();
        expect(untouchedLang({ reply_ar: 'ب', reply_en: '' }, { reply_ar: 'أ', reply_en: '' })).toBeNull();
        expect(untouchedLang({ reply_ar: 'ب', reply_en: 'at [hours]' }, { reply_ar: 'أ', reply_en: 'at [hours]' })).toBeNull();
        expect(untouchedLang({ reply_ar: '', reply_en: 'a' }, from)).toBeNull();
    });
});

describe('متجرٌ بلا موقع', () => {
    it('يُنبَّه أنّ الردّ يصل بلا رابط، والمعاينةُ بلا جملةٍ مبتورة — ومن له موقعٌ لا يُنبَّه', async () => {
        const site = (store_link: string | null): AutomationsView => ({ ...VIEW, context: { store: 'محل', store_link }, templates: [{ ...VIEW.templates[0], reply_ar: 'أهلًا! تفاصيله من هنا: {رابط_المتجر}', reply_en: '' }] });
        const user = userEvent.setup();
        for (const [link, said] of [[null, 'أهلًا!'], ['https://x.test', 'أهلًا! تفاصيله من هنا: https://x.test']] as const) {
            const { unmount } = render(<AutomationsScreen view={site(link)} channel="instagram" />);
            await user.click(screen.getByTestId('template-ig_dm'));
            await user.click(screen.getByTestId('wizard-next'));
            await user.click(screen.getByTestId('wizard-next'));
            expect(screen.queryByTestId('wizard-no-site') !== null).toBe(link === null);
            expect(screen.getByTestId('preview-reply').textContent).toBe(said);
            unmount();
        }
        expect(renderReply('{product} costs {price}\nDetails: {product_link}', { product: 'Rose', price: '2' })).toBe('Rose costs 2');
    });
});
