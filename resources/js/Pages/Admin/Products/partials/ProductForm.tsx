import { useRef, useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import type { PageProps } from '@/types';
import { Check, Pencil, Plus, X } from 'lucide-react';
import SmartLink from '@/Components/SmartLink';
import Tabs from '@/Components/Tabs';
import Field, { Select } from '@/Components/Field';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Input, Textarea } from '@/Components/ui/input';
import { useTranslate } from '@/lib/i18n';
import { csrfHeaders } from '@/lib/csrf';
import { cn } from '@/lib/utils';
import AddonDialog from './AddonDialog';
import ProductAddonsPanel from './ProductAddonsPanel';
import type { AddonOption, BoutiqueLinks, CompositionData } from './addons';
import Gallery, { DraftGallery, useDraftUrlsReleased, type DraftImage, type GalleryImage, type UploadLimits } from './Gallery';
import { boutiqueMove, type BoutiqueOption } from './boutique';
import AddonsLayoutSwitch from './AddonsLayoutSwitch';
import BoutiqueParts, { type BoutiquePartsData } from './BoutiqueParts';
import { CHANNEL_SUMMARY, DESCRIPTION_SUMMARY, descriptionShows, salesChannels } from './channels';
import { useConfirm } from '@/Components/ConfirmDialog';
import type { Category, Product } from '@/types/models';
import { originalOf } from '@/lib/image-fingerprint';

interface Props {
    categories: Category[];
    /** موجود = تعديل، غائب = إنشاء */
    product?: Product;
    description?: string;
    /** الوصفُ الإنجليزيّ المحفوظ — في التعديل */
    descriptionEn?: string;
    currencyLabel: string;
    /** المقاسات والوصفة والإضافات — قوائمُ الاختيار في الحالتين */
    composition?: CompositionData | null;
    /** معرض الصور المحفوظ — في التعديل وحده: صفوفُه تُعلَّق بمنتجٍ له معرّف */
    gallery?: GalleryImage[];
    /** السقفُ وحدودُ الرفع — في الحالتين: الإضافةُ تختار صورَها قبل الحفظ */
    galleryMax?: number;
    galleryLimits?: UploadLimits;
    /**
     * بوتيكاتُ المتجر — فارغةٌ أو غائبةٌ لمن لا بوتيكَ عنده، فلا يُرسم الحقلُ
     * ولا يُرسَل. انظر `Boutiques::options`.
     */
    boutiques?: BoutiqueOption[];
    /** بوتيكُ الصنف اليوم — في التعديل */
    boutiqueId?: number | null;
    /**
     * أيسوّي كميّةَ صنفٍ قائم؟ — من الخادم (`stock.adjust`)، في التعديل. والكميّةُ
     * الافتتاحيّةُ لصنفٍ جديد ليست تسوية: تُكتب في الإضافة دائمًا.
     */
    mayAdjustStock?: boolean;
    /**
     * طريقةُ عرض الإضافات في نقطة البيع — إعدادٌ للنشاط لا للمنتج، ويُحفظ
     * بطلبه المستقلّ. انظر `AddonsLayoutSwitch`.
     */
    addonsDisplay?: { layout: string; can_change: boolean };
    /**
     * منتجاتُ البوتيك في هذه الباقة — `null` أو غائبةٌ لمن لم يُفتح له سجلُّ
     * مستحقّات المكوّنات، فلا يُرسم القسم. انظر `BoutiquePartsController`.
     */
    boutiqueParts?: BoutiquePartsData | null;
    /** أيُربط صنفُ بوتيكٍ بإضافة — لنافذة الإضافة. انظر `AddonController::boutiqueLinks` */
    addonBoutiqueLinks?: BoutiqueLinks;
    /**
     * حالُه في الموقع بثلاثٍ — لمن يرسم موقعُه «نفدت الكمية» (`WebsiteSoldOut`).
     * وغيابُه يُبقي مفتاحَ «متاح للبيع في المتجر الإلكتروني» كما كان.
     */
    websiteStatus?: WebsiteStatus | null;
}

/** حالُ الصنف في الموقع — `WebsiteSoldOut::STATUSES` */
export type WebsiteStatus = 'available' | 'sold_out' | 'hidden';

const WEBSITE_STATUSES: { key: WebsiteStatus; label: string; says: string }[] = [
    { key: 'available', label: 'متوفر', says: 'يظهر في الموقع ويُطلب — والمخزون يحكم كما هو.' },
    { key: 'sold_out', label: 'نفدت الكمية', says: 'يظهر بصورته وسعره مع شارة «نفدت الكمية» — ولا يُطلب حتى تعيده «متوفر».' },
    { key: 'hidden', label: 'مخفي من الموقع', says: 'لا يظهر في الموقع — ونقطة البيع كما اخترت لها.' },
];

/** الحالُ من العمودين — والمخفيُّ مخفيٌّ أيًّا كان علَمُه، كما يقرؤه الخادم */
function websiteStatusOf(d: { published: boolean; website_sold_out: boolean }): WebsiteStatus {
    if (! d.published) return 'hidden';

    return d.website_sold_out ? 'sold_out' : 'available';
}

/**
 * «حالة المنتج في الموقع الإلكتروني» — ثلاثُ خاناتٍ تُلمس بالإصبع.
 *
 * ═══ وفي التعديل تُحفظ فورًا — لا مع «حفظ» النموذج ═══
 *
 * حفظُ النموذج يكتب الكمّيّةَ مطلقةً (`ProductController::update`)، فمن علّم
 * باقةً «نفدت» بعد أن باع الكاشير منها كان سيُعيد كمّيّتها. فتُرسل الحالُ
 * وحدها (`admin.products.websiteStatus`)، ويُكتب ما ردّه الخادمُ في النموذج
 * فلا يُعيدها حفظٌ بعده. وفي الإضافة تُرسل مع المنتج الجديد.
 */
