import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import PaperFrame from '@/Components/PaperFrame';
import { ChevronDown, Info, Link2, Paperclip, Plus, PlusCircle, RefreshCw, Save, Search, Send, Settings2, Star, Trash2, UserPlus } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import BackLink from '@/Components/BackLink';
import PageHeader from '@/Components/PageHeader';
import Field, { Select } from '@/Components/Field';
import LanguageChoice from '@/Components/LanguageChoice';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import { Input, Textarea } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { attemptDone, attemptScope, pendingToken } from '@/lib/collection-attempt';
import { money } from '@/lib/format';
import { invoiceTotals, withAddons } from '@/lib/invoice-totals';
import { loyaltyReasonText, type LoyaltyReason } from '@/lib/loyalty';
import { fold, matches, search } from '@/lib/search';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { PageProps } from '@/types';
import { BoutiqueLineNote, BoutiquePiecesHint, type BoutiquePiecesPreview, listedPrice } from './partials/BoutiqueLine';
import LineDetails, { detailsCount, type LineDetailsValue, type VariantRow } from './partials/LineDetails';
import CustomerInvoicePreparationFields, {
    EMPTY_PREPARATION,
    preparationPayload,
    type PreparationOptions,
} from '@/Components/CustomerInvoicePreparationFields';

interface CustomerRow {
    id: number;
    name: string;
    /** اسمُه الإنجليزيّ — يُبحث به كما يُبحث بالاسم */
    name_en?: string | null;
    customer_type: string | null;
    legal_name: string | null;
    tax_number: string | null;
    commercial_registration: string | null;
    phone: string | null;
    contact_phone: string | null;
    email: string | null;
    contact_email: string | null;
    address: string | null;
    billing_address: string | null;
    department: string | null;
    customer_reference: string | null;
    contact_person: string | null;
    payment_terms_days: number | null;
    allow_credit_sales: boolean;
    /** مفاتيحُ رقمه مطبَّعةً في الخادم (`Customers::phoneKeys`) — الهاتفُ ورقمُ التواصل */
    phone_keys?: string[];
}

/**
 * ما كتبه الباحثُ أرقامًا — أو `null` إن لم يكن رقمَ هاتف.
 *
 * قاعدةُ `Customers::phoneNeedle` نفسُها: نصٌّ فيه حرفٌ ليس هاتفًا، و«00» تسقط،
 * وأقلُّ من ثلاث خانات لا يُبحث به. والرقمُ المخزَّن طُبِّع في الخادم
 * (`phone_keys`)، فلا يُعاد تطبيعُه هنا: «+968 9123 4567» و«91234567» و«٩١٢٣»
 * كلُّها أرقامٌ داخل مفتاحه.
 */
export function phoneNeedle(q: string): string | null {
    const western = fold(q);
    if (!/^[\d\s+().\/-]+$/.test(western)) return null;

    let digits = western.replace(/\D+/g, '');
    if (digits.startsWith('00')) digits = digits.slice(2);

    return digits.length >= 3 ? digits : null;
}

/** هل يطابق العميلُ ما كُتب — باسمه العربيّ أو الإنجليزيّ، أو برقمه */
export function customerMatches(c: Pick<CustomerRow, 'name' | 'name_en' | 'phone_keys'>, q: string): boolean {
    if (fold(q) === '') return true;
    // بقاعدة البحث الواحدة: كلُّ كلمةٍ في أحد الاسمين، بأيّ ترتيب — `lib/search`
    if (matches(q, c.name, c.name_en)) return true;

    const digits = phoneNeedle(q);

    return digits !== null && (c.phone_keys ?? []).some((k) => k.includes(digits));
}

interface ProductRow {
    /** بوتيكُه إن كان لبوتيك — تدخل حسابَه حين تُسدَّد الفاتورة كاملة */
    boutique?: string | null;
    /** نسبةُ المتجر منه — لمن يقرأ مالَ البوتيكات وحده، وإلّا `null` */
    boutique_rate?: number | null;
    id: number;
    name: string;
    /** اسمُه الإنجليزيّ — يُبحث به ويُعرض في الواجهة الإنجليزيّة */
    name_en?: string | null;
    /** رمزُ الصنف وباركودُه — يُبحث بهما كما يُبحث بالاسم */
    sku: string | null;
    barcode: string | null;
    price: number;
    /** مقاساتُه الفعّالة بأثمانها — والفارغةُ صنفٌ بلا مقاس */
    variants?: VariantRow[];
    /** الإضافاتُ التي تُباع معه (`ProductAddons::for`) — والخادمُ يسأل السؤالَ نفسَه */
    addon_ids?: number[];
}

/**
 * إضافةٌ من كتالوج المتجر — ما يُعرض للاختيار لا غير.
 *
 * لا تكلفةَ ولا صنفَ مخزونٍ ولا كميّتَه: الفاتورةُ لا تُنقص رفًّا، والخادمُ
 * لا يرسلها أصلًا. والثمنُ هنا للعرض — الخادمُ يعيد قراءته عند الحفظ
 * (`CustomerInvoices::addonsFromCatalog`).
 */
interface AddonRow {
    id: number;
    name: string;
    name_en: string | null;
    price: number;
}

/**
 * حسابٌ بنكيٌّ من «المالية» — والاسمُ محسوبٌ في الخادم لا مركَّبٌ هنا.
 *
 * `BankAccount::displayName` تعرف أيَّ حقلٍ تقرأ: ما سمّاه به التاجر، وإلّا
 * اسمَ البنك مع آخر أربعةٍ من الآيبان. وتركيبُه في الشاشة يعني قاعدتين
 * لتسميةٍ واحدة تفترقان يومًا.
 */
interface BankRow {
    id: number;
    name: string;
    is_primary: boolean;
}

/** ما يملكه من يكتب — والمقابضُ تُرسم عليه لا على الأمنيات */
interface May {
    issue: boolean;
    cancel: boolean;
    credit_note: boolean;
    pay: boolean;
    /** تبديلُ هويّة الورقة — قسمُ «الإعدادات» لا كتابةُ الفواتير */
    brand: boolean;
    /** طلبُ الدفع برابط — `paymentLink.create`، لا «المالية» ولا التحصيل */
    payment_link?: boolean;
}

interface Props {
    customers: CustomerRow[];
    products: ProductRow[];
    /** هل في الكتالوج ما لم يُرسَل؟ — انظر CATALOG_LIMIT في المتحكّم */
    catalog_truncated: boolean;
    /** كلُّ إضافات المتجر النشطة — لا ما يأذن به منتج */
    addons: AddonRow[];
    addons_truncated: boolean;
    tax_rate: number;
    /** أسعارُ المتجر شاملةٌ للضريبة؟ — من `Vat::inclusive`، لا تُخمَّن هنا */
    tax_inclusive: boolean;
    today: string;
    may: May;
    /** «آجل» ثمّ وسائلُ التحصيل — من `CustomerInvoices::methods` لا مكتوبةً هنا */
    methods: string[];
    /** أيُّها يسأل عن حسابٍ بنكيّ — من `CustomerPayments::sideFor` */
    bank_methods: string[];
    /** حساباتُ المتجر النشطة — الرئيسيُّ أوّلها */
    bank_accounts: BankRow[];
    new_customer_id: number | null;
    /** العميلُ الذي تُفتح عليه الشاشة — من `InvoiceBranding::defaultCustomerId` */
    default_customer_id: number | null;
    branding: Branding;
    /** «التجهيز والتسليم» — لمن فُتح له التجهيزُ بعد السداد، و`null` لغيره */
    preparation?: PreparationOptions | null;
    /** أتُفتح روابطُ Paymob لهذا المتجر الآن؟ — `PaymentLinks::ready` */
    payment_links_ready?: boolean;
    /** رمزُ هذا النموذج — يُكتب مع الورقة، فإرسالٌ ثانٍ لا يكتب ثانية */
    form_token?: string;
}

/**
 * هويّةُ الورقة كما حُفظت — تُعرض في «تخصيص التصميم» ولا تُرسم بها المعاينة.
 *
 * المعاينةُ تُرسم في الخادم بالقالب الذي يُطبع، فلا تقرأ من هنا حرفًا:
 * قراءتُها هنا تعني اسمين للمتجر يفترقان يومًا — واحدٌ في الصورة وآخرُ على
 * الورق.
 */
interface Branding {
    display_name: string;
    language: string;
    /*
     * وهذه الثلاثةُ من «قوالب الأوراق» لا من مفاتيحَ خاصّةٍ بالفاتورة —
     * `DocumentTemplates` نوعُ `customer_invoice`. فمن ضبطها هنا وجدها
     * هناك، والعكس.
     */
    header: string;
    footer: string;
    font: string;
    /** جاهزًا للعرض: `data:` أو رابطٌ مطلق — انظر `InvoiceBranding::logo` */
    logo: string | null;
    default_customer_id: number | null;
    /** الاسمُ المسجَّل — يُعرض ليُعرف ما يحلّ محلّه المعروضُ حين يُترك فارغًا */
    legal_name: string;
}

/**
 * والبندُ يحمل ما اختير معه — مقاسُه وإضافاتُه وخياراتُه وملاحظتُه
 * (`LineDetails`). والمالُ يُحسب في الخادم (`InvoiceLineDetails::expand`).
 */
interface Line extends LineDetailsValue {
    product_id: string;
    /*
     * إضافةٌ من الكتالوج — بندٌ مستقلٌّ لا تابعٌ لمنتج.
     *
     * والبندُ منتجٌ أو إضافةٌ أو يدويّ، لا اثنان معًا. وبندُ الإضافة ثمنُه
     * واسمُه من الخادم: يُعرضان ولا يُكتبان هنا.
     */
    addon_id: string;
    description: string;
    quantity: string;
    unit_price: string;
    discount: string;
    tax_rate: string;
}

const NUMBER = (v: string) => {
    const n = Number(v);

    return Number.isFinite(n) ? n : 0;
};

/**
 * مددُ السداد المعروضة — و«تاريخ مخصص» آخرُها.
 *
 * وهي مصدرُ الخيارات ومصدرُ نصوصها معًا: قائمتان تفترقان يومًا، فيُضاف
 * أسبوعان إلى إحداهما ويُقرأ نصُّ الأخرى.
 */
const TERMS = [0, 7, 15, 30, 45, 60, 90] as const;

/** «تاريخ مخصص» ليس مدّة — قيمةٌ تقول إنّ الاستحقاق بيد كاتب الورقة */
const CUSTOM = 'custom';

/**
 * «آجل» — تُقابل `CustomerInvoices::CREDIT` في الخادم.
 *
 * وهي الوحيدةُ التي تُسمّى هنا لأنّ الشاشةَ تسألها سؤالًا خاصًّا: أتُنشأ
 * ذمّةٌ أم يُسجَّل إيصال. وسائرُ الوسائل أسماءٌ تُعرض ولا يُقرَّر بها شيء.
 */
const CREDIT = 'آجل';

/**
 * نصُّ كلِّ وسيلةٍ كما يُقرأ في الشاشة — والقائمةُ من الخادم لا من هنا.
 *
 * والمفتاحُ الغائبُ يُعرض باسمه: وسيلةٌ تُضاف في الخادم تظهر في الشاشة
 * ولو لم تُترجَم — لا تختفي من القائمة لأنّ أحدًا نسي سطرًا هنا.
 */
const METHOD_LABEL: Record<string, string> = {
    'آجل': 'آجل — لا يُقبض الآن',
    'نقدي': 'مدفوع نقدًا',
    'بطاقة': 'مدفوع بالبطاقة',
    'تحويل': 'تحويل بنكي',
    'شيك': 'شيك',
};

/**
 * كم صفًّا يُرسَم في نافذة الكتالوج.
 *
 * والباقي لا يُبتر صامتًا: النافذةُ تقول كم طابق وكم عُرض. وقائمةٌ تُقصّ
 * بلا أن تقول تجعل من رأى آخرَ صفٍّ يظنّه آخرَ ما في المخزن.
 */
const SHOWN = 40;

/**
 * حقولُ الجهة — مصدرٌ واحدٌ للمفتاح والتسمية والمثال.
 *
 * والتسمياتُ مطوّلةٌ عمدًا: «المرجع» وحدَه لا يقول مرجعَ ماذا، و«عناية» بلا
 * «موجه إلى» تُقرأ تحذيرًا. ومن يملأ ورقةً لجهةٍ حكوميّة يقرأ الاسمَ مرّةً
 * واحدة — فليقُل ما يعنيه من أوّل قراءة.
 */
const ORG_FIELDS = [
    ['po_number', 'مرجع العميل (أمر الشراء)', 'PO-2026-154'],
    ['contract_number', 'رقم العقد', 'CNT-2026-08'],
    ['external_reference', 'رقم المرجع', 'REF-8842'],
    ['department', 'القسم / الإدارة', ''],
    ['cost_center', 'مركز التكلفة', 'CC-104'],
    ['attention_to', 'موجه إلى / عناية', ''],
] as const;

/**
 * خياراتُ شروط الدفع — والجمعُ يتبع العدد.
 *
 * «7 يوم» عربيّةٌ مكسورة يقرؤها صاحبُ المتجر كلَّ مرّة، و«15 أيام» مثلها.
 * فالثلاثةُ إلى العشرة جمعُ قلّة، وما فوقها مفردٌ منصوب.
 */
function termOptions(t: (s: string) => string) {
    return [
        { label: 'مستحق فورًا', value: '0' },
        ...TERMS.filter((d) => d > 0).map((d) => ({
            label: `${d} ${d <= 10 ? t('أيام') : t('يومًا')}`,
            value: String(d),
        })),
        { label: 'تاريخ مخصص', value: CUSTOM },
    ];
}

/**
 * إنشاءُ فاتورةِ عميل.
 *
 * وصفحةٌ لا لوحةٌ فوق الجدول: ورقةُ شركةٍ فيها بياناتُ جهةٍ وأمرُ شراءٍ وبنودٌ
 * لكلٍّ ضريبتُه، وما لا يسع الشاشةَ يُطوى خلف زرٍّ فلا يُملأ أبدًا.
 *
 * والحسابُ هنا معاينةٌ لا مصدر: الخادمُ يعيد حسابَ كلّ رقمٍ من البنود — من
 * يفتح أدوات المتصفّح يستطيع إرسال إجماليٍّ صفرٍ لفاتورةٍ بمئة.
 */
