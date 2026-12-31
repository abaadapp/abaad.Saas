import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import {
    AlertTriangle,
    Award,
    BadgeCheck,
    CalendarDays,
    ChevronDown,
    CreditCard,
    Lightbulb,
    Minus,
    NotebookPen,
    PauseCircle,
    Plus,
    Save,
    ScanBarcode,
    ScanLine,
    Search,
    ShoppingCart,
    TicketPercent,
    Trash2,
    TrendingUp,
    User,
    UserPlus,
    WifiOff,
    X,
} from 'lucide-react';
import { toast } from 'sonner';
import PosLayout from '@/Layouts/PosLayout';
import NewCustomerDialog from '@/Pages/Pos/partials/NewCustomerDialog';
import HeldSalesDialog from '@/Pages/Pos/partials/HeldSalesDialog';
import LanguageChoice from '@/Components/LanguageChoice';
import MovementForm, { type Movement } from '@/Components/MovementForm';
import CustomerContextCard from '@/Pages/Pos/partials/CustomerContextCard';
import PaymentDialog, { type OrderOptions } from '@/Pages/Pos/partials/PaymentDialog';
import CustomArrangementDialog, { type PosTemplate } from '@/Pages/Pos/partials/CustomArrangementDialog';
import CustomOrderCard from '@/Pages/Pos/partials/CustomOrderCard';
import ItemOptionsDialog from '@/Pages/Pos/partials/ItemOptionsDialog';
import ProductGrid from '@/Pages/Pos/partials/ProductGrid';
import { ADDONS_TAB, AddonsBar, AddonsSection, addonsLayoutOf, addonsView, shownAddons } from '@/Pages/Pos/partials/PosAddons';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { decimalsFor, money as fmtMoney } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import { loyaltyReasonText } from '@/lib/loyalty';
import { haystack, hasWords, rank, words } from '@/lib/search';
import { cn } from '@/lib/utils';
import useLiveStock from '@/hooks/useLiveStock';
import {
    cartLineTotal,
    usePosCart,
    type CartAddon,
    type LoyaltySettings,
    type PosCustomer,
    type ResumeCart,
    type TillProps,
    type VatSettings,
    whatBlocksPayment,
} from '@/hooks/usePosCart';
import type { PageProps } from '@/types';
import type { Addon, PosCoupon } from '@/types/models';
import { fromTill, type TillProductRow } from '@/lib/till-products';
import useTillCatalog, { type TillCatalogState } from '@/hooks/useTillCatalog';
import type { StockReply } from '@/hooks/useLiveStock';

interface Props {
    /**
     * ‏ما يقرؤه الصندوقُ وحده من الأصناف (`Demo::tillProducts`) — يُكمَل عند الدخول (`fromTill`).
     *
     * ‏‏وغائبٌ حين يكون الكتالوجُ على الجهاز (`catalog`): يُقرأ منه، ولا يُطلب إلّا إن
     * تعذّر الكتالوجُ وليس في الجهاز شيء — فتعود الصفحةُ إليه كما كانت.
     */
    products?: TillProductRow[];
    /** ‏‏الكتالوجُ على الجهاز — مفتاحُ نسخته (`TillCatalog::scope`)، أو `null` حين يُطفأ */
    catalog?: { scope: string } | null;
    /** ‏‏ومعه كميّاتُ الفرع الآن (`TillStock::answer` كاملًا) — لا تُعرض كميّةُ يومِ حُفظ */
    stock?: StockReply | null;
    categories: { value: string; label: string }[];
    /** المواسمُ الجارية اليوم — مرشِّحٌ فوق الأصناف المحمَّلة، لا مصدرٌ لها */
    seasons?: { id: number; name: string; product_ids: number[] }[];
    /**
     * متجرُ نسخة الزبائن في الجهاز — والزبائنُ أنفسُهم لا يأتون مع الصفحة:
     * يُقرؤون من الجهاز ويُزامَنون بما تغيّر (`lib/till-customers.ts`).
     */
    customersScope?: number | null;
    /** ‏تذكرةُ من يقف على الصندوق ومن يرى الشاشة (`TillTicket`) — تحملها كلُّ بيعة */
    till?: TillProps | null;
    /** قائمةٌ جاهزة بدل النسخة — لا يرسلها الخادم؛ تمرّرها الاختبارات */
    customers?: PosCustomer[];
    addons: Addon[];
    /** كيف تُعرض الإضافات — شريطًا أم قسمًا كاملًا. انظر `PosAddonsLayout` */
    addonsLayout?: string;
    coupons: PosCoupon[];
    resumeCart: ResumeCart | null;
    /** ‏‏متجرُ كميّات الصندوق وفرعُه — يُعاد مع سؤال المخزون (`PosController::stockFeed`) */
    stockScope?: string;
    settings: LoyaltySettings & {
        loyaltyEnabled?: boolean;
        paymentMethods?: string[];
        creditSale?: boolean;
        /** يملك تجاوز حظر البيع ومقبضُه مفتوح — يقوله الخادم ويقيسه ثانيةً */
        canOverrideBlock?: boolean;
        vat?: VatSettings;
    };
    /** خيارات طلب الورد — تصل من الخادم فلا تُكتب هنا مرّةً ثانية */
    orderOptions?: OrderOptions;
    /**
     * قوالبُ الطلب المخصَّص — نشطةً ومترجمةً كما أرسلها الخادم.
     *
     * وفارغةٌ حين تُطفأ الميزةُ أو حين لا قالبَ في المتجر، فيختفي الزرّ:
     * «مقبضٌ لا يُدير شيئًا أسوأ من غياب المقبض».
     */
    customOrder?: { templates: PosTemplate[] };
    /**
     * القيدُ المبسّط من الدرج — أنواعُ ما حدث وأنواعُ المصروفات.
     *
     * `null` لمن لا يملك `pos.movement`، فيغيب الزرّ: الخادمُ يقرّر ويقيس
     * ثانيةً عند الحفظ (`Pos\MovementController`).
     */
    movement?: { kinds: Movement[]; expenseTypes: string[] } | null;
}

/**
 * موسمُ البند: الموسمُ المختارُ في الشريط إن كان الصنفُ من أصنافه — وإلّا لا شيء.
 *
 * من شاشة «الكل» لا يُنسب بندٌ لموسم ولو كان الجاري واحدًا: النسبةُ
 * تُكتب حين يختارها الكاشير، لا حين تُخمَّن. والبندُ يثبت على موسمه
 * الأوّل: ضغطةٌ ثانية على الصنف نفسه من شريطٍ آخر تزيد كميّته ولا تنقله.
 *
 * دالّةٌ خالصة ومُصدَّرة لتُقاس وحدَها — الصفحةُ أثقل من أن تُركَّب في اختبار.
 */
export function seasonOfLine(season: number | null, seasonIds: Set<number>, productId: number): number | null {
    return season !== null && seasonIds.has(productId) ? season : null;
}

/**
 * ═══ شاشةُ الصندوق — وأصنافُها من الصفحة أو من الجهاز ═══
 *
 * والكتالوجُ مطفأٌ (`catalog` غائب): الأصنافُ مع الصفحة كما كانت، والشاشةُ هي هي.
 */
export default function PosIndex() {
    const { products, catalog } = usePage<PageProps<Props>>().props;

    if (!catalog) return <PosScreen tillRows={products ?? []} catalog={null} />;

    return <CatalogGate scope={catalog.scope} fallback={products ?? null} />;
}

/**
 * ‏‏الكتالوجُ على الجهاز — ولا تُفتح الشاشةُ قبل أن تُعرف أصنافُها.
 *
 * ما يُقرأ من الأصناف لحظةَ فتح الشاشة يُقرأ كما كان من قائمةٍ كاملة: ضريبةُ بنود
 * السلّة المستأنفة من رفّها (`usePosCart`)، والسلّةُ، والبحث. فلا تُركَّب الشاشةُ
 * على قائمةٍ فارغة ثمّ تُملأ: بندٌ معفًى يُستأنف قبل أن تصل أصنافُه كان يأخذ نسبةَ
 * المتجر. والجهازُ يقرأ نسختَه في عشرات الأجزاء من الثانية، وجهازٌ بلا نسخةٍ
 * ينتظر الكتالوجَ مرّةً كما كان ينتظر الصفحة.
 *
 * وإن تعذّر الكتالوجُ وليس في الجهاز شيء: تُطلب الأصنافُ مع الصفحة كما كانت
 * (`products`) — الطريقُ القديم لا يُغلق.
 */