function WebsiteStatusPicker({
    productId,
    value,
    active,
    onSaved,
}: {
    productId: number | null;
    value: WebsiteStatus;
    active: boolean;
    onSaved: (cols: { published: boolean; website_sold_out: boolean }) => void;
}) {
    const t = useTranslate();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const choose = async (next: WebsiteStatus) => {
        if (next === value || busy) return;
        setError(null);

        if (productId === null) {
            onSaved(next === 'hidden' ? { published: false, website_sold_out: false } : { published: true, website_sold_out: next === 'sold_out' });

            return;
        }

        setBusy(true);
        try {
            const res = await fetch(route('admin.products.websiteStatus', productId), {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...csrfHeaders() },
                body: JSON.stringify({ status: next }),
            });
            const out = await res.json().catch(() => null);

            if (! res.ok || ! out?.ok) {
                setError(out?.errors?.status?.[0] ?? out?.message ?? t('تعذّر حفظ حالة المنتج — لم يتغيّر شيء.'));

                return;
            }

            onSaved({ published: Boolean(out.published), website_sold_out: Boolean(out.website_sold_out) });
        } catch {
            setError(t('تعذّر الاتصال بالخادم — لم يتغيّر شيء.'));
        } finally {
            setBusy(false);
        }
    };

    const says = WEBSITE_STATUSES.find((s) => s.key === value)!.says;

    return (
        <div className="pt-4" data-testid="product-website-status">
            <p className="text-sm font-medium text-[#111]" id="product-website-status-label">{t('حالة المنتج في الموقع الإلكتروني')}</p>
            <div role="radiogroup" aria-labelledby="product-website-status-label" className="mt-3 grid grid-cols-3 gap-2">
                {WEBSITE_STATUSES.map((s) => (
                    <button
                        key={s.key}
                        type="button"
                        role="radio"
                        aria-checked={value === s.key}
                        disabled={busy}
                        onClick={() => choose(s.key)}
                        data-testid={`website-status-${s.key}`}
                        className={cn(
                            'min-h-11 rounded-[10px] px-2 py-2 text-[13px] font-medium ring-1 transition-colors disabled:opacity-60',
                            value === s.key
                                ? s.key === 'sold_out'
                                    ? 'bg-[#fffbeb] text-[#92400e] ring-[#f59e0b]'
                                    : 'bg-[#111] text-white ring-[#111]'
                                : 'bg-white text-[#374151] ring-[var(--ui-border,#e8e8e8)]',
                        )}
                    >
                        {t(s.label)}
                    </button>
                ))}
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-[#6b7280]" data-testid="product-website-status-says">
                {active ? t(says) : t('لن يُباع ما دام المنتج موقوفًا')}
            </p>
            {productId !== null && (
                <p className="mt-0.5 text-[12px] text-[#9ca3af]">{t('يُحفظ فور اختياره ويظهر في الموقع مباشرة — بلا تغيير في المخزون.')}</p>
            )}
            {error && (
                <p role="alert" className="mt-2 text-[12px] text-[#b91c1c]" data-testid="product-website-status-error">
                    {error}
                </p>
            )}
        </div>
    );
}

const NAV = [
    { key: 'basic', label: 'المعلومات الأساسية' },
    { key: 'pricing', label: 'التسعير' },
    { key: 'stock', label: 'المخزون' },
    { key: 'media', label: 'صور المنتج' },
] as const;

type TabKey = (typeof NAV)[number]['key'];

/**
 * القسم الذي يقع فيه كل حقل — يخدم غرضين:
 * إبراز الأقسام التي فيها أخطاء، والقفز إلى أوّلها بعد ردّ الخادم.
 *
 * بلا هذه الخريطة يبقى الخطأ في قسم مطويّ فلا يراه المستخدم، ويظنّ أن الحفظ
 * لم يستجب أصلًا.
 */
const FIELD_SECTION: Record<string, TabKey> = {
    name: 'basic',
    name_en: 'basic',
    description: 'basic',
    description_en: 'basic',
    description_pos_enabled: 'basic',
    description_web_enabled: 'basic',
    category_id: 'basic',
    boutique_id: 'basic',
    sku: 'basic',
    barcode: 'basic',
    active: 'basic',
    published: 'basic',
    pos_enabled: 'basic',
    price: 'pricing',
    cost: 'pricing',
    tax: 'pricing',
    discount: 'pricing',
    quantity: 'stock',
    alert_qty: 'stock',
    tracks_stock: 'stock',
    image: 'media',
    images: 'media',
};

/**
 * نموذج المنتج — يخدم الإنشاء والتعديل معًا.
 *
 * القالبان في Blade كانا نسختين شبه متطابقتين، فأي تعديل على أحدهما كان
 * يُنسى في الآخر. هنا حقل واحد لكل معنى.
 *
 * الأقسام تُعرض بشريط تبويبات علوي بدل تكديس أربع بطاقات في صفحة طويلة:
 * المستخدم يرى أين هو وكم بقي. والحقول المخفيّة تبقى قيمها محفوظة في حالة
 * النموذج، فالتنقّل بين الأقسام لا يفقد شيئًا.
 */