export default function CustomerInvoiceCreate({
    customers,
    products,
    catalog_truncated,
    addons,
    addons_truncated,
    tax_rate,
    tax_inclusive,
    today,
    may,
    methods,
    bank_methods,
    bank_accounts,
    new_customer_id,
    default_customer_id,
    branding,
    preparation = null,
    payment_links_ready = false,
    form_token = '',
}: Props) {
    const { context, auth } = usePage<PageProps>().props;
    const t = useTranslate();
    const m = (v: number) => money(v, context!.currency);
    /*
     * ورمزُ النموذج المرسَل يبقى حتّى يُرى النجاح — لا حتّى تُحدَّث الصفحة.
     *
     * الخادمُ يولّده مع كلّ عرضٍ للصفحة: فردٌّ ضاع ثمّ تحديثٌ وإعادةُ كتابة كانت تُصدر
     * فاتورةً ثانيةً بتحصيلٍ ثانٍ والموظّفُ لا يعلم أنّ الأولى كُتبت. صار الرمزُ المرسَل
     * في ذاكرة الجلسة لهذا المتجر والمستخدم، فالإرسالُ بعد التحديث يحمله ويصل إلى الأولى
     * (`CustomerInvoiceController::alreadyWritten`). ويُمحى حين يُرى ردُّ النجاح.
     */
    const issueScope = attemptScope(auth?.user?.businessId, auth?.user?.id, 'issue');

    const [lines, setLines] = useState<Line[]>([blank(tax_rate)]);
    const [extra, setExtra] = useState(false);
    /*
     * وتاريخُ الاستحقاق له حالان: محسوبٌ من المدّة، أو مكتوبٌ بيد.
     *
     * وبلا التفريق بينهما يقع أحدُ عطبين: إمّا أن يُعاد الحسابُ فوق ما كتبه
     * التاجر — فيكتب ٥ أكتوبر ويجده ٧ لأنّه غيّر تاريخ الفاتورة بعدها —
     * وإمّا أن يُترك المحسوبُ قديمًا فتُصدَر ورقةٌ استحقاقُها قبل تاريخها.
     */
    const [dueManual, setDueManual] = useState(false);
    const dueRef = useRef<HTMLInputElement>(null);
    const [picking, setPicking] = useState(false);
    /* ونافذةُ الإضافات أختُها لا جزءٌ منها: الإضافةُ تُختار وحدَها */
    const [pickingAddon, setPickingAddon] = useState(false);
    const [adding, setAdding] = useState(false);
    /* والملاحظاتُ الداخليّة مطفأةٌ حتى تُطلَب — وإطفاؤها يمحوها، انظر المُبدِّل */
    const [internal, setInternal] = useState(false);
    /* ونافذةُ «تخصيص التصميم» — الشعارُ والاسمُ واللغةُ والذيل */
    const [branding_open, setBrandingOpen] = useState(false);
    /*
     * ولغةُ المعاينة تقليبٌ لا حفظ.
     *
     * من نظر إلى الشكل الإنجليزيّ ليرى كيف يقرؤها عميلُه الأجنبيّ ثمّ عاد
     * لا يجب أن يجد فواتيرَه القادمة إنجليزيّة. واللغةُ المحفوظة تُبدَّل من
     * «تخصيص التصميم» وحده — وهذه تبدأ منها.
     */
    const [lang, setLang] = useState(branding.language === 'en' ? 'en' : 'ar');

    const form = useForm({
        /*
         * والعميلُ الافتراضيّ يُفتح عليه — ومن أضاف عميلًا للتوّ يسبقه.
         *
         * «الافتراضيّ» اختيارٌ مبدئيٌّ لهذه الزيارة لا قفل: من بدّله بدّله،
         * ولا يُعاد فرضُه عليه بعد أن اختار. وهو مضبوطٌ في `useForm` لا في
         * `useEffect`: ضبطُه بعد أوّل رسمٍ يجعل المعاينةَ تُرسم مرّةً بلا
         * عميلٍ ثمّ تُعاد — وميضٌ في ورقةٍ تحت العين بلا سبب.
         */
        customer_id: String(new_customer_id ?? default_customer_id ?? ''),
        issued_at: today,
        due_at: addDays(today, 30),
        payment_terms_days: '30',
        po_number: '',
        contract_number: '',
        external_reference: '',
        department: '',
        cost_center: '',
        attention_to: '',
        notes: '',
        internal_notes: '',
        // المرفقاتُ في النموذج لا بجواره: فيصل خطؤها مكتوبًا باسمها
        attachments: [] as File[],
        // و«آجل» أوّلُ القائمة دائمًا — والافتراضُ منها لا مكتوبًا بيده
        payment_method: methods[0] ?? CREDIT,
        /*
         * والمقبوضُ يُعرض ويُملأ بالإجماليّ — ويُترك قابلًا للنقصان.
         *
         * الفراغُ يعني «كلَّ الورقة» عند الخادم، والشاشةُ تكتبه صراحةً كي
         * يقرأ من يقبض بعضَ المبلغ رقمًا يعدّله لا حقلًا يخمّن معناه.
         */
        paid_amount: '',
        payment_date: today,
        payment_reference: '',
        // والرئيسيُّ أوّلُ القائمة — فما تراه الشاشةُ هو ما يُخزَّن
        bank_account_id: bank_accounts.length > 0 ? String(bank_accounts[0].id) : '',
        issue: false,
        payment_link: false,
        form_token,
        items: [] as Line[],
        preparation: { ...EMPTY_PREPARATION },
    });

    /*
     * وعميلٌ أُضيف من النافذة يُختار وحدَه.
     *
     * الصفحةُ تُعاد بعد الحفظ ومعها القائمةُ الجديدة، وحالةُ النموذج محفوظة
     * (`preserveState`) — فلا يبقى إلّا أن يُقال أيُّهم. ومن لا يُختار له
     * يعود فيبحث عن اسمٍ كتبه قبل ثانية.
     */
    useEffect(() => {
        if (new_customer_id) {
            form.setData('customer_id', String(new_customer_id));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [new_customer_id]);

    const customer = customers.find((c) => String(c.id) === form.data.customer_id) ?? null;

    /* أهذا هو المضبوطُ افتراضيًّا؟ — يُقرأ من المحفوظ لا من أوّل قيمةٍ في النموذج */
    const isDefault = customer !== null && customer.id === default_customer_id;

    const setLine = (i: number, key: keyof Line, value: string) =>
        setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, [key]: value } : l)));
    const patchLine = (i: number, next: Partial<Line>) =>
        setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...next } : l)));

    /* ونافذةُ التفاصيل مفتوحةٌ لكلّ بندٍ على حدة — وتُفتح وحدها لبندٍ اختير له شيء */
    const [opened, setOpened] = useState<Set<number>>(new Set());
    const toggleDetails = (i: number) =>
        setOpened((prev) => {
            const next = new Set(prev);
            next.has(i) ? next.delete(i) : next.add(i);

            return next;
        });
    // والأسماءُ في الشاشة بلغة الواجهة — لا بلغة الورقة المختارة للمعاينة
    const uiLocale = usePage<{ locale?: string }>().props.locale;
    const ln = (name: string, nameEn: string | null | undefined) => (uiLocale === 'en' && nameEn ? nameEn : name);

    /*
     * ملخّصٌ يُحسب في المتصفّح — وبقاعدة الخادم لا بقاعدةٍ تشبهها.
     *
     * والصيغةُ في `lib/invoice-totals` لا هنا: هي نسخةُ
     * `CustomerInvoices::compute`، ويقابلهما اختبارٌ حسابًا برقم فلا
     * تفترقان. وكانت مكتوبةً هنا فافترقت في ثلاثة — انظر الملفّ.
     */
    const totals = useMemo(() => invoiceTotals(withAddons(lines, addons), tax_inclusive), [lines, addons, tax_inclusive]);

    /* ومدّةُ السداد تُحرّك تاريخ الاستحقاق — والتاريخُ يبقى قابلًا للكتابة */
    const setTerms = (value: string) => {
        if (value === CUSTOM) {
            setDueManual(true);
            form.setData('payment_terms_days', CUSTOM);
            // ومن اختار «مخصص» يقصد الكتابة — فالمؤشّر يقع حيث يكتب
            window.setTimeout(() => dueRef.current?.focus(), 0);

            return;
        }

        setDueManual(false);
        form.setData((d) => ({
            ...d,
            payment_terms_days: value,
            due_at: addDays(d.issued_at || today, NUMBER(value)),
        }));
    };

    /* وتغييرُ تاريخ الفاتورة يُزحزح المحسوبَ وحدَه — ولا يمسّ المكتوبَ بيد */
    const setIssued = (value: string) => {
        form.setData((d) => ({
            ...d,
            issued_at: value,
            due_at:
                dueManual || d.payment_terms_days === CUSTOM
                    ? d.due_at
                    : addDays(value || today, NUMBER(d.payment_terms_days)),
        }));
    };

    /* ومن كتب الاستحقاق بيده ملكه — وتصير المدّةُ «مخصصًا» فلا تكذب الشاشة */
    const setDue = (value: string) => {
        setDueManual(true);
        form.setData((d) => ({ ...d, due_at: value, payment_terms_days: CUSTOM }));
    };

    /*
     * واختيارُ العميل يجرّ شروطَ سداده — ولا يجرّ قسمَه.
     *
     * الخادمُ يسقط إلى قسم العميل حين يُترك الحقلُ فارغًا؛ ونسخُه في الشاشة
     * أيضًا موضعان يقرّران الشيء نفسه، وأوّلُ تغييرٍ في أحدهما يجعل الورقة
     * تحمل قسمًا لم يُقصد.
     */
    const pickCustomer = (id: string) => {
        const picked = customers.find((c) => String(c.id) === id);

        form.setData((d) => ({
            ...d,
            customer_id: id,
            payment_terms_days:
                picked?.payment_terms_days != null && !dueManual
                    ? String(picked.payment_terms_days)
                    : d.payment_terms_days,
            due_at:
                picked?.payment_terms_days != null && !dueManual
                    ? addDays(d.issued_at || today, picked.payment_terms_days)
                    : d.due_at,
        }));
    };

    const clearCustomer = () => form.setData('customer_id', '');

    /*
     * والحسابُ يُسأل عنه حين يدخل المالُ بنكًا — والجوابُ من الخادم.
     *
     * كان الشرطُ مكتوبًا هنا `=== 'بطاقة' || === 'تحويل'`، و«شيك» تدخل
     * البنكَ مثلَهما في `CustomerPayments::sideFor`. فلمّا أُضيفت إلى
     * القائمة كانت الشاشةُ ستسجّلها بلا حسابٍ منسوب.
     */
    const needsAccount = bank_methods.includes(form.data.payment_method);

    /*
     * والملفّاتُ خارج `useForm`: تُضاف عند الإرسال.
     *
     * `transform` تحقنها في الحمولة، و`forceFormData` يجعلها ترحل كنموذجٍ
     * متعدّد الأجزاء — ولا تُجبَر إلّا حين توجد، فطلبٌ بلا ملفّاتٍ يبقى JSON
     * كما كان.
     */
    const files = form.data.attachments;

    const addFiles = (list: FileList | null) => {
        if (! list) return;
        form.setData('attachments', [...files, ...Array.from(list)].slice(0, 6));
    };

    /*
     * ───────── الورقة كما ستخرج ─────────
     *
     * تُرسم في الخادم بالقالب الذي يُطبع — انظر العمود الأيسر أسفلُ
     * و`CustomerInvoiceController::preview`.
     */
    const [html, setHtml] = useState('');
    const [drawing, setDrawing] = useState(true);

    /*
     * ═══ نقاطُ الولاء — عرضٌ من الخادم وجوابٌ من التاجر ═══
     *
     * ما يستطيع العميلُ خصمَه يحسبه الخادمُ مع المعاينة (`loyaltyQuote` —
     * الحسابُ الذي تُكتب به الورقة)، ولا يُطبَّق حتى يُجاب التنبيه:
     * «استخدام النقاط» أو «بدون خصم». وعميلٌ آخر يُسأل عنه من جديد.
     */
    const [loyaltyOffer, setLoyaltyOffer] = useState<LoyaltyOffer | null>(null);
    const [serverTotals, setServerTotals] = useState<ServerTotals | null>(null);
    /* وقطعُ البوتيك داخل الباقات وما سيرفضه الإصدار — من الخادم مع المعاينة؛ ولا مفتاحَ والسياسةُ مطفأة */
    const [piecesHint, setPiecesHint] = useState<BoutiquePiecesPreview | null>(null);
    const [redeem, setRedeem] = useState<'ask' | 'use' | 'skip'>('ask');
    /*
     * ═══ وما وافق عليه التاجرُ يُحفظ كما رآه ═══
     *
     * كان الخصمُ يتبع آخرَ عرضٍ رسمته المعاينة: رصيدٌ صُرف في الصندوق أو
     * قاعدةٌ غيّرت قيمةَ النقطة، فيتبدّل المبلغُ تحت «استخدام النقاط» ولا
     * يُسأل أحد. فيُمسك هنا ما وافق عليه (النقاطَ وقيمتَها) ويُرسل كما هو،
     * والخادمُ يقارن الاثنين بما يحسبه (`CustomerInvoices::create`).
     *
     * ═══ وتغيّرُ المبلغ أو الرصيد يُعيد الحسابَ وحده — ويُقال ذلك ═══
     *
     * بندٌ أُضيف أو رصيدٌ صُرف في الصندوق: العرضُ الجديد من الخادم يحلّ محلَّ
     * القديم تحت «استخدام النقاط» — كما يفعل الصندوقُ حين تتبدّل سلّتُه —
     * ويُكتب تحته أنّه أُعيد، والملخّصُ يُرسم بخصمه الجديد قبل الحفظ. وما لم
     * يعد مؤهَّلًا يُسقط الاختيارَ ويُقال سببُه: لا خصمَ يُرسل بلا شروطه.
     */
    const [agreed, setAgreed] = useState<{ points: number; discount: number } | null>(null);
    const [redeemNotice, setRedeemNotice] = useState('');
    const [redeemRecalc, setRedeemRecalc] = useState('');
    useEffect(() => {
        setRedeem('ask');
        setAgreed(null);
        setRedeemNotice('');
        setRedeemRecalc('');
    }, [form.data.customer_id]);

    const chooseRedeem = (choice: 'ask' | 'use' | 'skip') => {
        setRedeemNotice('');
        setRedeemRecalc('');
        setAgreed(choice === 'use' && loyaltyOffer?.eligible ? { points: loyaltyOffer.points, discount: loyaltyOffer.discount } : null);
        setRedeem(choice === 'use' && !loyaltyOffer?.eligible ? 'ask' : choice);
    };

    useEffect(() => {
        if (redeem !== 'use' || agreed === null) return;
        if (!loyaltyOffer?.eligible || loyaltyOffer.points <= 0) {
            setRedeem('ask');
            setAgreed(null);
            setRedeemRecalc('');
            setRedeemNotice(t('تغيّر ما يُخصم بالنقاط — راجع العرض واختر من جديد.'));
            return;
        }
        const same = loyaltyOffer.points === agreed.points && Math.abs(loyaltyOffer.discount - agreed.discount) < 0.0005;
        if (!same) {
            setAgreed({ points: loyaltyOffer.points, discount: loyaltyOffer.discount });
            setRedeemRecalc(t('أُعيد احتساب خصم النقاط على المبلغ أو الرصيد الجديد — راجعه قبل الحفظ.'));
        }
    }, [loyaltyOffer, redeem, agreed, t]);

    const redeemPoints = redeem === 'use' && agreed !== null ? agreed.points : 0;

    /*
     * والملخّصُ بعد خصم النقاط من الخادم: النقاطُ تُوزَّع على البنود وتُحسب
     * ضريبتُها على ما بقي (`CustomerInvoices::withLoyalty`) — وحسابُ الشاشة
     * لا يعرف ذلك. فما دام الخصمُ مختارًا يُعرض ما حسبه الخادمُ لا ما خمّنته.
     */
    const shown: ServerTotals =
        redeemPoints > 0 && serverTotals && serverTotals.loyalty_points === redeemPoints
            ? serverTotals
            : { ...totals, loyalty_points: 0, loyalty_discount: 0 };

    /*
     * وورقةٌ واحدة تُرسم في كلّ لحظة.
     *
     * كلُّ ضغطة حرفٍ في البنود أو الملاحظة تطلب رسمًا، وردودُ الخادم لا تصل
     * بالترتيب الذي أُرسلت به — فتحلّ صورةٌ قديمة محلَّ أحدث واحدة، ويرى
     * التاجر بندَه الأخير وقد اختفى. والعدّاد يُسقط كلَّ ردٍّ سبقه أحدثُ منه.
     */
    const ticket = useRef(0);

    /*
     * وما يُرسَل للرسم هو ما يُرسَل للحفظ — لا مجموعةٌ ثانية تُختار بيدها.
     *
     * حقلٌ يُنسى هنا يعني ورقةً تُعاين بلا «مرجع العميل» ثمّ تُطبع به —
     * ومعاينةٌ تكذب أسوأ من غياب المعاينة.
     */
    const payload = useMemo(
        () => ({
            customer_id: form.data.customer_id,
            issued_at: form.data.issued_at,
            due_at: form.data.due_at,
            payment_terms_days:
                form.data.payment_terms_days === CUSTOM ? '' : form.data.payment_terms_days,
            po_number: form.data.po_number,
            contract_number: form.data.contract_number,
            external_reference: form.data.external_reference,
            department: form.data.department,
            cost_center: form.data.cost_center,
            attention_to: form.data.attention_to,
            notes: form.data.notes,
            bank_account_id: needsAccount ? form.data.bank_account_id : '',
            /* ولغةُ الرسم مع الحمولة: الورقةُ تُبنى في الخادم بها لا تُترجَم هنا */
            lang,
            items: lines,
            redeem_points: redeemPoints,
        }),
        [form.data, lines, needsAccount, lang, redeemPoints],
    );

    const draw = useCallback(async () => {
        const mine = ++ticket.current;
        setDrawing(true);

        try {
            const res = await fetch(route('admin.customerInvoices.preview'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
                credentials: 'same-origin',
                body: JSON.stringify(payload),
            });

            const body = await res.json();

            if (mine === ticket.current) {
                setHtml(typeof body.html === 'string' ? body.html : '');
                setLoyaltyOffer(body.loyalty ?? null);
                setServerTotals(body.totals ?? null);
                setPiecesHint(body.boutique_pieces ?? null);
            }
        } catch {
            /* شبكةٌ انقطعت: تبقى آخر صورةٍ رُسمت، ولا تُمحى الورقة أمام صاحبها */
        } finally {
            if (mine === ticket.current) {
                setDrawing(false);
            }
        }
    }, [payload]);

    // تأخيرٌ قصير: الكتابة في البنود لا ترسل طلبًا لكلّ حرف
    useEffect(() => {
        const id = window.setTimeout(draw, 400);

        return () => window.clearTimeout(id);
    }, [draw]);

    const credit = form.data.payment_method === CREDIT;

    /*
     * «إصدار الفاتورة وإنشاء رابط دفع» — لمن يملك الإصدارَ وطلبَ الدفع معًا،
     * ومتجرُه تُفتح له روابط Paymob. والفاتورةُ آجلة: الرابطُ يطلب ما بقي، و«نقدي»
     * أو غيرُه يُسجَّل تحصيلًا الآن فلا يبقى ما يُطلب — فيُقال ذلك ويبقى الإصدارُ.
     */
    const offersLink = may.issue && !!may.payment_link && payment_links_ready;

    const submit = (issue: boolean, paymentLink = false) => {
        const token = pendingToken(issueScope, String(form.data.form_token ?? ''));
        // و«مخصص» لا يُرسَل مدّةً: الخادمُ يخزّن عددَ أيّامٍ أو لا شيء
        form.transform((data) => ({
            ...data,
            form_token: token,
            issue,
            payment_link: paymentLink,
            items: lines,
            payment_terms_days: data.payment_terms_days === CUSTOM ? '' : data.payment_terms_days,
            /*
             * وحسابٌ اختير ثمّ بُدِّلت الوسيلةُ لا يُرسَل.
             *
             * الشاشةُ تُخفي القائمة، والحقلُ يبقى في النموذج — فيصل مع «نقدي»
             * حسابُ بنكٍ لم يمرّ به المال. والخادمُ يُسقطه أيضًا
             * (`CustomerPayments::accountFor`)، وحارسان لا يضرّان.
             */
            bank_account_id: needsAccount ? data.bank_account_id : '',
            /*
             * ولا مبلغَ ولا تاريخَ قبضٍ مع «آجل».
             *
             * الحقولُ تبقى في النموذج حين تُخفى — فمن ملأ مبلغًا ثمّ بدّل
             * إلى «آجل» كان يرسل «قبضتُ كذا» مع ورقةٍ لا قبضَ فيها. ولا
             * أثرَ له اليوم لأنّ الخادم يتجاهله عند «آجل»، وحقلٌ يُرسَل ولا
             * يُقرأ ينتظر البابَ الذي يقرؤه.
             */
            paid_amount: credit ? '' : data.paid_amount,
            payment_date: credit ? '' : data.payment_date,
            payment_reference: credit ? '' : data.payment_reference,
            // والتجهيزُ لمن فُتح له وحده — ومطفأً لا يحمل إلّا مفتاحه
            preparation: preparation ? preparationPayload(data.preparation) : undefined,
            // ونقاطٌ اختار استبدالَها — صفرٌ ما لم يضغط «استخدام النقاط»
            redeem_points: redeemPoints,
            // وقيمتُها كما رآها — فإن حسب الخادمُ غيرَها ردّ الورقةَ ومعها العرضُ الصحيح
            redeem_discount: redeemPoints > 0 && agreed !== null ? agreed.discount : null,
        }));
        form.post('/admin/customer-invoices', {
            preserveScroll: true,
            forceFormData: files.length > 0,
            // ورُئي النجاح — الفاتورةُ كُتبت أو رُدّت أختُها: فالنموذجُ التالي برمزه الجديد
            onSuccess: () => attemptDone(issueScope),
            onError: (errors) => {
                // عرضٌ تغيّر: لا خصمَ حتّى يختار من جديد، والعرضُ يُجلب الآن لا بعد ضغطة حرف
                if ((errors as Record<string, string | undefined>).redeem_points) {
                    setRedeem('ask');
                    setAgreed(null);
                    setRedeemRecalc('');
                    void draw();
                }
            },
        });
    };

    return (
        <AdminLayout title={t('إنشاء فاتورة')}>
            <BackLink
                routeName="admin.customerInvoices.index"
                href={route('admin.customerInvoices.index')}
                label="فواتير العملاء"
            />

            {/*
                والأزرارُ في الترويسة لا في ذيل النموذج.

                الصفحةُ صارت عمودين: تفاصيلُ إلى جانب ورقةٍ حيّة، والورقةُ
                ملتصقةٌ بأعلى الشاشة تمتدّ بامتداد البنود. فزرٌّ في الذيل
                يعني نزولًا إلى أسفل عمودٍ لا يُرى قاعُه ليُصدَر ما يُقرأ في
                الأعلى — وهو ما دفع الأزرار خارج العين كلّما طالت الفاتورة.

                ولا يُنسخ: هو زرٌّ واحد انتقل موضعُه، لا اثنان في صفحةٍ يضغط
                التاجرُ أحدَهما ويظنّ الآخر شيئًا غيرَه.
            */}
            <PageHeader
                title="إنشاء فاتورة عميل جديدة"
                subtitle={t('إصدار فاتورة لعميل مقابل منتجات أو خدمات.')}
                actions={
                    <>
                        <span className="rounded-full bg-[#eff6ff] px-3 py-1 text-[12px] font-medium text-[#1d4ed8]">
                            {t('مسودة')}
                        </span>

                        <Button
                            type="button"
                            variant="outline"
                            disabled={form.processing}
                            onClick={() => router.visit(route('admin.customerInvoices.index'))}
                        >
                            {t('إلغاء')}
                        </Button>

                        {/*
                            و«حفظ كمسودة» يختفي مع طريقةِ سدادٍ مقبوضة — لا
                            يُعرض بابٌ يردّ الخادمُ من خلفه. والحارسُ في الخادم
                            على أيّ حال.
                        */}
                        {(credit || ! may.issue) && (
                            <Button variant="outline" disabled={form.processing} onClick={() => submit(false)}>
                                <Save />
                                {t('حفظ كمسودة')}
                            </Button>
                        )}
                        {may.issue && (
                            <Button disabled={form.processing} onClick={() => submit(true)}>
                                <Send />
                                {t('إصدار الفاتورة')}
                            </Button>
                        )}
                        {offersLink && (
                            <Button
                                variant="outline"
                                disabled={form.processing || !credit}
                                onClick={() => submit(true, true)}
                                data-testid="issue-with-payment-link"
                                title={!credit ? t('رابط الدفع لفاتورةٍ آجلة — اختر «آجل»') : undefined}
                            >
                                <Link2 />
                                {t('إصدار الفاتورة وإنشاء رابط دفع')}
                            </Button>
                        )}
                    </>
                }
            />

            {/*
                ولماذا لا يُطلب رابطٌ مع «نقدي» — يُقال بجانب الزرّ لا بعد الضغط.
                والإصدارُ العاديّ يبقى: من قبض المال لا يحتاج رابطًا.
            */}
            {offersLink && !credit && (
                <p className="mb-4 rounded-[10px] border border-[#fde68a] bg-[#fffbeb] p-3 text-[12px] text-[#92400e]" data-testid="payment-link-needs-credit">
                    {t('رابط الدفع يطلب ما بقي على الفاتورة. مع «نقدي» وما شابهه يُسجَّل التحصيل الآن فلا يبقى ما يُطلب — اختر «آجل» لإنشاء الرابط، أو أصدر الفاتورة كما هي.')}
                </p>
            )}
            {(form.errors as Record<string, string | undefined>).payment_link && (
                <p className="mb-4 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] p-3 text-[12px] text-[#b91c1c]" data-testid="payment-link-error">
                    {(form.errors as Record<string, string | undefined>).payment_link}
                </p>
            )}

            {/*
                ومن لا يملك الإصدار يُقال له — ولا يُرسم له زرٌّ يُردّ عنه.
                والمسودّةُ تبقى له: هي عملُه، ولا تُنشئ ذمّةً ولا تكتب قيدًا.
                فيكتبها ويتركها لمن يُصدر.
            */}
            {! may.issue && (
                <p className="mb-4 rounded-[10px] border border-dashed border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] p-3 text-[12px] text-[#6b7280]">
                    {t('الإصدار صلاحيةٌ لا تملكها — احفظها مسودّةً ليُصدرها من يملكها.')}
                </p>
            )}

            {/*
                وعمودان: الورقةُ في الأوسع، وما يُقرأ عنها في الأضيق.

                الملخّصُ وطريقةُ السداد والمرفقات تُقرأ وتُراجَع أثناء الكتابة
                لا بعدها — فتبقى في العين بينما تُملأ البنود، ولا تنزل تحت طيّة
                الشاشة كما كانت.
            */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                <div className="min-w-0 space-y-4">
                    {/* ───────── معلومات الفاتورة ───────── */}
                    <Card className="p-5">
                        <h2 className="mb-4 text-[15px] font-bold text-[#111]">{t('معلومات الفاتورة')}</h2>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {/* ── العميل ── */}
                            <div className="space-y-1.5">
                                <Label htmlFor="customer" required>
                                    {t('العميل')}
                                </Label>
                                {customer ? (
                                    /*
                                        والمختارُ يُعرض اسمًا لا حقلَ بحثٍ فارغًا.

                                        و«تغيير» واحدةٌ لا اثنتان: هي في بطاقة
                                        العميل أسفلُ — ومقبضان يفعلان الشيء
                                        نفسه يجعلان أحدهما يُنسى فيُترك معطوبًا.
                                    */
                                    <div className="flex h-10 items-center rounded-[10px] border border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] px-3">
                                        <span className="truncate text-[13px] font-medium text-[#111]">
                                            {customer.name}
                                        </span>
                                    </div>
                                ) : (
                                    <CustomerPicker
                                        customers={customers}
                                        value={form.data.customer_id}
                                        onChange={pickCustomer}
                                    />
                                )}
                                {form.errors.customer_id ? (
                                    <Err msg={form.errors.customer_id} />
                                ) : (
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                        <button
                                            type="button"
                                            className="flex items-center gap-1 text-[12px] font-medium text-[#6d28d9] hover:underline"
                                            onClick={() => setAdding(true)}
                                        >
                                            <UserPlus className="size-3.5" />
                                            {t('إضافة عميل جديد')}
                                        </button>

                                        {/*
                                            ───────── العميلُ الافتراضيّ ─────────

                                            والمقبضُ حيث يُرى أثرُه: من فتح الشاشة
                                            فوجد جهتَه المعتادة مختارةً يعرف من
                                            أين تُبدَّل، ومن أرادها لغيرها يبدّلها
                                            هنا لا في شاشةٍ أخرى يبحث عنها.

                                            وهو إعدادُ متجرٍ لا فعلُ فاتورة — فلا
                                            يُعرض لمن لا يملك «الإعدادات».
                                        */}
                                        {may.brand && customer && (
                                            <button
                                                type="button"
                                                className="flex items-center gap-1 text-[12px] font-medium text-[#4b4b4b] hover:underline"
                                                onClick={() =>
                                                    router.post(
                                                        route('admin.customerInvoices.defaultCustomer'),
                                                        {
                                                            customer_id: isDefault ? '' : form.data.customer_id,
                                                        },
                                                        { preserveScroll: true, preserveState: false },
                                                    )
                                                }
                                            >
                                                <Star
                                                    className={cn(
                                                        'size-3.5',
                                                        isDefault && 'fill-[#f59e0b] text-[#f59e0b]',
                                                    )}
                                                />
                                                {isDefault ? t('إلغاء العميل الافتراضي') : t('اجعله العميل الافتراضي')}
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>

                            <LoyaltyPrompt
                                offer={loyaltyOffer}
                                choice={redeem}
                                onChoose={chooseRedeem}
                                error={(form.errors as Record<string, string | undefined>).redeem_points}
                                notice={redeemNotice}
                                recalculated={redeemRecalc}
                            />

                            {/* ── تاريخ الإصدار ── */}
                            <div className="space-y-1.5">
                                <Label htmlFor="issued-at" required>
                                    {t('تاريخ الإصدار')}
                                </Label>
                                <Input
                                    id="issued-at"
                                    type="date"
                                    value={form.data.issued_at}
                                    onChange={(e) => setIssued(e.target.value)}
                                />
                                {form.errors.issued_at && <Err msg={form.errors.issued_at} />}
                            </div>

                            {/*
                                ── رقم الفاتورة ──

                                ولا يُعرض قبل الإصدار لأنّه لا يوجد.

                                كان يُعرض «الرقم التالي» فيكتبه التاجر على أمر
                                شراء عميله قبل أن يُصدر، ثمّ يهجر المسودّة أو
                                يسبقه غيرُه إلى الرقم — فتصل الورقةُ برقمٍ غير
                                الذي وعد به. والرقمُ يُقطع عند الإصدار وحده:
                                `CustomerInvoices::issue`.

                                وصندوقٌ منقّطٌ لا قائمةٌ معطّلة: ما لا يُدار لا
                                يُرسم مقبضًا.
                            */}
                            <div className="space-y-1.5">
                                <Label htmlFor="invoice-number">
                                    <span className="flex items-center gap-1.5">
                                        {t('رقم الفاتورة')}
                                        <Info className="size-3.5 text-[#9ca3af]" />
                                    </span>
                                </Label>
                                <div
                                    id="invoice-number"
                                    className="flex h-10 items-center rounded-[10px] border border-dashed border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] px-3 text-[13px] text-[#9ca3af]"
                                >
                                    {t('سيتم إنشاء رقم الفاتورة عند الإصدار')}
                                </div>
                            </div>

                            {/* ── تاريخ الاستحقاق ── */}
                            <div className="space-y-1.5">
                                <Label htmlFor="due-at" required>
                                    {t('تاريخ الاستحقاق')}
                                </Label>
                                <Input
                                    id="due-at"
                                    ref={dueRef}
                                    type="date"
                                    value={form.data.due_at}
                                    onChange={(e) => setDue(e.target.value)}
                                />
                                {form.errors.due_at ? (
                                    <Err msg={form.errors.due_at} />
                                ) : (
                                    <p className="text-[12px] text-[#9ca3af]">
                                        {dueManual || form.data.payment_terms_days === CUSTOM
                                            ? t('مكتوب يدويًّا')
                                            : t('محسوب من شروط الدفع')}
                                    </p>
                                )}
                            </div>

                            {/* ── شروط الدفع ── */}
                            <div className="space-y-1.5">
                                <Label htmlFor="payment-terms">{t('شروط الدفع')}</Label>
                                <Select
                                    id="payment-terms"
                                    value={form.data.payment_terms_days}
                                    onChange={(e) => setTerms(e.target.value)}
                                    options={termOptions(t)}
                                />
                            </div>

                            {/*
                                ── العملة ──

                                نصٌّ لا قائمة: الفاتورةُ تُكتب بعملة المتجر،
                                ولا مسارَ في النظام يُصدرها بغيرها. وقائمةٌ
                                بسهمٍ لا تُفتح تَعِد بما لا تفعل.
                            */}
                            <div className="space-y-1.5">
                                <Label htmlFor="currency">{t('العملة')}</Label>
                                <div
                                    id="currency"
                                    className="flex h-10 items-center rounded-[10px] border border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] px-3 text-[13px] text-[#4b4b4b]"
                                >
                                    {context!.currency.symbol} — {t(context!.currency.name)}
                                </div>
                            </div>
                        </div>

                        {customer && <CustomerCard customer={customer} onClear={clearCustomer} />}
                    </Card>

                    {/*
                        بياناتُ الجهة الستّة — مطويّةً، وخفيفةً في النظر.

                        وكانت ثلاثةٌ منها في شبكة «معلومات الفاتورة» أعلاه.
                        فنزلت إليها: نصفُ الفواتير لأفرادٍ لا أمرَ شراءٍ لهم
                        ولا قسمَ ولا «عناية»، وحقولٌ مفتوحةٌ دائمًا لا تُملأ
                        تدفع البنودَ — وهي لبُّ الورقة — تحت طيّة الشاشة.

                        ولم يسقط منها حرف: تُحفظ كما كانت وتُطبع كما كانت،
                        وإنّما تغيّر موضعُ الحقل لا مصيرُه.
                    */}
                    <Card className="border-dashed p-5">
                        <button
                            type="button"
                            id="org-toggle"
                            aria-expanded={extra}
                            aria-controls="org-fields"
                            className="flex w-full items-center justify-between gap-3 rounded-[8px] text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1d5db]"
                            onClick={() => setExtra((v) => !v)}
                        >
                            <span>
                                <span className="flex items-center gap-2">
                                    <span className="text-[14px] font-semibold text-[#4b4b4b]">
                                        {t('معلومات إضافية للجهة')}
                                    </span>
                                    <span className="rounded-full bg-[#f2f2f0] px-2 py-0.5 text-[11px] text-[#71717a]">
                                        {t('اختياري')}
                                    </span>
                                </span>
                                <span className="mt-1 block text-[12px] leading-relaxed text-[#9ca3af]">
                                    {t('بيانات اختيارية للشركات والجهات الحكومية، وتظهر في الفاتورة عند تعبئتها.')}
                                </span>
                            </span>
                            <ChevronDown
                                className={cn('size-4 shrink-0 text-[#6b7280] transition-transform', extra && 'rotate-180')}
                            />
                        </button>

                        <div id="org-fields" role="region" aria-labelledby="org-toggle" hidden={!extra}>
                            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                                {ORG_FIELDS.map(([key, label, placeholder]) => (
                                    <div key={key} className="space-y-1.5">
                                        <Label htmlFor={`org-${key}`}>{t(label)}</Label>
                                        <Input
                                            id={`org-${key}`}
                                            value={form.data[key]}
                                            onChange={(e) => form.setData(key, e.target.value)}
                                            placeholder={placeholder}
                                        />
                                        {form.errors[key] && <Err msg={form.errors[key] as string} />}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </Card>

                    {/* ───────── الأصناف ───────── */}
                    <Card className="p-5">
                        <div className="mb-4 flex flex-wrap items-center gap-2">
                            <h2 className="me-auto text-[15px] font-bold text-[#111]">{t('الأصناف')}</h2>
                            <Button type="button" variant="outline" size="sm" onClick={() => setPicking(true)}>
                                <Search />
                                {t('منتج من الكتالوج')}
                            </Button>
                            {/*
                                والإضافاتُ بزرّها: «شوكولاتة» تُفوتَر وحدَها بلا
                                منتجٍ يسبقها — وزرٌّ داخل نافذة المنتجات يجعلها
                                تبدو تابعةً لصنف.
                            */}
                            <Button type="button" variant="outline" size="sm" onClick={() => setPickingAddon(true)}>
                                <PlusCircle />
                                {t('إضافة من الإضافات')}
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                onClick={() => setLines((p) => [...p, blank(tax_rate)])}
                            >
                                <Plus />
                                {t('إضافة بند')}
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="text-[#b91c1c]"
                                title={t('تفريغ كل البنود')}
                                onClick={() => setLines([blank(tax_rate)])}
                            >
                                <Trash2 />
                            </Button>
                        </div>

                        <div className="overflow-x-auto no-scrollbar">
                            <table className="w-full min-w-[820px] text-[13px]">
                                <thead className="text-[12px] text-[#71717a]">
                                    <tr>
                                        <th className="p-2 text-start font-medium">#</th>
                                        <th className="p-2 text-start font-medium">{t('الوصف')}</th>
                                        <th className="w-[100px] p-2 text-start font-medium">{t('الكمية')}</th>
                                        <th className="w-[130px] p-2 text-start font-medium">
                                            {t('سعر الوحدة')} ({context!.currency.symbol})
                                        </th>
                                        {/*
                                            والخصمُ مبلغٌ لا نسبة — هكذا يُخزَّن
                                            ويُحسب في `CustomerInvoices::compute`.
                                            وعنوانٌ يقول «%» يجعل من يكتب ١٠
                                            قاصدًا عُشرَ الثمن يخصم عشرة ريالات.
                                        */}
                                        <th className="w-[120px] p-2 text-start font-medium">
                                            {t('الخصم')} ({context!.currency.symbol})
                                        </th>
                                        <th className="w-[120px] p-2 text-start font-medium">{t('الضريبة (%)')}</th>
                                        <th className="w-[110px] p-2 text-start font-medium">
                                            {t('الإجمالي')} ({context!.currency.symbol})
                                        </th>
                                        <th className="w-[52px] p-2 text-start font-medium">{t('إجراءات')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {lines.map((line, i) => {
                                        const net = Math.max(
                                            0,
                                            NUMBER(line.quantity) * NUMBER(line.unit_price) - NUMBER(line.discount),
                                        );
                                        const product = line.product_id
                                            ? (products.find((p) => String(p.id) === line.product_id) ?? null)
                                            : null;
                                        const count = detailsCount(line);

                                        return (
                                            <Fragment key={i}>
                                            <tr className="border-t border-[var(--ui-border,#e8e8e8)]">
                                                <td className="p-2 text-[#9ca3af]">{i + 1}</td>
                                                <td className="p-2">
                                                    {/*
                                                        وبندُ الإضافة اسمُه اسمُها — يُقرأ ولا
                                                        يُكتب: الخادمُ يكتبه من الكتالوج.
                                                    */}
                                                    {line.addon_id ? (
                                                        <div className="flex items-center gap-2 px-1">
                                                            <span className="shrink-0 rounded-full bg-[#f5f3ff] px-2 py-0.5 text-[11px] text-[#6d28d9]">
                                                                {t('إضافة')}
                                                            </span>
                                                            <span className="truncate text-[#111]">{line.description}</span>
                                                        </div>
                                                    ) : (
                                                        <>
                                                            <Input
                                                                value={line.description}
                                                                onChange={(e) => setLine(i, 'description', e.target.value)}
                                                                placeholder={t('الوصف')}
                                                            />
                                                            {/*
                                                                وما يُختار مع البند — مقاسُه وإضافاتُه وخياراتُه
                                                                وملاحظتُه — تحت سطره بضغطة، لا أعمدةٌ تُزحم الجدول
                                                                على الجوّال.
                                                            */}
                                                            <button
                                                                type="button"
                                                                data-testid="line-details-toggle"
                                                                aria-expanded={opened.has(i)}
                                                                onClick={() => toggleDetails(i)}
                                                                className="mt-1 px-1 text-[12px] font-medium text-[#6d28d9] hover:underline"
                                                            >
                                                                {t(product ? 'المقاس والإضافات والتفاصيل' : 'الخيارات والملاحظة')}
                                                                {count > 0 && ` (${count})`}
                                                            </button>
                                                            {/* صنفُ بوتيك: متى يدخل حسابَه، ومن يتحمّل خصمَه — يُقال لكاتبها ولا يُمنع */}
                                                            {product?.boutique && (
                                                                <BoutiqueLineNote
                                                                    boutique={product.boutique}
                                                                    rate={product.boutique_rate ?? null}
                                                                    gross={NUMBER(line.quantity) * NUMBER(line.unit_price)}
                                                                    discount={NUMBER(line.discount)}
                                                                    price={NUMBER(line.unit_price)}
                                                                    listed={listedPrice(product, line.variant_id)}
                                                                    money={(v) => money(v, context!.currency)}
                                                                />
                                                            )}
                                                        </>
                                                    )}
                                                </td>
                                                <td className="p-2">
                                                    <Input
                                                        value={line.quantity}
                                                        onChange={(e) => setLine(i, 'quantity', e.target.value)}
                                                        aria-label={t('الكمية')}
                                                    />
                                                </td>
                                                <td className="p-2">
                                                    {/*
                                                        وثمنُها من الكتالوج: من أراد سعرًا
                                                        بيده يكتب بندًا يدويًّا لا إضافةً
                                                        بثمنٍ غير ثمنها.
                                                    */}
                                                    {line.addon_id ? (
                                                        <span
                                                            className="block px-1 tabular-nums text-[#111]"
                                                            title={t('سعر الإضافة من الكتالوج — لسعرٍ آخر أضف بندًا يدويًّا')}
                                                        >
                                                            {NUMBER(line.unit_price).toFixed(3)}
                                                        </span>
                                                    ) : (
                                                        <Input
                                                            value={line.unit_price}
                                                            onChange={(e) => setLine(i, 'unit_price', e.target.value)}
                                                            aria-label={t('سعر الوحدة')}
                                                        />
                                                    )}
                                                </td>
                                                <td className="p-2">
                                                    <Input
                                                        value={line.discount}
                                                        onChange={(e) => setLine(i, 'discount', e.target.value)}
                                                        aria-label={t('الخصم')}
                                                    />
                                                </td>
                                                <td className="p-2">
                                                    <Select
                                                        value={line.tax_rate}
                                                        onChange={(e) => setLine(i, 'tax_rate', e.target.value)}
                                                        options={taxOptions(tax_rate)}
                                                    />
                                                </td>
                                                <td className="p-2 font-semibold tabular-nums">
                                                    {(net + (net * NUMBER(line.tax_rate)) / 100).toFixed(3)}
                                                </td>
                                                <td className="p-2">
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        className="text-[#b91c1c]"
                                                        title={t('حذف البند')}
                                                        onClick={() =>
                                                            setLines((p) =>
                                                                p.length > 1 ? p.filter((_, idx) => idx !== i) : p,
                                                            )
                                                        }
                                                    >
                                                        <Trash2 />
                                                    </Button>
                                                </td>
                                            </tr>
                                            {!line.addon_id && opened.has(i) && (
                                                <tr>
                                                    <td />
                                                    <td colSpan={7} className="px-2 pb-3">
                                                        <LineDetails
                                                            value={line}
                                                            onChange={(next) => patchLine(i, next)}
                                                            variants={product ? (product.variants ?? []) : null}
                                                            addons={product ? addons.filter((a) => (product.addon_ids ?? []).includes(a.id)) : null}
                                                            onVariant={(v) => {
                                                                if (!product) return;
                                                                const auto = (name: string) => line.description.trim() === '' || line.description === product.name || line.description.startsWith(`${product.name} — `) ? name : line.description;
                                                                patchLine(i, {
                                                                    variant_id: v ? String(v.id) : '',
                                                                    // والاسمُ يتبع المقاس ما لم يُكتب بيد — والثمنُ ثمنُ المقاس
                                                                    description: auto(v ? `${product.name} — ${v.name}` : product.name),
                                                                    unit_price: String(v ? v.price : product.price),
                                                                });
                                                            }}
                                                            money={m}
                                                            label={ln}
                                                        />
                                                    </td>
                                                </tr>
                                            )}
                                            </Fragment>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="mt-3"
                            onClick={() => setLines((p) => [...p, blank(tax_rate)])}
                        >
                            <Plus />
                            {t('إضافة بند')}
                        </Button>

                        <BoutiquePiecesHint preview={piecesHint} />

                        {form.errors.items && <Err msg={form.errors.items} />}
                    </Card>

                    <Card className="p-5">
                        <h2 className="mb-4 text-[15px] font-bold text-[#111]">{t('ملخص الفاتورة')}</h2>

                        <dl className="space-y-2 text-[13px]">
                            <Row label={t('قيمة الأصناف')} value={m(shown.subtotal)} />
                            {/*
                                و«الخصم» لا «خصم عام»: هو مجموعُ خصومات البنود،
                                ولا خصمَ على مستوى الفاتورة في النظام. واسمٌ
                                يَعِد بحقلٍ لا وجود له يجعل من يبحث عنه يظنّ
                                الشاشةَ ناقصة.
                            */}
                            <Row label={t('الخصم')} value={m(shown.discount - shown.loyalty_discount)} />
                            {shown.loyalty_discount > 0 && (
                                <Row
                                    label={`${t('خصم نقاط الولاء')} (${shown.loyalty_points} ${t('نقطة')})`}
                                    value={m(shown.loyalty_discount)}
                                />
                            )}
                            <Row label={t('الضريبة')} value={m(shown.tax)} />
                        </dl>

                        <div className="mt-3 flex items-center justify-between rounded-[10px] bg-[#f5f3ff] px-3 py-2.5">
                            <span className="text-[14px] font-bold text-[#111]">{t('الإجمالي')}</span>
                            <span className="text-[16px] font-bold tabular-nums text-[#6d28d9]">{m(shown.total)}</span>
                        </div>
                    </Card>

                    {/* ───────── معلومات الدفع ───────── */}
                    <Card className="p-5">
                        <h2 className="mb-4 text-[15px] font-bold text-[#111]">{t('معلومات الدفع')}</h2>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label required>{t('طريقة الدفع')}</Label>
                                {/*
                                    والقائمةُ من الخادم لا مكتوبةً هنا.

                                    كانت أربعًا مكتوبةً بيدها تنقصها «شيك» — وهي
                                    وسيلةٌ يقبلها التحصيلُ منذ كُتب. فمن قبض شيكًا
                                    مع فاتورته لم يجد وسيلتَه: يكتبها «تحويل»
                                    فيكذب الدفتر، أو يحفظها آجلةً ثمّ يفتح الورقة
                                    ويسجّل من شاشةٍ ثانية.
                                */}
                                <div className="space-y-2.5 pt-1">
                                    {/* والقبضُ الآن تحصيلٌ — لمن يسجّله وحده؛ وغيرُه يُصدر «آجل» كما يقبله الخادم */}
                                    {methods.filter((value) => may.pay || value === CREDIT).map((value) => (
                                        <label key={value} className="flex items-center gap-2 text-[13px]">
                                            <input
                                                type="radio"
                                                name="payment_method"
                                                className="size-4 accent-[#6d28d9]"
                                                checked={form.data.payment_method === value}
                                                onChange={() => form.setData('payment_method', value)}
                                            />
                                            {t(METHOD_LABEL[value] ?? value)}
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/*
                                ───────── ما يُقبض الآن ─────────

                                والمبلغُ والتاريخُ لا يُعرضان مع «آجل»: لا قبضَ
                                فيها، وحقلُ «المبلغ المدفوع» فوق ورقةٍ آجلة يُقرأ
                                دعوةً لكتابة رقمٍ لا يُسجَّل.
                            */}
                            {! credit && (
                                <div className="space-y-3">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="paid-amount">
                                            {t('المبلغ المدفوع')} ({context!.currency.symbol})
                                        </Label>
                                        <Input
                                            id="paid-amount"
                                            inputMode="decimal"
                                            value={form.data.paid_amount}
                                            onChange={(e) => form.setData('paid_amount', e.target.value)}
                                            placeholder={shown.total.toFixed(3)}
                                        />
                                        {form.errors.paid_amount ? (
                                            <Err msg={form.errors.paid_amount} />
                                        ) : (
                                            /*
                                                والفراغُ يعني الكلّ — يُقال ولا
                                                يُترك ليُخمَّن. ومن قبض بعضَ
                                                المبلغ يكتب ما قبض، فتبقى الورقةُ
                                                مدفوعةً جزئيًّا وباقيها ذمّة.
                                            */
                                            <p className="text-[12px] text-[#9ca3af]">
                                                {t('اتركه فارغًا لتسجيل المبلغ كاملًا. وما دونه يترك الباقي ذمّةً على العميل.')}
                                            </p>
                                        )}
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="payment-date">{t('تاريخ الدفع')}</Label>
                                        <Input
                                            id="payment-date"
                                            type="date"
                                            value={form.data.payment_date}
                                            onChange={(e) => form.setData('payment_date', e.target.value)}
                                        />
                                        {form.errors.payment_date && <Err msg={form.errors.payment_date} />}
                                    </div>

                                    {/*
                                        ورقمُ المرجع للتحويل والشيك والبطاقة —
                                        وهو ما يُطابَق به كشفُ الحساب. ولا يُسأل
                                        عن نقدٍ: لا مرجعَ لورقةٍ نقديّة.
                                    */}
                                    {needsAccount && (
                                        <div className="space-y-1.5">
                                            <Label htmlFor="payment-reference">{t('رقم المرجع')}</Label>
                                            <Input
                                                id="payment-reference"
                                                value={form.data.payment_reference}
                                                onChange={(e) => form.setData('payment_reference', e.target.value)}
                                                placeholder={t('رقم العملية أو التحويل')}
                                            />
                                            {form.errors.payment_reference && (
                                                <Err msg={form.errors.payment_reference} />
                                            )}
                                        </div>
                                    )}

                                    {/*
                                        وإثباتُ الدفع مرفقٌ كسائر مرفقات الورقة —
                                        على القرص الخاصّ يُقرأ ببابٍ يسأل، لا
                                        مسارٌ ثانٍ للملفّات يُكتب له حارسٌ ثانٍ.
                                    */}
                                    <div className="space-y-1.5">
                                        <Label htmlFor="payment-proof">{t('إثبات الدفع')}</Label>
                                        <label
                                            htmlFor="payment-proof"
                                            className="flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-dashed border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] px-3 text-[13px] text-[#6d28d9]"
                                        >
                                            <Paperclip className="size-4" />
                                            {t('اختيار ملف')}
                                        </label>
                                        <input
                                            id="payment-proof"
                                            type="file"
                                            className="hidden"
                                            accept=".jpg,.jpeg,.png,.pdf,.webp,.heic"
                                            onChange={(e) => addFiles(e.target.files)}
                                        />
                                        <p className="text-[12px] text-[#9ca3af]">
                                            {t('يُحفظ ضمن مرفقات الفاتورة.')}
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/*
                            ───────── وأيُّ حسابٍ استقبل المال ─────────

                            «بنك» في الدفتر تكفي القيدَ ولا تكفي المطابقة: كشفُ
                            الحساب يصل من بنكٍ بعينه، وسطرٌ لا يعرف حسابَه لا
                            يجد ما يُطابقه. والقائمةُ من «المالية» لا مكتوبةً
                            هنا — ومتجرٌ بلا حسابٍ مسجَّل يُقال له أين يُسجِّله.
                        */}
                        {needsAccount && (
                            <div className="mt-4 space-y-1.5">
                                <Label htmlFor="bank-account">{t('الحساب البنكي المستلِم')}</Label>

                                {bank_accounts.length > 0 ? (
                                    <Select
                                        id="bank-account"
                                        value={form.data.bank_account_id}
                                        onChange={(e) => form.setData('bank_account_id', e.target.value)}
                                        options={bank_accounts.map((a) => ({
                                            label: a.is_primary ? `${a.name} — ${t('رئيسي')}` : a.name,
                                            value: String(a.id),
                                        }))}
                                    />
                                ) : (
                                    <p className="rounded-[10px] border border-dashed border-[#fde68a] bg-[#fffbeb] p-3 text-[12px] leading-relaxed text-[#92400e]">
                                        {t('لا حساب بنكي مسجَّل. سجّله في «المالية ← الحسابات البنكية» ليُطابَق التحصيل بكشف الحساب.')}
                                    </p>
                                )}

                                {form.errors.bank_account_id && <Err msg={form.errors.bank_account_id} />}
                            </div>
                        )}

                        {/*
                            وما يقع بعد الإصدار يُقال قبله: من اختار «آجل» يصنع
                            ذمّةً، ومن اختار غيره يُسجَّل له إيصالُ تحصيلٍ
                            بالمبلغ كلِّه — ولا تُوسَم فاتورةٌ «مدفوعة» بلا إيصال.
                        */}
                        <p className="mt-4 rounded-[10px] bg-[#f5f3ff] p-3 text-[12px] leading-relaxed text-[#5b21b6]">
                            {credit
                                ? t('تُنشأ ذمّة على العميل بالمبلغ المستحق بعد إصدار الفاتورة.')
                                : t('يُسجَّل إيصال تحصيل بالمبلغ المدخل عند إصدار الفاتورة — ولا يُسجَّل على مسودّة.')}
                        </p>

                        {form.errors.payment_method && <Err msg={form.errors.payment_method} />}
                    </Card>

                    {/*
                        ───────── الملاحظتان ─────────

                        وملاحظتان لا واحدة.

                        كان الحقل واحدًا وهو يُطبع على الفاتورة. فمن أراد أن
                        يكتب لنفسه «العميل يماطل، لا تُسلَّم قبل الدفع» كتبها
                        حيث يقرؤها العميلُ في الورقة التي تصله.
                    */}
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        <Card className="p-5">
                            <h2 className="mb-1 text-[15px] font-bold text-[#111]">{t('ملاحظة للعميل')}</h2>
                            <p className="mb-3 text-[12px] text-[#9ca3af]">{t('تظهر في الفاتورة المطبوعة.')}</p>
                            <Textarea
                                value={form.data.notes}
                                maxLength={500}
                                onChange={(e) => form.setData('notes', e.target.value)}
                                placeholder={t('ستظهر هذه الملاحظة في الفاتورة…')}
                                className="min-h-24"
                            />
                            <p className="mt-1 text-[12px] text-[#9ca3af]" dir="ltr">
                                {form.data.notes.length}/500
                            </p>
                        </Card>

                        <Card className="p-5">
                            <div className="mb-3 flex items-start justify-between gap-3">
                                <div>
                                    <h2 className="text-[15px] font-bold text-[#111]">{t('ملاحظات إضافية')}</h2>
                                    <p className="mt-1 text-[12px] text-[#9ca3af]">
                                        {t('لا تظهر للعميل ولا تُطبع.')}
                                    </p>
                                </div>

                                {/*
                                    والمُبدِّلُ يمحو ما يُخفيه.

                                    حقلٌ مخفيٌّ يبقى في النموذج يُرسَل مع الطلب —
                                    فمن كتب ملاحظةً ثمّ أطفأ المفتاح ظنَّ أنّه
                                    محاها وهي محفوظةٌ في الورقة.
                                */}
                                <label className="flex shrink-0 cursor-pointer items-center gap-2 text-[12px] text-[#4b4b4b]">
                                    <input
                                        type="checkbox"
                                        className="size-4 accent-[#6d28d9]"
                                        checked={internal}
                                        onChange={(e) => {
                                            setInternal(e.target.checked);
                                            if (! e.target.checked) {
                                                form.setData('internal_notes', '');
                                            }
                                        }}
                                    />
                                    {t('إضافة ملاحظات داخلية')}
                                </label>
                            </div>

                            {internal ? (
                                <>
                                    <Textarea
                                        value={form.data.internal_notes}
                                        maxLength={500}
                                        onChange={(e) => form.setData('internal_notes', e.target.value)}
                                        placeholder={t('لفريقك وحده…')}
                                        className="min-h-24"
                                    />
                                    <p className="mt-1 text-[12px] text-[#9ca3af]" dir="ltr">
                                        {form.data.internal_notes.length}/500
                                    </p>
                                </>
                            ) : (
                                <p className="rounded-[10px] border border-dashed border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] p-4 text-[12px] leading-relaxed text-[#9ca3af]">
                                    {t('شغّل المفتاح لكتابة ملاحظةٍ لفريقك وحده — لا تصل العميل ولا تُطبع على فاتورته.')}
                                </p>
                            )}
                        </Card>
                    </div>

                    {/*
                        ───────── التجهيز والتسليم ─────────

                        لمن فتح له مديرُ المنصّة التجهيزَ بعد السداد وحده. ولا
                        يمسّ بندًا ولا مبلغًا: يُقرأ في لوحة التجهيز بعد السداد.
                    */}
                    {preparation && (
                        <CustomerInvoicePreparationFields
                            value={form.data.preparation}
                            onChange={(patch) => form.setData('preparation', { ...form.data.preparation, ...patch })}
                            options={preparation}
                            errors={form.errors as Record<string, string | undefined>}
                        />
                    )}

                    {/*
                        ───────── المرفقات ─────────

                        ومرفقاتُ الورقة: أمرُ شراء الجهة وعقدُها وطلبُها الموقَّع.

                        وهي على قرصٍ خاصّ تُقرأ ببابٍ يسأل — لا على القرص العامّ:
                        أمرُ شراء وزارةٍ ليس مستندًا يُفتح برابطٍ يُخمَّن.
                    */}
                    <Card className="p-5">
                        <h2 className="mb-1 text-[15px] font-bold text-[#111]">{t('مرفقات الفاتورة')}</h2>
                        <p className="mb-3 text-[12px] text-[#9ca3af]">
                            {t('عرض سعر، عقد، أو أي مستندات داعمة.')}
                        </p>

                        <label className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[12px] border border-dashed border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] px-4 py-6 text-center transition-colors hover:bg-[#f4f4f5]">
                            <Paperclip className="size-5 text-[#6d28d9]" />
                            <span className="text-[13px] font-medium text-[#6d28d9]">{t('اختيار ملفات')}</span>
                            <span className="text-[11px] text-[#9ca3af]">JPG · PNG · PDF · WEBP · HEIC</span>
                            <span className="text-[11px] text-[#9ca3af]">
                                {t('حتى ٦ ملفات، ١٠ ميجابايت لكلٍّ')}
                            </span>
                            <input
                                type="file"
                                multiple
                                className="hidden"
                                accept=".jpg,.jpeg,.png,.pdf,.webp,.heic"
                                onChange={(e) => addFiles(e.target.files)}
                            />
                        </label>

                        {files.length > 0 && (
                            <ul className="mt-3 space-y-1.5 text-[13px]">
                                {files.map((f, i) => (
                                    <li key={`${f.name}-${i}`} className="flex items-center gap-2">
                                        <span className="min-w-0 flex-1 truncate">{f.name}</span>
                                        <button
                                            type="button"
                                            aria-label={t('إزالة المرفق')}
                                            className="text-[#b91c1c]"
                                            onClick={() => form.setData('attachments', files.filter((_, k) => k !== i))}
                                        >
                                            <Trash2 className="size-4" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}

                        {form.errors.attachments && <Err msg={form.errors.attachments} />}
                    </Card>
                </div>

                {/*
                    ───────── الورقة كما ستخرج ─────────

                    ═══ ولماذا لا تُرسم هنا ═══

                    القاعدةُ مكتوبةٌ في `DocumentRenderer`: المعاينةُ تُرسم
                    بالقالب الذي يُطبع لا بنسخةٍ ثانية منه في الشاشة. وصندوقٌ
                    يشبه الفاتورةَ مبنيٌّ من JSX يفترق عنها عند أوّل تعديل —
                    يُرفع سطرٌ من الورقة ويبقى في الصورة، فيعتمد التاجر شكلًا
                    لا يخرج من الطابعة ويرسل إلى عميله ورقةً غيرَ التي رآها.

                    فما في الإطار هنا هو `pdf.customer-invoice` نفسُه، مرسومًا
                    في الخادم بمسودّةٍ **غيرِ محفوظة**: لا صفَّ يُكتب، ولا رقمَ
                    يُقطع من التسلسل، ولا قيدَ يقع.
                */}
                <div className="min-w-0 space-y-2 xl:sticky xl:top-4 xl:self-start">
                    <div className="flex flex-wrap items-center gap-2 px-1">
                        <h2 className="me-auto text-[15px] font-bold text-[#111]">
                            {t('معاينة الفاتورة')}
                            {drawing && (
                                <RefreshCw className="ms-2 inline size-3.5 animate-spin text-[#d1d5db]" />
                            )}
                        </h2>

                        {/*
                            ───────── لغةُ الورقة ─────────

                            ولغةُ الورقة ليست لغةَ اللوحة.

                            موظّفٌ يقرأ اللوحةَ إنجليزيّةً يُصدر لوزارةٍ ورقتُها
                            عربيّة، وصاحبُ محلٍّ عربيِّ اللوحة يفوتر شركةً
                            أجنبيّة. وربطُ الاثنين يجعل من يريد ورقةً بلغةٍ
                            يقلب لوحته كلَّها ثمّ يعود.

                            والرسمُ في الخادم بهذه اللغة — لا ترجمةَ في الشاشة
                            لنصٍّ خرج من القالب: نسختان للنصّ تفترقان يومًا.
                        */}
                        <div
                            role="group"
                            aria-label={t('لغة الفاتورة')}
                            className="flex overflow-hidden rounded-[10px] border border-[var(--ui-border,#e8e8e8)]"
                        >
                            {(['ar', 'en'] as const).map((code) => (
                                <button
                                    key={code}
                                    type="button"
                                    aria-pressed={lang === code}
                                    onClick={() => setLang(code)}
                                    className={cn(
                                        'px-2.5 py-1 text-[12px] font-medium transition-colors',
                                        lang === code
                                            ? 'bg-[#111] text-white'
                                            : 'bg-white text-[#4b4b4b] hover:bg-[#fafafa]',
                                    )}
                                >
                                    {code === 'ar' ? t('العربية') : t('English')}
                                </button>
                            ))}
                        </div>

                        {/*
                            و«تخصيص التصميم» لمن يملك الإعدادات وحده — وما
                            يُبدَّل منه يُطبع على كلّ ورقةٍ قادمة لا على هذه.
                            ومن لا يملكه لا يراه: بابٌ معروضٌ يردّ بـ٤٠٣ يُقرأ
                            عطبًا لا منعًا.
                        */}
                        {may.brand && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setBrandingOpen(true)}
                            >
                                <Settings2 />
                                {t('تخصيص التصميم')}
                            </Button>
                        )}
                    </div>

                    <div className="overflow-hidden rounded-[16px] border border-[var(--ui-border,#e8e8e8)] bg-white">
                        {/*
                            sandbox بلا allow-scripts: الورقة نصٌّ يُطبع لا
                            صفحةٌ تعمل، وتنفيذُ شيءٍ منها في اللوحة لا داعيَ له.
                        */}
                        {/*
                            svh لا dvh — والفرقُ يُقاس بالتمرير.

                            `dvh` هي «الشاشةُ الآن»: على الهاتف واللوح يتقلّص
                            شريطُ المتصفّح مع أوّل تمريرة ويعود مع الرجوع،
                            فتتغيّر القيمةُ إطارًا بعد إطار. وارتفاعُ الإطار
                            معلّقٌ عليها يعني أنّ **الورقةَ تُعيد ترتيب نفسها
                            على كلّ تمريرة** — جدولٌ وصفوفٌ وحواشٍ تُحسب من
                            جديدٍ ستّين مرّةً في الثانية، فيثقُل التمرير.

                            و`svh` هي أصغرُ الشاشتين: قيمةٌ ثابتة لا يمسّها
                            التمرير، فالإطارُ يُرسم مرّةً ويبقى. والمقاسُ الذي
                            يتغيّر تحت الإصبع أسوأ من مقاسٍ أضيقَ بقليل.

                            وارتفاعُ اللوحة نفسِها يبقى `dvh` — تغيُّرُ حدٍّ
                            أدنى لا يُعيد ترتيب شيء.
                        */}
                        <PaperFrame
                            html={html}
                            title={t('معاينة الفاتورة')}
                            viewport="min(72svh, 1000px)"
                            className="border-0 rounded-none"
                        />
                    </div>

                    {/*
                        وما لا يُطبع يُقال إنّه لا يُطبع.

                        الملاحظاتُ الداخليّة والمرفقاتُ ليست في الورقة، ومن
                        يكتبها ولا يجدها في المعاينة يظنّ المعاينةَ معطوبة.
                    */}
                    <p className="px-1 text-[12px] leading-relaxed text-[#9ca3af]">
                        {t('الملاحظات الداخلية والمرفقات لا تظهر في الورقة المطبوعة.')}
                    </p>
                </div>
            </div>
            <ProductDialog
                open={picking}
                onOpenChange={setPicking}
                products={products}
                truncated={catalog_truncated}
                picked={lines.map((l) => Number(l.product_id)).filter((n) => n > 0)}
                onPick={(p) =>
                    setLines((prev) =>
                        append(prev, {
                            ...blank(tax_rate),
                            product_id: String(p.id),
                            description: p.name,
                            unit_price: String(p.price),
                        }),
                    )
                }
            />

            <AddonDialog
                open={pickingAddon}
                onOpenChange={setPickingAddon}
                addons={addons}
                truncated={addons_truncated}
                picked={lines.map((l) => Number(l.addon_id)).filter((n) => n > 0)}
                onPick={(a) =>
                    setLines((prev) =>
                        append(prev, {
                            ...blank(tax_rate),
                            addon_id: String(a.id),
                            description: a.name,
                            unit_price: String(a.price),
                        }),
                    )
                }
            />

            <NewCustomerDialog open={adding} onOpenChange={setAdding} />

            <BrandingDialog open={branding_open} onOpenChange={setBrandingOpen} branding={branding} />
        </AdminLayout>
    );
}

/**
 * «تخصيص التصميم» — ما يُطبع على كلّ ورقةٍ قادمة.
 *
 * ═══ ولا محرّرَ سحبٍ وإفلات ═══
 *
 * أربعةٌ يُبدَّلن ولا خامس: الشعارُ والاسمُ واللغةُ وسطرُ الذيل. ومحرّرُ
 * تصميمٍ حرّ يعني ورقةً يخرج نصفُها خارج A4 ولا يكتشفه صاحبُه إلّا على ورق.
 *
 * ═══ والاسمُ المعروض لا الاسمُ المسجَّل ═══
 *
 * «أبعاد للورود ش.م.م» في السجلّ التجاريّ و«أبعاد للورود» على الفاتورة —
 * وتبديلُ الأوّل ليُجمَّل الطبع يغيّره في العقود والاشتراك معًا. فحقلان
 * منفصلان، والفراغُ في هذا يعني «استعمل المسجَّل» لا اسمًا خاويًا.
 */
function BrandingDialog({
    open,
    onOpenChange,
    branding,
}: {
    open: boolean;
    onOpenChange: (v: boolean) => void;
    branding: Branding;
}) {
    const t = useTranslate();

    const form = useForm({
        display_name: branding.display_name,
        language: branding.language,
        // وهذه من سجلّ القوالب: تُكتب هنا وتُقرأ في «الإعدادات ‹ قوالب الأوراق»
        header: branding.header,
        footer: branding.footer,
        font: branding.font,
        logo: null as File | null,
        remove_logo: false as boolean,
    });

    /*
     * والمعاينةُ في النافذة للشعار الجديد قبل حفظه.
     *
     * من رفع ملفًّا خطأً — لقطةَ شاشةٍ بدل الشعار — لا يجب أن يكتشفه على
     * أوّل فاتورةٍ يرسلها. و`URL.revokeObjectURL` عند التبديل: كلُّ اختيارٍ
     * يحجز ذاكرةً لا يحرّرها المتصفّح وحده.
     */
    const [localLogo, setLocalLogo] = useState<string | null>(null);

    useEffect(() => () => {
        if (localLogo) URL.revokeObjectURL(localLogo);
    }, [localLogo]);

    const pickLogo = (file: File | null) => {
        if (localLogo) URL.revokeObjectURL(localLogo);
        setLocalLogo(file ? URL.createObjectURL(file) : null);
        form.setData((d) => ({ ...d, logo: file, remove_logo: false }));
    };

    const dropLogo = () => {
        if (localLogo) URL.revokeObjectURL(localLogo);
        setLocalLogo(null);
        form.setData((d) => ({ ...d, logo: null, remove_logo: true }));
    };

    /* والشعارُ المعروض: الجديدُ إن اختير، ثمّ المحفوظُ ما لم يُطلب رفعُه */
    const shown = localLogo ?? (form.data.remove_logo ? null : branding.logo);

    const save = () =>
        form.post(route('admin.customerInvoices.branding'), {
            preserveScroll: true,
            /*
             * ولا `preserveState`: الحفظُ يغيّر ما تُرسم به الورقة، والصفحةُ
             * تُعاد بالهويّة الجديدة فتُعاد المعاينةُ معها. وإبقاءُ الحالة
             * يترك في العين ورقةً بالاسم القديم بعد تنبيهٍ يقول «حُفظ».
             */
            forceFormData: true,
            onSuccess: () => onOpenChange(false),
        });

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t('تخصيص التصميم')}</DialogTitle>
                    <DialogDescription>
                        {t('يُطبَّق على كل فاتورة قادمة — ولا يغيّر فاتورةً صدرت.')}
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 px-5 pb-5">
                    <Field label="شعار الفاتورة" error={form.errors.logo}>
                        <div className="flex items-center gap-3">
                            <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-dashed border-[var(--ui-border,#e8e8e8)] bg-[#fafafa]">
                                {shown ? (
                                    <img src={shown} alt="" className="max-h-full max-w-full object-contain" />
                                ) : (
                                    <span className="text-[11px] text-[#9ca3af]">{t('لا شعار')}</span>
                                )}
                            </div>

                            <div className="min-w-0 space-y-1.5">
                                <label
                                    htmlFor="brand-logo"
                                    className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--border-strong,#dcdcdc)] bg-white px-3 text-[13px] font-medium text-[#111] hover:bg-[#fafafa]"
                                >
                                    <Paperclip className="size-4" />
                                    {shown ? t('تغيير الشعار') : t('رفع شعار')}
                                </label>
                                <input
                                    id="brand-logo"
                                    type="file"
                                    className="hidden"
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={(e) => pickLogo(e.target.files?.[0] ?? null)}
                                />
                                <p className="text-[11px] text-[#9ca3af]">PNG · JPG · WEBP — {t('حتى ٢ ميغابايت')}</p>

                                {shown && (
                                    <button
                                        type="button"
                                        className="text-[12px] font-medium text-[#b91c1c] hover:underline"
                                        onClick={dropLogo}
                                    >
                                        {t('إزالة الشعار')}
                                    </button>
                                )}
                            </div>
                        </div>
                    </Field>

                    <Field
                        label="اسم المتجر في الفاتورة"
                        hint={`${'اتركه فارغًا لاستعمال الاسم المسجَّل'}: ${branding.legal_name}`}
                        error={form.errors.display_name}
                    >
                        <Input
                            value={form.data.display_name}
                            maxLength={120}
                            onChange={(e) => form.setData('display_name', e.target.value)}
                            placeholder={branding.legal_name}
                        />
                    </Field>

                    <Field label="لغة الفاتورة" error={form.errors.language}>
                        <Select
                            value={form.data.language}
                            onChange={(e) => form.setData('language', e.target.value)}
                            options={[
                                { label: 'العربية', value: 'ar' },
                                { label: 'English', value: 'en' },
                            ]}
                        />
                    </Field>

                    <Field
                        label="سطر تحت اسم المتجر"
                        hint="تخصّصك أو شعارُك — يُطبع في الترويسة"
                        error={form.errors.header}
                    >
                        <Input
                            value={form.data.header}
                            maxLength={120}
                            onChange={(e) => form.setData('header', e.target.value)}
                        />
                    </Field>

                    <Field
                        label="سطر أسفل الفاتورة"
                        hint="شعارٌ أو عبارةُ شكر — يُطبع في ذيل الورقة"
                        error={form.errors.footer}
                    >
                        <Input
                            value={form.data.footer}
                            maxLength={500}
                            onChange={(e) => form.setData('footer', e.target.value)}
                            placeholder={t('نصنع الجمال لكل مناسبة')}
                        />
                    </Field>

                    <Field label="حجم الخط" error={form.errors.font}>
                        <Select
                            value={form.data.font}
                            onChange={(e) => form.setData('font', e.target.value)}
                            options={[
                                { label: 'صغير', value: 'صغير' },
                                { label: 'عادي', value: 'عادي' },
                                { label: 'كبير', value: 'كبير' },
                            ]}
                        />
                    </Field>

                    {/*
                        ───────── والبابُ الآخر يُقال أين هو ─────────

                        سطرُ الترويسة والتذييلُ وحجمُ الخطّ هنا **هي نفسُها**
                        التي في «قوالب الأوراق ‹ فاتورة العميل» — لا نسخةٌ
                        ثانية. وما لم يُعرض هنا (إظهارُ الشعار والرقم الضريبيّ
                        والملاحظة) في المحرّر وحده، فيُقال أين يُوجد بدل أن
                        يبحث عنه صاحبُه.

                        ولا عنوانَ مبنًى على ورقة العميل — يُقال ولا يُترك
                        ليُبحث عنه في قائمةٍ لا وجودَ له فيها.
                    */}
                    <p className="rounded-[10px] border border-dashed border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] p-3 text-[12px] leading-relaxed text-[#6b7280]">
                        {t('عنوان المبنى لا يُطبع على فواتير العملاء. والهاتف والبريد والرقم الضريبي تُقرأ من بيانات النشاط.')}
                        <br />
                        {t('بقية خيارات الورقة — إظهار الشعار والرقم الضريبي والملاحظة — في')}{' '}
                        <a
                            href={route('admin.settings.templates.edit', 'customer_invoice')}
                            className="font-medium text-[#6d28d9] hover:underline"
                        >
                            {t('الإعدادات ‹ قوالب الأوراق ‹ فاتورة العميل')}
                        </a>
                    </p>
                </div>

                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                        {t('إلغاء')}
                    </Button>
                    <Button type="button" loading={form.processing} onClick={save}>
                        {t('حفظ')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

/* ───────────────────────── قطعٌ صغيرة ───────────────────────── */

function blank(rate: number): Line {
    return {
        product_id: '',
        addon_id: '',
        description: '',
        quantity: '1',
        unit_price: '0',
        discount: '0',
        tax_rate: String(rate),
        variant_id: '',
        note: '',
        options: [],
        addons: [],
    };
}


/**
 * بندٌ من الكتالوج يُلحق بالبنود — ويحلّ محلّ السطر الفارغ الأوّل.
 *
 * الشاشةُ تُفتح على سطرٍ فارغ، ومن بدأ بالكتالوج لا يريد أن يجده فوق ما
 * اختار فيحذفه بيده.
 */
function append(prev: Line[], line: Line): Line[] {
    const empty =
        prev.length === 1 && prev[0].description === '' && prev[0].product_id === '' && prev[0].addon_id === '';

    return empty ? [line] : [...prev, line];
}

/** خياراتُ الضريبة: الإعفاء ونسبةُ المتجر — ولا ثالثَ يُخترع في الشاشة */
function taxOptions(rate: number) {
    const values = Array.from(new Set([0, rate])).sort((a, b) => a - b);

    return values.map((v) => ({ label: `${v}%`, value: String(v) }));
}

/** يومٌ بعد يوم — بلا مكتبةِ تواريخ لحسابٍ من ثلاثة أسطر */
function addDays(from: string, days: number): string {
    const d = new Date(from);

    if (Number.isNaN(d.getTime())) {
        return from;
    }

    d.setDate(d.getDate() + days);

    return d.toISOString().slice(0, 10);
}

interface LoyaltyOffer {
    eligible: boolean;
    reason: LoyaltyReason | null;
    balance: number;
    points: number;
    discount: number;
    /** كم بالمئة من الفاتورة المؤهّلة — في طريقة النسبة وحدها (`Loyalty::percentOf`) */
    percent?: number | null;
}

interface ServerTotals {
    subtotal: number;
    discount: number;
    tax: number;
    total: number;
    loyalty_points: number;
    loyalty_discount: number;
}

/**
 * تنبيهُ النقاط تحت العميل — يُسأل ولا يُطبَّق.
 *
 * عميلٌ مؤهَّل يُقال رصيدُه وما يستطيع خصمَه من هذه الفاتورة، ومعه زرّان:
 * «استخدام النقاط» و«بدون خصم». ولا خصمَ قبل الضغط. وعميلٌ برصيدٍ لا يُستبدل
 * يُقال السببُ — فلا يبحث التاجرُ عن زرٍّ لا يظهر.
 */
export function LoyaltyPrompt({
    offer,
    choice,
    onChoose,
    error,
    notice,
    recalculated,
}: {
    offer: LoyaltyOffer | null;
    choice: 'ask' | 'use' | 'skip';
    onChoose: (c: 'ask' | 'use' | 'skip') => void;
    error?: string;
    /** عرضٌ لم يعد مؤهَّلًا بعد «استخدام النقاط» فأُلغي الاختيار — يُقال لماذا عاد السؤال */
    notice?: string;
    /** عرضٌ أُعيد حسابُه وبقي الاختيار — يُقال ذلك تحت الخصم الجديد */
    recalculated?: string;
}) {
    const t = useTranslate();
    const { context } = usePage<PageProps>().props;
    const m = (v: number) => money(v, context!.currency);

    /*
     * وردُّ الخادم يُقرأ ولو لم يبقَ ما يُعرض: رصيدٌ صُرف كلُّه في الصندوق
     * بين العرض والحفظ لا يُخفي السببَ الذي رُدّت به الورقة.
     */
    const said = error || notice;
    if (!offer || offer.balance <= 0) {
        return said ? (
            <p data-testid="invoice-loyalty-changed" role="alert" className="text-[12px] text-[#b91c1c] sm:col-span-2">
                {said}
            </p>
        ) : null;
    }

    if (!offer.eligible) {
        const why = loyaltyReasonText(offer.reason, t);

        return why || said ? (
            <div className="sm:col-span-2">
                {why && (
                    <p data-testid="invoice-loyalty-reason" className="text-[12px] text-[#6b7280]">
                        {t('نقاط العميل:')} {offer.balance} — {why}
                    </p>
                )}
                {said && (
                    <p data-testid="invoice-loyalty-changed" role="alert" className="mt-1 text-[12px] text-[#b91c1c]">
                        {said}
                    </p>
                )}
            </div>
        ) : null;
    }

    return (
        <div
            data-testid="invoice-loyalty"
            role="alert"
            className="rounded-[10px] border border-[#fbcfe8] bg-[#fdf2f8] p-3 sm:col-span-2"
        >
            <p className="text-[13px] font-semibold text-[#be185d]">
                {t('نقاط العميل:')} {offer.balance} — {t('يستطيع خصم')} {m(offer.discount)}
                {offer.percent != null && ` (${offer.percent}%)`} {t('مقابل')} {offer.points} {t('نقطة من هذه الفاتورة')}
            </p>

            {choice === 'ask' ? (
                <div className="mt-2 flex flex-wrap gap-2">
                    <Button type="button" size="sm" onClick={() => onChoose('use')}>
                        {t('استخدام النقاط')}
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => onChoose('skip')}>
                        {t('بدون خصم')}
                    </Button>
                </div>
            ) : (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-[#be185d]">
                    <span data-testid="invoice-loyalty-choice">
                        {choice === 'use' ? t('يُخصم من رصيده عند إصدار الفاتورة') : t('بدون خصم')}
                    </span>
                    <button type="button" className="font-medium underline" onClick={() => onChoose(choice === 'use' ? 'skip' : 'use')}>
                        {choice === 'use' ? t('إلغاء') : t('استخدام النقاط')}
                    </button>
                </div>
            )}

            {choice === 'use' && recalculated && !error && (
                <p data-testid="invoice-loyalty-recalculated" className="mt-1 text-[12px] text-[#9d174d]">
                    {recalculated}
                </p>
            )}

            {error ? <Err msg={error} /> : notice ? <Err msg={notice} /> : null}
        </div>
    );
}

function Err({ msg }: { msg: string }) {
    return <p className="mt-1 text-[12px] text-[#b91c1c]">{msg}</p>;
}

function Row({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-center justify-between">
            <dt className="text-[#6b7280]">{label}</dt>
            <dd className="tabular-nums text-[#111]">{value}</dd>
        </div>
    );
}

/**
 * اختيارُ العميل — بحثٌ لا قائمةٌ تُمرَّر بالعين.
 *
 * متجرٌ فيه مئتان وخمسون عميلًا لا يُختار منه بقائمةٍ منسدلة: من يعرف الاسم
 * يكتب حرفين ويجده، ومن لا يعرفه يفتح القائمة كما هي.
 */
function CustomerPicker({
    customers,
    value,
    onChange,
}: {
    customers: CustomerRow[];
    value: string;
    onChange: (id: string) => void;
}) {
    const t = useTranslate();
    const [q, setQ] = useState('');
    const [open, setOpen] = useState(false);

    if (value) {
        return null;
    }

    // بالاسم أو بالرقم — ولا يُنشأ عميلٌ من البحث: «عميل جديد» زرٌّ مستقلّ
    const shown = customers.filter((c) => customerMatches(c, q)).slice(0, 50);

    return (
        <div className="relative">
            <Input
                value={q}
                onChange={(e) => {
                    setQ(e.target.value);
                    setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onBlur={() => window.setTimeout(() => setOpen(false), 150)}
                placeholder={t('ابحث باسم العميل أو رقم هاتفه، أو اختر من القائمة')}
            />

            {open && (
                <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-[10px] border border-[var(--ui-border,#e8e8e8)] bg-white shadow-[0_8px_30px_rgba(0,0,0,0.10)]">
                    {shown.map((c) => (
                        <button
                            key={c.id}
                            type="button"
                            className="block w-full px-3 py-2 text-start text-[13px] hover:bg-[#f7f7f5]"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                                onChange(String(c.id));
                                setOpen(false);
                            }}
                        >
                            {c.name}
                            {c.customer_type && c.customer_type !== 'فرد' && (
                                <span className="ms-2 text-[11px] text-[#9ca3af]">{c.customer_type}</span>
                            )}
                            {/* والرقمُ معه دائمًا — عميلان باسمٍ واحد يفرّقهما رقمُهما */}
                            {(c.phone || c.contact_phone) && (
                                <span className="block text-[11px] text-[#6b7280]" data-testid="picker-phone">
                                    <bdi dir="ltr">{c.phone || c.contact_phone}</bdi>
                                </span>
                            )}
                        </button>
                    ))}
                    {shown.length === 0 && (
                        <p className="p-3 text-[12px] text-[#9ca3af]">{t('لا عميل بهذا الاسم أو الرقم')}</p>
                    )}
                </div>
            )}
        </div>
    );
}

/** بطاقةُ العميل المختار — ما يُطبع على الورقة يُقرأ قبل إصدارها */
function CustomerCard({ customer, onClear }: { customer: CustomerRow; onClear: () => void }) {
    const t = useTranslate();

    const facts = [
        customer.tax_number && `${t('الرقم الضريبي')}: ${customer.tax_number}`,
        customer.commercial_registration && `${t('سجل تجاري')}: ${customer.commercial_registration}`,
        customer.contact_email || customer.email,
        customer.contact_phone || customer.phone,
        customer.billing_address || customer.address,
        customer.contact_person,
    ].filter(Boolean) as string[];

    return (
        <div className="mt-3 rounded-[12px] border border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] p-4">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-[15px] font-bold text-[#111]">{customer.legal_name || customer.name}</p>
                    {customer.customer_type && (
                        <span className="mt-1 inline-block rounded-full bg-[#eff6ff] px-2 py-0.5 text-[11px] text-[#1d4ed8]">
                            {customer.customer_type}
                        </span>
                    )}
                </div>
                <Button type="button" variant="outline" size="sm" onClick={onClear}>
                    {t('تغيير')}
                </Button>
            </div>

            {facts.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[#6b7280]">
                    {facts.map((f) => (
                        <li key={f}>{f}</li>
                    ))}
                </ul>
            )}
        </div>
    );
}

/**
 * منتجٌ من الكتالوج — يُبحث فيُصير بندًا.
 *
 * ═══ لماذا لا تُغلق عند أوّل اختيار ═══
 *
 * كانت تُغلق، فمن يكتب فاتورةً بخمسة بنودٍ يفتحها خمس مرّات ويكتب بحثَه من
 * أوّله في كلّ مرّة. والفاتورةُ بندٌ واحدٌ نادرًا. فتبقى مفتوحةً ويُفرَّغ
 * البحثُ ويعود المؤشّر إليه، ويقول العدّادُ كم أُضيف — و«تمّ» تُغلقها.
 *
 * ═══ ولماذا لا يُعرض الرصيد ═══
 *
 * لأنّ فاتورة العميل التزامٌ ماليٌّ لا حركةَ مخزون: لا تُنقص رصيدًا ولا
 * تُحجزه. ورقمٌ يُعرض هنا يُقرأ وعدًا بالتوفّر لا يفي به المستند.
 */
export function ProductDialog({
    open,
    onOpenChange,
    products,
    truncated,
    picked,
    onPick,
}: {
    open: boolean;
    onOpenChange: (v: boolean) => void;
    products: ProductRow[];
    /** هل بقي في الكتالوج ما لم يُرسَل؟ — يُقال ولا يُكتم */
    truncated: boolean;
    /** ما أُضيف إلى الفاتورة فعلًا — يُعلَّم فلا يُضاف مرّتين سهوًا */
    picked: number[];
    onPick: (p: ProductRow) => void;
}) {
    const { context } = usePage<PageProps>().props;
    const t = useTranslate();
    const [q, setQ] = useState('');
    const [active, setActive] = useState(0);
    const [added, setAdded] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);

    /*
     * والنافذةُ تُفتح على حالٍ جديدة لا على بقايا المرّة الماضية.
     *
     * بحثٌ قديمٌ محفوظٌ يعني قائمةً مرشَّحةً بكلمةٍ لا يذكرها من فتحها الآن،
     * فيقرؤها كتالوجًا فيه ثلاثة أصناف.
     */
    useEffect(() => {
        if (open) {
            setQ('');
            setActive(0);
            setAdded(0);
            // ‏وبعد رسم النافذة: التركيزُ قبلها يذهب إلى عنصرٍ لم يوجد بعد
            const id = setTimeout(() => inputRef.current?.focus(), 30);

            return () => clearTimeout(id);
        }
    }, [open]);

    /*
     * والمطابقةُ تُحسب مرّةً: كم طابق، وأيّها يُعرض.
     *
     * وكُتبت أوّلًا مرّتين — واحدةً للقائمة وواحدةً للعدّاد — فأطفرتُ الأولى
     * فنجت المطفرة: الثانيةُ كانت تحرسها. وشرطان يقولان الشيء نفسه يفترقان
     * يومًا، فيقول العدّادُ «من ٤٠» وتعرض القائمةُ غيرها.
     */
    /*
     * بقاعدة البحث الواحدة (`lib/search`): الاسمان والرمز والباركود، كلُّ كلمةٍ
     * في أحدها بأيّ ترتيب. وبالاسم الإنجليزيّ: من يكتب «Rose» يجد «وردة» إن
     * كُتب لها اسمُها. والأقربُ أوّلًا — الرمزُ أو الباركودُ كما كُتب تمامًا
     * في رأس القائمة، فـEnter بعد قارئ الباركود يأخذ صنفَه لا أوّلَ ما يحويه.
     */
    const matched = useMemo(
        () =>
            search(
                products,
                q,
                (p) => [p.name, p.name_en, p.sku, p.barcode],
                (p) => [p.sku, p.barcode],
                (p) => [p.name, p.name_en],
            ),
        [products, q],
    );

    const shown = useMemo(() => matched.slice(0, SHOWN), [matched]);
    const total = matched.length;

    // ‏والمؤشّر يعود إلى أوّل الصفوف كلّما تبدّلت: صفٌّ مضيءٌ خارج القائمة لا يُختار
    useEffect(() => setActive(0), [q]);

    const take = (p: ProductRow) => {
        onPick(p);
        setAdded((n) => n + 1);
        setQ('');
        inputRef.current?.focus();
    };

    /*
     * والسهمان وEnter: قارئُ الباركود يكتب ثمّ يضغط Enter، ومن يكتب بيده
     * لا يريد أن يترك اللوحة إلى الفأرة بين كلّ بندين.
     */
    const onKey = (e: React.KeyboardEvent) => {
        if (shown.length === 0) {
            return;
        }

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((i) => (i + 1) % shown.length);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((i) => (i - 1 + shown.length) % shown.length);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            take(shown[active] ?? shown[0]);
        }
    };

    // ‏والصفُّ المضيء يُجَرّ إلى داخل الإطار: مؤشّرٌ يمشي خارج ما يُرى ليس مؤشّرًا
    useEffect(() => {
        listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
    }, [active, shown]);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-xl">
                <DialogHeader>
                    <DialogTitle>{t('منتج من الكتالوج')}</DialogTitle>
                    <DialogDescription>
                        {t('ابحث بالاسم أو رمز الصنف أو الباركود — والنافذة تبقى مفتوحة لتضيف أكثر من بند.')}
                    </DialogDescription>
                </DialogHeader>

                <div className="px-5">
                    <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-[#9ca3af] start-3" />
                        <Input
                            ref={inputRef}
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            onKeyDown={onKey}
                            placeholder={t('اسم الصنف أو رمزه أو الباركود')}
                            className="ps-9"
                        />
                    </div>

                    <div ref={listRef} className="mt-2 max-h-80 overflow-y-auto">
                        {shown.map((p, i) => {
                            const already = picked.includes(p.id);

                            return (
                                <button
                                    key={p.id}
                                    type="button"
                                    data-active={i === active}
                                    onMouseEnter={() => setActive(i)}
                                    onClick={() => take(p)}
                                    className={cn(
                                        'flex w-full items-center gap-3 rounded-[8px] px-3 py-2 text-start text-[13px]',
                                        i === active ? 'bg-[#f1f1ef]' : 'hover:bg-[#f7f7f5]',
                                    )}
                                >
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-[#111]">{p.name}</span>
                                        {/*
                                            والرمزُ تحت الاسم لاتينيًّا: أرقامٌ
                                            وحروفٌ إن تُركت لاتجاه الصفحة قُرئت
                                            معكوسةً — ورمزٌ معكوسٌ لا يُطابق ورقة.
                                        */}
                                        {(p.sku || p.barcode) && (
                                            <span
                                                dir="ltr"
                                                className="block truncate font-mono text-[11px] text-[#9ca3af]"
                                            >
                                                {[p.sku, p.barcode].filter(Boolean).join(' · ')}
                                            </span>
                                        )}
                                    </span>

                                    {already && (
                                        <span className="shrink-0 rounded-full bg-[#eff6ff] px-2 py-0.5 text-[11px] text-[#1d4ed8]">
                                            {t('في الفاتورة')}
                                        </span>
                                    )}

                                    <span className="shrink-0 tabular-nums text-[#6b7280]">
                                        {money(Number(p.price), context!.currency)}
                                    </span>
                                </button>
                            );
                        })}

                        {shown.length === 0 && (
                            <p className="p-4 text-center text-[12px] text-[#9ca3af]">
                                {products.length === 0
                                    ? t('لا أصناف في الكتالوج بعد — تُضاف من صفحة المنتجات.')
                                    : t('لا صنف بهذا الاسم أو الرمز')}
                            </p>
                        )}

                        {/*
                            وقائمةٌ قُصّت تقول إنّها قُصّت.
                            من رأى عشرين صفًّا وظنّها كلَّ ما طابق يكفّ عن البحث.
                        */}
                        {total > shown.length && (
                            <p className="p-3 text-center text-[11px] text-[#9ca3af]">
                                {t('عُرض :n من :m — ضيّق البحث', { n: shown.length, m: total })}
                            </p>
                        )}
                    </div>

                    {truncated && q.trim() === '' && (
                        <p className="mt-1 text-[11px] text-[#b45309]">
                            {t('الكتالوج أكبر ممّا يُحمَّل هنا — ابحث بالاسم أو الرمز للوصول إلى الباقي.')}
                        </p>
                    )}
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        {t('تمّ')}
                    </Button>
                    {added > 0 && (
                        <span className="me-auto text-[12px] text-[#047857]">
                            {t('أُضيف :n بندًا', { n: added })}
                        </span>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

/**
 * إضافةٌ من الكتالوج — تُختار وحدَها فتصير بندًا مستقلًّا.
 *
 * ═══ كلُّ إضافات المتجر، لا ما يأذن به منتج ═══
 *
 * لا منتجَ يُختار قبلها، ولا تُرشَّح بـ«مع أيّ منتجٍ تُعرض». الفاتورةُ ورقةٌ
 * ماليّة يكتبها صاحبُ المحلّ، وقد يفوتر تغليفًا أو شوكولاتةً وحدَها.
 *
 * وأختُ `ProductDialog` في سلوكها: تبقى مفتوحةً لأكثر من بند، ويُفرَّغ
 * البحثُ بعد كلّ اختيار، والسهمان وEnter.
 */
export function AddonDialog({
    open,
    onOpenChange,
    addons,
    truncated,
    picked,
    onPick,
}: {
    open: boolean;
    onOpenChange: (v: boolean) => void;
    addons: AddonRow[];
    /** هل بقي في الكتالوج ما لم يُرسَل؟ — يُقال ولا يُكتم */
    truncated: boolean;
    /** ما أُضيف إلى الفاتورة فعلًا — يُعلَّم ولا يُمنع: الكميّةُ قد تكون بندين */
    picked: number[];
    onPick: (a: AddonRow) => void;
}) {
    const { context } = usePage<PageProps>().props;
    const t = useTranslate();
    const [q, setQ] = useState('');
    const [active, setActive] = useState(0);
    const [added, setAdded] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (open) {
            setQ('');
            setActive(0);
            setAdded(0);
            const id = setTimeout(() => inputRef.current?.focus(), 30);

            return () => clearTimeout(id);
        }
    }, [open]);

    // ‏والاسمان: «Chocolate» يجدها كما تجدها «شوكولاتة»
    const matched = useMemo(() => search(addons, q, (a) => [a.name, a.name_en], () => [], (a) => [a.name, a.name_en]), [addons, q]);

    const shown = useMemo(() => matched.slice(0, SHOWN), [matched]);
    const total = matched.length;

    useEffect(() => setActive(0), [q]);

    const take = (a: AddonRow) => {
        onPick(a);
        setAdded((n) => n + 1);
        setQ('');
        inputRef.current?.focus();
    };

    const onKey = (e: React.KeyboardEvent) => {
        if (shown.length === 0) {
            return;
        }

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((i) => (i + 1) % shown.length);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((i) => (i - 1 + shown.length) % shown.length);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            take(shown[active] ?? shown[0]);
        }
    };

    useEffect(() => {
        listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
    }, [active, shown]);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-xl">
                <DialogHeader>
                    <DialogTitle>{t('إضافة من الإضافات')}</DialogTitle>
                    <DialogDescription>
                        {t('كل إضافات المتجر النشطة — تُضاف بندًا مستقلًّا بلا منتج، والنافذة تبقى مفتوحة لتضيف أكثر من واحدة.')}
                    </DialogDescription>
                </DialogHeader>

                <div className="px-5">
                    <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-[#9ca3af] start-3" />
                        <Input
                            ref={inputRef}
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            onKeyDown={onKey}
                            placeholder={t('اسم الإضافة')}
                            className="ps-9"
                        />
                    </div>

                    <div ref={listRef} className="mt-2 max-h-80 overflow-y-auto">
                        {shown.map((a, i) => (
                            <button
                                key={a.id}
                                type="button"
                                data-active={i === active}
                                onMouseEnter={() => setActive(i)}
                                onClick={() => take(a)}
                                className={cn(
                                    'flex w-full items-center gap-3 rounded-[8px] px-3 py-2 text-start text-[13px]',
                                    i === active ? 'bg-[#f1f1ef]' : 'hover:bg-[#f7f7f5]',
                                )}
                            >
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[#111]">{a.name}</span>
                                    {a.name_en && (
                                        <span dir="ltr" className="block truncate text-[11px] text-[#9ca3af]">
                                            {a.name_en}
                                        </span>
                                    )}
                                </span>

                                {picked.includes(a.id) && (
                                    <span className="shrink-0 rounded-full bg-[#eff6ff] px-2 py-0.5 text-[11px] text-[#1d4ed8]">
                                        {t('في الفاتورة')}
                                    </span>
                                )}

                                <span className="shrink-0 tabular-nums text-[#6b7280]">
                                    {money(Number(a.price), context!.currency)}
                                </span>
                            </button>
                        ))}

                        {shown.length === 0 && (
                            <p className="p-4 text-center text-[12px] text-[#9ca3af]">
                                {addons.length === 0
                                    ? t('لا إضافات نشطة بعد — تُضاف من صفحة الإضافات.')
                                    : t('لا إضافة بهذا الاسم')}
                            </p>
                        )}

                        {total > shown.length && (
                            <p className="p-3 text-center text-[11px] text-[#9ca3af]">
                                {t('عُرض :n من :m — ضيّق البحث', { n: shown.length, m: total })}
                            </p>
                        )}
                    </div>

                    {truncated && (
                        <p className="mt-1 text-[11px] text-[#b45309]">
                            {t('الإضافات أكثر ممّا يُحمَّل هنا — عُرض أوّل 500 منها بالاسم.')}
                        </p>
                    )}
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        {t('تمّ')}
                    </Button>
                    {added > 0 && (
                        <span className="me-auto text-[12px] text-[#047857]">
                            {t('أُضيف :n بندًا', { n: added })}
                        </span>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

/**
 * عميلٌ جديد بلا مغادرة الصفحة.
 *
 * من كتب خمسةَ بنودٍ ثمّ اكتشف أنّ الجهة ليست مسجَّلة كان يفقد ما كتب.
 */
function NewCustomerDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
    const t = useTranslate();
    const form = useForm({
        name: '',
        customer_type: 'شركة',
        language: '',
        phone: '',
        email: '',
        tax_number: '',
        commercial_registration: '',
        address: '',
    });

    const save = () =>
        form.post('/admin/customer-invoices/customers', {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                form.reset();
                onOpenChange(false);
            },
        });

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t('عميل جديد')}</DialogTitle>
                    <DialogDescription>
                        {t('يُحفظ في قائمة العملاء ويُختار في هذه الفاتورة فورًا.')}
                    </DialogDescription>
                </DialogHeader>

                {/*
                    والحشوُ على الجسم لا على النافذة.

                    `DialogHeader` و`DialogFooter` يحملان `p-5` و`DialogContent`
                    لا حشوَ فيه — فجسمٌ يُكتب بلا `px-5 pb-5` تلتصق حقولُه
                    بحافّتَي النافذة. وهي القاعدةُ في كلّ نوافذ النظام.
                */}
                <div className="space-y-4 px-5 pb-5">
                    <Field label="الاسم" required error={form.errors.name}>
                        <Input value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} />
                    </Field>

                    <Field label="نوع العميل">
                        <Select
                            value={form.data.customer_type}
                            onChange={(e) => form.setData('customer_type', e.target.value)}
                            options={[
                                { label: 'شركة', value: 'شركة' },
                                { label: 'جهة حكومية', value: 'جهة حكومية' },
                                { label: 'فرد', value: 'فرد' },
                            ]}
                        />
                    </Field>

                    <Field label="لغة رسائل واتساب" required error={form.errors.language}>
                        <LanguageChoice value={form.data.language} onChange={(v) => form.setData('language', v)} />
                    </Field>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field label="الهاتف" error={form.errors.phone}>
                            <Input value={form.data.phone} onChange={(e) => form.setData('phone', e.target.value)} />
                        </Field>
                        <Field label="البريد" error={form.errors.email}>
                            <Input value={form.data.email} onChange={(e) => form.setData('email', e.target.value)} />
                        </Field>
                        <Field label="الرقم الضريبي">
                            <Input
                                value={form.data.tax_number}
                                onChange={(e) => form.setData('tax_number', e.target.value)}
                            />
                        </Field>
                        <Field label="سجل تجاري">
                            <Input
                                value={form.data.commercial_registration}
                                onChange={(e) => form.setData('commercial_registration', e.target.value)}
                            />
                        </Field>
                    </div>

                    <Field label="العنوان">
                        <Input value={form.data.address} onChange={(e) => form.setData('address', e.target.value)} />
                    </Field>
                </div>

                <DialogFooter>
                    <Button disabled={form.processing} onClick={save}>
                        {t('حفظ العميل')}
                    </Button>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        {t('إلغاء')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
