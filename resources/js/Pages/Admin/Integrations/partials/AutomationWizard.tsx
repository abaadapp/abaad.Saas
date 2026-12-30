import { useForm } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, Hash, Image as ImageIcon, Link2, MessageCircle, MessageSquareText, Pencil, Plus, Send, X } from 'lucide-react';
import { useCallback, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Bubble, BuilderShell, CHOICE_BOX, ChoiceRow, Initial, PreviewFrame, SentencePicker } from '@/Components/ChannelKit';
import Field, { Select } from '@/Components/Field';
import { Button } from '@/Components/ui/button';
import { Input, Textarea } from '@/Components/ui/input';
import { useTranslate } from '@/lib/i18n';
import InstagramPosts, { type AutomationPost } from '@/Pages/Admin/Integrations/partials/InstagramPosts';

export interface AutomationButton {
    type: 'reply' | 'link';
    title: string;
    /** ‏‏عنوانُه لمن يصله النصّ الإنجليزيّ — وبغيابه `title` */
    title_en?: string;
    url?: string;
}

export type AutomationChannel = 'whatsapp' | 'instagram';

/** ما يشغّلها — كلمةٌ في واتساب، وتعليقٌ أو رسالةٌ في إنستقرام (`ChannelAutomations::TRIGGERS`) */
export type AutomationTrigger = 'keyword' | 'comment' | 'message';

export type AutomationMatch = 'contains' | 'exact' | 'any';

/** أبوابُ كلّ قناة — بأسمائها كاملةً، ومحرّكٌ واحد خلفها */
export const AUTOMATION_ROUTES: Record<AutomationChannel, { store: string; update: string; status: string; destroy: string }> = {
    whatsapp: {
        store: 'admin.integrations.whatsapp.automations.store',
        update: 'admin.integrations.whatsapp.automations.update',
        status: 'admin.integrations.whatsapp.automations.status',
        destroy: 'admin.integrations.whatsapp.automations.destroy',
    },
    instagram: {
        store: 'admin.integrations.instagram.automations.store',
        update: 'admin.integrations.instagram.automations.update',
        status: 'admin.integrations.instagram.automations.status',
        destroy: 'admin.integrations.instagram.automations.destroy',
    },
};

export interface AutomationRow {
    id: number;
    name: string;
    template: string | null;
    trigger?: AutomationTrigger;
    posts?: AutomationPost[];
    public_replies?: string[];
    match: AutomationMatch;
    keywords: string[];
    excluded: string[];
    reply_ar: string;
    reply_en: string;
    buttons: AutomationButton[];
    attachment_name?: string | null;
    product_id: number | null;
    status: 'draft' | 'published' | 'paused';
    cooldown_minutes: number;
    counts: { matched: number; sent: number; failed: number };
    last_run_at: string | null;
}

export interface AutomationTemplate {
    key: string;
    name: string;
    description: string;
    trigger?: AutomationTrigger;
    match?: AutomationMatch;
    public_replies?: string[];
    keywords: string[];
    reply_ar: string;
    reply_en: string;
    buttons: AutomationButton[];
    needs_product: boolean;
}

export interface AutomationProduct {
    id: number;
    name: string;
    price: string;
    link: string | null;
}

export interface AutomationLimits {
    automations: number;
    keywords: number;
    keyword: number;
    name: number;
    text: number;
    buttons: number;
    button_title: number;
    cooldown_max: number;
    posts?: number;
    public_replies?: number;
    public_reply?: number;
    /** سقفُ النصّ بالبايت حيث تعدّ القناةُ البايت لا الحرف (إنستقرام) */
    bytes?: number | null;
}

export interface WizardContext {
    store: string;
    store_link: string | null;
}

/** ما يُحفظ — كما يقبله `AutomationsController::validated`. والثلاثةُ الأخيرة لإنستقرام وحده */
export interface AutomationDraft {
    name: string;
    template: string | null;
    trigger?: AutomationTrigger;
    posts?: AutomationPost[];
    public_replies?: string[];
    match: AutomationMatch;
    keywords: string[];
    excluded: string[];
    reply_ar: string;
    reply_en: string;
    buttons: AutomationButton[];
    /** مرفقُ الرد (واتساب): ملفٌّ جديد، أو اسمُ المحفوظ، أو طلبُ إزالته */
    attachment?: File | null;
    attachment_name?: string | null;
    remove_attachment?: boolean;
    product_id: number | null;
    cooldown_minutes: number;
    status: 'draft' | 'published';
}

/** المتغيّراتُ — كما في `ChannelAutomations::VARIABLES` */
export const VARIABLES: { token: string; en: string; label: string }[] = [
    { token: '{الاسم}', en: '{name}', label: 'اسم الزبون' },
    { token: '{المتجر}', en: '{store}', label: 'اسم المتجر' },
    { token: '{رابط_المتجر}', en: '{store_link}', label: 'رابط المتجر' },
    { token: '{المنتج}', en: '{product}', label: 'المنتج' },
    { token: '{السعر}', en: '{price}', label: 'السعر' },
    { token: '{رابط_المنتج}', en: '{product_link}', label: 'رابط المنتج' },
    { token: '{آخر_طلب}', en: '{last_order}', label: 'حالة آخر طلب' },
];

/** ما بين قوسين ينتظر أن يكتبه التاجر — كما في `ChannelAutomations::PLACEHOLDER` */
export const PLACEHOLDER = /\[[^\]\n]{1,80}\]/u;

export const COOLDOWNS = [5, 15, 30, 60, 180, 720, 1440];

export const blankDraft = (channel: AutomationChannel = 'whatsapp'): AutomationDraft => ({
    ...(channel === 'instagram' ? { trigger: 'comment' as const, posts: [], public_replies: [] } : {}),
    name: '',
    template: null,
    match: 'contains',
    keywords: [],
    excluded: [],
    reply_ar: '',
    reply_en: '',
    buttons: [],
    product_id: null,
    cooldown_minutes: 60,
    status: 'published',
});

export const draftFrom = (a: AutomationRow, channel: AutomationChannel = 'whatsapp'): AutomationDraft => ({
    ...(channel === 'instagram' ? { trigger: a.trigger ?? 'comment', posts: a.posts ?? [], public_replies: a.public_replies ?? [] } : {}),
    name: a.name,
    template: a.template,
    match: a.match,
    keywords: a.keywords,
    excluded: a.excluded,
    reply_ar: a.reply_ar,
    reply_en: a.reply_en,
    buttons: a.buttons,
    attachment_name: a.attachment_name ?? null,
    product_id: a.product_id,
    cooldown_minutes: a.cooldown_minutes,
    status: a.status === 'draft' ? 'draft' : 'published',
});