export default function ProductForm({
    categories,
    product,
    description,
    descriptionEn,
    currencyLabel,
    composition,
    gallery,
    galleryMax,
    galleryLimits,
    boutiques = [],
    boutiqueParts = null,
    boutiqueId = null,
    addonsDisplay,
    addonBoutiqueLinks,
    websiteStatus = null,
    mayAdjustStock,
}: Props) {
    const t = useTranslate();
    const editing = !!product;
    // وكميّةُ صنفٍ قائمٍ تُقرأ ولا تُحرَّر لمن لا يسوّي المخزون — والخادمُ يردّ تغييرها على أيّ حال
    const quantityLocked = editing && mayAdjustStock !== true;
    const [tab, setTab] = useState<TabKey>('basic');
    const [ask, confirmDialog] = useConfirm();
    /** أيُعرض حقلُ البوتيك؟ — ومن لا يُعرض له لا يُرسَل منه شيء */
    const offersBoutiques = boutiques.length > 0;
    // ونقلُ الصنف بين المحلّ وبوتيكٍ فعلُه — كما يسأله الخادم (`assertMayAssignBoutique`)
    const mayAssignBoutique = (usePage<PageProps>().props.auth?.mayActions ?? []).includes('boutique.products');
    const initialBoutique = boutiqueId == null ? '' : String(boutiqueId);

    const form = useForm({
        name: product?.name ?? '',
        name_en: product?.name_en ?? '',
        description: description ?? '',
        description_en: descriptionEn ?? '',
        category_id: String(categories.find((c) => c.name === product?.cat)?.id ?? ''),
        // فراغٌ = «بدون بوتيك»: صنفُ المحلّ
        boutique_id: initialBoutique,
        sku: product?.sku ?? '',
        barcode: product?.barcode ?? '',
        price: product ? String(product.price) : '',
        cost: product ? String(product.cost) : '',
        // فراغٌ لا «٥»: الفراغ يعني «اتبع نسبة المتجر» فلا تُثبَّت نسبةٌ على الصنف بلا قصد
        tax: product?.tax == null ? '' : String(product.tax),
        discount: product ? String(product.discount) : '',
        quantity: product ? String(product.qty) : '',
        alert_qty: product ? String(product.alert) : '',
        // مرتبطٌ بالمخزون افتراضًا — وما سبق المفتاحَ كان بضاعةً كلُّه
        tracks_stock: product ? product.tracks_stock !== false : true,
        active: product ? product.active : true,
        published: product?.published ?? true,
        // و«نفدت الكمية» في الموقع — يُكتب لمن يرسمها موقعُه وحده (`WebsiteSoldOut`)
        website_sold_out: websiteStatus === 'sold_out',
        // ويُباع في نقطة البيع افتراضًا — كما كان كلُّ صنفٍ نشط
        pos_enabled: product?.pos_enabled ?? true,
        /*
         * وأين يُعرض الوصف — غيرُ أين يُباع. في الموقع كما كان كلُّ وصف، وللكاشير
         * حين يُطلب: لم يظهر وصفٌ في الصندوق قطّ (انظر `ProductDescription`).
         */
        description_web_enabled: product?.description_web_enabled ?? true,
        description_pos_enabled: product?.description_pos_enabled ?? false,
        /*
         * الصورُ في الإضافة: الرئيسيةُ في `image` وما معها في `images` — كما
         * يحفظها الخادم. وتُكتبان من المسوّدة (`DraftGallery`) لا من حقلٍ هنا.
         */
        image: null as File | null,
        images: [] as File[],
        // ‏وبصمةُ أصل كلّ صورةٍ قبل تصغيرها، بموضعها: الرئيسيةُ ثمّ المعرض (`image-fingerprint`)
        originals: [] as string[],
        // Inertia لا يرسل PUT مع ملف؛ التزييف هو الطريق الرسمي
        ...(editing ? { _method: 'put' } : {}),
    });

    /** أكُتبت الكمّيّةُ منذ فُتحت الصفحة أو آخر حفظ؟ ولو كُتب الرقمُ نفسُه: من جرد فوجد ما يراه قاله */
    const quantityTyped = useRef(false);

    /** ما اختير من صورٍ في الإضافة — بترتيبه، والأولى رئيسية */
    const [drafts, setDrafts] = useState<DraftImage[]>([]);
    useDraftUrlsReleased(drafts);

    /*
     * وما ردّه الخادمُ عن الصور يُقال تحتها — أيًّا كان مفتاحُه.
     *
     * الرئيسيةُ تعود باسم `image`، والدفعةُ باسم `images`، وصورةٌ بعينها
     * باسم موضعها (`images.2`). ورسالةٌ لا تُعرض حيث ينظر التاجر تُرى في
     * أسفل الصفحة وحدها.
     */
    const imageError =
        Object.entries(form.errors as Record<string, string | undefined>)
            .find(([key, message]) => message && (key === 'image' || key.split('.')[0] === 'images'))?.[1] ?? null;

    const pickDrafts = (next: DraftImage[]) => {
        setDrafts(next);
        form.setData((data) => ({
            ...data,
            image: next[0]?.file ?? null,
            images: next.slice(1).map((d) => d.file),
            originals: next.map((d) => originalOf(d.file)),
        }));
        form.clearErrors('image', 'images');
    };

    /*
     * قسمٌ يُنشأ من جانب حقله.
     *
     * لم يكن في النظام بابُ إنشاء أقسامٍ إطلاقًا — تأتي من تهيئة نوع النشاط
     * أو من استيراد ملفّ. فمن أراد قسمًا جديدًا وهو يُدخل منتجًا لم يكن
     * أمامه إلّا أن يتركه بلا قسم.
     *
     * وبـfetch لا بتنقّل: النموذج نصفُه مملوء، وإعادةُ تحميل الصفحة تمحو ما
     * كُتب ولم يُحفظ.
     *
     * ═══ وباسمين — والقسمُ واحد ═══
     *
     * كان يُرسل العربيَّ وحده، فيبقى الموقعُ الإنجليزيّ يعرض القسمَ بحروفه
     * العربيّة. فصار الحقلان معًا، والإنجليزيُّ اختياريّ. والتعديلُ يُعيد
     * تسميةَ القسم في صفّه (`categories.update`): المعرّفُ هو هو، والأصنافُ
     * مربوطةٌ به كما كانت.
     */
    const [cats, setCats] = useState(categories);
    /** القسمُ الذي يُكتب الآن — `id: null` قسمٌ جديد، وإلّا فتسميةُ قائم */
    const [catDraft, setCatDraft] = useState<{ id: number | null; name: string; name_en: string } | null>(null);
    const [catError, setCatError] = useState<string | null>(null);
    const [savingCat, setSavingCat] = useState(false);

    const closeCat = () => {
        setCatDraft(null);
        setCatError(null);
    };

    const saveCategory = async () => {
        if (catDraft === null) return;
        const name = catDraft.name.trim();
        if (!name) return;

        const editing = catDraft.id !== null;

        setSavingCat(true);
        setCatError(null);
        try {
            const res = await fetch(
                editing
                    ? route('admin.products.categories.update', catDraft.id as number)
                    : route('admin.products.categories.store'),
                {
                    method: editing ? 'PATCH' : 'POST',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...csrfHeaders() },
                    body: JSON.stringify({ name, name_en: catDraft.name_en.trim() || null }),
                },
            );
            const body = await res.json();

            if (!res.ok) {
                setCatError(
                    body?.errors?.name?.[0] ??
                        body?.errors?.name_en?.[0] ??
                        t(editing ? 'تعذّر تعديل القسم' : 'تعذّر إضافة القسم'),
                );

                return;
            }

            const saved = body.category as Category;
            setCats((prev) =>
                editing ? prev.map((c) => (c.id === saved.id ? { ...c, ...saved } : c)) : [...prev, saved],
            );
            form.setData('category_id', String(saved.id));
            closeCat();
        } catch {
            setCatError(t('تعذّر الاتصال بالخادم'));
        } finally {
            setSavingCat(false);
        }
    };

    const selectedCat = cats.find((c) => String(c.id) === String(form.data.category_id)) ?? null;

    /*
     * إضافاتُ المتجر — تُقرَّر مع المعلومات الأساسية.
     *
     * «تغليف» و«بطاقة معايدة» يريدهما المتجر على كلّ شيء يبيعه، فمكانُهما
     * الصفُّ الأول. ومداها يُختار في نافذتها: مع الجميع، أو مع منتجاتٍ
     * محدّدة.
     *
     * والإضافاتُ الخاصّة بمنتجٍ بعينه (`private`) تُستثنى من هذه القائمة
     * كما كانت — ولا سبيلَ إلى إنشاء واحدةٍ بعد اليوم. انظر `addons.ts`.
     */
    const [addonList, setAddonList] = useState<AddonOption[]>(composition?.addons ?? []);

    /** النافذة مفتوحةٌ على إضافةٍ تُعدَّل، أو على `null` لواحدةٍ جديدة */
    const [addonOpen, setAddonOpen] = useState<AddonOption | null | undefined>(undefined);

    /*
     * إضافةٌ جديدةٌ من «إضافات هذا المنتج» تُفتح مخصّصةً له — ويبقى مداها بيد
     * التاجر في النافذة. وفي شاشة الإنشاء لا معرّفَ له بعد: تُفتح عامّة.
     */
    const [addonFor, setAddonFor] = useState<number | null>(null);
    const openAddon = (a: AddonOption | null) => {
        setAddonFor(a === null && product?.id ? product.id : null);
        setAddonOpen(a);
    };

    /**
     * تُضاف أو تُستبدل — لا تُلحق دائمًا.
     *
     * تعديلُ إضافةٍ كان يُلحقها بالقائمة مرّةً ثانية، فيرى التاجر «شوكولاتة»
     * مرّتين بسعرين ولا يعرف أيّهما حُفظ.
     */
    const upsertAddon = (saved: AddonOption) =>
        setAddonList((prev) => {
            const at = prev.findIndex((a) => a.value === saved.value);

            if (at === -1) {
                return [...prev, saved];
            }

            const next = [...prev];
            next[at] = saved;

            return next;
        });

    /**
     * الشريط العلوي قد يخرج عن الشاشة بعد التمرير داخل قسم طويل، فالقفزُ إليه
     * يُبقي التبويبات في المشهد ويُظهر أن القسم تبدّل فعلًا.
     */
    const contentRef = useRef<HTMLFormElement>(null);
    const pick = (key: TabKey) => {
        setTab(key);
        requestAnimationFrame(() =>
            contentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
        );
    };

    /**
     * القسم الذي يقع فيه الخطأ — وما ليس في الخريطة يقع في الأساسيّة.
     *
     * وكان ثمّ فرعٌ ثالثٌ يردّ حقولَ `composition` المركّبة إلى قسم التركيب،
     * وزال معه: النموذجُ لم يعد يرسل `composition` أصلًا، فلا خطأ يعود منها.
     *
     * وخطأُ صورةٍ بعينها يعود باسم موضعها (`images.2`) — فيُقرأ أصلُه
     * (`images`) ليُفتح قسمُ الصور لا الأساسيّة.
     */
    const sectionOf = (field: string): TabKey =>
        FIELD_SECTION[field] ?? FIELD_SECTION[field.split('.')[0]] ?? 'basic';

    const sectionsWithErrors = new Set(Object.keys(form.errors).map(sectionOf));

    /*
     * كلّ رسائل الخطأ في مكانٍ واحد يُرى من أيّ قسم.
     *
     * الخطأ الذي لا يعرضه حقلٌ لا وجود له في نظر المستخدم — ورسالةٌ واحدة
     * غير معروضة تكفي لأن يبدو «حفظ» ميّتًا.
     */
    const errorList = Object.values(form.errors).filter(Boolean) as string[];

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();

        /*
         * الحقول الإلزامية قد تكون في قسم غير معروض، فلا يستطيع المتصفّح
         * إبرازها ويبدو الزرّ كأنه لا يعمل. نكشفها بأنفسنا ونقفز إليها.
         *
         * وتُكتب الرسالة قبل القفز: كان الخروج صامتًا — يضغط «حفظ» فلا يقع
         * شيء يُرى، ولا سيّما إن كان واقفًا على القسم نفسه فلا يتبدّل شيء
         * أمامه. ومن سعّر مقاساته يترك سعر المنتج فارغًا ولا يظنّه ناقصًا.
         */
        if (!form.data.name.trim()) {
            form.setError('name', t('اكتب اسم المنتج قبل الحفظ.'));
            pick('basic');

            return;
        }

        if (!String(form.data.price).trim()) {
            form.setError('price', t('اكتب سعر البيع — ولو كان للمنتج مقاسات، يبقى سعرًا أساسًا له.'));
            pick('pricing');

            return;
        }

        /*
         * ونقلُ الصنف من بوتيكٍ إلى آخر يُسأل عنه قبل الحفظ.
         *
         * ربطٌ جديد أو فكٌّ إلى «بدون بوتيك» لا يُسأل عنهما — انظر `boutiqueMove`.
         */
        const move = offersBoutiques ? boutiqueMove(initialBoutique, form.data.boutique_id, boutiques) : null;

        if (
            move &&
            !(await ask({
                message: 'هذا المنتج مرتبط حاليًا بـ :from. تغييره سينقله إلى :to.',
                values: { from: move.from, to: move.to },
                action: 'انقله',
            }))
        ) {
            return;
        }

        form.clearErrors();

        /*
         * ومن لا يُعرض له الحقلُ لا يُرسل منه شيئًا.
         *
         * الفراغُ يصل الخادمَ `null` فيفكّ الربط — فلو أُرسل من شاشةٍ لا حقلَ
         * فيها لَفكّ صنفًا عن بوتيكه بحفظةِ سعر.
         */
        form.transform((all) => {
            /*
             * والكمّيّةُ لا تُرسل إن لم تُكتب: ما بيع والصفحةُ مفتوحة كان يعود
             * إلى الرفّ بحفظةِ سعر، ومعه حركةٌ وقيدٌ لم يطلبهما أحد.
             */
            const { quantity, ...others } = all;
            const data = (editing && !quantityTyped.current ? others : all) as typeof all;
            // ومن لا يملك فعلَ الربط لا يُرسل الحقلَ: يبقى الصنفُ على صاحبه كما حُفظ
            if (offersBoutiques && mayAssignBoutique) return data;

            const { boutique_id: _omit, ...rest } = data;

            return rest as typeof data;
        });

        const url = editing
            ? route('admin.products.update', product!.id)
            : route('admin.products.store');
        form.post(url, {
            forceFormData: true,
            // التعديل يعود إلى صفحته نفسها، فبقاء موضع التمرير يمنع قفزةً
            // إلى الأعلى تُربك من كان أسفل قسمٍ طويل. والإضافة تنتقل إلى
            // القائمة فلا يعنيها هذا.
            preserveScroll: true,
            onSuccess: (page) => {
                const saved = (page.props as { product?: Product }).product;
                if (!editing || saved?.id !== product!.id) return;
                quantityTyped.current = false;
                form.setData('quantity', String(saved.qty));
            },
            onError: (errors) => {
                const first = Object.keys(errors)[0];
                if (first) pick(sectionOf(first));
            },
        });
    };

    /* سقفٌ للعرض مع توسيط: سطرٌ يمتدّ عبر الشاشة كاملةً يصعب تتبّعه، وحقلان
       متباعدان بفراغٍ عريض يبدوان غير مرتبطين. نفس حدّ صفحة الإعدادات
       (max-w-4xl) فيتّسق النموذجان. */
    return (
        <form onSubmit={submit} ref={contentRef} className="mx-auto min-w-0 max-w-4xl scroll-mt-4">
            {confirmDialog}
            <Tabs
                tabs={NAV.map((x) => ({
                    key: x.key,
                    label: x.label,
                    alert: sectionsWithErrors.has(x.key),
                }))}
                current={tab}
                onChange={(k) => pick(k as TabKey)}
                className="mb-6"
            />

            <div className="min-w-0">
                {tab === 'basic' && (
                    <div className="space-y-6">
                        <Card className="p-6">
                            <h3 className="mb-4 font-bold text-[#111]">{t('المعلومات الأساسية')}</h3>
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                {/*
                                    صنفٌ واحد باسمين ووصفين — لا منتجٌ لكلّ لغة: المعرّفُ
                                    والمخزونُ والسعرُ واحد. وكلُّ لغةٍ في مجموعتها، فلا
                                    يُكتب الوصفُ الإنجليزيّ في خانة العربيّ. ولا يُترجم
                                    شيءٌ تلقائيًّا: ما لم يُكتب لا يُخترع.
                                */}
                                <div className="space-y-4 md:col-span-2" role="group" aria-label={t('المعلومات العربية')} data-testid="product-info-ar">
                                    <h4 className="text-[13px] font-semibold text-[#6b7280]">{t('المعلومات العربية')}</h4>
                                    <Field label="اسم المنتج بالعربية" required error={form.errors.name}>
                                        <Input
                                            value={form.data.name}
                                            onChange={(e) => form.setData('name', e.target.value)}
                                            placeholder={t('مثال: باقة ورد أحمر')}
                                        />
                                    </Field>
                                    <Field
                                        label="وصف المنتج بالعربية"
                                        hint="يظهر في الموقع العربي — وفي الإنجليزي ما لم يُكتب وصف إنجليزي"
                                        error={form.errors.description}
                                    >
                                        <Textarea
                                            rows={4}
                                            value={form.data.description}
                                            onChange={(e) =>
                                                form.setData('description', e.target.value)
                                            }
                                            placeholder={t('اكتب وصفًا مختصرًا للمنتج…')}
                                        />
                                    </Field>
                                </div>
                                <div
                                    className="space-y-4 border-t border-[var(--ui-border,#e8e8e8)] pt-4 md:col-span-2"
                                    role="group"
                                    aria-label={t('المعلومات الإنجليزية')}
                                    data-testid="product-info-en"
                                >
                                    <h4 className="text-[13px] font-semibold text-[#6b7280]">{t('المعلومات الإنجليزية')}</h4>
                                    <Field
                                        label="اسم المنتج بالإنجليزية"
                                        hint="اختياري — يظهر في الموقع حين تكون لغته الإنجليزية، ويُبحث به في أيّ لغة"
                                        error={form.errors.name_en}
                                    >
                                        <Input
                                            dir="ltr"
                                            value={form.data.name_en}
                                            onChange={(e) => form.setData('name_en', e.target.value)}
                                            placeholder="e.g. Red Rose Bouquet"
                                        />
                                    </Field>
                                    <Field
                                        label="وصف المنتج بالإنجليزية"
                                        hint="اختياري — يظهر في الموقع الإنجليزي. وبدونه يظهر الوصف العربي، ولا يُترجم شيء تلقائيًا"
                                        error={form.errors.description_en}
                                    >
                                        <Textarea
                                            rows={4}
                                            dir="ltr"
                                            value={form.data.description_en}
                                            onChange={(e) => form.setData('description_en', e.target.value)}
                                            placeholder="A short description of the product…"
                                        />
                                    </Field>
                                </div>

                                <Field label="القسم" error={form.errors.category_id ?? catError ?? undefined}>
                                    {catDraft === null ? (
                                        <span className="flex items-center gap-2">
                                            <Select
                                                className="flex-1"
                                                value={form.data.category_id}
                                                onChange={(e) => form.setData('category_id', e.target.value)}
                                                options={cats.map((c) => ({
                                                    label: c.label ?? c.name,
                                                    value: c.id,
                                                }))}
                                                placeholder="اختر القسم"
                                            />
                                            {selectedCat && (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="icon"
                                                    aria-label={t('تعديل اسم القسم')}
                                                    title={t('تعديل اسم القسم')}
                                                    onClick={() => {
                                                        setCatDraft({
                                                            id: selectedCat.id,
                                                            name: selectedCat.name,
                                                            name_en: selectedCat.name_en ?? '',
                                                        });
                                                        setCatError(null);
                                                    }}
                                                >
                                                    <Pencil />
                                                </Button>
                                            )}
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="icon"
                                                aria-label={t('إضافة قسم')}
                                                title={t('إضافة قسم')}
                                                onClick={() => {
                                                    setCatDraft({ id: null, name: '', name_en: '' });
                                                    setCatError(null);
                                                }}
                                            >
                                                <Plus />
                                            </Button>
                                        </span>
                                    ) : (
                                        <span className="flex flex-wrap items-center gap-2" data-testid="category-draft">
                                            {(['name', 'name_en'] as const).map((key) => (
                                                <Input
                                                    key={key}
                                                    autoFocus={key === 'name'}
                                                    dir={key === 'name_en' ? 'ltr' : undefined}
                                                    className="min-w-[10rem] flex-1"
                                                    value={catDraft[key]}
                                                    aria-label={t(key === 'name' ? 'اسم القسم بالعربية' : 'اسم القسم بالإنجليزية')}
                                                    placeholder={key === 'name' ? t('اسم القسم بالعربية') : 'Category name in English'}
                                                    onChange={(e) => setCatDraft({ ...catDraft, [key]: e.target.value })}
                                                    /* «إدخال» يحفظ القسم ولا يُرسل المنتج: النموذج
                                                       محيطٌ بهذا الحقل، وتركُ الحدث يصعد كان يحفظ
                                                       منتجًا نصفَ مكتمل */
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') {
                                                            e.preventDefault();
                                                            void saveCategory();
                                                        }
                                                        if (e.key === 'Escape') {
                                                            e.preventDefault();
                                                            closeCat();
                                                        }
                                                    }}
                                                />
                                            ))}
                                            <Button
                                                type="button"
                                                size="icon"
                                                aria-label={t('حفظ القسم')}
                                                loading={savingCat}
                                                disabled={!catDraft.name.trim()}
                                                onClick={() => void saveCategory()}
                                            >
                                                <Check />
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="icon"
                                                aria-label={t('إلغاء')}
                                                onClick={closeCat}
                                            >
                                                <X />
                                            </Button>
                                        </span>
                                    )}
                                </Field>

                                {/*
                                    لمن الصنف: المحلُّ أم بوتيكٌ يبيع تحت سقفه.

                                    ويُحفظ في `products.boutique_id` نفسِه — والخادمُ
                                    يردّ بوتيكَ متجرٍ آخر (`boutiqueRule`). وما بِيع
                                    قبل التغيير يبقى على لقطة بنده.
                                */}
                                {offersBoutiques && (
                                    <Field
                                        label="البوتيك"
                                        hint="بدون بوتيك = منتج المتجر. ما بِيع من قبل يبقى لصاحبه وقت البيع."
                                        error={form.errors.boutique_id}
                                    >
                                        <Select
                                            aria-label={t('البوتيك')}
                                            value={form.data.boutique_id}
                                            onChange={(e) => form.setData('boutique_id', e.target.value)}
                                            disabled={!mayAssignBoutique}
                                            options={boutiques.map((b) => ({
                                                label: b.active ? b.label : `${b.label} — ${t('مؤرشف')}`,
                                                value: b.value,
                                            }))}
                                            placeholder="بدون بوتيك"
                                        />
                                    </Field>
                                )}
                                <Field
                                    label="رمز المنتج SKU"
                                    hint="اتركه فارغًا ليُولَّد تلقائيًا"
                                    error={form.errors.sku}
                                >
                                    <Input
                                        value={form.data.sku}
                                        onChange={(e) => form.setData('sku', e.target.value)}
                                        placeholder={t('يُولّد تلقائيًا')}
                                    />
                                </Field>
                                <Field
                                    label="الباركود"
                                    hint="اتركه فارغًا ليُولَّد تلقائيًا"
                                    error={form.errors.barcode}
                                >
                                    <Input
                                        dir="ltr"
                                        value={form.data.barcode}
                                        onChange={(e) => form.setData('barcode', e.target.value)}
                                        placeholder={t('يُولّد تلقائيًا')}
                                    />
                                </Field>
                            </div>
                        </Card>

                        {/*
                            إضافاتُ هذا المنتج — عامّةٌ تنطبق عليه، ومخصّصةٌ رُبطت به.
                            بطاقةٌ في «المعلومات الأساسية» لا تبويبٌ خامس: الإضافاتُ تُقرَّر
                            مع المنتج، وصفحةُ الإضافات تديرها كلَّها.
                        */}
                        <Card className="p-6">
                            <ProductAddonsPanel
                                addons={addonList}
                                productId={product?.id ?? null}
                                legacy={composition?.legacy_addon_ids ?? null}
                                onOpen={openAddon}
                                onChanged={upsertAddon}
                            >
                                {addonsDisplay && (
                                    <AddonsLayoutSwitch
                                        initial={addonsDisplay.layout}
                                        canChange={addonsDisplay.can_change}
                                    />
                                )}
                            </ProductAddonsPanel>
                        </Card>

                        <Card className="p-6" data-testid="product-channels">
                            <h3 className="mb-4 font-bold text-[#111]">{t('أين يُباع المنتج')}</h3>
                            {/*
                                ثلاثةُ مفاتيح، والأوّلُ فوق الاثنين.

                                «المنتج نشط» حالتُه العامّة: إيقافُه يوقف بيعه في
                                كلّ مكان. وتحته قناتان مستقلّتان — نقطةُ البيع
                                والمتجرُ على الإنترنت — فيُباع صنفٌ في الموقع
                                وحده، أو على الصندوق وحده، أو فيهما، أو في لا
                                شيء. والخادمُ يحرس كلَّ قناة (`SaleLines::POS`
                                و`WebCheckout::assertPublished`) لا الشاشةُ وحدها.

                                ولا يُخفى مفتاحُ قناةٍ والمنتجُ موقوف: اختيارُها
                                يُحفظ ويعمل حين يُعاد تنشيطه — والسطرُ تحتها
                                يقول ذلك، فلا يظنّ أنّ القناة تكفي.
                            */}
                            <div className="divide-y divide-[var(--ui-border,#e8e8e8)]">
                                <div className="flex items-center justify-between gap-3 pb-4">
                                    <div>
                                        <p className="text-sm font-medium text-[#111]">{t('المنتج نشط')}</p>
                                        <p className="mt-0.5 text-[12px] text-[#9ca3af]">
                                            {form.data.active
                                                ? t('يُباع في القنوات المختارة أدناه وفي الفواتير')
                                                : t('موقوف بالكامل — لا يُباع في أي قناة حتى تعيد تنشيطه')}
                                        </p>
                                    </div>
                                    <Switch
                                        on={form.data.active}
                                        onChange={() => form.setData('active', !form.data.active)}
                                        label={t('المنتج نشط')}
                                    />
                                </div>

                                <div className="flex items-center justify-between gap-3 py-4">
                                    <div>
                                        <p className="text-sm font-medium text-[#111]">{t('متاح للبيع في نقطة البيع (POS)')}</p>
                                        <p className="mt-0.5 text-[12px] text-[#9ca3af]">
                                            {form.data.active
                                                ? t('يظهر للكاشير ويُباع بالباركود')
                                                : t('لن يُباع ما دام المنتج موقوفًا')}
                                        </p>
                                    </div>
                                    <Switch
                                        on={form.data.pos_enabled}
                                        onChange={() => form.setData('pos_enabled', !form.data.pos_enabled)}
                                        label={t('متاح للبيع في نقطة البيع (POS)')}
                                    />
                                </div>

                                {websiteStatus !== null ? (
                                    <WebsiteStatusPicker
                                        productId={product ? Number(product.id) : null}
                                        value={websiteStatusOf(form.data)}
                                        active={form.data.active}
                                        onSaved={(cols) => {
                                            form.setData((d) => ({ ...d, ...cols }));
                                            // وما حُفظ لا يُعدّ تعديلًا معلّقًا — هو في القاعدة
                                            if (product) form.setDefaults(cols);
                                        }}
                                    />
                                ) : (
                                <div className="flex items-center justify-between gap-3 pt-4">
                                    <div>
                                        <p className="text-sm font-medium text-[#111]">{t('متاح للبيع في المتجر الإلكتروني')}</p>
                                        <p className="mt-0.5 text-[12px] text-[#9ca3af]">
                                            {form.data.active
                                                ? t('يظهر لزوّار متجرك بصورته وسعره')
                                                : t('لن يُباع ما دام المنتج موقوفًا')}
                                        </p>
                                    </div>
                                    <Switch
                                        on={form.data.published}
                                        onChange={() => form.setData('published', !form.data.published)}
                                        label={t('متاح للبيع في المتجر الإلكتروني')}
                                    />
                                </div>
                                )}
                            </div>

                            <p
                                className={`mt-4 rounded-[10px] px-3 py-2 text-[12px] leading-relaxed ${
                                    salesChannels(form.data) === 'none' ? 'bg-[#fef2f2] text-[#991b1b]' : 'bg-[#f8fafc] text-[#475569]'
                                }`}
                                data-testid="product-channels-summary"
                            >
                                {t(CHANNEL_SUMMARY[salesChannels(form.data)])}
                            </p>
                        </Card>

                        <Card className="p-6" data-testid="product-description-channels">
                            <h3 className="mb-1 font-bold text-[#111]">{t('أين يظهر وصف المنتج؟')}</h3>
                            <p className="mb-4 text-[12px] text-[#9ca3af]">
                                {t('مستقلّ عن أين يُباع: إخفاء الوصف لا يُخفي المنتج، وتغيير قناة البيع لا يغيّر هذا الاختيار.')}
                            </p>
                            {/*
                                مفتاحان غيرُ قناتَي البيع فوقهما (`ProductDescription`).

                                باقةٌ تُباع في القناتين قد يُعرض وصفُها للزبون في
                                الموقع وحده. وما لا يُباع في قناةٍ لا يظهر وصفُه فيها،
                                والمفتاحُ يُحفظ كما اختير — فمن أعاد فتح القناة وجده
                                كما تركه. والسطرُ تحت كلٍّ يقول ذلك.
                            */}
                            <div className="divide-y divide-[var(--ui-border,#e8e8e8)]">
                                <div className="flex items-center justify-between gap-3 pb-4">
                                    <div>
                                        <p className="text-sm font-medium text-[#111]">{t('إظهار وصف المنتج في نقطة البيع (POS)')}</p>
                                        <p className="mt-0.5 text-[12px] text-[#9ca3af]">
                                            {form.data.active && form.data.pos_enabled
                                                ? t('يقرؤه الكاشير من زر المعلومات على بطاقة المنتج — ولا يُطبع في فاتورة العميل')
                                                : t('محفوظ — ولن يظهر ما دام المنتج لا يُباع في نقطة البيع')}
                                        </p>
                                    </div>
                                    <Switch
                                        on={form.data.description_pos_enabled}
                                        onChange={() => form.setData('description_pos_enabled', !form.data.description_pos_enabled)}
                                        label={t('إظهار وصف المنتج في نقطة البيع (POS)')}
                                    />
                                </div>

                                <div className="flex items-center justify-between gap-3 pt-4">
                                    <div>
                                        <p className="text-sm font-medium text-[#111]">{t('إظهار وصف المنتج في الموقع الإلكتروني')}</p>
                                        <p className="mt-0.5 text-[12px] text-[#9ca3af]">
                                            {form.data.active && form.data.published
                                                ? t('يقرؤه العميل في صفحة المنتج بلغة الموقع')
                                                : t('محفوظ — ولن يظهر ما دام المنتج لا يُباع في المتجر الإلكتروني')}
                                        </p>
                                    </div>
                                    <Switch
                                        on={form.data.description_web_enabled}
                                        onChange={() => form.setData('description_web_enabled', !form.data.description_web_enabled)}
                                        label={t('إظهار وصف المنتج في الموقع الإلكتروني')}
                                    />
                                </div>
                            </div>

                            <p
                                className="mt-4 rounded-[10px] bg-[#f8fafc] px-3 py-2 text-[12px] leading-relaxed text-[#475569]"
                                data-testid="product-description-summary"
                            >
                                {t(DESCRIPTION_SUMMARY[descriptionShows(form.data)])}
                            </p>
                        </Card>
                    </div>
                )}

                {tab === 'pricing' && (
                    <Card className="p-6">
                        <h3 className="mb-4 font-bold text-[#111]">{t('التسعير')}</h3>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <Field
                                label={`${t('سعر البيع')} (${currencyLabel})`}
                                required
                                error={form.errors.price}
                            >
                                <Input
                                    type="number"
                                    step="0.001"
                                    min="0"
                                    dir="ltr"
                                    value={form.data.price}
                                    onChange={(e) => form.setData('price', e.target.value)}
                                    placeholder="0.000"
                                />
                            </Field>
                            <Field
                                label={`${t('سعر التكلفة')} (${currencyLabel})`}
                                error={form.errors.cost}
                            >
                                <Input
                                    type="number"
                                    step="0.001"
                                    min="0"
                                    dir="ltr"
                                    value={form.data.cost}
                                    onChange={(e) => form.setData('cost', e.target.value)}
                                    placeholder="0.000"
                                />
                            </Field>
                            {/* الفراغ يتبع نسبة المتجر، والصفر إعلانٌ بأن الصنف
                                معفى — والخبز والحليب والدواء صفرية في عُمان */}
                            <Field label="ضريبة الصنف" error={form.errors.tax} hint="اتركها فارغة لتتبع نسبة المتجر">
                                <Select
                                    value={form.data.tax}
                                    onChange={(e) => form.setData('tax', e.target.value)}
                                    options={[
                                        { label: 'نسبة المتجر', value: '' },
                                        { label: 'صفرية (معفى)', value: '0' },
                                        { label: '5%', value: '5' },
                                        { label: '10%', value: '10' },
                                    ]}
                                />
                            </Field>
                            <Field label="الخصم (%)" error={form.errors.discount} hint="يُخصم من سعر الصنف عند البيع">
                                <Input
                                    type="number"
                                    min="0"
                                    dir="ltr"
                                    value={form.data.discount}
                                    onChange={(e) => form.setData('discount', e.target.value)}
                                    placeholder="0"
                                />
                            </Field>
                        </div>
                    </Card>
                )}

                {/* في التسعير لا في قسمٍ خامس: «كم للبوتيك وكم يبقى؟» سؤالٌ عن السعر */}
                {tab === 'pricing' && product?.id && boutiqueParts && (
                    <BoutiqueParts
                        productId={Number(product.id)}
                        price={String(form.data.price)}
                        currencyLabel={currencyLabel}
                        data={boutiqueParts}
                    />
                )}

                {tab === 'stock' && (
                    <Card className="p-6">
                        <h3 className="mb-4 font-bold text-[#111]">{t('المخزون')}</h3>

                        {/*
                            مرتبطٌ بالمخزون أم لا — يُقرأ قبل الكميّة.

                            خدمةٌ أو رسمُ توصيلٍ أو صنفٌ يُصنع عند الطلب لا رفَّ له:
                            كان النظام يخصم منه ويمنع بيعَه حين «ينفد» ويرنّ عليه.
                            فمن فكّ الربطَ تختفي الكميّةُ وحدُّها من الشاشة — لا
                            معنى لهما — ويُقال له ما يترتّب على ذلك.
                        */}
                        <div className="mb-4 flex items-center justify-between gap-3 rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-4">
                            <div>
                                <p className="text-sm font-medium text-[#111]">{t('ربط المنتج بالمخزون')}</p>
                                <p className="mt-0.5 text-[12px] text-[#9ca3af]">
                                    {form.data.tracks_stock
                                        ? t('يُخصم من الكمية عند البيع، ويُمنع بيعه عند النفاد، ويُنبَّه عند انخفاضه')
                                        : t('لا يُخصم ولا ينفد ولا يُنبَّه — مناسب للخدمات وما يُصنع عند الطلب')}
                                </p>
                            </div>
                            <Switch
                                on={form.data.tracks_stock}
                                onChange={() => form.setData('tracks_stock', !form.data.tracks_stock)}
                                label={t('ربط المنتج بالمخزون')}
                            />
                        </div>

                        {form.data.tracks_stock && (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <Field
                                label="الكمية المتوفرة"
                                hint={quantityLocked ? 'تسوية كمية المخزون تُمنح بالاسم من «صلاحيات الموظفين» — تُحفظ الكمية كما هي.' : undefined}
                                error={form.errors.quantity}
                            >
                                <Input
                                    type="number"
                                    min="0"
                                    dir="ltr"
                                    readOnly={quantityLocked}
                                    className={quantityLocked ? 'cursor-not-allowed bg-[#f3f4f6] text-[#6b7280]' : undefined}
                                    data-testid="product-quantity"
                                    value={form.data.quantity}
                                    onChange={(e) => {
                                        quantityTyped.current = true;
                                        form.setData('quantity', e.target.value);
                                    }}
                                    placeholder="0"
                                />
                            </Field>
                            <Field
                                label="حد التنبيه"
                                hint="تنبيه عند انخفاض الكمية عن هذا الحد"
                                error={form.errors.alert_qty}
                            >
                                <Input
                                    type="number"
                                    min="0"
                                    dir="ltr"
                                    value={form.data.alert_qty}
                                    onChange={(e) => form.setData('alert_qty', e.target.value)}
                                    placeholder="10"
                                />
                            </Field>
                        </div>
                        )}
                    </Card>
                )}

                {tab === 'media' && (
                    <div className="space-y-6">
                        {/*
                            بابان لا يجتمعان — وشكلٌ واحد.

                            في التعديل يملك المعرضُ الصورَ كلَّها: الرئيسية
                            والإضافية، والترقية والحذف، كلٌّ بطلبه. وإبقاءُ
                            حقل رفعٍ بجانبه يعني بابين إلى الشيء نفسه — أحدهما
                            يمرّ بنموذج المنتج فيكتب السعر والكمية معه.

                            وفي الإنشاء لا صفَّ تُعلَّق به الصور قبل الحفظ،
                            فتُختار وتُرتَّب في المسوّدة وتُرسل مع المنتج في
                            حفظته — ولا يُطلب من التاجر أن يحفظ ثمّ يعود.
                        */}
                        {editing ? (
                            <Gallery
                                productId={product!.id}
                                images={gallery ?? []}
                                max={galleryMax ?? 5} limits={galleryLimits ?? { perFile: 2048, batch: 7680 }}
                            />
                        ) : (
                            <DraftGallery
                                drafts={drafts}
                                max={galleryMax ?? 5}
                                limits={galleryLimits ?? { perFile: 2048, batch: 7680 }}
                                onChange={pickDrafts}
                                error={imageError}
                            />
                        )}
                    </div>
                )}

                {errorList.length > 0 && (
                    <Card className="mt-6 border-[#fca5a5] bg-[#fef2f2] p-4">
                        <p className="mb-1 text-[13px] font-semibold text-[#b91c1c]">
                            {t('لم يُحفظ المنتج:')}
                        </p>
                        <ul className="space-y-0.5 ps-4 text-[13px] text-[#b91c1c]">
                            {errorList.map((message, i) => (
                                <li key={i} className="list-disc">{message}</li>
                            ))}
                        </ul>
                    </Card>
                )}

                {addonOpen !== undefined && (
                    <AddonDialog
                        addon={addonOpen}
                        stockItems={composition?.stock_items ?? []}
                        products={composition?.products ?? []}
                        onClose={() => setAddonOpen(undefined)}
                        onSaved={upsertAddon}
                        boutiques={boutiques}
                        boutiqueLinks={addonBoutiqueLinks}
                        forProduct={addonFor}
                    />
                )}

                {/* شريط الحفظ ثابت أسفل كل قسم — فلا يضطر المستخدم للعودة
                    إلى قسم بعينه ليحفظ ما كتبه */}
                <Card className="mt-6 flex flex-col gap-3 p-4 sm:flex-row sm:justify-end">
                    <Button variant="outline" className="sm:w-32" asChild>
                        <SmartLink
                            routeName="admin.products.index"
                            href={route('admin.products.index')}
                        >
                            {t('إلغاء')}
                        </SmartLink>
                    </Button>
                    <Button type="submit" className="sm:w-40" loading={form.processing}>
                        <Check />
                        {editing ? t('حفظ التغييرات') : t('حفظ المنتج')}
                    </Button>
                </Card>
            </div>
        </form>
    );
}

/** مفتاح تبديل صغير — كان مكرّرًا حرفًا بحرف حين صار المفتاحان اثنين */
function Switch({ on, onChange, label }: { on: boolean; onChange: () => void; label?: string }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label={label}
            onClick={onChange}
            className={cn(
                'relative h-6 w-12 shrink-0 rounded-full transition-colors',
                on ? 'bg-[#111]' : 'bg-[#d1d5db]',
            )}
        >
            {/* المقبض يتحرك بالخاصية المنطقية فينعكس تلقائيًا في RTL */}
            <span
                className={cn(
                    'absolute top-0.5 size-5 rounded-full bg-white shadow transition-[inset-inline-start]',
                    on ? 'start-[26px]' : 'start-0.5',
                )}
            />
        </button>
    );
}