function CatalogGate({ scope, fallback }: { scope: string; fallback: TillProductRow[] | null }) {
    const t = useTranslate();
    const catalog = useTillCatalog(route('pos.catalog-feed'), scope);
    const askedPage = useRef(false);
    const [online, setOnline] = useState(0);
    const failed = catalog.status === 'failed' && !catalog.rows;
    /*
     * ‏‏أطفأ مديرُ المنصّة الكتالوجَ والصندوقُ مفتوح (`catalog.off`): تُطلب أصنافُ الخادم مرّةً
     * كما تُطلب حين يتعذّر الكتالوج، والشاشةُ نفسُها باقية — فلا تُمسّ السلّةُ ولا ما أُدخل
     * فيها. وما يُعرض حتى تصل نسخةُ الجهاز المُتحقَّقُ منها، والخادمُ يتحقّق من السعر عند
     * الدفع كما يفعل دائمًا. وانقطاعٌ في تلك اللحظة يُعاد عند عودة الاتّصال.
     */
    const needPage = !fallback && (failed || catalog.off);

    useEffect(() => {
        if (!catalog.off || fallback) return;
        const again = () => {
            askedPage.current = false;
            setOnline((n) => n + 1);
        };
        window.addEventListener('online', again);

        return () => window.removeEventListener('online', again);
    }, [catalog.off, fallback]);

    useEffect(() => {
        if (!needPage || askedPage.current || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
        askedPage.current = true;
        router.reload({ only: ['products'] });
    }, [needPage, online]);

    // ‏‏ومطفأً: أصنافُ الخادم حين تصل — هي ما كانت الصفحةُ تحمله قبل v6.600
    const rows = catalog.off ? (fallback ?? catalog.rows) : (catalog.rows ?? fallback);
    if (rows) return <PosScreen tillRows={rows} catalog={catalog} />;

    return (
        <PosLayout title={t('نقطة البيع')} fill>
            <div data-testid="catalog-loading" className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-sm text-gray-500">
                {failed ? (
                    <>
                        <p data-testid="catalog-failed">{t('تعذّر تحميل الأصناف: لا اتصال بالخادم ولا نسخة منها على هذا الجهاز.')}</p>
                        <Button variant="outline" onClick={() => void catalog.refresh()}>
                            {t('إعادة المحاولة')}
                        </Button>
                    </>
                ) : (
                    <p>{t('جارٍ تحميل الأصناف…')}</p>
                )}
            </div>
        </PosLayout>
    );
}

function PosScreen({ tillRows, catalog }: { tillRows: TillProductRow[]; catalog: TillCatalogState | null }) {
    const { categories, seasons = [], customersScope = null, till = null, stockScope = null, stock = null, customers, addons, addonsLayout, coupons, resumeCart, settings, orderOptions, customOrder, movement, context } =
        usePage<PageProps<Props>>().props;
    const t = useTranslate();
    // ‏الاسمُ المعروض الغائبُ هو الاسم — يُكمَل هنا مرّةً، قبل أن يقرأ الأصنافَ أيُّ مكوّن
    const serverProducts = useMemo(() => fromTill(tillRows), [tillRows]);

    /**
     * الكميات الحيّة تحلّ محلّ لقطة الخادم في كل مكان يقرأ `products` —
     * الشبكة والبحث والسلة — فلا يبقى مصدران للحقيقة في الشاشة نفسها.
     *
     * ‏‏ومع الكتالوج على الجهاز: كميّاتُ الفرع تأتي مع الصفحة (`stock`) وتُفرض من أوّل
     * رسم، وتحديثُ الكتالوج لا يُعيد أصنافَه مرجعًا للكميّة — الصفحةُ وحدها تفعل.
     */
    const liveStock = useLiveStock(route('pos.stock-feed'), serverProducts, catalog ? { scope: stockScope, seed: stock, freshKey: stock } : { scope: stockScope });
    const { products, updatedAt: stockAt } = liveStock;
    const currency = context!.currency;

    const [cat, setCat] = useState('الكل');
    /* الموسمُ المختار — `null` الكلّ. ولا يغيّر أهليّةَ صنفٍ للبيع: يرشّح ما هو معروضٌ أصلًا */
    const [season, setSeason] = useState<number | null>(null);
    const seasonIds = useMemo(() => new Set(seasons.find((s) => s.id === season)?.product_ids ?? []), [seasons, season]);
    const [q, setQ] = useState('');
    const [payOpen, setPayOpen] = useState(false);
    const [heldOpen, setHeldOpen] = useState(false);
    const [newCustomerOpen, setNewCustomerOpen] = useState(false);
    const [customerMenuOpen, setCustomerMenuOpen] = useState(false);
    const [movementOpen, setMovementOpen] = useState(false);
    const barcodeRef = useRef<HTMLInputElement>(null);

    /*
     * ماسحٌ مسجَّل على هذا الصندوق ⇒ التركيز يبدأ في حقل الباركود.
     *
     * الماسح يكتب كلوحة مفاتيح ثم Enter، فما لم يكن الحقل مركَّزًا ذهبت
     * الأرقام إلى حقل البحث أو إلى لا شيء — يمسح الكاشير فلا يحدث شيء
     * فيمسح ثانيةً. ومن لا ماسح عنده يبقى تركيزه حرًّا كما كان.
     */
    const hasScanner = !!context?.peripherals?.some((x) => x.type === 'ماسح باركود');
    useEffect(() => {
        if (hasScanner) barcodeRef.current?.focus();
    }, [hasScanner]);

    /* قائمة العميل مكتوبة يدويًا لا Radix، فلا تُغلق بـEscape كبقية قوائم
       النظام. وطبقتها الشفافة (fixed inset-0) تبتلع أول نقرة بعدها، فالكاشير
       الذي يضغط Escape ثم «تعليق» لا يحدث شيء ويظنّ الزر معطّلًا. */
    useEffect(() => {
        if (!customerMenuOpen) return;
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setCustomerMenuOpen(false);
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [customerMenuOpen]);

    /* مرجع ثابت ما لم تتغيّر المنتجات فعلًا — usePosCart يزامن مخزون السلة
       عند كل تغيّر لهذه القائمة، فمصفوفة جديدة كل تصيير تعني عملًا بلا سبب */
    const cartProducts = useMemo(
        () =>
            products.map((p) => ({
                // ‏وسطرُ السلّة بمربّعٍ ٤٨ — المصغّرةُ لا نسخةُ العرض
                // ‏وسعرُ بيعه بعد خصم الصنف — ما يبيع به الخادم (`sale_price`)، لا ما قبله
                id: p.id, label: p.label, price: p.sale_price, image: p.thumb || p.image,
                // ومن لا يُعدّ على رفٍّ لا لقطةَ مخزونٍ له — كذي الوصفة (كما في سطر البطاقة)
                sku: p.sku, barcode: p.barcode, stock: p.has_recipe || p.tracks_stock === false ? null : p.qty,
                /*
                 * وحالُه في الصندوق — يقرؤها الماسحُ (`scanBarcode`).
                 *
                 * كانت لا تُرسل، فكان حارسُ الماسح `x.active !== false` يقرأ
                 * `undefined` فيمرّ: باركودُ صنفٍ موقوفٍ يُدخله السلّة، ولا
                 * يُردّ إلّا عند الدفع.
                 */
                active: p.active, pos_enabled: p.pos_enabled,
                /*
                 * ‏وضريبتُه هو — يقرؤها الماسحُ (`scanBarcode`) كما تقرؤها البطاقة.
                 *
                 * كانت لا تُرسل، فكان الصنفُ الممسوحُ يدخل السلّة بلا نسبته فيُحسب
                 * بنسبة المتجر: صفرٌ محدَّدٌ في متجرٍ بخمسة يُعرض بخمسة، والخادمُ
                 * يحسبه صفرًا — فيُقبض غيرُ ما يُكتب.
                 */
                tax: p.tax,
            })),
        [products],
    );

    const cart = usePosCart({
        products: cartProducts,
        customers,
        customersScope: customers ? null : customersScope,
        till,
        coupons,
        loyalty: settings,
        vat: settings.vat,
        resume: resumeCart,
        currency,
        onToast: (msg, type) => {
            const fn = type === 'success' ? toast.success : type === 'danger' ? toast.error : type === 'warning' ? toast.warning : toast;
            fn(msg);
        },
        /*
         * ‏‏وبعد البيع يُسأل عن المخزون حالًا — بما تغيّر وحده.
         *
         * كانت تُعاد قائمةُ الأصناف كلُّها بعد كلّ بيعة (`router.reload`): عند
         * عشرة آلاف صنف خمسةُ ميغابايتات وثانيةٌ من الخادم لتتغيّر كميّةُ صنف.
         * والأسماءُ والأسعارُ لا تتغيّر بالبيع؛ الكميّةُ وحدها تتغيّر، وتأتي الآن
         * سلّتُها وحدها (`useLiveStock`).
         */
        onSynced: () => {
            void liveStock.refresh?.();
            // ‏‏والكتالوجُ يُسأل معه — «كما هو» في أجزاءٍ من الثانية حين لم يتغيّر شيء
            void catalog?.refresh();
        },
        // ‏‏ومبلغٌ ردّه الخادم: يُفحص الكتالوجُ بالصفّ المبنيّ نفسِه، فتلحق البطاقاتُ بأسعاره
        onPricesStale: catalog ? () => void catalog.refresh(true) : undefined,
    });

    /** القيمة أصلًا بالعملة الأساسية → تُحوَّل للعرض */
    const money = (v: number) => fmtMoney(v, currency);
    /** القيمة أصلًا بعملة العرض → تُنسَّق بلا تحويل */
    const fmt = (v: number) =>
        `${v.toLocaleString('en-US', {
            minimumFractionDigits: decimalsFor(currency.code),
            maximumFractionDigits: decimalsFor(currency.code),
        })} ${currency.symbol || currency.code}`;

    const activeAddons = useMemo(() => shownAddons(addons), [addons]);
    /* طريقةُ عرضها وما يُرسم منها مع التبويب المختار — انظر `addonsView` */
    const layout = addonsLayoutOf(addonsLayout);
    const view = addonsView(layout, cat);

    /*
     * المنتج البسيط يدخل السلّة بنقرة، وذو الخيارات يُسأل.
     *
     * نافذةٌ تقفز عند كلّ ضغطة تجعل الكاشير يغلقها بلا قراءة — فتفقد
     * الإضافات معناها. فلا تُفتح إلا لمن له مقاسٌ أو إضافةٌ مسموحة فعلًا.
     */
    const [optionsFor, setOptionsFor] = useState<(typeof products)[number] | null>(null);
    /** نافذةُ الطلب المخصَّص — و`customEdit` مفتاحُ البند حين تُفتح للتعديل */
    const [customOpen, setCustomOpen] = useState(false);
    const [customEdit, setCustomEdit] = useState<string | null>(null);
    /** القالبُ الذي تُركَّب عليه هذه الطلبة — شكلُ النافذة كلِّه يُقرأ منه */
    const [customTemplate, setCustomTemplate] = useState<PosTemplate | null>(null);
    /** مُنتقي القوالب — يُفتح حين يكون للمتجر أكثرُ من قالب */
    const [pickTemplate, setPickTemplate] = useState(false);

    const customTemplates = customOrder?.templates ?? [];

    /*
     * ═══ ضغطةُ «طلب مخصص» ═══
     *
     * قالبٌ واحد: تُفتح النافذةُ عليه مباشرةً. وسؤالٌ جوابُه واحدٌ ليس
     * سؤالًا — ونقرةٌ زائدةٌ على كلّ طلبٍ في يومٍ كاملٍ ثمنُها ظاهر.
     *
     * وأكثرُ من قالب: يُسأل، لأنّ اختيارَ القالب هو اختيارُ ما يُسأل عنه
     * بعده، ولا يُخمَّن.
     */
    const openCustom = () => {
        setCustomEdit(null);

        if (customTemplates.length === 1) {
            setCustomTemplate(customTemplates[0]);
            setCustomOpen(true);

            return;
        }

        setPickTemplate(true);
    };

    /*
     * والتعديلُ يفتح على القالب الذي رُكّب عليه البند لا على غيره.
     *
     * ولو حُذف القالبُ والسلّةُ مفتوحة لم يُفتح شيء: تعديلُ بندٍ بقالبٍ آخر
     * كان سيُبدّل أسئلتَه صامتًا — يخرج الطلبُ بإجاباتٍ عن أسئلةٍ لم تُسأل.
     */
    const editCustom = (key: string) => {
        const line = cart.items.find((i) => i.key === key);
        const tpl = customTemplates.find((x) => x.id === line?.custom?.template_id);

        if (!tpl) {
            toast.error(t('قالب هذا الطلب لم يعد متاحًا'));

            return;
        }

        setCustomTemplate(tpl);
        setCustomEdit(key);
        setCustomOpen(true);
    };

    const seasonFor = (productId: number) => seasonOfLine(season, seasonIds, productId);

    const pick = (p: (typeof products)[number]) => {
        const allowed = activeAddons.filter((a) => p.addon_ids == null || p.addon_ids.includes(a.id));
        const needsChoice = (p.variants?.length ?? 0) > 0 || allowed.length > 0;

        if (needsChoice) {
            setOptionsFor(p);

            return;
        }

        cart.add(plainLine(p));
    };

    /** ‏سطرُ صنفٍ بلا مقاسٍ ولا إضافات — يبنيه للبطاقة والماسح معًا، فلا يفترقان */
    const plainLine = (p: (typeof products)[number]) => ({
        key: `p${p.id}`, id: p.id, name: p.label, price: p.sale_price,
        image: p.thumb || p.image,
        // ذو الوصفة رصيدُه مكوّناتُه لا عمودُه — فلا لقطةَ مخزونٍ تحذّر بها؛ وغيرُ المرتبط مثلُه
        stock: p.has_recipe || p.tracks_stock === false ? null : p.qty,
        tax: p.tax,
        season_id: seasonFor(p.id),
    });

    /**
     * ‏سطرُ صنفٍ بمقاسه وإضافاته — يبنيه لنافذة الخيارات ولباركود المقاس معًا.
     *
     * المفتاح يحمل المقاس والإضافات: «بوكيه وسط + شوكولاتة» و«بوكيه وسط» بندان
     * مختلفان، وضمُّهما تحت مفتاحٍ واحد كان سيُضيف شوكولاتةً لمن لم يطلبها حين
     * يضغط الكاشير المنتج مرّةً ثانية.
     */
    const addChoice = (
        p: (typeof products)[number],
        choice: { variantId: number | null; variantName: string | null; price: number; addons: CartAddon[] },
    ) => {
        const signature = choice.addons.map((a) => `${a.addon_id}x${a.qty}`).sort().join(',');

        cart.add({
            key: `p${p.id}:v${choice.variantId ?? 0}:${signature}`,
            id: p.id,
            variant_id: choice.variantId,
            variant_name: choice.variantName,
            addons: choice.addons,
            name: choice.variantName ? `${p.label} — ${choice.variantName}` : p.label,
            price: choice.price,
            image: p.thumb || p.image,
            stock: p.has_recipe || p.tracks_stock === false ? null : p.qty,
            tax: p.tax,
            season_id: seasonFor(p.id),
        });
    };

    /**
     * ═══ الماسح: باركودُ الصنف أو رمزُه، ثمّ باركودُ المقاس أو رمزُه ═══
     *
     * كان يُدخل الصنفَ الممسوحَ سطرًا بسعره وإن كانت له مقاسات، فيردّه الخادمُ
     * عند الدفع: «اختر مقاس…» — والكاشيرُ قد قبض. والمقاسُ نفسُه لا يُعرف
     * بباركوده أصلًا.
     *
     *   • صنفٌ له مقاسات: تُفتح نافذتُه كما تُفتح بالضغط عليه — لا مقاسَ يُختار عنه.
     *   • باركودُ مقاسٍ بعينه: يُضاف ذلك المقاسُ كما تُضيفه النافذة بلا إضافات.
     *     والموقوفُ من المقاسات لا يصل الصندوقَ أصلًا (`Demo`)، فلا يُطابَق.
     *   • صنفٌ بلا مقاس: سطرُه كسطر البطاقة (`plainLine`). وإضافاتُه اختياريّة،
     *     فلا تُفتح لها نافذة — كما كان الماسح.
     *
     * وباركودُ الصنف أوّلًا: فريدٌ بين الأصناف، وباركودُ المقاس فريدٌ بين المقاسات،
     * ولا قاعدةَ بينهما. وما لا يُباع هنا (موقوفٌ أو مغلقٌ عن الصندوق) لا يُطابَق.
     */
    const scan = (raw: string) => {
        const code = raw.trim();
        if (!code) return;
        const lower = code.toLowerCase();
        const is = (barcode?: string | null, sku?: string | null) =>
            (!!barcode && String(barcode) === code) || (!!sku && String(sku).toLowerCase() === lower);
        const sellable = products.filter((p) => p.active !== false && p.pos_enabled !== false);

        const product = sellable.find((p) => is(p.barcode, p.sku));
        if (product) {
            cart.setBarcode('');
            if ((product.variants?.length ?? 0) > 0) setOptionsFor(product);
            else cart.add(plainLine(product));

            return;
        }
        for (const p of sellable) {
            const v = p.variants?.find((x) => is(x.barcode, x.sku));
            if (v) {
                cart.setBarcode('');
                addChoice(p, { variantId: v.id, variantName: v.label, price: v.price, addons: [] });

                return;
            }
        }
        // ‏ولا شيءَ بهذا الرمز: ما يقوله الماسحُ كما كان
        cart.scanBarcode(code);
    };

    /*
     * ‏ونقرةُ البطاقة بمرجعٍ ثابت — فلا تُعاد رسمُ الشبكة كلِّها (ألفا بطاقة) مع كلّ
     * حرفٍ في بحث العميل أو بندٍ في السلّة. والمنادى أحدثُ `pick` دائمًا.
     */
    const pickRef = useRef(pick);
    pickRef.current = pick;
    const onPick = useCallback((p: (typeof products)[number]) => pickRef.current(p), []);

    /*
     * ‏«تخصيص الطلب» — بطاقةٌ ثابتةٌ في أوّل الشبكة، لا تتبع قسمًا ولا بحثًا ولا موسمًا.
     *
     * الزبون يقول «ورد بعشرين في كيسٍ أسود»، ولا صنفَ في الكتالوج بهذا الوصف. وكان
     * الكاشير يبيع أقربَ باقةٍ شبيهةٍ بسعرٍ معدَّل — فيُخصم من الرفّ ما في وصفة تلك
     * الباقة لا ما أُخذ منه فعلًا.
     *
     * ولا تُرسم إن أطفأ صاحبُ النشاط الطلباتِ المخصَّصة: الخادمُ لا يرسل قوالبَ حينها،
     * والبابُ يُقفل من عنده. وهي عنصرٌ ثابتُ المرجع (ونقرتُها كذلك)، فلا تُعيد رسمَ
     * الشبكة مع كلّ بندٍ في السلّة.
     */
    const openCustomRef = useRef(openCustom);
    openCustomRef.current = openCustom;
    const onOpenCustom = useCallback(() => openCustomRef.current(), []);
    const customLabel = customTemplates.length === 1 ? customTemplates[0].name : t('تخصيص الطلب');
    const customCard = useMemo(
        () => (customTemplates.length > 0 ? <CustomOrderCard label={customLabel} onClick={onOpenCustom} /> : null),
        [customTemplates.length, customLabel, onOpenCustom],
    );
    // ‏وما تُمرَّر فيه الشبكة — به تعرف صفوفَها الظاهرة
    const gridScrollRef = useRef<HTMLDivElement>(null);

    /*
     * ‏ما يُبحث فيه عن كلّ صنف — يُبنى مرّةً لكلّ قائمة أصناف لا مع كلّ حرف.
     *
     * كان يُركَّب ويُصغَّر لكلّ صنفٍ في كلّ حرف: عشرةُ آلاف نصٍّ جديد للحرف الواحد.
     * ويُبنى من أصناف الصفحة لا من كميّاتها: تغيّرُ كميّةٍ لا يغيّر اسمًا، فلا
     * يُعاد بناءُ عشرة آلاف نصٍّ مع كلّ تحديثٍ للمخزون. والترتيبُ واحد
     * (`useLiveStock` يُبقي الأصنافَ بترتيبها وعددها)، فيقرأ كلُّ صنفٍ نصَّه.
     */
    const haystacks = useMemo(() => serverProducts.map((p) => haystack(p.name, p.name_en, p.label, p.sku, p.barcode)), [serverProducts]);
    const visibleProducts = useMemo(() => {
        /*
         * بقاعدة البحث الواحدة (`lib/search`): الاسمان والرمز والباركود — والحقلُ
         * يقول «بالاسم أو الرمز» فصار يفعل. كلُّ كلمةٍ في أحدها بأيّ ترتيب، وبلا
         * حالةِ أحرفٍ ولا همزةٍ ولا تشكيل. «rose» تجد «Rose Bouquet»، والعربيُّ
         * يجد الإنجليزيّ، أيًّا كانت لغةُ الواجهة.
         */
        const ws = words(q);
        const shown = products.filter((p, i) => {
            // الموقوفُ وما أُغلقت عنه نقطةُ البيع لا يُعرضان — والخادمُ يردّهما كذلك (`SaleLines::POS`)
            if (p.active === false || p.pos_enabled === false) return false;
            const inCat = cat === 'الكل' || cat === p.cat;
            const inSeason = season === null || seasonIds.has(p.id);
            const inSearch = ws.length === 0 || hasWords(haystacks[i], ws);
            return inCat && inSeason && inSearch;
        });
        if (ws.length === 0) return shown;

        // والأقربُ أوّلًا: الرمزُ أو الباركودُ كما كُتب، ثمّ الاسمُ التامّ، ثمّ ما يبدأ به
        return shown
            .map((p, i) => ({ p, i, r: rank(q, [p.sku, p.barcode], [p.name, p.name_en, p.label]) }))
            .sort((a, b) => a.r - b.r || a.i - b.i)
            .map(({ p }) => p);
    }, [products, haystacks, cat, q, season, seasonIds]);

    // والبرنامجُ كما ردّه الخادمُ آخرَ مرّة — أُطفئ والصندوقُ مفتوح فيختفي سطرُه
    const loyaltyOn = cart.loyaltyOn;

    return (
        <PosLayout title={t('نقطة البيع')} fill>
            {/* مؤشّر صمود الانقطاع */}
            <AnimatePresence>
                {(!cart.online || cart.pendingCount > 0) && (
                    <motion.div
                        initial={{ opacity: 0, y: -12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -12 }}
                        data-testid="outbox-status"
                        className={cn(
                            'fixed start-1/2 top-3 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-sm font-bold shadow-lg rtl:translate-x-1/2',
                            cart.online && !cart.sessionLost
                                ? 'border border-[#fde68a] bg-[#fffbeb] text-[#b45309]'
                                : 'bg-[#dc2626] text-white',
                        )}
                    >
                        {/* ‏حالُ الاتّصال وحدها — والعددُ وقائمةُ المراجعة في التنبيه تحت الشريط، لا هنا مرّةً ثانية */}
                        {!cart.online
                            ? t('لا اتصال — البيع مستمر ويُحفَظ محليًا')
                            : cart.sessionLost
                              ? t('انتهت جلسة الصندوق — سجّل الدخول ليُرسَل ما على الجهاز')
                              : t('جارٍ مزامنة الطلبات المعلّقة')}
                        {cart.online && cart.sessionLost && (
                            // ‏الطلباتُ في الجهاز لا في الصفحة: إعادةُ تحميلها تأخذ إلى الدخول ولا تمسّها
                            <button type="button" className="rounded-full bg-white/20 px-2.5 py-0.5 underline" onClick={() => window.location.reload()}>
                                {t('سجّل الدخول')}
                            </button>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
            {/* بيعاتٌ معلّقةٌ لمتجرٍ آخر دخل هذا الجهاز — محفوظةٌ، تُرسَل من صندوق متجرها */}
            {cart.foreignPendingCount > 0 && (
                <p className="mx-auto mt-2 w-fit rounded-full border border-[#fde68a] bg-[#fffbeb] px-3 py-1 text-xs font-medium text-[#b45309]" data-testid="foreign-pending">
                    {t('على هذا الجهاز :n بيعة معلّقة لمتجر آخر — محفوظة، وتُرسل حين يُفتح صندوق متجرها', { n: cart.foreignPendingCount })}
                </p>
            )}
            {/* ‏وبيعاتُ موظّفٍ آخر من هذا المتجر على الجهاز — عددُها وحده، وتُرسل باسم من باعها لا باسم الواقف */}
            {cart.othersPendingCount > 0 && (
                <p className="mx-auto mt-2 w-fit max-w-[calc(100%-2rem)] rounded-full border border-[#fde68a] bg-[#fffbeb] px-3 py-1 text-center text-xs font-medium text-[#b45309]" data-testid="others-pending">
                    {cart.othersPendingCount === 1
                        ? t('على هذا الجهاز بيعة معلّقة لموظف آخر — تُرسل باسم من باعها، ولا تُعرض تفاصيلها هنا')
                        : t('على هذا الجهاز :n بيعات معلّقة لموظف آخر — تُرسل باسم من باعها، ولا تُعرض تفاصيلها هنا', { n: cart.othersPendingCount })}
                </p>
            )}
            {/*
                ‏وما على الجهاز ولم يؤكّده الخادم — تنبيهٌ واحد في مكانه فوق الشاشة، لا
                طافٍ فوق أزرار البيع ولا نافذةٌ تتكرّر، والبيعُ يمضي تحته. يقول كم
                بيعةً، وأن تُبقى بياناتُ المتصفّح، وحالَ الاتّصال وآخرَ محاولة — وما
                يحتاج يدًا (ردّه الخادمُ أو تكرّر عليه خطؤه) يُعدّ وحده.
            */}
            {cart.unconfirmedCount > 0 && (
                <div
                    role="status"
                    data-testid="outbox-notice"
                    className={cn(
                        'mx-auto mt-2 flex w-fit max-w-[calc(100%-2rem)] flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-2xl border px-3 py-1.5 text-center text-xs font-medium',
                        cart.reviewCount > 0 ? 'border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]' : 'border-[#fde68a] bg-[#fffbeb] text-[#b45309]',
                    )}
                >
                    <span>
                        {cart.unconfirmedCount === 1
                            ? t('يوجد لديك عملية بيع واحدة لم تكتمل مزامنتها بعد. يرجى إبقاء بيانات المتصفح وعدم مسحها حتى تتم المزامنة أو مراجعة العمليات.')
                            : t('يوجد لديك :n عمليات بيع لم تكتمل مزامنتها بعد. يرجى إبقاء بيانات المتصفح وعدم مسحها حتى تتم المزامنة أو مراجعة العمليات.', { n: cart.unconfirmedCount })}
                    </span>
                    <span className="text-gray-600" data-testid="outbox-notice-state">
                        {!cart.online ? t('غير متصل') : cart.sessionLost ? t('بانتظار تسجيل الدخول') : cart.forbidden ? t('المستخدم لا يملك البيع') : t('متصل')}
                        {' · '}
                        {cart.lastTry ? t('آخر محاولة :time', { time: new Date(cart.lastTry).toLocaleTimeString() }) : t('لم تُرسل بعد')}
                    </span>
                    {cart.reviewCount > 0 && (
                        <span data-testid="review-notice" className="font-bold">
                            {t('توجد (:n) عمليات بيع معلقة تحتاج إلى مراجعة.', { n: cart.reviewCount })}
                        </span>
                    )}
                    <button type="button" data-testid="held-sales-open" onClick={() => setHeldOpen(true)} className="rounded-full bg-white px-2.5 py-0.5 font-bold underline">
                        {t('مراجعة العمليات')}
                    </button>
                </div>
            )}
            {/* ‏ومساحةُ الجهاز تضيق: البيعُ المتّصل يعمل، وما يُحفظ بلا اتّصال قد لا يتّسع */}
            {cart.room !== 'ok' && (
                <p role="status" data-testid="storage-notice" className="mx-auto mt-2 w-fit max-w-[calc(100%-2rem)] rounded-2xl border border-[#fecaca] bg-[#fef2f2] px-3 py-1 text-center text-xs font-medium text-[#b91c1c]">
                    {cart.room === 'full'
                        ? t('مساحة التخزين المخصصة لأبعاد في هذا المتصفح ممتلئة: البيع المتصل يعمل، لكن البيع بلا اتصال لن يُحفظ على الجهاز حتى تُرسل البيعات المعلقة.')
                        : t('مساحة التخزين المخصصة لأبعاد في هذا المتصفح تقترب من الامتلاء: البيع بلا اتصال قد لا يُحفظ بعد قليل.')}
                </p>
            )}
            <HeldSalesDialog
                open={heldOpen}
                onOpenChange={setHeldOpen}
                sales={cart.outbox}
                onRetry={cart.retryOne}
                money={money}
                sending={cart.sending}
                sessionLost={cart.sessionLost}
                canRetry={cart.online && !cart.sessionLost && !cart.forbidden}
                synced={cart.synced}
                persisted={cart.persisted}
            />

            {/*
                عمودان من ٧٦٨ بكسل لا من ١٠٢٤.

                الآيباد رأسيًّا عرضُه ٨٢٠، فكان يقع تحت الحدّ ويصير عمودًا
                واحدًا: المنتجات تملأ الشاشة والسلّةُ تحتها — وشاشةُ البيع
                `overflow-hidden` فلا تُمرَّر، فلا يرى الكاشير سلّته ولا زرّ
                دفعه إلّا إذا أدار الجهاز.
            */}
            {/*
                والهاتفُ (تحت ٧٦٨) عمودٌ يُمرَّر: المنتجاتُ لها نصفُ الشاشة والسلّةُ تحتها بطولها.
                كان العمودُ لا يُمرَّر، فتأخذ السلّةُ الارتفاعَ كلَّه ويبقى للمنتجات صفر: لا يُنقر صنفٌ ولا يُباع من هاتف.
                وما تحت السلّة فراغٌ لرسالة «تمت الإضافة»: كانت تغطّي زرَّ الدفع.
            */}
            <div data-testid="pos-columns" className="flex h-full flex-col gap-4 overflow-hidden p-4 max-md:overflow-y-auto max-md:pb-24 md:flex-row">
                {/*
                  * ===================== المنتجات =====================
                  *
                  * و`min-w-0` ليست زينة: بدونها تختفي السلّة.
                  *
                  * ═══ العطب ═══
                  *
                  * أدنى عرضٍ لعنصرٍ مرنٍ هو `auto` — أي عرضُ محتواه. وصفُّ
                  * البحث والباركود لا ينضغط تحت مقاسه، فيأخذ القسمُ ٩٧٢ بكسل
                  * مهما ضاقت الشاشة، وتُدفع `aside` خارج الإطار — والغلافُ
                  * `overflow-hidden` فتُقصّ ولا تُمرَّر.
                  *
                  * وعلى شاشة ١٠٢٤ — وهي مقاسُ اللوحيّ الذي يقف عليه الصندوق —
                  * كانت السلّة تبدأ عند ‎−٣١١ وتنتهي عند ٢٠: يرى الكاشير
                  * عشرين بكسلًا منها. لا مجموع، ولا زرّ دفع، ولا بند.
                  *
                  * ولم يظهر على شاشة المطوّر لأنّها ١٩٢٠ — وهناك يتّسع الاثنان.
                  */}
                <section className="flex min-h-0 min-w-0 flex-1 flex-col max-md:flex-none">
                    {/*
                        البحث والباركود: صفّان على الآيباد العموديّ (٧٦٨ إلى ١٠٢٣). السلّةُ بجانبها تأخذ ٣٣٦ بكسل،
                        فلا يسعهما صفٌّ واحد: كان «مسح» و«قيد» يركبان رأس السلّة، ويضيق البحثُ حتى لا يُقرأ.
                    */}
                    <div className="mb-4 flex shrink-0 flex-col gap-3 sm:flex-row md:flex-col lg:flex-row">
                        <div className="relative flex-1">
                            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
                            {/*
                                ولا تصحيحَ ولا حرفَ كبيرًا تلقائيًّا: لوحةُ
                                الآيباد تُصلح «ورد» إلى غيرها وترفع أوّل حرفٍ
                                في الرمز، فيُبحث عن شيءٍ لم يُكتب.
                            */}
                            <Input
                                value={q}
                                onChange={(e) => setQ(e.target.value)}
                                placeholder={t('ابحث عن منتج بالاسم أو الرمز…')}
                                type="search"
                                enterKeyHint="search"
                                autoComplete="off"
                                autoCorrect="off"
                                autoCapitalize="off"
                                spellCheck={false}
                                className="ps-9 touch:h-12"
                            />
                        </div>
                        <div className="flex gap-2">
                            <div className="relative w-44 md:max-lg:flex-1">
                                <ScanBarcode className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
                                <Input
                                    ref={barcodeRef}
                                    value={cart.barcode}
                                    onChange={(e) => cart.setBarcode(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            scan(cart.barcode);
                                        }
                                    }}
                                    placeholder={t('امسح الباركود')}
                                    enterKeyHint="done"
                                    autoComplete="off"
                                    autoCorrect="off"
                                    autoCapitalize="off"
                                    spellCheck={false}
                                    className="ps-9 touch:h-12"
                                />
                            </div>
                            {/* تركيز الحقل ليبدأ الماسح الإدخال — الماسح يعمل كلوحة مفاتيح ثم Enter */}
                            <Button
                                className="shrink-0"
                                onClick={() => {
                                    barcodeRef.current?.focus();
                                    toast.info(t('جاهز للمسح — وجّه الماسح نحو الباركود'));
                                }}
                            >
                                <ScanLine />
                                {t('مسح')}
                            </Button>
                            {/* قيدٌ مبسّط من الدرج — لمن يملك الفعل وحده */}
                            {movement && (
                                <Button
                                    variant="outline"
                                    className="shrink-0"
                                    data-testid="pos-movement"
                                    onClick={() => setMovementOpen(true)}
                                >
                                    <NotebookPen />
                                    {t('قيد')}
                                </Button>
                            )}
                        </div>
                    </div>

                    {/* عمر الأرقام المعروضة: «المتوفر» يُستطلَع كل 20 ثانية، ورقمٌ
                        لا يُعرف عمرُه يُقرأ على أنه لحظيّ */}
                    {liveStock.scopeChanged ? (
                        <p data-testid="stock-scope-changed" className="mb-3 shrink-0 rounded-lg bg-[#fffbeb] px-3 py-1.5 text-[12px] text-[#92400e]">
                            {t('فُتح متجر أو فرع آخر في تبويب آخر، فتوقف تحديث الكميات هنا. أعد فتح الصندوق لترى كميات ما تبيعه.')}
                        </p>
                    ) : catalog?.scopeChanged ? (
                        <p data-testid="catalog-scope-changed" className="mb-3 shrink-0 rounded-lg bg-[#fffbeb] px-3 py-1.5 text-[12px] text-[#92400e]">
                            {t('فُتح متجر أو فرع أو لغة أخرى في تبويب آخر، فتوقف تحديث الأصناف هنا. أعد فتح الصندوق.')}
                        </p>
                    ) : (
                        (stockAt || catalog?.stale) && (
                            <p className="mb-3 shrink-0 text-[12px] text-[#9ca3af]">
                                {stockAt && (
                                    <>
                                        {t('الكميات محدّثة حتى')} <span dir="ltr">{stockAt}</span>
                                    </>
                                )}
                                {liveStock.stale && <span data-testid="stock-stale"> · {t('تعذّر آخر تحديث')}</span>}
                                {/* ‏‏والأصنافُ من الجهاز ولم يصل سؤالُها: أسعارُها كما حُفظت، والخادمُ يحسب البيعةَ بسعره */}
                                {catalog?.stale && <span data-testid="catalog-stale"> · {t('الأصناف كما حُفظت على الجهاز، تعذّر التحقّق منها')}</span>}
                            </p>
                        )
                    )}
                    {catalog?.saved === 'no' && (
                        <p data-testid="catalog-not-saved" className="mb-3 shrink-0 text-[12px] text-[#92400e]">
                            {t('تعذّر حفظ الأصناف على هذا الجهاز، فتُحمَّل من الخادم في كل فتح. البيع يعمل كما هو.')}
                        </p>
                    )}

                    {/* تبويبات الأقسام */}
                    <div className="mb-4 flex shrink-0 items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                        {categories.map((c) => (
                            <button
                                key={c.value}
                                type="button"
                                onClick={() => setCat(c.value)}
                                className={cn(
                                    'whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors touch:px-5 touch:py-2.5',
                                    cat === c.value
                                        ? 'bg-gray-900 text-white shadow-sm'
                                        : 'border border-gray-100 bg-white text-gray-600 hover:bg-gray-50',
                                )}
                            >
                                {c.label}
                            </button>
                        ))}
                        {/*
                            وتبويبُ «الإضافات» في القسم الكامل وحده — بقيمةٍ داخليّة
                            لا بالاسم، فلا يختلط بقسمٍ حقيقيّ بهذا الاسم.

                            واسمُه سياقيٌّ لا «الإضافات»: متجرٌ له قسمُ منتجاتٍ اسمُه
                            «الإضافات» يرى — بعد ترجمة الأقسام — زرّين «Add-ons»
                            لا يُعرف أيُّهما أيّ. ومفتاحُه خاصٌّ به، و«الإضافات»
                            العامّة تبقى كما هي في مواضعها.
                        */}
                        {layout === 'section' && activeAddons.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setCat(ADDONS_TAB)}
                                data-testid="pos-addons-tab"
                                className={cn(
                                    'whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors touch:px-5 touch:py-2.5',
                                    cat === ADDONS_TAB
                                        ? 'bg-[#7c3aed] text-white shadow-sm'
                                        : 'border border-[#ddd6fe] bg-[#f5f3ff] text-[#7c3aed] hover:bg-[#ede9fe]',
                                )}
                            >
                                {t('إضافات المنتجات')}
                            </button>
                        )}
                    </div>

                    {/*
                        المواسمُ الجارية — شريطٌ لا يُرسم إن لم يكن موسمٌ جارٍ
                        يُعرض في الصندوق؛ فبلا مواسم يبقى الصندوقُ كما كان.
                    */}
                    {seasons.length > 0 && (
                        <div className="mb-4 flex shrink-0 items-center gap-2 overflow-x-auto no-scrollbar pb-1" data-testid="pos-seasons">
                            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-bold text-[#0f766e]">
                                <CalendarDays className="size-4" /> {t('المواسم النشطة')}:
                            </span>
                            {[{ id: null as number | null, name: t('الكل') }, ...seasons].map((s) => (
                                <button
                                    key={s.id ?? 'all'}
                                    type="button"
                                    onClick={() => setSeason(s.id)}
                                    aria-pressed={season === s.id}
                                    className={cn(
                                        'whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors touch:px-4 touch:py-2',
                                        season === s.id
                                            ? 'bg-[#0f766e] text-white shadow-sm'
                                            : 'border border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e] hover:bg-[#ccfbf1]',
                                    )}
                                >
                                    {s.name}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* الإضافات — تُضاف كبنود بلا مخزون. شريطٌ كما كان ما لم يختر صاحبُ النشاط القسم */}
                    {view.bar && <AddonsBar addons={activeAddons} money={money} onAdd={cart.add} />}

                    {/* شبكة المنتجات */}
                    <div ref={gridScrollRef} className="-mx-1 flex-1 overflow-y-auto overscroll-contain px-1 max-md:h-[50dvh] max-md:flex-none max-md:overscroll-auto">
                        {/* القسمُ الكامل فوق المنتجات في «الكل»، ووحدَه في تبويبه */}
                        {view.section && <AddonsSection addons={activeAddons} money={money} onAdd={cart.add} />}
                        {!view.products ? null : visibleProducts.length === 0 && customTemplates.length === 0 ? (
                            <p className="py-16 text-center text-sm text-gray-400">
                                {q.trim() || cat !== 'الكل' ? t('لا نتائج مطابقة للبحث أو التصفية') : t('لا توجد منتجات بعد')}
                            </p>
                        ) : (
                            /* عمودان على اللوحيّ الرأسيّ: ثلاثةٌ في ٤٩٠ بكسل تجعل
                               البطاقة أضيق من الإصبع — والشبكةُ نفسُها في `ProductGrid` */
                            <ProductGrid products={visibleProducts} currency={currency} onPick={onPick} leading={customCard} scrollRef={gridScrollRef} />
                        )}
                    </div>
                </section>

                {/* ===================== السلة ===================== */}
                {/*
                    و`shrink-0` من ٧٦٨ فصاعدًا وحدَها.

                    فوق الحدّ الصفُّ أفقيّ، والانكماشُ يمسّ **العرض** — وهو
                    العطبُ الموصوف فوق: تُدفع السلّة خارج الإطار فتُقصّ.
                    وتحته العمودُ رأسيّ، والانكماشُ يمسّ **الارتفاع** — وهو
                    المطلوب: بلا إذنٍ به تأخذ السلّةُ ارتفاعَ محتواها كلَّه
                    داخل شاشةٍ لا تُمرَّر، فيُقصّ ذيلُها على الهاتف كما كان
                    يُقصّ على اللوحيّ. و`min-h` أرضيّتُها فلا تنسحق.
                */}
                <aside className="flex min-h-0 w-full flex-col rounded-2xl border border-gray-100 bg-white shadow-sm max-md:shrink-0 md:w-[21rem] md:shrink-0 lg:w-1/3">
                    {/* الرأس + العميل */}
                    <div className="shrink-0 border-b border-gray-100 px-4 py-3">
                        <div className="flex items-center justify-between">
                            <h2 className="font-bold text-gray-800">{t('طلب')}</h2>
                            <span className="text-xs text-gray-400">
                                {cart.count} {t('عنصر')}
                            </span>
                        </div>

                        <div className="mt-3 flex items-center gap-2">
                            <div className="relative flex-1">
                                <button
                                    type="button"
                                    onClick={() => setCustomerMenuOpen((v) => !v)}
                                    className="flex w-full items-center gap-2 rounded-full bg-gray-50 px-3 py-2 text-sm text-gray-700 transition-colors hover:bg-gray-100"
                                >
                                    <User className="size-4 text-gray-900" />
                                    <span className="truncate">{cart.customerLabel || t('عميل نقدي')}</span>
                                    <ChevronDown className="ms-auto size-4 text-gray-400" />
                                </button>

                                {customerMenuOpen && (
                                    <>
                                        <div className="fixed inset-0 z-10" onClick={() => setCustomerMenuOpen(false)} />
                                        <div className="absolute z-20 mt-1 w-72 overflow-hidden rounded-[12px] border border-gray-200 bg-white shadow-lg">
                                            <div className="relative p-2">
                                                <Search className="pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
                                                <Input
                                                    value={cart.customerSearch}
                                                    onChange={(e) => cart.setCustomerSearch(e.target.value)}
                                                    placeholder={t('ابحث بالاسم أو رقم الهاتف…')}
                                                    className="ps-9"
                                                    autoComplete="off"
                                                />
                                            </div>
                                            <div className="max-h-60 overflow-y-auto">
                                                <button
                                                    type="button"
                                                    onClick={() => { cart.selectCustomer('عميل نقدي', null); setCustomerMenuOpen(false); }}
                                                    className="block w-full px-4 py-2 text-start text-sm hover:bg-gray-50"
                                                >
                                                    {t('عميل نقدي')}
                                                </button>
                                                {cart.filteredCustomers.map((c) => (
                                                    <button
                                                        key={c.id}
                                                        type="button"
                                                        onClick={() => { cart.selectCustomer(c.name, c.id); setCustomerMenuOpen(false); }}
                                                        className="flex w-full items-center justify-between gap-2 px-4 py-2 text-start text-sm hover:bg-gray-50"
                                                    >
                                                        <span className="truncate">{c.label}</span>
                                                        {c.phone && (
                                                            <span dir="ltr" className="shrink-0 font-mono text-xs text-gray-400">
                                                                {c.phone}
                                                            </span>
                                                        )}
                                                    </button>
                                                ))}
                                                {/* القائمةُ لم تصل بعد — لا «لا نتائج» عن عميلٍ موجود */}
                                                {cart.customers.length === 0 && cart.customersStatus === 'loading' && (
                                                    <p className="px-4 py-3 text-center text-xs text-gray-400" data-testid="customers-loading">{t('جارٍ تحميل العملاء…')}</p>
                                                )}
                                                {cart.customers.length === 0 && cart.customersStatus === 'offline' && (
                                                    <p className="px-4 py-3 text-center text-xs text-amber-700" data-testid="customers-offline">
                                                        {t('قائمة العملاء لم تصل بعد — تُحمَّل حين يعود الاتصال، والبيع النقدي متاح')}
                                                    </p>
                                                )}
                                                {cart.customerSearch.trim() && cart.filteredCustomers.length === 0 && cart.customers.length > 0 && (
                                                    <p className="px-4 py-3 text-center text-xs text-gray-400">{t('لا نتائج')}</p>
                                                )}
                                            </div>
                                            <div className="border-t border-gray-100">
                                                <button
                                                    type="button"
                                                    onClick={() => { setCustomerMenuOpen(false); setNewCustomerOpen(true); }}
                                                    className="flex w-full items-center gap-2 px-4 py-2 text-start text-sm text-[#7c3aed] hover:bg-[#f5f3ff]"
                                                >
                                                    <UserPlus className="size-4" /> {t('عميل جديد')}
                                                </button>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={() => setNewCustomerOpen(true)}
                                title={t('عميل جديد')}
                                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-700 transition-colors hover:bg-gray-200"
                            >
                                <UserPlus className="size-5" />
                            </button>
                        </div>

                        {/* زبونٌ سُجّل قبل أن تُسأل لغتُه — يُسأل هنا ولا يُفتح الدفع قبل الجواب */}
                        {cart.needsLanguage && cart.selectedCustomer && (
                            <div className="mt-3 rounded-xl border border-[#fde68a] bg-[#fffbeb] p-3">
                                <p className="mb-2 text-xs font-medium text-[#92400e]">
                                    {t('بأي لغة يستلم هذا العميل رسائل واتساب؟')}
                                </p>
                                <LanguageChoice
                                    value=""
                                    onChange={(v) => cart.setCustomerLanguage(cart.selectedCustomer!.id, v)}
                                />
                            </div>
                        )}
                        {/* ما يُقال عن الزبون: حظرٌ، تحذيرٌ، عيدُ ميلاد، ملاحظة — بطاقةٌ واحدة، وقد يُعاد تركيبها لكلّ زبون */}
                        {cart.selectedCustomer?.context && (
                            <CustomerContextCard
                                key={cart.selectedCustomer.id}
                                context={cart.selectedCustomer.context}
                                canOverride={settings.canOverrideBlock ?? false}
                                overrideReason={cart.blockOverrideReason}
                                onOverrideReason={cart.setBlockOverrideReason}
                            />
                        )}
                        {cart.selectedCustomer?.language === 'en' && (
                            <p className="mt-2 text-[11px] text-gray-400">
                                <span className="rounded-md border border-[#c7d2fe] bg-[#eef2ff] px-1.5 py-0.5 text-[10px] font-bold text-[#4338ca]">EN</span>{' '}
                                {t('يُراسَل بالإنجليزيّة على واتساب')}
                            </p>
                        )}
                    </div>

                    {/*
                        البنود.
                        و`min-h-[7rem]` أرضيّةٌ لا زينة: الملخّصُ تحتها صار
                        ينكمش حين يطول (انظر تعليقَه)، والانكماشُ يأكل من
                        البنود حتّى تختفي — فتُقرأ سلّةٌ فارغةٌ وفيها بضاعة.
                    */}
                    <div className="min-h-[7rem] flex-1 overflow-y-auto overscroll-contain px-3 py-3 max-md:overscroll-auto">
                        {cart.items.length === 0 ? (
                            <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                                <div className="mb-3 flex size-16 items-center justify-center rounded-2xl bg-gray-100 text-gray-400">
                                    <ShoppingCart className="size-8" />
                                </div>
                                <p className="font-semibold text-gray-600">{t('السلة فارغة')}</p>
                                <p className="mt-1 text-sm text-gray-400">{t('اختر منتجات لإضافتها إلى الطلب')}</p>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                <AnimatePresence initial={false}>
                                    {cart.items.map((item) => (
                                        <motion.div
                                            key={item.key}
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: 'auto' }}
                                            exit={{ opacity: 0, height: 0 }}
                                            transition={{ duration: 0.18 }}
                                            className="rounded-xl bg-gray-50 p-2.5"
                                        >
                                            <div className="flex items-center gap-2.5">
                                                {item.image ? (
                                                    <img src={item.image} alt={item.name} className="size-12 shrink-0 rounded-lg object-cover" />
                                                ) : (
                                                    <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-2xl">
                                                        {item.icon || '🎁'}
                                                    </span>
                                                )}
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-sm font-semibold text-gray-800">{item.name}</p>
                                                    <p className="text-xs font-medium text-gray-900">{money(item.price)}</p>
                                                    {/* الإضافات تحت بندها لا كسطورٍ منفصلة: الكاشير يقرأ
                                                        «بوكيه + شوكولاتة» بندًا واحدًا كما يقرؤه الزبون */}
                                                    {(item.addons ?? []).map((a) => (
                                                        <p key={a.addon_id} className="text-[11px] text-[#7c3aed]">
                                                            + {a.name}
                                                            {a.qty > 1 && ` ×${a.qty}`} · {money(a.price * a.qty)}
                                                        </p>
                                                    ))}
                                                    {cart.overStock(item) && (
                                                        <p className="mt-0.5 text-[11px] font-bold text-[#dc2626]">
                                                            {item.stock! <= 0
                                                                ? `⚠︎ ${t('نفد المخزون')}`
                                                                : `⚠︎ ${t('يتجاوز المتوفر')} (${item.stock})`}
                                                        </p>
                                                    )}
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => cart.remove(item.key)}
                                                    className="flex size-7 shrink-0 items-center justify-center rounded-full text-[#ef4444] transition-colors hover:bg-[#fef2f2] touch:size-10"
                                                >
                                                    <Trash2 className="size-4" />
                                                </button>
                                            </div>

                                            <div className="mt-2 flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-1 rounded-lg border border-gray-200 bg-white">
                                                    {/* ٤٤ بكسل هو مقاس الإصبع — و٢٨ كانت تُنقص الكميّة
                                                        بدل أن تزيدها حين تنزلق الضغطة */}
                                                    <button type="button" onClick={() => cart.dec(item.key)} className="flex size-7 items-center justify-center text-gray-500 hover:text-gray-900 touch:size-11">
                                                        <Minus className="size-4" />
                                                    </button>
                                                    <span className="w-7 text-center text-sm font-bold text-gray-800 touch:w-9 touch:text-base">{item.qty}</span>
                                                    <button type="button" onClick={() => cart.inc(item.key)} className="flex size-7 items-center justify-center text-gray-500 hover:text-gray-900 touch:size-11">
                                                        <Plus className="size-4" />
                                                    </button>
                                                </div>
                                                {/* ثمن البند كاملًا: سعره في كميّته وإضافاته المدفوعة — وهو ما
                                                    يجمعه المجموع الفرعيّ هنا وفي الخادم. و«السعرُ النهائيّ»
                                                    رقمُه وحده: إضافاتُه داخلَه — انظر `cartLineTotal` */}
                                                <div className="flex items-center gap-2">
                                                    {/*
                                                      * «تعديل» للطلب المخصَّص وحدَه — وتعود به الاختيارات
                                                      * كما تُركت. ولا مخزونَ يُمسّ: السلّةُ في الذاكرة،
                                                      * والرفُّ لا يَنقص إلا عند الدفع.
                                                      */}
                                                    {item.custom && (
                                                        <button
                                                            type="button"
                                                            onClick={() => editCustom(item.key)}
                                                            className="text-xs font-medium text-gray-500 underline-offset-2 hover:text-gray-900 hover:underline"
                                                        >
                                                            {t('تعديل')}
                                                        </button>
                                                    )}
                                                    <p className="text-sm font-bold text-gray-800">
                                                        {money(cartLineTotal(item))}
                                                    </p>
                                                </div>
                                            </div>

                                            <Input
                                                value={item.note}
                                                onChange={(e) => cart.setNote(item.key, e.target.value)}
                                                placeholder={t('ملاحظة…')}
                                                className="mt-2 h-8 text-xs touch:h-11"
                                            />
                                        </motion.div>
                                    ))}
                                </AnimatePresence>
                            </div>
                        )}
                    </div>

                    {/*
                        ═══ الملخّص — وثالثُ مرّةٍ يُقصّ فيها زرُّ الدفع ═══

                        كان `shrink-0` بلا تمرير: كتلةٌ تأخذ ارتفاعَ محتواها
                        مهما طال، داخل شاشةٍ `overflow-hidden`. فما زاد عن
                        الإطار **يُقصّ ولا يُمرَّر** — لا بيدٍ ولا بعجلة.

                        وارتفاعُها ليس ثابتًا: الكوبون، وبطاقةُ نقاط الولاء،
                        وسطرُ خصمها، وسطرُ ما سيُكسب، وتحذيرُ المخزون،
                        والضريبة — كلُّها تظهر بشرط. فمتجرٌ فعّل الولاء وفتح
                        عميلًا له نقاط يزيد ملخّصُه نحوَ مئتي بكسل دفعةً
                        واحدة، فينزل «الإجمالي» وزرُّ الدفع تحت الحافّة.

                        والكاشيرُ يقف أمام زبونٍ ولا يجد أين يدفع.

                        فصار ينكمش ويُمرَّر: `min-h-0` تأذن بالانكماش تحت
                        مقاس محتواه، و`overflow-y-auto` تردّ ما انكمش بعجلة.
                        وزرُّ الدفع خرج منه إلى قاعٍ مثبَّت — فلا يُقصّ ولا
                        يحتاج تمريرًا أصلًا.
                    */}
                    <div className="min-h-0 space-y-2.5 overflow-y-auto overscroll-contain border-t border-gray-100 p-3 max-md:overscroll-auto" data-testid="pos-summary">
                        <div className="flex items-center justify-between text-sm text-gray-600">
                            <span>{t('المجموع الفرعي')}</span>
                            <span className="font-medium text-gray-800">{money(cart.subtotal)}</span>
                        </div>

                        {/* الكوبون */}
                        <div>
                            {!cart.coupon ? (
                                <>
                                    <div className="flex items-center gap-2">
                                        <div className="relative flex-1">
                                            <TicketPercent className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
                                            <Input
                                                value={cart.couponCode}
                                                onChange={(e) => cart.setCouponCode(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') { e.preventDefault(); void cart.applyCoupon(); }
                                                }}
                                                placeholder={t('كود الخصم')}
                                                autoComplete="off"
                                                autoCorrect="off"
                                                autoCapitalize="characters"
                                                enterKeyHint="done"
                                                className="h-9 ps-8 uppercase touch:h-12"
                                            />
                                        </div>
                                        <Button
                                            size="sm"
                                            disabled={!cart.couponCode.trim() || cart.couponLoading}
                                            onClick={() => void cart.applyCoupon()}
                                        >
                                            {cart.couponLoading ? '…' : t('تطبيق')}
                                        </Button>
                                    </div>

                                    {coupons.length > 0 && (
                                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                            <span className="text-[11px] text-gray-400">{t('المتاح')}:</span>
                                            {coupons.map((c) => (
                                                <button
                                                    key={c.code}
                                                    type="button"
                                                    onClick={() => { cart.setCouponCode(c.code); void cart.applyCoupon(c.code); }}
                                                    title={c.min_order > 0 ? `${t('الحد الأدنى للطلب')} ${money(c.min_order)}` : t('بلا حد أدنى')}
                                                    className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#c4b5fd] bg-[#f5f3ff]/50 px-2.5 py-1 text-[11px] font-medium text-[#6d28d9] transition hover:bg-[#ede9fe]"
                                                >
                                                    <TicketPercent className="size-3" />
                                                    <span className="font-mono uppercase">{c.code}</span>
                                                    <span className="text-[#8b5cf6]">{c.display}</span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="flex items-center justify-between rounded-lg border border-[#059669]/20 bg-[#ecfdf5] px-3 py-2">
                                    <span className="flex items-center gap-1.5 text-sm font-medium text-[#047857]">
                                        <BadgeCheck className="size-4" />
                                        <span>{cart.coupon.code}</span>
                                        <span className="text-xs text-[#059669]">(- {money(cart.couponDiscount)})</span>
                                    </span>
                                    <button type="button" onClick={cart.removeCoupon} className="text-gray-400 hover:text-[#ef4444]">
                                        <X className="size-4" />
                                    </button>
                                </div>
                            )}
                            {cart.couponError && <p className="mt-1 text-xs text-[#ef4444]">{cart.couponError}</p>}
                        </div>

                        {/* نقاط الولاء */}
                        {loyaltyOn && cart.selectedPoints > 0 && (
                            <div className="rounded-xl border border-[#fbcfe8] bg-[#fdf2f8]/60 p-2.5">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-[#be185d]">
                                        <Award className="size-4 shrink-0" />
                                        <span className="truncate">{t('نقاط العميل:')} {cart.selectedPoints}</span>
                                        {/* وفي طريقة النسبة لا قيمةَ ثابتةً للنقطة: تُقال نسبتُها من الفاتورة */}
                                        <span data-testid="points-worth" className="shrink-0 text-[#ec4899]">
                                            ({cart.redeemByPercent ? `${cart.pointsPercent(cart.selectedPoints)}%` : money(cart.pointsWorth(cart.selectedPoints))})
                                        </span>
                                    </span>
                                    {cart.canRedeem && cart.redeemDecided && (
                                        <button
                                            type="button"
                                            onClick={() => cart.chooseRedeem(!cart.redeemActive)}
                                            className={cn(
                                                'shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition',
                                                cart.redeemActive
                                                    ? 'bg-[#db2777] text-white'
                                                    : 'border border-[#f9a8d4] bg-white text-[#be185d]',
                                            )}
                                        >
                                            {cart.redeemActive ? t('إلغاء') : t('استخدام النقاط')}
                                        </button>
                                    )}
                                </div>

                                {/*
                                    ═══ وعرضٌ تغيّر فرُدّت البيعة ═══

                                    الخادمُ لم يكتب شيئًا، وردّ الرصيدَ والخصمَ
                                    الصحيحين. فيُقال للكاشير لمَ عاد، والتنبيهُ
                                    تحته بالأرقام الجديدة يسأل من جديد.
                                */}
                                {cart.redeemNotice && (
                                    <p data-testid="redeem-changed" role="alert" className="mt-2 rounded-lg border border-[#f59e0b]/40 bg-[#fffbeb] p-2 text-[11px] font-semibold text-[#92400e]">
                                        {cart.redeemNotice}
                                    </p>
                                )}

                                {/*
                                    ═══ التنبيه يُسأل ولا يُطبَّق ═══

                                    عميلٌ مؤهَّل يُعرض رصيدُه وما يستطيع خصمَه
                                    الآن، ويختار الكاشيرُ أحدَ اثنين. ولا خصمَ
                                    قبل الضغط — والرقمُ من مرآة الخادم نفسِها.
                                */}
                                {cart.canRedeem && !cart.redeemDecided && (
                                    <div data-testid="redeem-offer" role="alert" className="mt-2 rounded-lg bg-white/80 p-2">
                                        <p className="text-[11px] font-semibold text-[#be185d]">
                                            {t('يستطيع العميل خصم')} {money(cart.redeemQuote.max_discount)}
                                            {cart.redeemByPercent && ` (${cart.pointsPercent(cart.redeemQuote.max_points)}%)`} {t('مقابل')}{' '}
                                            {cart.redeemQuote.max_points} {t('نقطة من هذه الفاتورة')}
                                        </p>
                                        <div className="mt-2 flex gap-2">
                                            <button
                                                type="button"
                                                onClick={() => cart.chooseRedeem(true)}
                                                className="flex-1 rounded-full bg-[#db2777] px-3 py-1.5 text-[11px] font-semibold text-white"
                                            >
                                                {t('استخدام النقاط')}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => cart.chooseRedeem(false)}
                                                className="flex-1 rounded-full border border-[#f9a8d4] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#be185d]"
                                            >
                                                {t('بدون خصم')}
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {cart.canRedeem ? (
                                    cart.redeemDecided && (
                                        <p className="mt-1.5 flex items-center gap-1 text-[11px] text-[#db2777]">
                                            <Lightbulb className="size-3.5 shrink-0" />
                                            {cart.redeemActive
                                                ? t('سيُخصم عند الدفع — اضغط «إلغاء» للتراجع')
                                                : t('بدون خصم — اضغط «استخدام النقاط» لخصمها من الفاتورة')}
                                        </p>
                                    )
                                ) : cart.redeemOffline ? (
                                    <p data-testid="redeem-offline" className="mt-1.5 flex items-center gap-1 text-[11px] text-[#92400e]">
                                        <WifiOff className="size-3.5 shrink-0" />
                                        {t('لا اتصال — لا يُستبدل رصيد النقاط حتى يعود الاتصال. أكمل البيع بلا خصم.')}
                                    </p>
                                ) : cart.redeemQuote.reason === 'below_min_points' ? (
                                    <p className="mt-1.5 flex items-center gap-1 text-[11px] text-[#db2777]">
                                        <TrendingUp className="size-3.5 shrink-0" />
                                        {t('تتراكم النقاط — يبدأ الاستبدال من')} {cart.redeemMin} {t('نقطة (باقٍ')} {cart.pointsToThreshold})
                                    </p>
                                ) : (
                                    loyaltyReasonText(cart.redeemQuote.reason, t) && (
                                        <p data-testid="redeem-reason" className="mt-1.5 flex items-center gap-1 text-[11px] text-[#db2777]">
                                            <TrendingUp className="size-3.5 shrink-0" />
                                            {loyaltyReasonText(cart.redeemQuote.reason, t)}
                                        </p>
                                    )
                                )}

                                {/*
                                    ═══ والباقي يُقال قبل أن يُسأل عنه ═══

                                    «− ٣٫٠٠٠ (٣٠٠ نقطة)» تقول ما خرج ولا تقول
                                    ما بقي. والزبون يسأل الكاشيرَ عن رصيده وهو
                                    واقف، فيطرح الكاشيرُ في رأسه — أو يفتح شاشة
                                    العملاء والطابور خلفه.
                                */}
                                {cart.redeemActive && cart.redeemPointsUsed > 0 && (
                                    <p
                                        data-testid="redeem-line"
                                        className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] font-semibold text-[#be185d]"
                                    >
                                        <span>
                                            − {money(cart.redeemDiscount)} ({cart.redeemPointsUsed} {t('نقطة')})
                                        </span>
                                        <span className="font-normal text-[#ec4899]">
                                            {t('يبقى')} {cart.selectedPoints - cart.redeemPointsUsed} {t('نقطة')}
                                            {' '}(
                                            {cart.redeemByPercent
                                                ? `${cart.pointsPercent(cart.selectedPoints - cart.redeemPointsUsed)}%`
                                                : money(cart.pointsWorth(cart.selectedPoints - cart.redeemPointsUsed))}
                                            )
                                        </span>
                                    </p>
                                )}
                                {cart.redeemActive && cart.redeemPointsUsed < cart.selectedPoints && (
                                    <p className="mt-1 text-[10px] text-[#ec4899]">
                                        {/* السقفان كما حدّدهما التاجر — وبلا حدٍّ يُقال المبلغُ وحده: ما بقي من الفاتورة */}
                                        {t('الحد الأقصى لهذه الفاتورة')}{' '}
                                        {[
                                            cart.redeemMaxPct !== null ? `${cart.redeemMaxPct}%` : null,
                                            cart.redeemMaxAmount !== null ? money(cart.redeemMaxAmount) : null,
                                        ]
                                            .filter(Boolean)
                                            .join(' / ')}{' '}
                                        ({money(cart.redeemCap)})
                                    </p>
                                )}
                            </div>
                        )}

                        {cart.redeemDiscount > 0 && (
                            <div className="flex items-center justify-between text-sm text-[#be185d]">
                                <span>{t('خصم نقاط الولاء')}</span>
                                <span className="font-medium">- {money(cart.redeemDiscount)}</span>
                            </div>
                        )}

                        {/*
                            النسبة من إعدادات المتجر — كانت «5%» مكتوبةً هنا.
                            ومن أطفأ الضريبة لا يرى سطرها أصلًا: صفرٌ معروض
                            يجعل الكاشير يسأل عن ضريبةٍ لا وجود لها.
                        */}
                        {cart.vatRate > 0 && (
                            <div className="flex items-center justify-between text-sm text-gray-600">
                                <span>
                                    {t('الضريبة')} ({cart.vatRate}%)
                                    {settings.vat?.inclusive && (
                                        <span className="text-[10px] text-gray-400"> {t('(مشمولة)')}</span>
                                    )}
                                </span>
                                <span className="font-medium text-gray-800">{money(cart.taxAmount)}</span>
                            </div>
                        )}

                        <div className="flex items-center justify-between border-t border-dashed border-gray-200 pt-2">
                            <span className="font-bold text-gray-800">{t('الإجمالي')}</span>
                            <span className="text-xl font-extrabold text-gray-900">{money(cart.total)}</span>
                        </div>

                        {loyaltyOn && cart.pointsToEarn > 0 && (
                            <p className="flex items-center justify-center gap-1.5 rounded-xl bg-[#fdf2f8] px-3 py-1.5 text-xs font-semibold text-[#be185d]">
                                <Award className="size-4 shrink-0" />
                                {t('سيكسب العميل')} {cart.pointsToEarn} {t('نقطة من هذا الشراء')}
                            </p>
                        )}

                        {cart.hasStockWarning && (
                            <p className="flex items-center gap-2 rounded-xl bg-[#fef2f2] px-3 py-2 text-xs font-bold text-[#b91c1c]">
                                <AlertTriangle className="size-4 shrink-0" />
                                {t('بعض الأصناف تتجاوز المخزون المتوفر — تأكّد قبل الدفع')}
                            </p>
                        )}

                        {/* ‏طلبٌ معلّق مستأنَف: «تعليق» يحفظ التعديل عليه، و«إلغاء» يُغلقه هنا ولا يمحوه */}
                        {cart.resumedNumber && (
                            <p data-testid="pos-resumed" className="flex items-center gap-2 rounded-xl bg-[#fffbeb] px-3 py-2 text-xs font-medium text-[#92400e]">
                                <PauseCircle className="size-4 shrink-0" />
                                {t('تعديل الطلب المعلق :number — «تعليق» يحفظ التعديل عليه، و«إلغاء» يغلقه هنا ويبقيه في الطلبات المعلقة.', { number: cart.resumedNumber })}
                            </p>
                        )}

                        {/* الإجراءات */}
                        <div className="grid grid-cols-3 gap-2 pt-1">
                            <button
                                type="button"
                                disabled={cart.items.length === 0}
                                onClick={() => void cart.holdOrder('hold')}
                                className="flex flex-col items-center gap-1 rounded-full bg-[#fffbeb] py-2 text-xs font-medium text-[#d97706] transition-colors hover:bg-[#fef3c7] disabled:opacity-40 touch:py-3"
                            >
                                <PauseCircle className="size-5" /> {t('تعليق')}
                            </button>
                            <button
                                type="button"
                                disabled={cart.items.length === 0}
                                onClick={cart.cancel}
                                className="flex flex-col items-center gap-1 rounded-full bg-[#fef2f2] py-2 text-xs font-medium text-[#dc2626] transition-colors hover:bg-[#fee2e2] disabled:opacity-40 touch:py-3"
                            >
                                <Trash2 className="size-5" /> {t('إلغاء')}
                            </button>
                            <button
                                type="button"
                                disabled={cart.items.length === 0}
                                onClick={() => void cart.holdOrder('save')}
                                className="flex flex-col items-center gap-1 rounded-full bg-gray-100 py-2 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-200 disabled:opacity-40 touch:py-3"
                            >
                                <Save className="size-5" /> {t('حفظ')}
                            </button>
                        </div>

                    </div>

                    {/*
                        ═══ قاعُ الدفع — مثبَّتٌ لا يُقصّ ولا يُمرَّر ═══

                        وهو آخرُ ما يُتنازل عنه في هذه الشاشة: الكاشيرُ قد
                        يمرّر ليقرأ ضريبةً أو خصمَ نقاط، ولا يُقبل أن يمرّر
                        ليجد **أين يدفع**.

                        والإجماليُّ مكتوبٌ عليه، فخروجُه من كتلة التمرير لا
                        يُخفي الرقمَ عن أحد.
                    */}
                    <div className="shrink-0 border-t border-gray-100 p-3" data-testid="pos-paybar">
                        <button
                            type="button"
                            onClick={() =>
                                whatBlocksPayment(cart) === 'empty'
                                    ? toast.error(t('السلة فارغة'))
                                    : whatBlocksPayment(cart) === 'language'
                                      ? toast.warning(t('اختر لغة رسائل واتساب للعميل قبل إتمام البيع.'))
                                      : whatBlocksPayment(cart) === 'blocked'
                                        ? toast.error(t('البيع لهذا العميل موقوف.'))
                                        : setPayOpen(true)
                            }
                            className="flex w-full items-center justify-center gap-2 rounded-full bg-gray-900 py-3.5 text-base font-bold text-white shadow-sm transition-colors hover:bg-gray-800"
                        >
                            <CreditCard className="size-5" />
                            {t('الدفع')}
                            <span>{money(cart.total)}</span>
                        </button>
                    </div>
                </aside>
            </div>

            <PaymentDialog
                open={payOpen}
                onOpenChange={setPayOpen}
                total={cart.total}
                displayTotal={cart.displayTotal}
                customer={cart.customer}
                money={money}
                fmt={fmt}
                methods={settings.paymentMethods}
                creditSale={settings.creditSale ?? true}
                orderOptions={orderOptions}
                onCheckout={cart.checkoutSale}
                onNewOrder={() => { cart.reset(); toast.success(t('طلب جديد جاهز')); }}
            />

            {/*
              * مُنتقي القوالب — يُعرض حين يكون للمتجر أكثرُ من شكلِ طلب.
              *
              * ولا يُعرض القالبُ الموقوف: الخادمُ لا يرسله أصلًا، فلا قائمةَ
              * ثانيةٌ هنا تُرشِّح — «فحصان لسؤالٍ واحد يفترقان يوم يُبدَّل أحدهما».
              */}
            <Dialog open={pickTemplate} onOpenChange={(o) => !o && setPickTemplate(false)}>
                <DialogContent className="max-w-sm">
                    <DialogHeader className="px-5 pt-5">
                        <DialogTitle>{t('طلب مخصص')}</DialogTitle>
                        <DialogDescription>{t('اختر شكل الطلب')}</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2 px-5 pb-5">
                        {customTemplates.map((tpl) => (
                            <button
                                key={tpl.id}
                                type="button"
                                onClick={() => {
                                    setCustomTemplate(tpl);
                                    setPickTemplate(false);
                                    setCustomOpen(true);
                                }}
                                className="flex w-full items-center justify-between rounded-[12px] border border-gray-200 bg-white px-4 py-3 text-start text-sm font-medium text-gray-800 transition-colors hover:bg-gray-50"
                            >
                                {tpl.name}
                                <Plus className="size-4 text-gray-400" />
                            </button>
                        ))}
                    </div>
                </DialogContent>
            </Dialog>

            <CustomArrangementDialog
                open={customOpen}
                template={customTemplate}
                products={products}
                addons={addons}
                money={money}
                initial={customEdit ? (cart.items.find((i) => i.key === customEdit)?.custom ?? null) : null}
                initialNote={customEdit ? (cart.items.find((i) => i.key === customEdit)?.note ?? null) : null}
                initialAddons={customEdit ? (cart.items.find((i) => i.key === customEdit)?.addons ?? null) : null}
                onClose={() => { setCustomOpen(false); setCustomEdit(null); }}
                onConfirm={(custom, chosen, note) => {
                    /*
                     * واسمُ البند اسمُ القالب — لا نصٌّ مكتوبٌ في الشاشة.
                     *
                     * «تنسيق ورد مخصص» كان يظهر في سلّة بائع العطر وفي
                     * فاتورته. والخادمُ يكتب الاسمَ من لقطة القالب عند الحفظ،
                     * وهذا ما يراه الكاشيرُ قبلها.
                     */
                    const line = {
                        id: null,
                        name: custom.template_name,
                        price: custom.price,
                        custom,
                        addons: chosen,
                    };

                    /*
                     * التعديلُ يستبدل في موضعه، والجديدُ يُضاف بمفتاحٍ فريد.
                     *
                     * ولولا التفريق لَصار «حفظ التعديل» يُضيف بندًا ثانيًا —
                     * فتخرج باقتان من طلبٍ واحد ويُخصم الرفُّ مرّتين.
                     */
                    const key = customEdit ?? `c${Date.now()}`;

                    if (customEdit) {
                        cart.replace(customEdit, line);
                    } else {
                        cart.add({ ...line, key });
                    }

                    /*
                     * وتفاصيلُ الطلب ملاحظةُ البند — الحقلُ نفسُه الذي تحت كلّ
                     * سطرٍ في السلّة، فيقرؤها المنسّق في التجهيز وتُطبع على
                     * الفاتورة، ولا يُخترع لها عمودٌ ثانٍ.
                     */
                    cart.setNote(key, note);

                    setCustomOpen(false);
                    setCustomEdit(null);
                }}
            />

            <ItemOptionsDialog
                product={optionsFor}
                addons={activeAddons}
                money={money}
                onClose={() => setOptionsFor(null)}
                onConfirm={(choice) => {
                    addChoice(optionsFor!, choice);
                    setOptionsFor(null);
                }}
            />

            <NewCustomerDialog
                open={newCustomerOpen}
                onOpenChange={setNewCustomerOpen}
                onSubmit={cart.addCustomer}
            />

            {movement && (
                <Dialog open={movementOpen} onOpenChange={(o) => !o && setMovementOpen(false)}>
                    <DialogContent className="sm:max-w-lg">
                        <DialogHeader>
                            <DialogTitle>{t('قيد مبسّط — ماذا حدث؟')}</DialogTitle>
                            <DialogDescription>
                                {t('مالٌ خرج من الدرج أو دخله بغير بيع — والنظام يكتب قيده.')}
                            </DialogDescription>
                        </DialogHeader>

                        <MovementForm
                            pos
                            movements={movement.kinds}
                            expenseTypes={movement.expenseTypes}
                            today=""
                            onCancel={() => setMovementOpen(false)}
                            onSuccess={() => setMovementOpen(false)}
                        />
                    </DialogContent>
                </Dialog>
            )}
        </PosLayout>
    );
}