export const draftFromTemplate = (tpl: AutomationTemplate, channel: AutomationChannel = 'whatsapp'): AutomationDraft => ({
    ...blankDraft(channel),
    ...(channel === 'instagram' ? { trigger: tpl.trigger ?? 'comment', public_replies: tpl.public_replies ?? [], match: tpl.match ?? 'contains' } : {}),
    name: tpl.name,
    template: tpl.key,
    keywords: tpl.keywords,
    reply_ar: tpl.reply_ar,
    reply_en: tpl.reply_en,
    buttons: tpl.buttons,
});

/**
 * ‏‏نصُّ الردّ كما يصل الزبون في المعاينة — بقيمٍ مثالٍ للاسم والطلب، وبمتجر التاجر ومنتجه الحقيقيّين.
 * والمتغيّرُ بلا قيمة يُحذف كما يحذفه الخادم (`ChannelAutomations::render`).
 */
export function renderReply(text: string, values: Record<string, string>): string {
    let out = text;

    for (const v of VARIABLES) {
        const key = v.en.slice(1, -1);

        // ‏‏متجرٌ بلا موقع: يُحذف الرابطُ وما يمهّد له — كما في `ChannelAutomations.withoutLink`
        if (/link$/.test(key) && ! values[key]) {
            for (const token of [v.token, v.en]) {
                out = out.replace(new RegExp(`[^.!؟?،\\n—–:]*:\\s*${token.replace(/[{}]/g, '\\$&')}`, 'gu'), '');
            }
        }

        out = out.split(v.token).join(values[key] ?? '').split(v.en).join(values[key] ?? '');
    }

    return out.replace(/[ \t]+([،,.!؟?])/gu, '$1').replace(/[ \t]{2,}/gu, ' ').replace(/[\s—–،]+$/u, '').trim();
}

/** ‏‏النصُّ كما يعدّه إنستقرام — الحرفُ العربيّ بايتان */
export const utf8Bytes = (text: string): number => new TextEncoder().encode(text).length;

/** ‏‏وأطولُ نصٍّ فوق زرّ رابطٍ في إنستقرام — `InstagramMessenger::BUTTON_TEXT` */
export const BUTTON_TEXT = 640;

/** ‏‏نصُّ لغةٍ كُتب فعلًا — ما بقي فيه قوسان لا يُرسل ولا يمنع التشغيل: تكفي لغةٌ واحدة (`ChannelAutomations.written`) */
export const written = (text: string): string => (PLACEHOLDER.test(text) ? '' : text.trim());

/** ‏‏غيّر التاجرُ نصَّ لغةٍ وبقيت الأخرى كما فُتحت — فيُنبَّه أنّها تُرسل بنصّها القديم، ولا يُمنع */
export function untouchedLang(d: Pick<AutomationDraft, 'reply_ar' | 'reply_en'>, from: Pick<AutomationDraft, 'reply_ar' | 'reply_en'>): 'ar' | 'en' | null {
    const [ar, en] = [d.reply_ar.trim() !== from.reply_ar.trim(), d.reply_en.trim() !== from.reply_en.trim()];

    if (ar === en || written(ar ? d.reply_ar : d.reply_en) === '') {
        return null;
    }

    return written(ar ? d.reply_en : d.reply_ar) === '' ? null : ar ? 'en' : 'ar';
}

/** ‏‏أيمنع شيءٌ النشر؟ — كما يرفضه الخادم (`ChannelAutomations::unpublishable`) */
export function publishProblem(
    d: Pick<AutomationDraft, 'keywords' | 'reply_ar' | 'reply_en'> & Partial<Pick<AutomationDraft, 'match' | 'posts' | 'public_replies' | 'buttons'>>,
    bytes: number | null = null,
): string | null {
    if (d.match === 'any') {
        if ((d.posts ?? []).length === 0) {
            return '«أي تعليق» يعمل على منشورات تختارها — اختر منشورًا واحدًا على الأقل.';
        }
    } else if (d.keywords.length === 0) {
        return 'اكتب كلمة واحدة على الأقل يكتبها الزبون.';
    }

    const ar = written(d.reply_ar);
    const en = written(d.reply_en);

    if (ar === '' && en === '') {
        return d.reply_ar.trim() === '' && d.reply_en.trim() === '' ? 'اكتب نص الرد قبل النشر.' : 'أكمل ما بين القوسين [ ] في نص الرد قبل النشر.';
    }

    const texts = [ar, en, ...(d.public_replies ?? [])].join(' ');

    if (PLACEHOLDER.test(texts)) {
        return 'أكمل ما بين القوسين [ ] في نص الرد قبل النشر.';
    }

    if (bytes !== null) {
        if (/\{(آخر_طلب|last_order)\}/u.test(texts)) {
            return '«حالة آخر طلب» لا تعمل على إنستقرام — لا رقم للزبون هناك.';
        }

        const link = (d.buttons ?? []).some((b) => b.type === 'link');

        if ([ar, en].some((text) => utf8Bytes(text.trim()) > bytes || (link && [...text.trim()].length > BUTTON_TEXT))) {
            return 'النص أطول مما يقبله إنستقرام (نحو 500 حرف عربي) — قصّره.';
        }
    }

    return null;
}

/** ‏‏لغةُ الواجهة — بها يُعرض القالبُ ويبدأ المُنشئ */
export const uiLang = (): 'ar' | 'en' => (document.documentElement.lang === 'en' ? 'en' : 'ar');

/** ‏‏الكلمةُ التي تُعرض مثالًا — بلغة النصّ المعروض إن وُجدت بين الكلمات */
export const sampleWord = (keywords: string[], lang: 'ar' | 'en'): string | undefined =>
    keywords.find((k) => /\p{Script=Arabic}/u.test(k) === (lang === 'ar')) ?? keywords[0];

const titled = (b: AutomationButton): boolean => b.title.trim() !== '' || (b.title_en ?? '').trim() !== '';

/** ‏‏الزرُّ كما يصل بلغة النصّ — كما في `ChannelAutomations.titleIn` */
export const buttonIn = (b: AutomationButton, lang: 'ar' | 'en'): AutomationButton => ({ ...b, title: (lang === 'en' ? b.title_en?.trim() || b.title : b.title.trim() || b.title_en) ?? '' });

/** ‏‏الصيغُ العلنيّةُ لمن علّق بهذه اللغة، وكلُّها إن لم تُكتب بلغته — كما في `InstagramAutomations.inTongue` */
export function publicIn(replies: string[], lang: 'ar' | 'en'): string[] {
    const written = replies.filter((r) => r.trim() !== '');
    const has = (r: string, script: RegExp) => script.test(r.replace(/\{[^}]*\}/gu, ''));
    const mine = written.filter((r) => (lang === 'en' ? ! has(r, /\p{Script=Arabic}/u) : has(r, /\p{Script=Arabic}/u) || ! has(r, /\p{Script=Latin}/u)));

    return mine.length > 0 ? mine : written;
}

/** ‏‏اللغةُ التي ما زال في نصّها قوسان ينتظران — والتاجرُ قد يكون في تبويب الأخرى فلا يراهما */
export const waitingLang = (d: Pick<AutomationDraft, 'reply_ar' | 'reply_en'>): 'ar' | 'en' | null =>
    (PLACEHOLDER.test(d.reply_ar) ? 'ar' : PLACEHOLDER.test(d.reply_en) ? 'en' : null);

/** ‏‏اسمٌ لمن لم يكتب اسمًا — أوّلُ كلمةٍ وما يشغّلها واليوم */
export function autoName(d: Pick<AutomationDraft, 'keywords' | 'match' | 'trigger'>, t: (key: string) => string, max: number, now = new Date()): string {
    const what = d.match === 'any' ? t('أي تعليق') : (d.keywords[0] ?? t('أتمتة'));
    const where = t(d.trigger === 'comment' ? 'تعليق على منشور' : 'رسالة');
    const day = now.toLocaleDateString(`${document.documentElement.lang || 'ar'}-u-nu-latn-ca-gregory`, { day: 'numeric', month: 'long' });

    return [...`${what} · ${where} · ${day}`].slice(0, max).join('');
}

function Chips({ value, onChange, max, maxLength, placeholder, testId }: {
    value: string[];
    onChange: (next: string[]) => void;
    max: number;
    maxLength: number;
    placeholder: string;
    testId: string;
}) {
    const t = useTranslate();
    const [text, setText] = useState('');

    const add = () => {
        const parts = text.split(/[,،\n]/u).map((p) => p.trim()).filter(Boolean);
        const next = [...value];

        for (const p of parts) {
            if (next.length < max && ! next.includes(p)) {
                next.push(p.slice(0, maxLength));
            }
        }

        onChange(next);
        setText('');
    };

    const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' || e.key === ',' || e.key === '،') {
            e.preventDefault();
            add();
        }
    };

    return (
        <div className="space-y-2" data-testid={testId}>
            <div className="flex flex-wrap gap-1.5">
                {value.map((w) => (
                    <span key={w} className="inline-flex items-center gap-1 rounded-full bg-[#f3f4f6] px-2.5 py-1 text-[12px] text-[#111]">
                        {w}
                        <button type="button" aria-label={t('إزالة')} onClick={() => onChange(value.filter((x) => x !== w))} className="text-[#6b7280] hover:text-[#111]">
                            <X className="size-3" />
                        </button>
                    </span>
                ))}
            </div>
            <div className="flex gap-2">
                <Input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} onBlur={add} placeholder={t(placeholder)} maxLength={maxLength * 4} />
                <Button type="button" variant="outline" onClick={add} disabled={value.length >= max}>
                    <Plus />
                    {t('أضف')}
                </Button>
            </div>
        </div>
    );
}

/**
 * ‏‏المعالج — ثلاثُ خطوات: ما يشغّلها، ومن يصله الردّ، والردّ نفسُه. وبجانبها معاينةُ المحادثة.
 */
export default function AutomationWizard({ channel = 'whatsapp', initial, editingId, products, context, limits, mayManage, onClose, onWelcome }: {
    channel?: AutomationChannel;
    initial: AutomationDraft;
    editingId: number | null;
    products: AutomationProduct[];
    context: WizardContext;
    limits: AutomationLimits;
    mayManage: boolean;
    onClose: () => void;
    onWelcome?: () => void;
}) {
    const t = useTranslate();
    const [step, setStep] = useState(1);
    const [reached, setReached] = useState(editingId === null ? 1 : 3);
    const [tab, setTab] = useState<PreviewTab>('post');
    const [image, setImage] = useState<string | null>(null);
    // ‏‏اختار «منشوراتٍ أختارها» ولم يختر بعد — فلا يمضي وهو يظنّها محدّدةً وهي على كلّ حسابه
    const [unpicked, setUnpicked] = useState(false);
    const [lang, setLang] = useState<'ar' | 'en'>(uiLang);
    const form = useForm<AutomationDraft>(initial);
    const d = form.data;
    const instagram = channel === 'instagram';
    const onComment = instagram && d.trigger === 'comment';
    const posts = d.posts ?? [];
    const publicReplies = d.public_replies ?? [];
    const variables = instagram ? VARIABLES.filter((v) => v.en !== '{last_order}') : VARIABLES;
    const errors = form.errors as Record<string, string>;

    const product = products.find((p) => p.id === d.product_id) ?? null;
    const usesProduct = /\{(المنتج|السعر|رابط_المنتج|product|price|product_link)\}/u.test(`${d.reply_ar} ${d.reply_en}`)
        || d.buttons.some((b) => b.url === '{رابط_المنتج}' || b.url === '{product_link}');
    const linkButton = d.buttons.find((b) => b.type === 'link') ?? null;
    const [fileMode, setFileMode] = useState(Boolean(initial.attachment_name));
    const buttonMode: 'none' | 'reply' | 'link' | 'file' = fileMode ? 'file' : linkButton ? 'link' : d.buttons.length > 0 ? 'reply' : 'none';

    const sample = {
        name: onComment ? 'sara' : instagram ? '' : t('أحمد'),
        store: context.store,
        store_link: context.store_link ?? '',
        product: product?.name ?? '',
        price: product?.price ?? '',
        product_link: product?.link ?? context.store_link ?? '',
        last_order: lang === 'en' ? 'Your order 1024: Preparing' : 'طلبك رقم 1024: قيد التجهيز',
    };
    const replyText = lang === 'en' ? (d.reply_en || d.reply_ar) : (d.reply_ar || d.reply_en);
    // ‏‏اللغةُ التي تصل فعلًا: تبويبٌ بلا نصٍّ يعرض نصَّ الأخرى، وأزرارُها معه
    const spoken = lang === 'en' ? (d.reply_en ? 'en' : 'ar') : (d.reply_ar || ! d.reply_en ? 'ar' : 'en');
    const titleKey = lang === 'en' ? 'title_en' : 'title';
    const preview = renderReply(replyText, sample);
    const problem = publishProblem(onComment ? { ...d, buttons: [] } : d, limits.bytes ?? null);

    const waiting = waitingLang(d);
    const old = untouchedLang(d, initial);

    const auto = autoName(d, t, limits.name);

    const insert = (token: string) => {
        const key = lang === 'en' ? 'reply_en' : 'reply_ar';
        const tok = lang === 'en' ? (VARIABLES.find((v) => v.token === token)?.en ?? token) : token;
        form.setData(key, `${d[key]}${d[key] && ! d[key].endsWith(' ') && ! d[key].endsWith('\n') ? ' ' : ''}${tok}`.slice(0, limits.text));
    };

    const setButtonMode = (mode: 'none' | 'reply' | 'link' | 'file') => {
        setFileMode(mode === 'file');
        form.setData({
            ...d,
            buttons: mode === 'link'
                ? [{ type: 'link', title: 'افتح المتجر', title_en: 'Open store', url: '{رابط_المتجر}' }]
                : mode === 'reply' ? [{ type: 'reply', title: '' }] : [],
            attachment: null,
            remove_attachment: mode !== 'file' && Boolean(initial.attachment_name),
        });
    };

    const save = (status: 'draft' | 'published') => {
        // ‏‏وملفٌّ مع PUT لا يقرؤه PHP — فيُرسل POST ومعه `_method`
        const upload = editingId !== null && form.data.attachment instanceof File;

        form.transform(({ attachment, attachment_name: _name, ...data }) => ({
            ...data,
            name: data.name.trim() === '' ? auto : data.name,
            ...(attachment instanceof File ? { attachment } : {}),
            ...(upload ? { _method: 'put' } : {}),
            status,
            buttons: onComment ? [] : data.buttons.filter(titled).map((b) => ({ ...b, title: b.title.trim() || (b.title_en ?? '').trim() })),
            ...(instagram ? {
                posts: onComment ? (data.posts ?? []) : [],
                public_replies: onComment ? (data.public_replies ?? []).filter((r) => r.trim() !== '') : [],
            } : {}),
        }));
        const options = {
            preserveScroll: true,
            onSuccess: () => onClose(),
            // ‏‏وما رفضه الخادم في خطوةٍ مطويّة يُفتح موضعُه
            onError: (e: Record<string, string>) => {
                const at = Object.keys(e);

                if (at.some((k) => k.startsWith('posts') || k === 'trigger')) {
                    setStep(1);
                } else if (at.some((k) => /^(keywords|excluded|match)/.test(k))) {
                    setStep(2);
                }
            },
        };

        if (editingId === null) {
            form.post(route(AUTOMATION_ROUTES[channel].store), options);
        } else if (upload) {
            form.post(route(AUTOMATION_ROUTES[channel].update, editingId), options);
        } else {
            form.put(route(AUTOMATION_ROUTES[channel].update, editingId), options);
        }
    };

    /** ‏‏ومن نقل المشغّلَ إلى الرسائل لا تبقى معه «أي تعليق» */
    const setTrigger = (trigger: AutomationTrigger) => {
        form.setData({ ...d, trigger, match: trigger === 'message' && d.match === 'any' ? 'contains' : d.match });
    };

    /** ‏‏و«أي تعليق» تسقط حين تُفرَّغ المنشورات: لا تعمل على كلّ منشورات الحساب */
    const setPosts = (next: AutomationPost[]) => {
        form.setData({ ...d, posts: next, match: next.length === 0 && d.match === 'any' ? 'contains' : d.match });
    };

    const go = (n: number) => {
        if (unpicked) {
            return;
        }

        setStep(n);
        setReached(Math.max(reached, n));
        setTab(n === 1 ? 'post' : n === 2 ? 'comments' : 'dm');
    };

    const onImage = useCallback((next: string | null) => {
        // ‏‏والمنتقي يُغلق مع خطوته — فالصورةُ تبقى للمعاينة
        if (next) {
            setImage(next);
        }
    }, []);

    const matchLabel = onComment ? 'في أي موضع من التعليق' : 'في أي موضع من الرسالة';
    const steps: { title: string; done: string }[] = [
        {
            title: 'متى تعمل؟',
            done: onComment
                ? `${t('حين يعلّق أحد')} — ${posts.length === 0 ? t('كل المنشورات') : t(':n منشور', { n: posts.length })}`
                : instagram ? t('حين يراسلك أحد على الخاص أو يرد على قصة') : t('حين يكتب زبونك كلمة'),
        },
        { title: 'من يصله الرد؟', done: d.match === 'any' ? t('أي تعليق') : d.keywords.join('، ') || t('لم تُكتب كلمة بعد') },
        { title: 'ماذا يصله؟', done: '' },
    ];

    const bodies: ReactNode[] = [
        <div key="when" className="space-y-4">
            {instagram ? (
                <SentencePicker<AutomationTrigger>
                    lead="عندما"
                    value={d.trigger ?? 'comment'}
                    onChange={(next) => { setUnpicked(false); setTrigger(next); }}
                    testId="wizard-trigger"
                    optionTestId={(v) => `wizard-trigger-${v}`}
                    options={[
                        { value: 'comment', label: 'يعلّق أحد على', hint: 'منشور أو ريلز — يصل صاحب التعليق رد خاص، ويُكتب تحته رد علني إن شئت.', icon: MessageCircle },
                        { value: 'message', label: 'يراسلك أحد أو يرد على قصتك', hint: 'حين يكتب الزبون في رسائلك كلمة تحددها.', icon: MessageSquareText },
                    ]}
                />
            ) : (
                <SentencePicker<'keyword' | 'welcome'>
                    lead="عندما"
                    value="keyword"
                    onChange={(next) => { if (next === 'welcome') { onWelcome?.(); } }}
                    testId="wizard-trigger"
                    optionTestId={(v) => `wizard-trigger-${v}`}
                    options={[
                        { value: 'keyword', label: 'يكتب زبونك كلمة', hint: 'مثل «السعر» أو «التوصيل».', icon: Hash },
                        { value: 'welcome', label: 'يبدأ محادثة جديدة', hint: 'يرد عليها الترحيب — وتعدّله من صفحة واتساب.', icon: MessageSquareText },
                    ]}
                />
            )}
            {onComment && <InstagramPosts value={posts} onChange={setPosts} max={limits.posts ?? 20} onImage={onImage} onUnpicked={setUnpicked} />}
        </div>,

        <div key="who" className="space-y-4">
            <div className={CHOICE_BOX} role="radiogroup" data-testid="wizard-match">
                {([
                    ['contains', matchLabel, '«كم سعر الباقة» فيها «سعر»'],
                    ['exact', onComment ? 'التعليق كله هو الكلمة' : 'الرسالة كلها هي الكلمة', '«سعر» وحدها لا غير'],
                    ...(onComment ? [['any', 'أي تعليق', posts.length === 0 ? 'اختر منشورًا في الخطوة الأولى لتفتحه' : 'كل من يعلّق على ما اخترته'] as const] : []),
                ] as const).map(([value, label, hint]) => (
                    <ChoiceRow key={value} on={d.match === value} label={label} hint={hint} disabled={value === 'any' && posts.length === 0} onClick={() => form.setData('match', value)} testId={`wizard-match-${value}`} />
                ))}
            </div>
            {d.match !== 'any' && (
                <Field label="الكلمات التي يكتبها الزبون" hint="اكتب الكلمة واضغط Enter. «السعر» تطابق «السّعر؟» و«سعره» أيضًا." error={form.errors.keywords}>
                    <Chips value={d.keywords} onChange={(v) => form.setData('keywords', v)} max={limits.keywords} maxLength={limits.keyword} placeholder="مثل: السعر، بكم" testId="wizard-keywords" />
                </Field>
            )}
            <More label="كلمات تمنع الرد (اختياري)" open={initial.excluded.length > 0 || Boolean(form.errors.excluded)}>
                <Field hint="إن كتبها الزبون لا يخرج هذا الرد — مثل «إلغاء»." error={form.errors.excluded}>
                    <Chips value={d.excluded} onChange={(v) => form.setData('excluded', v)} max={limits.keywords} maxLength={limits.keyword} placeholder="مثل: إلغاء" testId="wizard-excluded" />
                </Field>
            </More>
        </div>,

        <div key="what" className="space-y-5">
            <div className="flex gap-2" role="tablist">
                {(['ar', 'en'] as const).map((l) => (
                    <button key={l} type="button" role="tab" aria-selected={lang === l} onClick={() => setLang(l)}
                        className={`rounded-full px-3 py-1 text-[12px] font-medium ${lang === l ? 'bg-[#111] text-white' : 'bg-[#f3f4f6] text-[#4b4b4b]'}`}>
                        {l === 'ar' ? t('بالعربية') : t('بالإنجليزية')}
                    </button>
                ))}
            </div>
            <p className="-mt-2 text-[12px] leading-relaxed text-[#6b7280]" data-testid="wizard-one-language">
                {t(waiting && written(waiting === 'ar' ? d.reply_en : d.reply_ar) !== ''
                    ? (waiting === 'en' ? 'النص الإنجليزي لم يكتمل، فلا يُرسل — يصل الجميع النص العربي.' : 'النص العربي لم يكتمل، فلا يُرسل — يصل الجميع النص الإنجليزي.')
                    : 'تكفي لغة واحدة — العربية أو الإنجليزية.')}
            </p>
            <Field
                label={lang === 'ar' ? (onComment ? 'الرسالة الخاصة' : 'نص الرد') : (onComment ? 'الرسالة الخاصة بالإنجليزية' : 'نص الرد بالإنجليزية')}
                hint={instagram
                    ? (lang === 'ar' ? 'تصل لمن كتب بالعربية أو بلا حروف.' : 'تصل لمن كتب بالإنجليزية — وإن تركتها تصله العربية.')
                    : (lang === 'ar' ? 'يصل بالعربية لمن لغته العربية، ولمن كتب بها.' : 'يصل لمن لغته الإنجليزية، ولمن كتب بها — وإن تركته يصله العربي.')}
                error={lang === 'ar' ? form.errors.reply_ar : form.errors.reply_en}
            >
                <Textarea
                    id="automation-reply"
                    value={lang === 'ar' ? d.reply_ar : d.reply_en}
                    onChange={(e) => form.setData(lang === 'ar' ? 'reply_ar' : 'reply_en', e.target.value)}
                    maxLength={limits.text}
                    className="min-h-28"
                    onFocus={() => setTab('dm')}
                    dir={lang === 'ar' ? 'rtl' : 'ltr'}
                    data-testid="wizard-reply"
                />
            </Field>
            {limits.bytes != null && (
                <p className="-mt-3 text-[12px] text-[#9ca3af] tabular-nums" data-testid="wizard-bytes">
                    {t('مساحة النص: :used من :max (الحرف العربي بمكانين)', { used: utf8Bytes(lang === 'ar' ? d.reply_ar : d.reply_en), max: limits.bytes })}
                </p>
            )}
            <div className="flex flex-wrap gap-1.5" data-testid="wizard-variables">
                {variables.map((v) => (
                    <button key={v.token} type="button" onClick={() => insert(v.token)} className="rounded-full border border-[#e5e7eb] px-2.5 py-1 text-[12px] text-[#4b4b4b] hover:border-[#111]">
                        + {t(v.label)}
                    </button>
                ))}
            </div>

            {(usesProduct || d.product_id !== null) && (
                <Field label="المنتج" hint="اسمه وسعره ورابطه يصلون كما هم في متجرك لحظة الرد." error={form.errors.product_id}>
                    <Select
                        value={d.product_id ?? ''}
                        onChange={(e) => form.setData('product_id', e.target.value === '' ? null : Number(e.target.value))}
                        options={[{ value: '', label: t('اختر منتجًا') }, ...products.map((p) => ({ value: p.id, label: `${p.name} — ${p.price}` }))]}
                    />
                </Field>
            )}

            {onComment && (
                <Field label="رد علني تحت التعليق (اختياري)" hint="يُكتب بعد أن تصل الرسالة الخاصة. تكفي لغة واحدة. وإن كتبت باللغتين يصل كل معلّق ما كُتب بلغته." error={errors.public_replies ?? errors['public_replies.0']}>
                    <div className="space-y-2" data-testid="wizard-public" onFocus={() => setTab('comments')}>
                        {publicReplies.map((r, i) => (
                            <div key={i} className="flex gap-2">
                                <Input value={r} dir="auto" maxLength={limits.public_reply ?? 300} placeholder={t('مثل: أرسلنا لك التفاصيل على الخاص')}
                                    onChange={(e) => form.setData('public_replies', publicReplies.map((x, j) => (j === i ? e.target.value : x)))} />
                                <Button type="button" variant="outline" aria-label={t('إزالة')} onClick={() => form.setData('public_replies', publicReplies.filter((_, j) => j !== i))}>
                                    <X />
                                </Button>
                            </div>
                        ))}
                        {publicReplies.length < (limits.public_replies ?? 5) && (
                            <Button type="button" variant="outline" onClick={() => { form.setData('public_replies', [...publicReplies, '']); setTab('comments'); }} data-testid="wizard-public-add">
                                <Plus />
                                {publicReplies.length === 0 ? t('أضف ردًا علنيًا') : t('صيغة أخرى')}
                            </Button>
                        )}
                    </div>
                </Field>
            )}

            {onComment ? (
                <p className="rounded-[10px] bg-[#f9fafb] px-3 py-2 text-[12px] leading-relaxed text-[#6b7280]" data-testid="wizard-no-buttons">
                    {t('الرد الخاص على التعليق نص بلا أزرار عند إنستقرام — ضع الرابط داخل النص.')}
                </p>
            ) : (
            <Field label="الأزرار (اختياري)" hint={instagram ? 'ثلاثة أزرار رد، أو زر رابط واحد. وأزرار الرد لا تظهر على الحاسوب.' : 'حتى ثلاثة تظهر أزرارًا، ومن أربعة إلى عشرة تظهر قائمة — أو زر رابط واحد.'} error={form.errors.buttons}>
                <div className="space-y-3" data-testid="wizard-buttons">
                    <div className="flex flex-wrap gap-2">
                        {([['none', 'بلا أزرار'], ['reply', 'أزرار رد'], ['link', 'زر رابط'], ...(instagram ? [] : [['file', 'صورة أو ملف'] as const])] as const).map(([mode, label]) => (
                            <button key={mode} type="button" onClick={() => setButtonMode(mode)} aria-pressed={buttonMode === mode}
                                className={`rounded-full px-3 py-1 text-[12px] font-medium ${buttonMode === mode ? 'bg-[#111] text-white' : 'bg-[#f3f4f6] text-[#4b4b4b]'}`}>
                                {t(label)}
                            </button>
                        ))}
                    </div>
                    {(buttonMode === 'reply' || buttonMode === 'link') && (
                        <p className="text-[12px] leading-relaxed text-[#6b7280]" data-testid="wizard-buttons-language">
                            {t(lang === 'en' ? 'هذه عناوين الأزرار بالإنجليزية. ما تتركه فارغًا يصل بعنوانه العربي.' : 'هذه عناوين الأزرار بالعربية. واكتب الإنجليزية من تبويب «بالإنجليزية» فوق.')}
                        </p>
                    )}
                    {buttonMode === 'reply' && (
                        <div className="space-y-2">
                            {d.buttons.map((b, i) => (
                                <div key={i} className="flex gap-2">
                                    <Input value={lang === 'en' ? b.title_en ?? '' : b.title} dir="auto" maxLength={limits.button_title} placeholder={lang === 'en' ? b.title || 'Price' : t('عنوان الزر — مثل: السعر')}
                                        onChange={(e) => form.setData('buttons', d.buttons.map((x, j) => (j === i ? { ...x, [titleKey]: e.target.value } : x)))} />
                                    <Button type="button" variant="outline" aria-label={t('إزالة')} onClick={() => form.setData('buttons', d.buttons.filter((_, j) => j !== i))}>
                                        <X />
                                    </Button>
                                </div>
                            ))}
                            {d.buttons.length < limits.buttons && (
                                <Button type="button" variant="outline" onClick={() => form.setData('buttons', [...d.buttons, { type: 'reply', title: '' }])}>
                                    <Plus />
                                    {t(! instagram && d.buttons.length >= 3 ? 'خيار آخر في القائمة' : 'زر آخر')}
                                </Button>
                            )}
                            <p className="text-[12px] leading-relaxed text-[#9ca3af]">{t('ضغطة الزر تصل بعنوانه — فاجعل عنوانه كلمة أتمتة أخرى ليصل ردها.')}</p>
                        </div>
                    )}
                    {buttonMode === 'file' && (
                        <div className="space-y-2" data-testid="wizard-file">
                            <input type="file" accept=".jpg,.jpeg,.png,.pdf" className="block w-full text-[13px]"
                                onChange={(e) => form.setData({ ...d, attachment: e.target.files?.[0] ?? null })} />
                            {d.attachment_name && ! d.attachment && (
                                <p className="text-[12px] text-[#6b7280]">{t('المرفق المحفوظ: :name', { name: d.attachment_name })}</p>
                            )}
                            <p className="text-[12px] leading-relaxed text-[#9ca3af]">{t('صورة (حتى 5 ميجابايت) أو ملف PDF (حتى 10). يصل مع نص الرد، بلا أزرار.')}</p>
                            {form.errors.attachment && <p className="text-[12px] text-[#b91c1c]">{form.errors.attachment}</p>}
                        </div>
                    )}
                    {buttonMode === 'link' && linkButton && (
                        <div className="grid gap-2 sm:grid-cols-2">
                            <Input value={lang === 'en' ? linkButton.title_en ?? '' : linkButton.title} dir="auto" maxLength={limits.button_title} placeholder={t('عنوان الزر')}
                                onChange={(e) => form.setData('buttons', [{ ...linkButton, [titleKey]: e.target.value }])} />
                            <Select
                                value={['{رابط_المتجر}', '{رابط_المنتج}'].includes(linkButton.url ?? '') ? (linkButton.url as string) : 'custom'}
                                onChange={(e) => form.setData('buttons', [{ ...linkButton, url: e.target.value === 'custom' ? 'https://' : e.target.value }])}
                                options={[
                                    { value: '{رابط_المتجر}', label: t('رابط المتجر') },
                                    { value: '{رابط_المنتج}', label: t('رابط المنتج') },
                                    { value: 'custom', label: t('رابط آخر') },
                                ]}
                            />
                            {! ['{رابط_المتجر}', '{رابط_المنتج}'].includes(linkButton.url ?? '') && (
                                <Input className="sm:col-span-2" dir="ltr" value={linkButton.url ?? ''} placeholder="https://"
                                    onChange={(e) => form.setData('buttons', [{ ...linkButton, url: e.target.value }])} />
                            )}
                            {errors['buttons.0.url'] && (
                                <p className="text-[12px] text-[#b91c1c] sm:col-span-2">{errors['buttons.0.url']}</p>
                            )}
                        </div>
                    )}
                </div>
            </Field>
            )}

            <More label="خيارات إضافية" open={Boolean(form.errors.cooldown_minutes)}>
                <Field label="لا يتكرر للزبون نفسه قبل" hint="من سأل عن السعر الآن لا يصله الرد نفسه ثانية قبل هذه المدة." error={form.errors.cooldown_minutes}>
                    <Select
                        value={d.cooldown_minutes}
                        onChange={(e) => form.setData('cooldown_minutes', Number(e.target.value))}
                        options={COOLDOWNS.map((m) => ({ value: m, label: m < 60 ? t(':n دقيقة', { n: m }) : t(':n ساعة', { n: m / 60 }) }))}
                    />
                </Field>
            </More>
        </div>,
    ];

    return (
        <BuilderShell
            testId="automation-wizard"
            title={editingId === null ? 'أتمتة جديدة' : 'تعديل الأتمتة'}
            onBack={onClose}
            preview={(
                <ChatPreview
                    channel={channel}
                    customer={(d.match === 'any' ? null : sampleWord(d.keywords, lang)) ?? t('كم السعر؟')}
                    reply={preview}
                    buttons={onComment ? [] : d.buttons.filter(titled).map((b) => buttonIn(b, spoken))}
                    store={context.store}
                    comment={onComment}
                    publicReply={onComment ? renderPublic(publicIn(publicReplies, lang)[0] ?? '', 'sara') : ''}
                    image={posts.length > 0 ? image : null}
                    tab={tab}
                    onTab={setTab}
                />
            )}
            footer={(
                <>
                    {step === 3 && context.store_link === null && /\{(رابط_المتجر|رابط_المنتج|store_link|product_link)\}/u.test([d.reply_ar, d.reply_en, ...d.buttons.map((b) => b.url ?? '')].join(' ')) && (
                        <p className="mb-3 flex items-start gap-2.5 rounded-[12px] bg-[#fffbeb] px-3.5 py-3 text-[12px] leading-relaxed text-[#92400e]" role="status" data-testid="wizard-no-site">
                            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                            {t('متجرك بلا موقع منشور، فيصل الرد بلا الرابط. اكتب رابطًا آخر، أو انشر موقعك.')}
                        </p>
                    )}
                    {step === 3 && old && (
                        <div className="mb-3 flex items-start gap-2.5 rounded-[12px] bg-[#fffbeb] px-3.5 py-3 text-[12px] leading-relaxed text-[#92400e]" role="status" data-testid="wizard-old-language">
                            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                            <div className="min-w-0">
                                <p className="font-bold">{t(old === 'en' ? 'النص الإنجليزي لم يتغير، ويصل لمن يكتب بالإنجليزية:' : 'النص العربي لم يتغير، ويصل لمن يكتب بالعربية:')}</p>
                                <p className="mt-0.5 line-clamp-2 whitespace-pre-line" dir="auto">{old === 'en' ? d.reply_en : d.reply_ar}</p>
                                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-semibold">
                                    <button type="button" className="underline underline-offset-2 touch:py-2" onClick={() => { setLang(old); document.getElementById('automation-reply')?.focus(); }} data-testid="wizard-old-open">{t('عدّله')}</button>
                                    <button type="button" className="underline underline-offset-2 touch:py-2" onClick={() => form.setData(old === 'en' ? 'reply_en' : 'reply_ar', '')} data-testid="wizard-old-clear">
                                        {t(old === 'en' ? 'امسحه ليصل الجميع النص العربي' : 'امسحه ليصل الجميع النص الإنجليزي')}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                    {errors.status && <p className="mb-3 rounded-[10px] bg-[#fef2f2] px-3 py-2 text-[12px] text-[#b91c1c]" data-testid="wizard-error">{errors.status}</p>}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[12px] text-[#6b7280]">
                            {step < 3
                                ? t(unpicked ? 'اختر منشورًا واحدًا على الأقل.' : 'أكمل الخطوات لتشغيلها')
                                : problem && (
                                    <span className="text-[#b45309]" data-testid="wizard-problem">
                                        {t(problem)}
                                        {waiting && waiting !== lang && (lang === 'en' ? d.reply_en : d.reply_ar).trim() === '' && (
                                            <button type="button" onClick={() => setLang(waiting)} className="ms-1 underline underline-offset-2" data-testid="wizard-other-language">
                                                {t(waiting === 'en' ? 'افتح النص الإنجليزي' : 'افتح النص العربي')}
                                            </button>
                                        )}
                                    </span>
                                )}
                        </p>
                        <div className="ms-auto flex flex-wrap gap-2">
                            {step < 3 ? (
                                <Button type="button" onClick={() => go(step + 1)} disabled={unpicked} data-testid="wizard-next">
                                    {t('التالي')}
                                    <ArrowLeft className="ltr:rotate-180" />
                                </Button>
                            ) : (
                                <>
                                    <Button type="button" variant="outline" disabled={! mayManage || form.processing} onClick={() => save('draft')} data-testid="wizard-draft">
                                        {t('احفظ مسوّدة')}
                                    </Button>
                                    <Button type="button" disabled={! mayManage || form.processing || problem !== null} onClick={() => save('published')} data-testid="wizard-publish">
                                        <Send />
                                        {t('شغّلها')}
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                </>
            )}
        >
            <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[13px] font-medium text-[#111]">
                    <label htmlFor="automation-name">{t('الاسم')}</label>
                    {d.name.trim() === '' && <span className="rounded-[6px] border border-[var(--ui-border,#e8e8e8)] px-1.5 py-0.5 text-[11px] font-normal text-[#6b7280]">{t('تلقائي')}</span>}
                </div>
                <Input id="automation-name" value={d.name} placeholder={auto} onChange={(e) => form.setData('name', e.target.value)} maxLength={limits.name} data-testid="wizard-name" />
                {form.errors.name ? <p className="text-[12px] text-[#b91c1c]">{form.errors.name}</p> : <p className="text-[12px] text-[#9ca3af]">{t('يراه فريقك وحده.')}</p>}
            </div>

            <ol className="space-y-3" data-testid="wizard-steps">
                {steps.map(({ title, done }, i) => {
                    const n = i + 1;
                    const mark = <span className={`flex size-6 shrink-0 items-center justify-center rounded-[8px] text-[12px] font-semibold tabular-nums ${n === step ? 'bg-[#111] text-white' : 'border border-[var(--ui-border,#e8e8e8)] text-[#6b7280]'}`}>{n}</span>;

                    return (
                        <li key={title} aria-current={n === step ? 'step' : undefined} className="border-t border-[#f0f0f0] pt-3 first:border-t-0 first:pt-0">
                            {n === step ? (
                                <div className="space-y-4 pb-2">
                                    <p className="flex items-center gap-2.5 text-[15px] font-bold text-[#111]">{mark}{t(title)}</p>
                                    {bodies[i]}
                                </div>
                            ) : (
                                <button type="button" disabled={n > reached || unpicked} onClick={() => go(n)} data-testid={`wizard-step-${n}`} className="flex w-full items-center gap-2.5 py-1 text-start disabled:opacity-60">
                                    {mark}
                                    <span className="shrink-0 text-[14px] font-semibold text-[#4b4b4b]">{t(title)}</span>
                                    {n <= reached && (
                                        <>
                                            <span className="min-w-0 flex-1 truncate text-[12px] text-[#6b7280]">{done}</span>
                                            <Pencil className="size-3.5 shrink-0 text-[#9ca3af]" />
                                        </>
                                    )}
                                </button>
                            )}
                        </li>
                    );
                })}
            </ol>
        </BuilderShell>
    );
}

/** ‏‏مطويٌّ لما لا يحتاجه أحدٌ أوّلَ مرّة — ويُفتح إن كان فيه شيءٌ أو خطأ */
export function More({ label, open, children }: { label: string; open?: boolean; children: ReactNode }) {
    const t = useTranslate();

    return (
        <details open={open} className="rounded-[14px] border border-[var(--ui-border,#e8e8e8)] px-4 py-3">
            <summary className="cursor-pointer text-[13px] font-medium text-[#4b4b4b]">{t(label)}</summary>
            <div className="pt-3">{children}</div>
        </details>
    );
}

/** ‏‏الردُّ العلنيّ كما يُكتب — الاسمُ وحده، وما سواه من متغيّراتٍ يُحذف (`ChannelAutomations::renderPublic`) */
export function renderPublic(text: string, name: string): string {
    return renderReply(text, { name });
}

export type PreviewTab = 'post' | 'comments' | 'dm';

interface PreviewProps {
    customer: string;
    reply: string;
    buttons: AutomationButton[];
    store: string;
    channel?: AutomationChannel;
    comment?: boolean;
    publicReply?: string;
}

const PreviewButtons = ({ buttons }: { buttons: AutomationButton[] }) => (
    <>
        {buttons.map((b, i) => (
            <div key={i} className="ms-auto flex w-fit min-w-32 max-w-[88%] items-center justify-center gap-1 rounded-[10px] border border-[var(--ui-border,#e8e8e8)] bg-white px-3 py-1.5 text-[13px] font-medium text-[#111]" data-testid="preview-button">
                {b.type === 'link' && <Link2 className="size-3.5" />}
                {b.title}
            </div>
        ))}
    </>
);

/** ‏‏مثالُ المحادثة الناتجة في «طريقة العمل» — بلا هاتف */
export function ExampleChat({ customer, reply, buttons, comment = false, publicReply = '' }: Omit<PreviewProps, 'store' | 'channel'>) {
    const t = useTranslate();
    const small = 'text-[11px] text-[#6b7280]';

    return (
        <div className="space-y-2 rounded-[14px] border border-[var(--ui-border,#e8e8e8)] p-4" data-testid="example-chat">
            {comment && <p className={small}>{t('تعليق على منشورك')}</p>}
            <Bubble from="customer">{customer}</Bubble>
            {comment && publicReply !== '' && <><p className={`${small} text-end`}>{t('ردك العلني')}</p><Bubble from="store">{publicReply}</Bubble></>}
            {comment && <p className={`${small} text-end`}>{t('ثم على الخاص')}</p>}
            <Bubble from="store">{reply}</Bubble>
            <PreviewButtons buttons={buttons} />
        </div>
    );
}

/** ‏‏معاينةُ ما يصل — والتعليقُ له ثلاثةُ مواضع: المنشور، ثمّ التعليقات، ثمّ الخاصّ */
export function ChatPreview({ customer, reply, buttons, store, channel = 'whatsapp', comment = false, publicReply = '', image = null, tab = 'dm', onTab }: PreviewProps & {
    image?: string | null;
    tab?: PreviewTab;
    onTab?: (tab: PreviewTab) => void;
}) {
    const t = useTranslate();
    const at: PreviewTab = comment ? tab : 'dm';

    return (
        <PreviewFrame
            testId="chat-preview"
            label="معاينة المحادثة"
            title={at === 'comments' ? <p className="text-center">{t('التعليقات')}</p> : <span className="flex items-center gap-2"><Initial name={store} />{store}</span>}
            tabs={comment ? [
                { key: 'post', label: 'المنشور', icon: ImageIcon },
                { key: 'comments', label: 'التعليقات', icon: MessageCircle },
                { key: 'dm', label: 'الخاص', icon: Send },
            ] : undefined}
            active={at}
            onTab={(key) => onTab?.(key as PreviewTab)}
            note={channel === 'instagram' ? 'معاينة تقريبية لما يراه زبونك في إنستقرام.' : 'معاينة تقريبية لما يراه زبونك في واتساب.'}
        >
            {at === 'post' && (
                <div data-testid="preview-post">
                    {image
                        ? <img src={image} alt="" referrerPolicy="no-referrer" className="aspect-square w-full object-cover" />
                        : <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 bg-[#f1f1f1] text-[12px] text-[#6b7280]"><ImageIcon className="size-6" />{t('يظهر منشورك هنا')}</div>}
                    <div className="flex gap-4 px-4 py-3 text-[#111]" aria-hidden><MessageCircle className="size-5" /><Send className="size-5" /></div>
                </div>
            )}
            {at === 'comments' && (
                <div className="space-y-3 p-4 text-[13px] text-[#111]" data-testid="preview-comment">
                    <div className="flex gap-2.5">
                        <Initial name="sara" className="bg-[#e5e5e5] text-[#111]" />
                        <p className="min-w-0 pt-1" data-testid="preview-customer"><span className="font-bold" dir="ltr">sara</span> {customer}</p>
                    </div>
                    {publicReply !== '' && (
                        <div className="ms-8 flex gap-2.5">
                            <Initial name={store} className="size-6 text-[10px]" />
                            <p className="min-w-0" data-testid="preview-public"><span className="font-bold">{store}</span> {publicReply}</p>
                        </div>
                    )}
                </div>
            )}
            {at === 'dm' && (
                <div className="space-y-2 p-4">
                    {comment
                        ? <p className="px-4 pb-2 text-center text-[11px] leading-relaxed text-[#6b7280]">{t('رسالة خاصة لمن علّق على منشورك')}</p>
                        : <Bubble from="customer" testId="preview-customer">{customer}</Bubble>}
                    {reply !== ''
                        ? <><Bubble from="store" testId="preview-reply">{reply}</Bubble><PreviewButtons buttons={buttons} /></>
                        : <p className="text-end text-[12px] text-[#6b7280]">{t('اكتب نص الرد لترى كيف يصل.')}</p>}
                </div>
            )}
        </PreviewFrame>
    );
}
