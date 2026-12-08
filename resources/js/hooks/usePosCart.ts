import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { csrfHeaders } from '@/lib/csrf';
import { money } from '@/lib/format';
import { loyaltyCap, loyaltyPercentOf, loyaltyQuote, loyaltyWorth, phpRound, type LoyaltyRules } from '@/lib/loyalty';
import { phoneRefusal } from '@/lib/customer-phone';
import { tillTax } from '@/lib/vat-lines';
import { useTranslate } from '@/lib/i18n';
import { haystack, hasWords, phoneDigits, phoneNeedle, words } from '@/lib/search';
import { freshCustomer, loadCache, syncCustomers, toPosCustomer } from '@/lib/till-customers';
import { classify, dependsOn, due, entryDelay, fresh, keysOf, MAX_AUTO_ATTEMPTS, pauseDelay, withQueueLock, type OutboxEntry } from '@/lib/outbox';
import type { SalePortal } from '@/lib/ribbon-portal';
import { add as keepSale, drop as dropSale, get as storedSale, isQueueKey, keep as keepStorage, readAll as readOutbox, replace as replaceSale, room as roomLeft, type Room } from '@/lib/outbox-store';
import type { Currency } from '@/types';

/* ------------------------------- الأنواع ------------------------------- */

export interface CartItem {
    /** مفتاح فريد للبند: 'p'+معرّف المنتج أو 'a'+معرّف الإضافة */
    key: string;
    id: number | null;
    /** معرّف الإضافة حين لا يكون البند منتجًا — الخادم يُسعّر به بدل الوثوق بالسعر المُرسَل */
    addon_id?: number | null;
    /** المقاس المختار — الخادم يقرأ سعره من القاعدة، والاسم للعرض وحده */
    variant_id?: number | null;
    variant_name?: string | null;
    /**
     * إضافاتٌ اختارها الزبون على هذا البند.
     *
     * جزءٌ من مفتاح البند: «بوكيه + شوكولاتة» و«بوكيه» بندان مختلفان في
     * السلّة، وضمُّهما كان سيُضيف شوكولاتةً لمن لم يطلبها.
     */
    addons?: CartAddon[];
    name: string;
    price: number;
    qty: number;
    note: string;
    image?: string | null;
    icon?: string | null;
    /** لقطة المخزون وقت الإضافة — تُستخدم للتحذير من التجاوز */
    stock?: number | null;
    /**
     * نسبة ضريبة هذا البند — نسبته الخاصّة إن كانت له، وإلا نسبة المتجر.
     *
     * الخادم يحتسب الضريبة سطرًا سطرًا بنسبة كل صنف. وكانت الشاشة تضرب
     * السلّة كلَّها بنسبةٍ واحدة، فصنفٌ معفًى — أو نسبةُ متجرٍ غُيّرت وأصنافُه
     * تحمل نسبةً مكتوبة — يجعل ما يقرؤه الزبون غير ما يُخصم منه.
     */
    tax?: number | null;
    /** وصفُ الطلب المخصَّص — `null` لكلّ بندٍ من الكتالوج */
    custom?: CustomCart | null;
    /**
     * الموسمُ الذي كان مختارًا في الصندوق حين أُضيف البند — يثبت مع البند.
     *
     * يُرسَل إلى الخادم ليُكتب لقطةً على بند الفاتورة، والخادمُ يتحقّق منه
     * ولا يصدّقه. و`null` من شاشة «الكل»: لا يُخمَّن موسمٌ لبيعةٍ لم تُختر له.
     */
    season_id?: number | null;
}

export interface CartAddon {
    addon_id: number;
    name: string;
    price: number;
    qty: number;
}

/** مادّةٌ تدخل في طلبٍ مخصَّص — تشير إلى صنفٍ حقيقيّ في المخزون */
export interface CustomComponent {
    product_id: number;
    /** للعرض وحده — الخادمُ يقرأ الاسمَ والتكلفةَ من صفّ الصنف */
    name: string;
    /**
     * `quantity` لا `qty`.
     *
     * الاسمُ هو اسمُ العمود في `order_item_components`، وهو الذي تطلبه
     * `CustomArrangement::rules` والذي تردّه حمولةُ الاستئناف. وكان هنا
     * `qty` — فكانت كلُّ بيعةٍ مخصَّصةٍ تُردّ بـ٤٢٢، وكلُّ سلّةٍ تُستأنف
     * بموادَّ بلا كميّات.
     */
    quantity: number;
    /**
     * أتعود هذه المادّة إلى الرفّ عند الإلغاء؟
     *
     * تُرسَل من الشاشة **اقتراحًا** لا حكمًا: الخادم يعيد قراءتها في
     * `CustomArrangement::components` ويكتبها في اللقطة. وقد كانت تُستنبط
     * من نوع المادّة — `packaging` يعود وما سواه لا — وهو افتراضُ صناعةٍ لا
     * يصلح لمن يؤجّر ولا لمن يبيع طعامًا.
     */
    restockable: boolean;
}

/** إجابةُ حقلٍ من حقول القالب — بمعرّفه لا باسمه */
export interface CustomFieldAnswer {
    field_id: number;
    /** نصٌّ أو رقمٌ أو صحّةٌ أو قائمةُ معرّفاتِ خيارات — على حسب نوع الحقل */
    value: unknown;
}

/**
 * طلبٌ رُكّب على الطاولة — ما يصفه ولا يُقرأ من كتالوج.
 *
 * `price` هو الوحيد الذي يُرسَل ويُقبَل سعرًا: لا صنفَ له يُقرأ منه، وذاك
 * معنى «مخصَّص». وكلُّ ما عداه — التكلفةُ وأسماءُ الموادّ وتسمياتُ الحقول —
 * يُقرأ في الخادم من صفوف المتجر، فلا يُوثق بما يرسله المتصفّح.
 *
 * ولا حقلَ هنا باسمِ صناعة: لا `colors` ولا `packaging_label`. الشكلُ
 * يقوله قالبُ التاجر، والإجاباتُ تصل بمعرّفات حقوله.
 */
export interface CustomCart {
    /** القالبُ الذي رُكّب عليه — الخادمُ يتحقّق أنّه من هذا المتجر وأنّه يُباع */
    template_id: number;
    /** للعرض في السلّة وحدَه — واللقطةُ المحفوظة تُكتب في الخادم */
    template_name: string;
    mode: string;
    price: number;
    /** القيمةُ الأساسية في وضع «قيمة + إضافات» — و`null` في «السعر النهائي» */
    base_value?: number | null;
    fields: CustomFieldAnswer[];
    components: CustomComponent[];
    /** تكلفةُ الموادّ كما حُسبت في الشاشة — تُعرض ولا تُرسَل للحفظ */
    material_cost?: number;
}

export interface PosCustomer {
    id: number;
    name: string;
    name_en?: string | null;
    label: string;
    phone: string;
    points: number;
    /** لغةُ رسائل واتساب — `null` لمن سُجّل قبل أن تُسأل، فيسألها الصندوق قبل البيع */
    language?: string | null;
    /** ما يُقال للكاشير عنه — يبنيه الخادم بالإعدادات، انظر CustomerFlags::context */
    context?: {
        alert: { type: 'warning' | 'block'; reason: string } | null;
        birthday_in: number | null;
        note: string | null;
    };
}

export interface PosVariant {
    id: number;
    name: string;
    label: string;
    price: number;
    sku: string | null;
    barcode?: string | null;
}

export interface PosProduct {
    id: number;
    label: string;
    price: number;
    image: string | null;
    sku: string;
    barcode: string;
    /** و`null` لما لا لقطةَ مخزونٍ له: ذو الوصفة وغيرُ المرتبط بالمخزون */
    stock: number | null;
    variants?: PosVariant[];
    /** معرّفات الإضافات المسموحة — و`null` يعني «كلّها» (سلوك ما قبل الربط) */
    addon_ids?: number[] | null;
    /** ذو الوصفة رصيدُه مكوّناتُه لا عمودُه — فلا يُحذَّر من نفاده */
    has_recipe?: boolean;
    /** النسبة الفعليّة للصنف — يُرسلها الخادم مشتقّةً لا خامًا */
    tax?: number | null;
    /** الموقوف لا يُعرض ولا يُمسح ولا يُباع — والخادم يردّه كذلك */
    active?: boolean;
    /** وما أُغلقت عنه نقطةُ البيع مثلُه هنا — ويُباع في الموقع (`SaleLines::POS`) */
    pos_enabled?: boolean;
}

export interface AppliedCoupon {
    code: string;
    type: string;
    value: number;
    /**
     * الحدُّ الأدنى للطلب كما قاله الخادم (`PosController::applyCoupon`).
     *
     * به تحكم السلّةُ في الحال حين تنزل تحته: لا خصمَ على الشاشة ولا كودَ في
     * الحمولة. وغيابُه — ردٌّ من خادمٍ أقدم — صفرٌ: لا حدّ.
     */
    min_order?: number;
}

export interface LoyaltySettings {
    /** سقفٌ اختياريّ — `null` بلا حدّ (`Loyalty::tillSettings`) */
    redeemMaxPct: number | null;
    /** سقفٌ اختياريٌّ بالمبلغ — `null` أو غيابُه (خادمٌ أقدم) بلا حدّ */
    redeemMaxAmount?: number | null;
    earnRate: number;
    redeemMin: number;
    /*
     * وما صار إعدادًا للتاجر — اختياريٌّ لأنّ ردًّا من خادمٍ أقدم لا يحمله،
     * وغيابُه يعني الصرفَ القديم: مئةُ نقطةٍ بوحدة، بلا حدٍّ للفاتورة.
     */
    loyaltyEnabled?: boolean;
    redeemEnabled?: boolean;
    redeemPoints?: number;
    redeemValue?: number;
    redeemMinInvoice?: number;
    /** طريقةُ الاستبدال — وغيابُها (خادمٌ أقدم) مبلغٌ ثابت */
    redeemMode?: 'fixed' | 'percent';
    redeemPercent?: number;
}

/**
 * ضريبة المتجر كما ضبطها صاحبه — لا رقمٌ مكتوب في شيفرة الشاشة.
 *
 * كانت السلّة تحسب ٥٪ ثابتة مهما ضُبط: من نسبته ١٠٪ يقرأ الكاشير رقمًا على
 * شاشته وتُسجَّل الفاتورة بآخر، فيُقال للزبون مبلغٌ ويُقبض منه غيره. ومن
 * أطفأ الضريبة كان سطرُها يبقى في شاشته ويُحسب في مجموعه.
 */
export interface VatSettings {
    enabled: boolean;
    rate: number;
    /** مشمولة في السعر المعروض: تُستخرَج منه لا تُضاف فوقه */
    inclusive: boolean;
}

export interface ResumeCart {
    id: number | null;
    /** ‏رقمُ الطلب المعلّق (`HOLD-…`) — يُعرض فوق السلّة ما دامت هي هي */
    number?: string | null;
    customer: string | null;
    items: Omit<CartItem, 'key' | 'note'>[];
    /** كود الخصم الذي كان مطبَّقًا وقت التعليق — يُعاد تطبيقه لا استعادة قيمته */
    coupon_code?: string | null;
}

/*
 * ‏البيعةُ في الطابور وقواعدُه في `lib/outbox.ts`. ومتجرُها (`business`) يُكتب
 * منذ صار للطابور جهازٌ تتبدّل عليه المتاجر: كانت بيعةُ متجرٍ تُرسَل بجلسة متجرٍ
 * آخر فيردّها الخادمُ ويُسقطها الطابور. فتُرسَل بيعةُ كلّ متجرٍ من صندوقه وحده،
 * وتبقى بيعاتُ غيره محفوظةً حتى يُفتح صندوقُه. والقديمُ بلا متجر يُرسَل كما كان.
 */
export type { OutboxEntry } from '@/lib/outbox';

/** بيعةٌ وصلت الخادمَ في هذه الجلسة — تُعرض في قائمة المراجعة بفاتورتها ومبلغها كما كتبه */
export interface SyncedSale {
    uuid: string;
    invoice: string | null;
    /** ما كتبه الخادم — قد يكون مجهولًا لردٍّ مكرَّر */
    total: number | null;
    /** ما قُبض عند الصندوق */
    expected: number | null;
    at: number;
}

export interface CheckoutResult {
    synced: boolean;
    invoice: string | null;
    /** نقاطٌ كسبها من هذا الشراء */
    points: number;
    /** نقاطٌ استُبدلت في هذه الفاتورة */
    redeemed?: number;
    /**
     * رصيدُه بعدها — أو `null` حين لا يردّه الخادم.
     *
     * و`null` ليست صفرًا: بيعةٌ بلا اتصالٍ تبقى في الطابور فلا رصيدَ يُقال
     * عنها، وردٌّ مكرَّرٌ لا يخصم شيئًا جديدًا. وصفرٌ يُعرض في الحالين يقول
     * للزبون إنّ نقاطه نفدت.
     */
    balance?: number | null;
    /** بيعةُ عميلٍ مسجَّل في متجر RIBBON: رابطُ البوابة الواحد واعتمادُ جهازه */
    portal?: SalePortal | null;
    /**
     * المبلغُ كما كتبه الخادم — أو `null` حين لا ردَّ يحمله.
     *
     * نافذةُ النجاح كانت تقرأ إجماليَّ السلّة الحيّ، والسلّةُ تُحسب من جديد بعد
     * البيعة: رصيدُ العميل يُصحَّح من الردّ فيسقط استحقاقُ الاستبدال ويعود
     * الخصمُ صفرًا — فيُقرأ «١٠٥» على بيعةٍ قُبض فيها ٩٤٫٥.
     */
    total?: number | null;
    /**
     * رُدّت البيعةُ لأنّ عرضَ النقاط تغيّر — والصندوقُ كتب العرضَ الجديد.
     *
     * لا تُغلق ورقةُ الدفع على «تمّ»: البيعةُ لم تُكتب، والكاشيرُ يعود إلى
     * السلّة ليرى الرصيدَ والخصمَ الصحيحين ويختار من جديد.
     */
    loyaltyChanged?: boolean;
    /** رفضه الخادم (مخزون غير كافٍ أو صنف غير معروف) — لا يُعاد إلى الطابور */
    rejected?: boolean;
    /**
     * ‏لم يحفظها الجهازُ (مساحةٌ ممتلئة) ولم يكتبها الخادم: ليست بيعةً بعد.
     *
     * تبقى ورقةُ الدفع والسلّةُ كما هما، ويُقال للكاشير لماذا — ولا تُقال
     * «حُفظت وستُرسل». والمحاولةُ التالية للسلّة نفسِها بمعرّفها نفسِه.
     */
    notSaved?: boolean;
}

/** ‏مهلةُ طلبٍ من الطابور — خادمٌ لا يردّ لا يُمسك الجولة، والبيعةُ تُعاد بمعرّفها */
const REPLAY_TIMEOUT = 30_000;

/** ‏ردُّ الخادم على بيعة — `status` رقمُه، و`null` لا ردّ (شبكة أو مهلة) */
interface SendResult {
    ok: boolean;
    /** ‏ردٌّ لسببٍ في البيانات (422/409): السلّةُ أمام الكاشير تُصحَّح، والطابورُ يُبقيها للمراجعة */
    drop?: boolean;
    /** ‏الجلسةُ انتهت أو لا دخول (419/401): البيعةُ سليمة، وتنتظر دخولًا جديدًا */
    session?: boolean;
    /** ‏403: لا يملك هذا المستخدمُ أو الجهازُ البيع */
    forbidden?: boolean;
    status?: number | null;
    invoice?: string;
    points?: number;
    redeemed?: number;
    /** رصيدُ العميل بعد البيعة — كما في القاعدة، لا محسوبًا هنا */
    balance?: number | null;
    /** إجماليُّ البيعة كما كتبه الخادم */
    total?: number;
    /** بيعةُ عميلٍ مسجَّل في متجر RIBBON (`RibbonPortal\Portal::mayShare`) */
    portal?: SalePortal | null;
    error?: string;
    /** أسماءُ الحقول التي ردّها الخادم — منها يُعرف السبب */
    fields?: string[];
    /** عرضُ النقاط الصحيح حين رُدّت البيعةُ لأنّه تغيّر (`RedemptionChanged`) */
    loyalty?: { balance: number; points: number; discount: number; reason: string | null; settings: LoyaltySettings };
    /** المبلغُ الصحيح حين رُدّت البيعةُ لأنّه غيرُ ما على الشاشة (`TotalChanged`) */
    totals?: { total: number; shown: number; stale_screen: boolean };
}
/* لا نسبة في الشيفرة: النسبة تصل من إعدادات المتجر (انظر VatSettings) */
/*
 * وصرفُ النقاط إلى مال لم يعد ثابتًا هنا: يحدّده التاجرُ، ويُحسب الخصمُ في
 * `lib/loyalty.ts` — مرآةِ `Loyalty::quote` في الخادم.
 */
const CASH_CUSTOMER = 'عميل نقدي';

/**
 * «السعر النهائيّ» في الطلب المخصَّص — `CustomArrangement::MODE_BUDGET` في الخادم.
 */
export const CUSTOM_BUDGET = 'budget';

/**
 * ما يُدفع من إضافات البند — كمياتٌ مطلقة لا مضروبة في كمية البند.
 *
 * ═══ و«السعرُ النهائيّ» لا تُدفع إضافاتُه فوقه ═══
 *
 * الزبون قال «سبعة عشر ومئتان للطلب كلّه»: الكرتُ داخلَها لا فوقها. فسعرُ
 * البند هو الرقمُ نفسُه (`CustomArrangementDialog` يرسله كما هو)، والإضافاتُ
 * تبقى على البند — تُعرض وتُعدَّل وتُخصم من الرفّ — ولا تُجمع إلى ما يُدفع.
 * وهي قاعدةُ `SaleLines` في الخادم: `addons_total` صفرٌ في هذا الوضع.
 *
 * وكانت السلّة تجمعها لكلّ بند، فتقرأ الشاشةُ ١٧٫٤٠٠ لطلبٍ بـ١٧٫٢٠٠،
 * ويُشتقّ منها الخصمُ والضريبةُ والنقاطُ وزرُّ الدفع — والخادمُ يقبض ١٧٫٢٠٠.
 *
 * وفي «قيمة + إضافات» يُرسَل السعرُ ناقصَها، فتُجمع هنا مرّةً — كالمنتج.
 */
export const billableAddons = (item: Pick<CartItem, 'addons' | 'custom'>): number =>
    item.custom?.mode === CUSTOM_BUDGET ? 0 : (item.addons ?? []).reduce((s, a) => s + a.price * a.qty, 0);

/**
 * ثمنُ البند كما يجمعه المجموعُ الفرعيّ — سعرُه في كميّته، وإضافاتُه المدفوعة.
 *
 * المصدرُ الواحد لكلّ رقمٍ ماليّ في الصندوق: المجموع والخصم والضريبة
 * والنقاط وزرّ الدفع، وسطرُ البند في السلّة (`Pos/Index`). ويطابق صافيَ
 * البند في الخادم: `price × qty + addons_total` (`SaleLines::taxFor`).
 */
export const cartLineTotal = (item: Pick<CartItem, 'price' | 'qty' | 'addons' | 'custom'>): number =>
    item.price * item.qty + billableAddons(item);

/**
 * المبلغُ إلى ثلاث منازل كما يقرّبه الخادم — `round($v, 3)` في PHP 8.4 حرفًا.
 *
 * ═══ ولمَ في الشاشة ═══
 *
 * الخادمُ يقرّب كلَّ خطوة: خصمَ الكوبون (`Coupon::discountFor`)، ثمّ الخصمَ كلَّه،
 * ثمّ الضريبة (`SaleLines::taxFor`)، ثمّ الإجماليّ. والشاشةُ كانت تجمع بلا تقريب
 * وتقرّب العرضَ وحدَه — فكوبونٌ بالنسبة على ٢٫٦٥٠ يُقرأ ٢٫٥١٨ ويُكتب في الفاتورة
 * ٢٫٥١٧، في سلّةٍ من كلّ ثمانٍ تقريبًا من سلال الكوبون بالنسبة.
 *
 * ═══ ولمَ لا `toFixed` ولا `Math.round(v * 1000)` ═══
 *
 * يفترقان عن PHP عند حدّ النصف: ‎0.0045‎ يقرّبه PHP إلى ‎0.005‎ و`toFixed` إلى
 * ‎0.004‎، و‎1.1744999999999999‎ يقرّبه PHP إلى ‎1.174‎ وحيلةُ `e3` إلى ‎1.175‎.
 * فهذه خوارزميّةُ PHP نفسُها (`_php_math_round`): الجزءُ الصحيح، ثمّ حدُّ النصف
 * عددًا عائمًا، والنصفُ بعيدًا عن الصفر — وطابقته في ثلاثمئة ألف قيمة.
 */
export function roundMoney(value: number): number {
    if (!Number.isFinite(value) || value === 0) return value;

    const abs = Math.abs(value);
    const whole = Math.floor(abs * 1000);

    // مقرَّبٌ أصلًا
    if (whole / 1000 === abs) return value;

    const edge = (whole + 0.5) / 1000;

    return Math.sign(value) * ((abs >= edge ? whole + 1 : whole) / 1000);
}

/**
 * كم تنتظر السلّةُ بعد آخر تغييرٍ قبل أن تسأل الخادمَ عن كوبونها.
 *
 * نقراتُ الكاشير المتتابعة على «+» سؤالٌ واحدٌ حين تهدأ، لا سؤالٌ لكلّ نقرة.
 * والشاشةُ لا تنتظره لتحكم بالحدّ الأدنى — ذاك في الحال (`couponShort`).
 */
export const COUPON_SETTLE_MS = 400;

function uuid(): string {
    try {
        if (crypto?.randomUUID) return crypto.randomUUID();
    } catch {
        /* بيئة غير آمنة — نلجأ للبديل */
    }
    return `cuid-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/**
 * ما يمنع فتحَ الدفع — ولمَ.
 *
 * `'empty'` سلّةٌ فارغة، و`'language'` زبونٌ لم يُجَب عن لغته بعد. تُقرأ
 * في زرّ الدفع قبل فتح النافذة: الكاشيرُ يُقال له السببُ عند الزرّ لا بعد
 * أن يختار وسيلةَ الدفع ويضغط «تأكيد».
 */
export function whatBlocksPayment(cart: {
    items: unknown[];
    needsLanguage: boolean;
    blocked?: boolean;
    blockOverrideReason?: string;
}): 'empty' | 'language' | 'blocked' | null {
    if (cart.items.length === 0) return 'empty';
    if (cart.needsLanguage) return 'language';
    // الزبونُ الموقوف: يُفتح الدفعُ بسببِ تجاوزٍ مكتوبٍ وحده — والخادمُ يقيس الإذن
    if (cart.blocked && (cart.blockOverrideReason ?? '').trim() === '') return 'blocked';

    return null;
}

/* ------------------------------- الـhook ------------------------------- */

interface Options {
    products: PosProduct[];
    /** قائمةٌ جاهزة — للاختبارات. والصندوقُ يمرّر `customersScope` فتُحمَّل من الجهاز وتُزامَن */
    customers?: PosCustomer[];
    /**
     * متجرُ نسخة الزبائن في الجهاز (`TillCustomers`) — يقوله الخادم.
     *
     * بوجوده تُقرأ القائمةُ من نسخة الجهاز في الحال، ثمّ يُسأل الخادمُ عمّا تغيّر
     * منذها. وبلا اتّصال تبقى النسخةُ ويُعاد السؤال حين يعود.
     */
    customersScope?: number | null;
    coupons: unknown[];
    loyalty: LoyaltySettings;
    vat?: VatSettings;
    resume: ResumeCart | null;
    currency: Currency;
    onToast: (msg: string, type?: 'success' | 'warning' | 'danger' | 'info') => void;
    /**
     * يُستدعى بعد كل بيع يصل الخادم بنجاح — لتحديث «المتوفر» المعروض.
     *
     * بدونه يبقى الرقم على قيمته الأولى طوال الوردية: الكاشير يبيع عشر
     * قطع والشاشة ما زالت تقول ٣٤، وتحذير «تتجاوز المتوفر» يُحسب على رقم
     * قديم. الخادم يرفض البيع الزائد فعلًا، لكن ما يراه الكاشير خاطئ.
     */
    onSynced?: () => void;
    /**
     * ‏‏يُستدعى حين يردّ الخادمُ بيعةً لأنّ مبلغَها غيرُ ما على الشاشة (`TotalChanged`).
     *
     * الكتالوجُ على الجهاز قد يحمل سعرًا تغيّر منذ آخر تحقّق: فيُطلب فحصُه العميق
     * (`useTillCatalog`) لتلحق البطاقاتُ بأسعار الخادم. والمبلغُ الصحيح لهذه السلّة
     * يُؤكَّد كما كان — لا يُعاد تسعيرُ بندٍ في السلّة بلا الكاشير.
     */
    onPricesStale?: () => void;
    /**
     * ‏تذكرةُ من يقف على الصندوق، ومن يرى الشاشة — يقولهما الخادم (`TillTicket`).
     *
     * كلُّ بيعةٍ تحمل تذكرةَ من أتمّها، فإن وصلت من الطابور بعد انقطاع كتبها
     * الخادمُ باسمه لا باسم من أرسلها. وبيعاتُ غيره على الجهاز يرى عددَها لا
     * تفاصيلَها، إلّا صاحبُ النشاط (`seesOthers`). وغيابُه (اختبارٌ، أو صفحةٌ
     * أقدم): الطابورُ كما كان.
     */
    till?: TillProps | null;
}

export interface TillViewer {
    user: number | null;
    cashier: number | null;
    seesOthers: boolean;
}

export interface TillProps {
    ticket: string | null;
    viewer: TillViewer;
}

/** ‏من باع بيعةَ الطابور كما رآه الجهاز — للعرض وحده، والخادمُ لا يقرؤه */
const ownerOf = (by: { user: number | null; cashier: number | null }) => by.cashier ?? by.user;

/**
 * ‏هل يرى هذا الواقفُ تفاصيلَ هذه البيعة؟
 *
 * بيعةٌ بلا بائعٍ مكتوب (كُتبت قبل التذكرة) تُعرض كما كانت. وبيعةُ غيره يرى
 * عددَها وحده — إلّا صاحبَ النشاط.
 */
export function visibleTo(entry: OutboxEntry, viewer: TillViewer | null): boolean {
    if (!viewer || !entry.by) return true;
    if (viewer.seesOthers) return true;
    const mine = viewer.cashier ?? viewer.user;

    return mine !== null && ownerOf(entry.by) === mine;
}

/**
 * منطق سلة نقطة البيع — منقول عن Alpine.data('posCart') في app.js
 * بنفس المعادلات والسلوك: الخصم، الضريبة، سقف نقاط الولاء، وطابور
 * الانقطاع (outbox) الذي يكتب البيع محليًا أولًا ثم يرفعه.
 */
export function usePosCart({ products, customers: initialCustomers, customersScope = null, loyalty, vat, resume, currency, onToast, onSynced, onPricesStale, till = null }: Options) {
    /*
     * إشعارات الكاشير تُترجَم هنا لا في موضع العرض.
     *
     * كانت نصوصًا عربيةً صلبة تُمرَّر إلى onToast: النظام كلّه إنجليزي عند
     * الموظف، ثم يبيع فتقفز له رسالة عربية — وهو من لا يقرأ العربية أصلًا.
     * وترجمتها عند العرض لا تصلح: بعضها يحمل اسم صنفٍ أو سبب رفض، فيصير
     * المفتاح نصًّا مركَّبًا لا يُطابق شيئًا.
     */
    const t = useTranslate();
    const [items, setItems] = useState<CartItem[]>(() =>
        (resume?.items ?? []).map((i, idx) => ({
            ...i,
            key: (i as CartItem).key ?? `r${idx}`,
            note: (i as CartItem).note ?? '',
            qty: i.qty ?? 1,
            /*
             * ‏وضريبةُ الصنف من رفّه — كما تأخذها البطاقةُ والماسح.
             *
             * الخادمُ يعيد البندَ المعلّق بسعره وكميّته لا بنسبته، والدفعُ
             * يحتسب كلَّ صنفٍ بنسبته هو. فكان المعفى يعود بنسبة المتجر: الشاشةُ
             * تقول 58.340 والخادمُ يكتب 56.557. وما لا صنفَ له على الرفّ —
             * إضافةٌ وحدها، أو طلبٌ مخصَّص، أو صنفٌ أُوقف — يبقى بنسبة المتجر،
             * وهي نسبتُه عند الخادم كذلك (والموقوفُ يردّه الدفع).
             */
            tax: i.tax ?? (i.id != null ? products.find((p) => p.id === i.id)?.tax : undefined),
        })),
    );
    /*
     * ‏معرّفُ السلّة المعلّقة المستأنفة — لهذه السلّة وحدها، ويُفرَّغ حين تنتهي.
     *
     * كان يُقرأ مرّةً عند فتح الصفحة ولا يُفرَّغ، فتحمله كلُّ بيعةٍ بعدها:
     * دُفعت المعلّقة فيردّ الخادمُ التاليةَ «أُتمّت من جهازٍ آخر» حتى تُعاد
     * الصفحة؛ أو أُلغيت أو عُلّقت من جديد فيقبل الخادمُ بيعةَ غيرِها **ويحذف
     * السلّةَ المعلّقة الأصليّة** — طلبُ زبونٍ لم يُدفع يُفقد بلا أثر.
     *
     * فيُفرَّغ حين تُكتب البيعةُ أو تُحفظ في الطابور (`checkoutSale`)، وحين
     * تُفرَّغ السلّة أو تُعلَّق (`clear`). ويبقى حين تُردّ: السلّةُ هي هي.
     */
    const [resumeId, setResumeId] = useState<number | null>(resume?.id ?? null);
    // ‏ورقمُه ما دام معرّفُه هو — يُفرَّغان معًا
    const resumedNumber = resumeId != null && resumeId === resume?.id ? (resume?.number ?? null) : null;
    const [customer, setCustomer] = useState<string>(
        resume?.customer || new URLSearchParams(location.search).get('customer') || CASH_CUSTOMER,
    );
    /*
     * المعرّف بجانب الاسم — والنقاط تتبعه لا تتبع الاسم.
     *
     * الاسم ليس مفتاحًا: «محمد» في متجرٍ فيه ثلاثة محمّدين يطابق أوّلهم في
     * القائمة، فتُضاف نقاط الشراء إلى شخصٍ لم يشترِ، ويُخصم رصيد غيره عند
     * الاستبدال. والنقاط مالٌ فعلي.
     */
    const [customerId, setCustomerId] = useState<number | null>(null);
    const [customers, setCustomers] = useState<PosCustomer[]>(initialCustomers ?? []);
    const [customerSearch, setCustomerSearch] = useState('');
    /**
     * حالُ القائمة: `loading` لم يصل شيء بعد، `cached` نسخةُ الجهاز ولم يُجب
     * الخادم، `ready` زامنها الخادم، `offline` لا نسخةَ ولا جواب.
     */
    const [customersStatus, setCustomersStatus] = useState<'loading' | 'cached' | 'ready' | 'offline'>(
        customersScope === null ? 'ready' : 'loading',
    );
    /*
     * ═══ وما تغيّر هنا لا تمحوه مزامنةٌ متأخّرة ═══
     *
     * رصيدٌ ردّه الخادمُ بعد بيعة، ولغةٌ اختيرت، وعميلٌ أُضيف، وصفٌّ طازجٌ
     * سُئل عنه عند اختياره — كلُّها أحدثُ من جوابِ مزامنةٍ بدأت قبلها. فتُحفظ
     * بوقتها، وتُعاد فوق ما يصل من مزامنةٍ أقدم منها.
     */
    const touched = useRef(new Map<number, { at: number; patch?: Partial<PosCustomer>; added?: PosCustomer; gone?: boolean }>());
    const applyTouched = useCallback((list: PosCustomer[], since = 0): PosCustomer[] => {
        let out = list;
        for (const [id, edit] of touched.current) {
            if (edit.at < since) continue;
            if (edit.gone) {
                out = out.filter((c) => c.id !== id);
            } else if (out.some((c) => c.id === id)) {
                if (edit.patch) out = out.map((c) => (c.id === id ? { ...c, ...edit.patch } : c));
            } else if (edit.added) {
                out = [{ ...edit.added, ...(edit.patch ?? {}) }, ...out];
            }
        }
        return out;
    }, []);
    const patchCustomer = useCallback((id: number, patch: Partial<PosCustomer>) => {
        const was = touched.current.get(id);
        touched.current.set(id, { ...was, at: Date.now(), patch: { ...(was?.patch ?? {}), ...patch }, gone: false });
        setCustomers((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    }, []);

    /*
     * ═══ القائمةُ من الجهاز أوّلًا، ثمّ ما تغيّر من الخادم ═══
     *
     * تُقرأ نسخةُ الجهاز فيبحث الكاشيرُ في الحال، ثمّ يُسأل الخادمُ عمّا تغيّر
     * (`syncCustomers`). ولا جواب: تبقى النسخة ويُعاد السؤالُ حين يعود الاتّصال.
     * وجوابٌ ناقص (دلوٌ لم تأتِ صفوفُه) يُسأل عنه كاملًا مرّةً — لا يُوهَم بنسخة.
     */
    const customersSynced = useRef(false);
    const customersCache = useRef<Awaited<ReturnType<typeof loadCache>> | undefined>(undefined);
    const syncingCustomers = useRef(false);
    const runCustomerSync = useCallback(async () => {
        if (customersScope === null || customersSynced.current || syncingCustomers.current) return;
        syncingCustomers.current = true;
        try {
            if (customersCache.current === undefined) {
                customersCache.current = await loadCache(customersScope);
                const cachedRows = customersCache.current ? [...customersCache.current.values()].flatMap((b) => b.rows) : [];
                if (cachedRows.length) {
                    cachedRows.sort((a, b) => a.id - b.id);
                    setCustomers(applyTouched(cachedRows.map(toPosCustomer)));
                    setCustomersStatus('cached');
                }
            }
            const startedAt = Date.now();
            let result = await syncCustomers(customersScope, customersCache.current ?? null);
            if (!result.complete) result = await syncCustomers(customersScope, customersCache.current ? new Map() : null);
            customersSynced.current = true;
            /*
             * ‏ونسخةُ الدلاء التي قُرئت من الجهاز لا تبقى في الذاكرة بجانب القائمة:
             * كُتب ما تغيّر في الجهاز، والفتحُ القادم يقرؤه من هناك. نسختان من
             * خمسة آلاف زبونٍ في صفحةٍ مفتوحةٍ طوال الوردية لا يحتاجهما أحد.
             */
            customersCache.current = null;
            setCustomers(applyTouched(result.rows.map(toPosCustomer), startedAt));
            setCustomersStatus('ready');
        } catch {
            setCustomersStatus((now) => (now === 'loading' || now === 'offline' ? 'offline' : now));
        } finally {
            syncingCustomers.current = false;
        }
    }, [customersScope, applyTouched]);

    useEffect(() => {
        if (customersScope === null) return;
        void runCustomerSync();
        const again = () => void runCustomerSync();
        window.addEventListener('online', again);
        const beat = setInterval(again, 15000);
        return () => {
            window.removeEventListener('online', again);
            clearInterval(beat);
        };
    }, [customersScope, runCustomerSync]);

    const [barcode, setBarcode] = useState('');

    const [couponCode, setCouponCode] = useState('');
    const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
    const [couponError, setCouponError] = useState('');
    const [couponLoading, setCouponLoading] = useState(false);
    /*
     * ═══ وجوابُ الخادم عن الكوبون يُقرأ لآخر سؤالٍ وحدَه ═══
     *
     * السؤالُ يُعاد كلّما تبدّل الزبونُ أو هدأت السلّةُ على مجموعٍ جديد، وجوابان
     * في الطريق قد يصلان بغير ترتيبهما: «مقبولٌ» عن أحمدَ يصل بعد «بلغ حدَّه» عن
     * محمّد، فيعود الخصمُ على فاتورة محمّد. فلكلّ سؤالٍ رقمٌ ولا يُقرأ إلّا جوابُ
     * آخرِها، وإزالةُ الكوبون تُبطل كلَّ ما في الطريق.
     */
    const couponAsk = useRef(0);
    /** ما يُسأل عنه الآن: الكودُ و«الكود|المجموع» — وفراغُه: لا سؤالَ في الطريق */
    const couponAsking = useRef<{ code: string; state: string } | null>(null);
    /** «الكود|المجموع» الذي أكّده الخادمُ آخرَ مرّة — وما يطابقه لا يُسأل عنه ثانيةً */
    const couponConfirmed = useRef('');

    const [redeemActive, setRedeemActive] = useState(false);
    /**
     * هل أجاب الكاشيرُ عن تنبيه النقاط — «استخدام النقاط» أو «بدون خصم».
     *
     * التنبيهُ يُسأل ولا يُطبَّق: الخصمُ لا يقع إلّا بضغطةٍ، والتنبيهُ يبقى
     * ظاهرًا حتى يُجاب. وعميلٌ آخر يُختار يُسأل عنه من جديد.
     */
    const [redeemDecided, setRedeemDecided] = useState(false);

    const [online, setOnline] = useState(() => navigator.onLine);
    const [pending, setPending] = useState<OutboxEntry[]>(readOutbox);
    const ownEntry = useCallback(
        (e: OutboxEntry) => customersScope === null || e.business === undefined || e.business === customersScope,
        [customersScope],
    );
    /*
     * ‏تذكرةُ الواقف الآن ومتى وصلت هذا الجهازَ بساعته — منها يُصحَّح فرقُ الساعة
     * في الخادم (`TillTicket::attribute`). تأتي مع الصفحة وتُجدَّد كلَّ عشر دقائق.
     */
    const ticket = useRef<{ token: string | null; seen: number }>({ token: till?.ticket ?? null, seen: Date.now() });
    const [viewer, setViewer] = useState<TillViewer | null>(till?.viewer ?? null);
    useEffect(() => {
        if (!till) return;
        ticket.current = { token: till.ticket ?? null, seen: Date.now() };
        setViewer(till.viewer);
    }, [till]);
    const visible = useCallback((e: OutboxEntry) => visibleTo(e, viewer), [viewer]);
    const viewerRef = useRef<TillViewer | null>(viewer);
    viewerRef.current = viewer;
    useEffect(() => {
        if (!till) return;
        const renew = async () => {
            if (!navigator.onLine) return;
            try {
                const res = await fetch('/pos/till-ticket', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', ...csrfHeaders() },
                    body: '{}',
                });
                if (!res.ok) return;
                const d = (await res.json()) as TillProps;
                if (d && typeof d === 'object' && 'ticket' in d) {
                    ticket.current = { token: d.ticket ?? null, seen: Date.now() };
                    if (d.viewer) setViewer(d.viewer);
                }
            } catch {
                /* بلا اتّصال: تبقى التذكرةُ التي معه */
            }
        };
        const beat = setInterval(() => void renew(), 10 * 60_000);

        return () => clearInterval(beat);
    }, [till]);
    /** ‏ردّ الخادمُ بأنّ الجلسة انتهت (419) أو لا دخول (401) — الطابورُ ينتظر دخولًا جديدًا */
    const [sessionLost, setSessionLost] = useState(false);
    /** ‏وردّ بأنّ هذا المستخدمَ أو الجهازَ لا يملك البيع (403) — ينتظر مستخدمًا مخوّلًا */
    const [forbidden, setForbidden] = useState(false);
    const flushing = useRef(false);
    /** معرّفات البيوع الجارية الآن — يتخطّاها النبض فلا يعيد إرسالها */
    const inFlight = useRef(new Set<string>());
    /** وهي نفسُها للشاشة: «قيد الإرسال» */
    const [sending, setSending] = useState<ReadonlySet<string>>(() => new Set());
    /** ما وصل الخادمَ في هذه الجلسة — آخرُ عشرين */
    const [synced, setSynced] = useState<SyncedSale[]>([]);
    /** ‏الخادمُ كلُّه غائب (503…): لا يُطرق قبل هذا الوقت، ويطول الانتظارُ مع كلّ غياب */
    const pause = useRef({ until: 0, failures: 0 });
    /** ‏آخرُ مرّةٍ طُرق فيها الخادم (بيعةٌ أو سؤالُ السجلّ) — يُعرض في التنبيه */
    const [lastTry, setLastTry] = useState<number | null>(null);
    /** ‏كم بقي في مساحة الجهاز — يُقاس عند الفتح، وحين تبقى بيعةٌ عليه، وحين تفشل كتابة */
    const [room, setRoom] = useState<Room>('ok');
    /** ‏هل أذن المتصفّحُ ألّا يمحو التخزين حين تضيق المساحة — `null` لم يُسأل أو لا يعرفه */
    const [persisted, setPersisted] = useState<boolean | null>(null);
    /**
     * ‏سلّةٌ لم يحفظها الجهازُ ولم يكتبها الخادم: معرّفُها لمحاولتها التالية.
     *
     * لعلّ الخادمَ كتبها ولم يصل ردُّه (500 بعد الحفظ، أو انقطاعٌ بعده). فالضغطةُ
     * التالية للسلّة نفسِها تُرسل بالمعرّف نفسِه، فيردّ فاتورتَها الأولى ولا
     * يكتبها ثانية. وسلّةٌ تغيّرت بيعةٌ أخرى.
     */
    const unkept = useRef<{ sig: string; id: string } | null>(null);
    // ‏والسلّةُ أُفرغت: تُرك ذلك البيع — وسلّةٌ مثلُها بعده لزبونٍ آخر بيعةٌ أخرى
    useEffect(() => {
        if (items.length === 0) unkept.current = null;
    }, [items.length]);
    /*
     * ‏وآخرُ ما مرّرته الشاشة (`onToast`، `onSynced`) وآخرُ مترجم — في مرجعٍ ثابت.
     *
     * الشاشةُ تمرّرها دوالَّ جديدةً في كلّ رسم، فكانت دالّةُ الجولة تتجدّد معها،
     * وأثرُها يُعاد فيُطلق جولةً بعد كلّ رسم — وجولةٌ تكتب حالًا تُحدث رسمًا:
     * جلسةٌ منتهية صارت طلبًا مع كلّ حرفٍ يُكتب في البحث. فالجولةُ ثابتة، ولا
     * تُطلقها إلّا النبضةُ وعودةُ الشبكة.
     */
    const latest = useRef({ onToast, onSynced, t });
    latest.current = { onToast, onSynced, t };

    /*
     * ═══ وقواعدُ ردّها الخادمُ تعلو ما قرأته الشاشةُ عند فتحها ═══
     *
     * صاحبُ المحلّ قد يغيّر القيمةَ أو يُطفئ الاستبدال والصندوقُ مفتوح. فإذا
     * رُدّت بيعةٌ بـ«تغيّر العرض» حملت القواعدَ الجديدة (`Loyalty::tillSettings`)
     * فتُكتب هنا، وتحسب المرآةُ بها ما يحسبه الخادم.
     */
    const [liveLoyalty, setLiveLoyalty] = useState<LoyaltySettings | null>(null);
    const program = liveLoyalty ?? loyalty;
    /** نصُّ الخادم حين ردّ عرضًا تغيّر — يبقى أمام الكاشير حتّى يختار من جديد */
    const [redeemNotice, setRedeemNotice] = useState('');

    /*
     * والسقفان اختياريّان: `null` «بلا حدّ» لا صفر — `Number(null)` صفرٌ كان
     * يُغلق الاستبدالَ على متجرٍ لم يحدّد سقفًا.
     */
    const optionalLimit = (v: unknown, ceiling = Infinity): number | null =>
        v === null || v === undefined || v === '' ? null : Math.min(ceiling, Math.max(0, Number(v) || 0));
    const redeemMaxPct = optionalLimit(program.redeemMaxPct, 100);
    const redeemMaxAmount = optionalLimit(program.redeemMaxAmount);
    const earnRate = Math.max(0, Number(program.earnRate) || 0);
    const redeemMin = Math.max(0, Number(program.redeemMin) || 0);

    /** قواعدُ المتجر كما يقرؤها الخادم (`Loyalty::rules`) — بافتراضات الصرف القديم */
    const loyaltyRules: LoyaltyRules = useMemo(() => {
        const value = program.redeemValue === undefined ? 1 : Math.max(0, Number(program.redeemValue) || 0);
        const percent = Math.min(100, Math.max(0, Number(program.redeemPercent) || 0));
        const mode = program.redeemMode === 'percent' ? 'percent' : 'fixed';
        const on = program.loyaltyEnabled !== false;
        return {
            on,
            redeem: on && program.redeemEnabled !== false && (mode === 'percent' ? percent > 0 : value > 0),
            min_points: redeemMin,
            mode,
            points: Math.max(1, Math.trunc(Number(program.redeemPoints) || 100)),
            value,
            percent,
            min_invoice: Math.max(0, Number(program.redeemMinInvoice) || 0),
            max_pct: redeemMaxPct,
            max_amount: redeemMaxAmount,
        };
    }, [
        program.loyaltyEnabled, program.redeemEnabled, program.redeemMode, program.redeemPoints, program.redeemValue,
        program.redeemPercent, program.redeemMinInvoice, redeemMin, redeemMaxPct, redeemMaxAmount,
    ]);

    /* ----------------------------- الحسابات ----------------------------- */

    const count = useMemo(() => items.reduce((s, i) => s + i.qty, 0), [items]);
    /** ثمنُ البند — والسعرُ النهائيّ لا تُجمع إضافاتُه فوقه. انظر `cartLineTotal` */
    const subtotal = useMemo(() => items.reduce((s, i) => s + cartLineTotal(i), 0), [items]);
    /** والمجموعُ كما يقرؤه الدفع: `round(…, 3)` — عليه يُحسب الخصمُ والضريبة */
    const base = roundMoney(subtotal);

    /*
     * ═══ وكوبونٌ نزلت السلّةُ تحت حدّه الأدنى لا يخصم — في الحال ═══
     *
     * كان الخصمُ يُحسب من الكوبون المحفوظ كلّما تبدّل المجموع، ولا يعرف حدَّه.
     * فيُطبَّق كودٌ حدُّه عشرون على سلّةٍ بثلاثين، ويحذف الكاشيرُ صنفًا فتصير
     * عشرة — والخصمُ باقٍ على الشاشة، يُعلَن للزبون، ثمّ يردّه الدرج.
     *
     * والحكمُ هنا لا ينتظر الخادم: الحدُّ معروفٌ من جوابه، والمجموعُ في اليد.
     * فلا خصمَ يُعرض ولا كودَ يُرسل (`activeCoupon`) — وإن هدأت السلّةُ تحته
     * أُسقط الكوبونُ وبقي سببُه (`settle` أدناه).
     */
    const couponShort = coupon !== null && base < Number(coupon.min_order ?? 0);
    const activeCoupon = couponShort ? null : coupon;

    // `Coupon::discountFor` ثمّ `min(…, $subtotal)` في الدفع — بالتقريب نفسِه
    const couponDiscount = useMemo(() => {
        if (!activeCoupon) return 0;
        const d =
            activeCoupon.type === 'نسبة' ? (base * Number(activeCoupon.value)) / 100 : Number(activeCoupon.value);
        return Math.min(roundMoney(Math.min(d, base)), base);
    }, [activeCoupon, base]);

    const selectedCustomer = useMemo(() => {
        // بالمعرّف أولًا. ولا يُلجأ إلى الاسم إلا حين لا معرّف (طلب مستعاد أو
        // رابط فيه ?customer=) — وحتى حينها لا يُختار إلا إن كان الاسم فريدًا،
        // فالمطابقة الغامضة تعرض رصيد شخصٍ آخر للكاشير
        if (customerId !== null) return customers.find((c) => c.id === customerId) ?? null;
        const byName = customers.filter((c) => c.name === customer || c.name_en === customer);
        return byName.length === 1 ? byName[0] : null;
    }, [customers, customer, customerId]);
    const selectedPoints = selectedCustomer?.points ?? 0;

    /*
     * ═══ وأقصى ما يُستبدل — من مرآة الخادم لا من حسابٍ هنا ═══
     *
     * كانت الشاشةُ تحسب `min(نقاط ÷ ١٠٠، السقف)` وتُرسل `round(خصم × ١٠٠)`،
     * والخادمُ يحسب بقصّ النقاط. فسقفٌ بكسر بيسةٍ يجعل الشاشة تقول رقمًا
     * والفاتورةَ تُكتب بغيره. والحسابُ الآن واحد (`loyaltyQuote`).
     */
    const redeemQuote = useMemo(
        () => loyaltyQuote(loyaltyRules, selectedPoints, subtotal, couponDiscount, null),
        [loyaltyRules, selectedPoints, subtotal, couponDiscount],
    );
    /*
     * ═══ ولا استبدالَ بلا اتصال ═══
     *
     * بيعةٌ بلا اتصال تُحفظ في الطابور وتُرسل بعد ساعة، والرصيدُ الذي تُخصم
     * منه قد يُصرف في الأثناء. فلا يُعرض الاستبدالُ حتّى يعود الاتصال، ويكمل
     * البيعُ العاديّ بلا خصم (`redeemOffline` يقول ذلك للكاشير).
     */
    const canRedeem = redeemQuote.eligible && online;
    const redeemOffline = redeemQuote.eligible && !online;
    const pointsToThreshold = Math.max(0, redeemMin - selectedPoints);
    /**
     * قيمةُ عددٍ من النقاط بعملة المتجر — للعرض بجانب الرصيد.
     *
     * وفي طريقة النسبة قيمتُها من هذه السلّة: ما بقي بعد الكوبون (الفاتورةُ
     * المؤهّلة)، كما يحسبها الخادم. ونسبتُها تُعرض معها (`pointsPercent`).
     */
    const eligible = Math.max(0, roundMoney(base - couponDiscount));
    const pointsWorth = useCallback(
        (points: number) => loyaltyWorth(loyaltyRules, points, eligible),
        [loyaltyRules, eligible],
    );
    const redeemByPercent = loyaltyRules.mode === 'percent';
    const pointsPercent = useCallback((points: number) => loyaltyPercentOf(loyaltyRules, points), [loyaltyRules]);

    // سقفُ الاستبدال كما يحسبه الخادم (`Loyalty::cap`): ما بقي بعد الكوبون، وسقفا التاجر إن حدّدهما
    const redeemCap = useMemo(
        () => {
            // بتقريب الخادم نفسِه (`phpRound`) — كما يقرأ `Loyalty::quote` المجموعَ وما بقي منه
            const b = Math.max(0, phpRound(subtotal, 3));
            return loyaltyCap(loyaltyRules, b, Math.max(0, phpRound(b - Math.max(0, couponDiscount), 3)));
        },
        [loyaltyRules, subtotal, couponDiscount],
    );

    const redeemOn = redeemActive && canRedeem;
    const redeemDiscount = redeemOn ? redeemQuote.max_discount : 0;
    const redeemPointsUsed = redeemOn ? redeemQuote.max_points : 0;

    // وعميلٌ آخر يُسأل عنه من جديد — ولا يرث خصمَ من قبله ولا رسالتَه
    useEffect(() => {
        setRedeemActive(false);
        setRedeemDecided(false);
        setRedeemNotice('');
    }, [selectedCustomer?.id]);

    // وانقطاعٌ يُسقط الاختيار: لا يعود الخصمُ وحده حين يعود الاتصال — يُسأل من جديد
    useEffect(() => {
        if (!online) {
            setRedeemActive(false);
            setRedeemDecided(false);
        }
    }, [online]);

    /** جوابُ التنبيه: «استخدام النقاط» أو «بدون خصم» */
    const chooseRedeem = useCallback((use: boolean) => {
        setRedeemActive(use);
        setRedeemDecided(true);
        setRedeemNotice('');
    }, []);

    // `round(min($couponDiscount + $redeem, $subtotal), 3)` كما في الدفع
    const discountAmount = roundMoney(Math.min(couponDiscount + redeemDiscount, base));

    /*
     * الضريبة كما يحسبها الخادم لا كما تخمّنها الشاشة.
     *
     * ومطفأةً تساوي صفرًا فلا يظهر سطرها. و«مشمولة» تُستخرَج من السعر
     * المعروض — ما على الرفّ هو ما يدفعه الزبون — فلا يُضاف فوقه شيء.
     */
    const vatRate = vat?.enabled === false ? 0 : Math.max(0, Number(vat?.rate ?? 0));
    /*
     * الضريبة سطرًا سطرًا كما يحتسبها الخادم تمامًا.
     *
     * الخصم يُوزَّع على البنود بنسبة قيمة كلٍّ منها من المجموع، ثم تُضرب حصّةُ
     * البند الصافية بنسبته هو. وأيّ اختلافٍ في هذه المعادلة يعني رقمين
     * لبيعةٍ واحدة: واحدًا على الشاشة وآخر في الفاتورة.
     *
     * والتقريبُ تقريبُه كذلك (`SaleLines::taxFor` ← `VatLines`): الخصمُ يُوزَّع
     * على البنود بالبيسات، وضريبةُ كلّ بندٍ تُدوَّر وحدَها ثمّ تُجمع — القاعدةُ
     * الواحدة مع فاتورة العميل (`tillTax`).
     */
    const taxAmount = useMemo(() => {
        if (vat?.enabled === false || base <= 0) return 0;

        return tillTax(
            items.map((i) => ({
                price: i.price,
                qty: i.qty,
                addons: billableAddons(i),
                rate: Math.max(0, Number(i.tax ?? vatRate) || 0),
            })),
            discountAmount,
            base,
            vat?.inclusive === true,
        );
    }, [items, base, discountAmount, vat?.enabled, vat?.inclusive, vatRate]);
    /*
     * والإجماليُّ كما يكتبه الدفع: «مشمولة» يُنقص المجموعُ ما استُخرج ضريبةً ثمّ
     * تُعاد إليه — `round($subtotal - $tax, 3)` ثمّ `round($subtotal - $discount + $tax, 3)`.
     */
    const total = roundMoney((vat?.inclusive ? roundMoney(base - taxAmount) : base) - discountAmount + taxAmount);
    const displayTotal = total * (currency.rate ?? 1);

    /*
     * ═══ ومبلغٌ أكّده الكاشيرُ بعد أن ردّ الخادمُ غيرَه — لهذه السلّة وحدها ═══
     *
     * توقيعُ السلّة: أصنافُها وكميّاتُها وإضافاتُها، والكوبون، والنقاط، والعميل.
     * تتغيّر فيسقط التأكيد — مبلغٌ أُكّد لسلّةٍ لا يُقبض عن غيرها.
     */
    const cartSig = useMemo(
        () =>
            JSON.stringify([
                items.map((i) => [i.id ?? null, i.addon_id ?? null, i.variant_id ?? null, i.qty, (i.addons ?? []).map((a) => [a.addon_id, a.qty]), i.custom ?? null]),
                activeCoupon?.code ?? null,
                redeemPointsUsed,
                customerId,
            ]),
        [items, activeCoupon, redeemPointsUsed, customerId],
    );
    const [confirmedTotal, setConfirmedTotal] = useState<{ sig: string; total: number } | null>(null);

    const pointsToEarn = useMemo(() => {
        if (earnRate <= 0 || !selectedCustomer) return 0;
        return Math.floor(total * earnRate);
    }, [earnRate, selectedCustomer, total]);

    /**
     * الاسم المعروض للعميل — غير القيمة المرسلة للخادم.
     *
     * `customer` قيمةٌ تُطابَق بها السجلات، وقيمتها الافتراضية النص العربي
     * «عميل نقدي». عرضها خامًا كان يُبقيها عربية في واجهة إنجليزية بينما
     * بقية الشاشة مترجمة. أسماء العملاء الحقيقيين لا تُترجَم — `label` هو
     * الاسمُ كما كُتب، بأيّ لغةٍ كانت الواجهة (انظر `Customers::asEntered`).
     */
    const isWalkIn = customer === CASH_CUSTOMER;
    const customerLabel = selectedCustomer?.label || (isWalkIn ? '' : customer);

    /**
     * زبونٌ مختارٌ لا لغةَ في بطاقته — سُجّل قبل أن تُسأل.
     *
     * الرسالةُ تخرج وحدَها بعد البيعة، فلا لحظةَ سؤالٍ غيرَ هذه: يُعرض
     * الزرّان تحت اسمه ولا يُفتح الدفع حتى يُختار. والجوابُ يُكتب محلّيًّا
     * ويُحمل مع البيعة (`customer_language`) فيكتبه الخادم في بطاقته —
     * حتى بيعةُ الانقطاع ترفعه معها حين تعود الشبكة.
     */
    const needsLanguage = selectedCustomer !== null && !selectedCustomer.language;
    const setCustomerLanguage = useCallback((id: number, language: string) => {
        patchCustomer(id, { language });
    }, [patchCustomer]);

    /*
     * الزبونُ الموقوف — يقوله الخادم في `context.alert` لا الشاشة.
     *
     * الدفعُ لا يُفتح له إلّا بسببِ تجاوزٍ مكتوب، ويُحمل مع البيعة
     * (`block_override_reason`) فيقيس الخادمُ الإذنَ ويقيّده. وإغلاقُ
     * النافذة ليس تجاوزًا: السببُ يُصفَّر مع كلّ اختيارِ زبون.
     */
    const blocked = selectedCustomer?.context?.alert?.type === 'block';
    const [blockOverrideReason, setBlockOverrideReason] = useState('');

    /**
     * لقطة المخزون في السلة تتقادم: الكاشير يضيف 5 قطع وهي متاحة، ثم يبيعها
     * زميله على جهاز آخر قبل أن يُنهي هو الدفع. `products` تصل محدَّثة من
     * التغذية الحيّة، فنُزامن معها بنود السلة ليصدق تحذير «يتجاوز المتوفر».
     *
     * الإضافات (addons) بلا مخزون فلا تُمسّ، والبند الذي لم يعد له منتج
     * مطابق يبقى بلقطته بدل أن يُصفَّر.
     */
    useEffect(() => {
        const stockById = new Map(products.map((p) => [p.id, p.stock]));
        setItems((prev) => {
            let changed = false;
            const next = prev.map((i) => {
                if (i.id == null || !stockById.has(i.id)) return i;
                const stock = stockById.get(i.id)!;
                if (i.stock === stock) return i;
                changed = true;
                return { ...i, stock };
            });
            return changed ? next : prev;
        });
    }, [products]);

    const overStock = useCallback(
        (it: CartItem) => it != null && it.stock != null && it.qty > it.stock,
        [],
    );
    const hasStockWarning = useMemo(() => items.some(overStock), [items, overStock]);

    /*
     * بقاعدة البحث الواحدة (`lib/search`) — والنصُّ لكلّ عميلٍ يُحسب مرّةً لا مع كلّ حرف.
     *
     * الاسمان (واللاتينيُّ المحفوظ قبلُ — لم يعد يُعرض، لكنّه ما زال يُبحث به)،
     * كلُّ كلمةٍ في أحدهما بلا همزةٍ ولا حالة أحرف. والهاتفُ بأرقامه: كان يُطابَق
     * كما خُزّن، فلا تجد «91234567» من حُفظ بـ«+968 9123 4567» — والآن قاعدةُ
     * نافذة الفاتورة نفسُها (`phoneNeedle`).
     */
    const customerHay = useMemo(() => customers.map((c) => ({ hay: haystack(c.label, c.name, c.name_en), phone: phoneDigits(c.phone) })), [customers]);
    const filteredCustomers = useMemo(() => {
        const ws = words(customerSearch);
        if (ws.length === 0) return customers.slice(0, 50);
        const digits = phoneNeedle(customerSearch);

        return customers.filter((_, i) => hasWords(customerHay[i].hay, ws) || (digits !== null && customerHay[i].phone.includes(digits))).slice(0, 50);
    }, [customers, customerHay, customerSearch]);

    /* --------------------------- تعديل السلة --------------------------- */

    const warnStock = useCallback(
        (list: CartItem[], key: string): boolean => {
            const it = list.find((i) => i.key === key);
            if (!it || !overStock(it)) return false;
            onToast(
                it.stock! <= 0
                    ? t('صنف نفد مخزونه: :name', { name: it.name })
                    : t('الكمية تتجاوز المتوفر (:stock): :name', { stock: it.stock!, name: it.name }),
                'warning',
            );
            return true;
        },
        [overStock, onToast, t],
    );

    const add = useCallback(
        (product: Omit<CartItem, 'qty' | 'note'>) => {
            const key = product.key ?? `p${product.id}`;
            let next: CartItem[] = [];
            setItems((prev) => {
                const existing = prev.find((i) => i.key === key);
                next = existing
                    ? prev.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i))
                    : [...prev, { ...product, key, qty: 1, note: '' }];
                return next;
            });
            // التحذير يُقيَّم على الحالة الجديدة لا القديمة
            queueMicrotask(() => {
                if (!warnStock(next, key)) onToast(t('تمت الإضافة إلى السلة'), 'success');
            });
        },
        [warnStock, onToast, t],
    );

    const inc = useCallback(
        (key: string) => {
            let next: CartItem[] = [];
            setItems((prev) => {
                next = prev.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i));
                return next;
            });
            queueMicrotask(() => warnStock(next, key));
        },
        [warnStock],
    );

    const dec = useCallback((key: string) => {
        setItems((prev) => prev.map((i) => (i.key === key && i.qty > 1 ? { ...i, qty: i.qty - 1 } : i)));
    }, []);

    const remove = useCallback((key: string) => {
        setItems((prev) => prev.filter((i) => i.key !== key));
    }, []);

    /**
     * يستبدل بندًا بمحتواه الجديد — للطلب المخصَّص حين يُعدَّل قبل الدفع.
     *
     * ولا `remove` ثمّ `add`: تلك تُلحق البندَ بآخر السلّة فيقفز من مكانه
     * تحت يد الكاشير، وتُصفّر كميّته. والاستبدالُ في موضعه يُبقي الترتيب.
     *
     * ولا مخزونَ يُمسّ هنا: السلّةُ في الذاكرة، والرفُّ لا يَنقص إلا في
     * `completeSale` — فالتعديلُ قبل الدفع لا يترك أثرًا في الدفتر.
     */
    const replace = useCallback((key: string, next: Omit<CartItem, 'key' | 'qty' | 'note'>) => {
        setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...next } : i)));
    }, []);

    const setNote = useCallback((key: string, note: string) => {
        setItems((prev) => prev.map((i) => (i.key === key ? { ...i, note } : i)));
    }, []);

    const removeCoupon = useCallback(() => {
        // وسؤالٌ في الطريق لا يُعيد ما أُزيل
        couponAsk.current++;
        couponAsking.current = null;
        couponConfirmed.current = '';
        setCoupon(null);
        setCouponCode('');
        setCouponError('');
        setCouponLoading(false);
    }, []);

    const clear = useCallback(() => {
        setItems([]);
        removeCoupon();
        setRedeemActive(false);
        setRedeemDecided(false);
        // ‏والسلّةُ المعلّقة التي استُؤنفت تبقى معلّقةً عند الخادم كما كانت — لا تُتمّها بيعةُ غيرِها
        setResumeId(null);
    }, [removeCoupon]);

    /**
     * بدايةٌ نظيفة بعد بيعةٍ تمّت — السلّة **والزبون**.
     *
     * `clear` تُفرغ السلّة ويبقى الزبون: هذا صوابُ زرّ «إفراغ السلّة» — من
     * يُلغي أصنافًا لا يُلغي الزبون الواقف أمامه. لكنّه خطأٌ بعد البيع: يمشي
     * الزبون ويقف غيره، ويظلّ الاسم القديم معلّقًا في الشاشة. فتُقيَّد
     * البيعةُ التالية عليه، **وتُضاف نقاطُ ولائه إلى من لم يشترِ** — والنقاط
     * مالٌ يُستبدَل. ولا يُكتشف ذلك إلا حين يسأل صاحبها عن رصيدٍ ناقص.
     */
    const reset = useCallback(() => {
        clear();
        setCustomer(CASH_CUSTOMER);
        setCustomerId(null);
        setCustomerSearch('');
    }, [clear]);

    /* ------------------------------ الباركود ------------------------------ */

    const scanBarcode = useCallback(
        (code: string) => {
            const c = (code || '').trim();
            if (!c) return;
            // والماسح لا يستثني نفسه من الإيقاف ولا من القناة: صنفٌ لا يُباع هنا لا يدخل السلة
            const p = products.find(
                (x) =>
                    x.active !== false &&
                    x.pos_enabled !== false &&
                    ((x.barcode && String(x.barcode) === c) ||
                        (x.sku && String(x.sku).toLowerCase() === c.toLowerCase())),
            );
            if (!p) {
                onToast(t('لا يوجد منتج بهذا الباركود: :code', { code: c }), 'warning');
                setBarcode('');
                return;
            }
            add({ key: `p${p.id}`, id: p.id, name: p.label, price: p.price, image: p.image, stock: p.stock, tax: p.tax });
            setBarcode('');
        },
        [products, add, onToast, t],
    );

    /* ------------------------------ الكوبون ------------------------------ */

    /** سببُ سقوط الكوبون تحت حدّه — بلفظ الخادم نفسِه (`PosController::applyCoupon`) */
    const belowMinimum = (c: AppliedCoupon) =>
        t('الحد الأدنى للطلب :amount', { amount: money(Number(c.min_order ?? 0), currency) });

    /**
     * يسأل الخادمَ عن الكود للسلّة والزبون كما هما الآن.
     *
     * `manual`: الكاشيرُ ضغط «تطبيق» — فيُمحى خطؤه السابق ويُقال له «طُبّق».
     * وإعادةُ السؤال من تلقاء السلّة لا تقول شيئًا إن قُبل: ضجيجٌ مع كلّ نقرة.
     */
    const askCoupon = async (code: string, manual: boolean) => {
        const ask = ++couponAsk.current;
        couponAsking.current = { code, state: `${code}|${base}` };
        setCouponLoading(true);
        if (manual) setCouponError('');
        try {
            const res = await fetch('/pos/coupon', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...csrfHeaders(),
                    Accept: 'application/json',
                },
                /*
                 * والزبونُ يُرسل مع المعاينة.
                 *
                 * كودٌ حدُّه «مرّتان لكلّ زبون» يُقال عند السلّة لا بعد أن
                 * يُعلَن السعرُ للزبون. والمعاينةُ لا تحتسب استعمالًا —
                 * الاحتسابُ عند الدفع وحده (`CouponLimits::record`).
                 */
                body: JSON.stringify({ code, subtotal: base, customer_id: customerId, customer }),
            });
            const data = await res.json();
            // سؤالٌ أحدثُ سبقه، أو أُزيل الكوبون — فلا يُقرأ هذا الجواب
            if (ask !== couponAsk.current) return;
            if (!res.ok || !data.ok) {
                couponConfirmed.current = '';
                setCoupon(null);
                setCouponError(data.error || t('تعذّر تطبيق الكوبون'));
                return;
            }
            couponConfirmed.current = `${data.code}|${base}`;
            setCoupon({ code: data.code, type: data.type, value: data.value, min_order: Number(data.min_order ?? 0) });
            setCouponCode(data.code);
            setCouponError('');
            if (manual) onToast(data.message || t('تم تطبيق الكوبون'), 'success');
        } catch {
            if (ask !== couponAsk.current) return;
            // والكوبونُ المطبَّق يبقى: الدفعُ يفحصه على كلّ حال، والانقطاعُ ليس رفضًا
            setCouponError(t('تعذّر الاتصال. حاول مرة أخرى.'));
        } finally {
            if (ask === couponAsk.current) {
                couponAsking.current = null;
                setCouponLoading(false);
            }
        }
    };
    /*
     * أحدثُ نسخةٍ منه — بمجموعها وزبونها الآن.
     *
     * المؤقّتُ والمؤثّراتُ تناديه من هنا، فلا تتبدّل هي مع كلّ رسم: الصفحةُ
     * ترسل `onToast` دالّةً جديدةً في كلّ رسم، ومؤقّتٌ يتبعها يبدأ عدَّه من جديد
     * مع كلّ حرفٍ في خانة البحث.
     */
    const ask = useRef(askCoupon);
    ask.current = askCoupon;

    const applyCoupon = useCallback(
        async (codeArg?: string) => {
            const code = (codeArg ?? couponCode ?? '').trim();
            if (!code) return;
            await ask.current(code, true);
        },
        [couponCode],
    );

    /**
     * ═══ والسلّةُ إذا تبدّل مجموعُها يُعاد سؤالُ الخادم حين تهدأ ═══
     *
     * الخصمُ يتبع المجموعَ في الحال، والحدُّ الأدنى يُحكم به في الحال
     * (`couponShort`). وما سواه لا يعرفه إلّا الخادم: كودٌ نفدت مرّاتُه من صندوقٍ
     * آخر، أو أوقفه صاحبُ المحلّ، أو انتهى عند منتصف الليل والوردية مفتوحة.
     *
     * فيُسأل مرّةً حين تهدأ السلّة (`COUPON_SETTLE_MS`) — لا مع كلّ نقرة — وعن
     * مجموعٍ لم يؤكّده من قبل. وما زال تحت حدّه حين هدأت يُسقط بلا سؤال:
     * الجوابُ معروف، وسببُه يبقى للكاشير.
     *
     * والملاحظةُ والزبونُ لا يبدّلان المجموع، فلا يمرّان من هنا — والزبونُ له
     * سؤالُه في حينه أدناه.
     */
    useEffect(() => {
        if (!coupon) return;

        const state = `${coupon.code}|${base}`;
        if (couponConfirmed.current === state) return;

        const timer = setTimeout(() => {
            // سؤالٌ في الطريق عن الحال نفسِه يكفي
            if (couponAsking.current?.state === state) return;

            if (base < Number(coupon.min_order ?? 0)) {
                couponAsk.current++;
                couponAsking.current = null;
                couponConfirmed.current = '';
                setCoupon(null);
                setCouponLoading(false);
                setCouponError(belowMinimum(coupon));
                return;
            }

            void ask.current(coupon.code, false);
        }, COUPON_SETTLE_MS);

        return () => clearTimeout(timer);
    }, [coupon, base]);

    /**
     * ═══ وتغييرُ الزبون يُعيد فحصَ الكوبون في حينه ═══
     *
     * الكودُ قد يكون محدودًا «مرّتين لكلّ زبون». فلو طبّقه الكاشيرُ على أحمد
     * ثمّ بدّل الزبونَ إلى محمّد لَبقي خصمُ أحمد معروضًا على فاتورة محمّد —
     * ويُردّ عند الدفع بعد أن أُعلن السعر. وإن كان محمّدٌ قد بلغ حدَّه فالخصمُ
     * يُسقط هنا ويُقال السبب، لا عند الدرج.
     *
     * والنداءُ هو نداءُ المعاينة نفسُه: الخادمُ يقول، والشاشةُ لا تفترض. وهو
     * لا يحتسب استعمالًا — الاحتسابُ عند الدفع وحدَه. والدفعُ يُعيد الفحصَ
     * مرّةً أخيرةً على كلّ حال، فنجاحُ المعاينة ليس إذنًا.
     *
     * ويُسأل في الحال لا حين تهدأ السلّة. والكودُ الذي ما زال سؤالُه في الطريق
     * — ضغط «تطبيق» ثمّ بدّل الزبونَ قبل الجواب — يُسأل عنه للجديد كذلك،
     * والسؤالُ الجديد يُبطل ما قبله: لا يصل جوابُ أحمد فيُطبَّق على محمّد.
     */
    const couponCustomer = useRef<string>(`${customerId ?? ''}|${customer}`);

    useEffect(() => {
        const now = `${customerId ?? ''}|${customer}`;

        if (couponCustomer.current === now) {
            return;
        }

        couponCustomer.current = now;

        const code = couponAsking.current?.code ?? coupon?.code;

        if (!code) {
            return;
        }

        void ask.current(code, false);
    }, [customerId, customer, coupon]);

    /**
     * إعادة تطبيق كوبون الطلب المستأنف — مرة واحدة عند فتح السلة.
     *
     * التعليق يحفظ الكود لا قيمة الخصم، فنسأل الخادم من جديد: الكوبون قد
     * يكون انتهى أو نفدت مرات استخدامه بين التعليق والاستكمال. وإن رُفض
     * ظهر سبب الرفض للكاشير بدل أن يختفي الخصم صامتًا.
     */
    const resumedCoupon = useRef(false);
    useEffect(() => {
        const code = resume?.coupon_code;
        if (!code || resumedCoupon.current || items.length === 0) return;
        resumedCoupon.current = true;
        void applyCoupon(code);
    }, [resume, items.length, applyCoupon]);

    /* ------------------------------ العملاء ------------------------------ */

    const chosenId = useRef<number | null>(null);
    const selectCustomer = useCallback((name: string, id: number | null = null) => {
        setCustomer(name);
        setCustomerId(id);
        setCustomerSearch('');
        setBlockOverrideReason('');
        chosenId.current = id;

        /*
         * ═══ والمختارُ يُسأل عنه كما هو الآن — ولا يُنتظر ═══
         *
         * نقاطُه وحظرُه ولغتُه قد تغيّرت منذ فُتح الصندوق (بيعةٌ في جهازٍ آخر،
         * أو تنبيهٌ كُتب في اللوحة). فيُسأل الخادم بلا أن يتوقّف البيع: يصل
         * الجوابُ فيُكتب فوق الصفّ، ولا يصل (لا اتّصال) فيبقى ما في الجهاز.
         * وعميلٌ حُذف منذ فُتح الصندوق يُرفع من القائمة، ويعود البيعُ نقديًّا
         * إن كان ما زال المختار — لا يُكتب بيعٌ على عميلٍ لم يعد موجودًا.
         */
        if (id === null || customersScope === null || !navigator.onLine) return;

        freshCustomer(id)
            .then((row) => {
                if (row === null) {
                    touched.current.set(id, { at: Date.now(), gone: true });
                    setCustomers((prev) => prev.filter((c) => c.id !== id));
                    if (chosenId.current === id) {
                        setCustomer(CASH_CUSTOMER);
                        setCustomerId(null);
                        chosenId.current = null;
                        onToast(t('هذا العميل لم يعد موجودًا — عاد البيع نقديًّا'), 'warning');
                    }
                    return;
                }
                const fresh = toPosCustomer(row);
                patchCustomer(id, { ...fresh, context: fresh.context });
            })
            .catch(() => {
                /* لا اتّصال أو خادمٌ لم يُجب — يبقى ما في الجهاز، والبيعُ لا ينتظر */
            });
    }, [customersScope, onToast, patchCustomer, t]);

    /** يضيف عميلًا ثم يحدّده للطلب الجاري بلا إعادة تحميل تُفقد السلة */
    const addCustomer = useCallback(
        async (form: HTMLFormElement): Promise<boolean> => {
            const fd = new FormData(form);
            const name = (fd.get('name') || '').toString().trim();
            if (!name) {
                onToast(t('أدخل اسم العميل'), 'warning');
                return false;
            }
            if (!fd.get('language')) {
                onToast(t('اختر لغة رسائل واتساب للعميل'), 'warning');
                return false;
            }
            // الرقمُ يُسأل قبل الإرسال بقاعدة الخادم نفسِها (`CustomerPhone`) — والخادمُ يسأل ثانيةً
            const phoneWhy = phoneRefusal((fd.get('phone') || '').toString());
            if (phoneWhy) {
                onToast(t(phoneWhy), 'warning');
                return false;
            }
            try {
                const res = await fetch(form.action, {
                    method: 'POST',
                    headers: { ...csrfHeaders(), Accept: 'application/json' },
                    body: fd,
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok || !data.ok) {
                    onToast(data.message || t('تعذّر إضافة العميل'), 'danger');
                    return false;
                }
                const c = data.customer;
                const added: PosCustomer = { id: c.id, name: c.name, name_en: c.name_en ?? null, label: c.label || c.name, phone: c.phone || '', points: 0, language: c.language ?? null };
                touched.current.set(c.id, { at: Date.now(), added });
                setCustomers((prev) => [added, ...prev.filter((x) => x.id !== c.id)]);
                setCustomer(c.name);
                setCustomerId(c.id);
                setCustomerSearch('');
                form.reset();
                onToast(t('تم إضافة العميل وتحديده للطلب'), 'success');
                return true;
            } catch {
                onToast(t('تعذّر الاتصال. حاول مرة أخرى.'), 'danger');
                return false;
            }
        },
        [onToast],
    );

    /* ------------------ صمود الانقطاع: طابور محلي (outbox) ------------------ */

    /** ‏العدّادُ والقائمةُ كما على الجهاز الآن — بعد كلّ كتابة، ومن كلّ تبويب */
    const refresh = useCallback(() => setPending(readOutbox()), []);

    const sendOne = useCallback(
        async (
            payload: Record<string, unknown>,
            /** بيعةٌ اكتملت عند الصندوق وتُرسل من الطابور — لا تُردّ لأجل النقاط */
            replay = false,
            /** ‏مهلةٌ لطلب الطابور: خادمٌ لا يردّ لا يُمسك الجولةَ كلَّها — والبيعةُ تُعاد بمعرّفها */
            timeoutMs?: number,
        ): Promise<SendResult> => {
            const abort = timeoutMs ? new AbortController() : null;
            const timer = abort ? setTimeout(() => abort.abort(), timeoutMs) : null;
            setLastTry(Date.now());
            try {
                const res = await fetch('/pos/checkout', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        ...csrfHeaders(),
                        Accept: 'application/json',
                    },
                    body: JSON.stringify(replay ? { ...payload, replay: true } : payload),
                    ...(abort ? { signal: abort.signal } : {}),
                });
                if (res.ok) {
                    const d = await res.json();
                    return {
                        ok: true,
                        status: res.status,
                        invoice: d.invoice,
                        points: d.points_earned || 0,
                        redeemed: d.points_redeemed || 0,
                        /*
                         * و`null` تعني «لم يُردّ رصيد» لا «صفر».
                         *
                         * الردُّ المكرَّر (بيعةٌ أُعيد رفعها) لا يحمل نقاطًا:
                         * لم يُخصم شيءٌ جديد. وصفرٌ يُكتب فوق رصيدٍ قائم
                         * يقول للكاشير إنّ العميل أنفق نقاطه كلَّها.
                         */
                        balance: typeof d.points_balance === 'number' ? d.points_balance : null,
                        total: typeof d.total === 'number' ? d.total : undefined,
                        portal: typeof d.portal?.url === 'string' ? d.portal : null,
                    };
                }
                /*
                 * ‏419 جلسةٌ انتهت (انقطاعٌ أطول من عمر الجلسة، أو خروجٌ)
                 * و401 لا دخول: لا عيبَ في البيعة نفسِها. فلا تُردّ ولا تُحذف —
                 * تبقى في الطابور بمعرّفها حتى يدخل الكاشيرُ من جديد.
                 */
                if (res.status === 419 || res.status === 401) {
                    return { ok: false, session: true, status: res.status, error: t('انتهت جلسة الصندوق — سجّل الدخول من جديد') };
                }
                // ‏403: هذا المستخدمُ أو الجهازُ لا يملك البيع — تبقى حتى مستخدمٍ مخوّل
                if (res.status === 403) {
                    return { ok: false, forbidden: true, status: res.status, error: t('هذا المستخدم أو الجهاز لا يملك البيع — يدخل مستخدمٌ مخوّل') };
                }
                // 422 بيانات مرفوضة — إعادة المحاولة وحدها لا تُصلحها.
                // نستخرج السبب: الخادم يرفض هنا نقص المخزون وصنفًا غير معروف،
                // وإسقاط البيع صامتًا يترك الكاشير بلا تفسير.
                // 409 تعارضٌ: لا يُحكم به قبل أن يُسأل سجلُّ الخادم (`flushOutbox`)
                if (res.status === 422 || res.status === 409) {
                    let error = '';
                    let fields: string[] = [];
                    let loyalty: { balance: number; points: number; discount: number; reason: string | null; settings: LoyaltySettings } | undefined;
                    let totals: { total: number; shown: number; stale_screen: boolean } | undefined;
                    try {
                        const d = await res.json();
                        error = Object.values(d?.errors ?? {}).flat().join(' · ') || d?.message || '';
                        fields = Object.keys(d?.errors ?? {});
                        loyalty = d?.loyalty ?? undefined;
                        totals = d?.totals ?? undefined;
                    } catch {
                        /* رد بلا JSON — نكتفي برسالة عامة */
                    }
                    return { ok: false, drop: true, status: res.status, error: error || t('تعذّر إتمام البيع'), fields, loyalty, totals };
                }
                return { ok: false, status: res.status, error: t('خطأ في الخادم (:status)', { status: res.status }) };
            } catch {
                return { ok: false, status: null, error: t('لا اتصال بالخادم') }; // خطأ شبكة → يبقى في الطابور
            } finally {
                if (timer) clearTimeout(timer);
            }
        },
        [],
    );

    /**
     * ‏سجلُّ الخادم بمعرّفات البيعات: أيُّها كتبها، وبأيّ فاتورةٍ ومبلغ.
     *
     * يُسأل قبل أن يُحكم على بيعةٍ بأنّها مردودة، وقبل أن تُعاد بيعةٌ فشلت من قبل:
     * خادمٌ كتبها ثمّ ضاع ردُّه (500 بعد الحفظ، أو انقطاعٌ في الطريق) يقول ذلك
     * هنا، فتُحذف من الطابور بفاتورتها ولا تُرسل ثانيةً. و`null` = لم يُعرف.
     */
    const checkSaved = useCallback(async (uuids: string[]): Promise<Record<string, { invoice: string; total: number | null }> | null> => {
        if (!uuids.length) return {};
        setLastTry(Date.now());
        try {
            const res = await fetch('/pos/outbox/status', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', ...csrfHeaders() },
                body: JSON.stringify({ uuids }),
            });
            if (!res.ok) return null;
            const d = await res.json();
            if (!d || typeof d.saved !== 'object' || d.saved === null) return null;

            return d.saved as Record<string, { invoice: string; total: number | null }>;
        } catch {
            return null;
        }
    }, []);

    /** ‏تكتب بيعةً واحدة في الطابور بعد أن يُقرأ من جديد — `null` تحذفها لأنّ الخادمَ كتبها */
    const settle = useCallback(
        (uuid: string, next: OutboxEntry | null) => {
            // ‏بمعرّفها وحدها: لا تُقرأ القائمةُ وتُكتب كلُّها فتمحو ما كتبه تبويبٌ آخر الآن
            if (next) replaceSale(uuid, next);
            else dropSale(uuid);
            refresh();
        },
        [refresh],
    );

    const recordSynced = useCallback((entry: OutboxEntry, invoice: string | null, total: number | null) => {
        // ‏بيعةُ غيره وصلت باسم بائعها — لا تُعرض فاتورتُها ولا مبلغُها لمن أرسلها
        if (!visibleTo(entry, viewerRef.current)) return;
        const expected = typeof entry.payload.expected_total === 'number' ? entry.payload.expected_total : null;
        setSynced((list) => [{ uuid: entry.uuid, invoice, total, expected, at: Date.now() }, ...list.filter((s) => s.uuid !== entry.uuid)].slice(0, 20));
    }, []);

    const markSending = useCallback((uuid: string, on: boolean) => {
        if (on) inFlight.current.add(uuid);
        else inFlight.current.delete(uuid);
        setSending(new Set(inFlight.current));
    }, []);

    /**
     * ‏ما يعنيه ردُّ الخادم لبيعةٍ من الطابور — `stop` يوقف الجولة.
     *
     * `entry` هي البيعةُ كما تُكتب بعد الردّ (إعادةُ الإرسال باليد تمرّرها بلا
     * أثر محاولاتها السابقة)، و`blocked` ما تتعلّق به البيعاتُ التي لم تصل بعد.
     */
    const handleReply = useCallback(
        async (entry: OutboxEntry, res: SendResult, blocked: Set<string>): Promise<'continue' | 'stop'> => {
            const { onToast, t } = latest.current;
            const now = Date.now();
            const last = { status: res.status ?? null, error: res.error ?? '', at: now };
            const outcome = res.ok ? 'ok' : classify(res.status ?? null);

            if (outcome === 'ok') {
                settle(entry.uuid, null);
                recordSynced(entry, res.invoice ?? null, res.total ?? null);
                pause.current = { until: 0, failures: 0 };
                setSessionLost(false);
                setForbidden(false);

                return 'continue';
            }
            if (outcome === 'session' || outcome === 'forbidden') {
                // ‏البيعاتُ كلُّها باقية، وتُرسل بعد الدخول بمعرّفاتها نفسِها — ولا تُطرق البقيّةُ بجلسةٍ لا تملك البيع
                settle(entry.uuid, { ...entry, last });
                // ‏ولا تُطرق كلَّ نبضةٍ بجلسةٍ لا تُقبل — نصفُ دقيقة، والدخولُ يفتح صفحةً جديدة
                pause.current = { until: now + 30_000, failures: pause.current.failures };
                const flag = outcome === 'session' ? setSessionLost : setForbidden;
                flag((was) => {
                    if (!was) {
                        onToast(
                            outcome === 'session'
                                ? t('انتهت جلسة الصندوق — سجّل الدخول ليُرسَل ما على الجهاز من طلبات معلّقة')
                                : t('هذا المستخدم أو الجهاز لا يملك البيع — يدخل مستخدمٌ مخوّل ليُرسَل ما على الجهاز'),
                            'danger',
                        );
                    }
                    return true;
                });

                return 'stop';
            }
            if (outcome === 'refused' || outcome === 'conflict') {
                // ‏سجلُّ الخادم أوّلًا: لا يُحكم على بيعةٍ بأنّها مردودةٌ أو مكرَّرة قبل أن يُسأل عنها
                const known = await checkSaved([entry.uuid]);
                const saved = known?.[entry.uuid];
                if (saved) {
                    settle(entry.uuid, null);
                    recordSynced(entry, saved.invoice, saved.total ?? null);

                    return 'continue';
                }
                const held = {
                    status: res.status ?? 422,
                    error: res.error || (outcome === 'conflict' ? t('تعارضٌ مع الخادم') : t('تعذّر إتمام البيع')),
                    at: now,
                    fields: res.fields ?? [],
                };
                // ‏وما قاله السجلّ: أجاب فلم يجدها — أو لم يُجب، فلا يُقال «لم يجدها»
                const checked = known ? { at: now, found: false } : entry.checked;
                settle(entry.uuid, { ...entry, held, last, ...(checked ? { checked } : {}) });
                onToast(t('طلب مُعلّق رُفض وبقي على الجهاز للمراجعة: :error', { error: held.error }), 'danger');

                return 'continue';
            }
            if (outcome === 'server') {
                // ‏خطأٌ في هذه البيعة وحدها: تُعاد بتأخيرٍ يتضاعف، وما يتعلّق بها ينتظر خلفها، والمستقلّةُ تمضي
                const attempts = (entry.attempts ?? 0) + 1;
                if (attempts < MAX_AUTO_ATTEMPTS) {
                    // ‏ستُعاد: ما يتعلّق بها ينتظر خلفها حفظًا للترتيب — والعالقةُ لا توقف أحدًا
                    keysOf(entry).forEach((k) => blocked.add(k));
                    settle(entry.uuid, { ...entry, attempts, last, nextAt: now + entryDelay(attempts) });

                    return 'continue';
                }
                const known = await checkSaved([entry.uuid]);
                const saved = known?.[entry.uuid];
                if (saved) {
                    settle(entry.uuid, null);
                    recordSynced(entry, saved.invoice, saved.total ?? null);

                    return 'continue';
                }
                const { nextAt: _n, ...rest } = entry;
                const checked = known ? { at: now, found: false } : entry.checked;
                settle(entry.uuid, { ...rest, attempts, last, stuck: true, ...(checked ? { checked } : {}) });
                onToast(t('طلب مُعلّق يتكرّر عليه خطأ الخادم — بقي على الجهاز للمراجعة'), 'danger');

                return 'continue';
            }

            // ‏الخادمُ كلُّه غائب أو لا اتّصال: البيعةُ كما هي، والطابورُ ينتظر مدّةً تطول ولا يُطرق كلَّ نبضة
            settle(entry.uuid, { ...entry, last });
            const failures = pause.current.failures + 1;
            pause.current = { until: now + pauseDelay(failures), failures };

            return 'stop';
        },
        [settle, recordSynced, checkSaved],
    );

    /** ‏تُعلَم الشاشةُ مرّةً لكلّ جولة — لا رسالةٌ وإعادةُ تحميلٍ للأصناف لكلّ بيعة */
    const announce = useCallback(
        (count: number) => {
            if (!count) return;
            const { onToast, onSynced, t } = latest.current;
            onToast(count === 1 ? t('تمت مزامنة طلب مُعلّق ✓') : t('تمت مزامنة :n طلبات معلّقة ✓', { n: count }), 'success');
            onSynced?.();
        },
        [],
    );

    const flushOutbox = useCallback(async () => {
        if (flushing.current || !navigator.onLine || Date.now() < pause.current.until) return;
        // بيعة قيد الإرسال الآن ليست بيعة عالقة: البيع يُكتب في الطابور قبل
        // إرساله (حتى لا يضيع لو انطفأ الجهاز)، فلو صادف النبض تلك النافذة
        // أعاد إرسال الطلب نفسه — يردّه الخادم مقبولًا لتكرّر المعرّف، فيظهر
        // للكاشير «تمت مزامنة طلب مُعلّق» في بيعة عادية متصلة.
        // وما ردّه الخادمُ لسببٍ في بياناته ينتظر يدًا — لا يُعاد إرسالُه كلَّ نبضة
        const ready = due(readOutbox().filter((e) => !inFlight.current.has(e.uuid) && ownEntry(e)), Date.now());
        if (!ready.length) return;

        flushing.current = true;
        let count = 0;
        try {
            await withQueueLock(async () => {
                // ‏وما فشل من قبل يُسأل عنه سجلُّ الخادم أوّلًا — لعلّه كتبه ولم يصل ردُّه
                const retried = ready.filter((e) => (e.attempts ?? 0) > 0 || e.last);
                const answer = retried.length ? await checkSaved(retried.map((e) => e.uuid)) : null;
                const known = answer ?? {};
                const askedAt = Date.now();
                const asked = new Set(answer ? retried.map((e) => e.uuid) : []);
                const blocked = new Set<string>();

                for (const listed of ready) {
                    /*
                     * ‏والطابورُ يُقرأ من جديد قبل كلّ بيعة وكلّ كتابة: بيعةٌ تُتمّ
                     * على الشاشة أثناء هذا الإرسال تُكتب فيه، ونسخةٌ قُرئت قبلها تمحوها.
                     */
                    const stored = storedSale(listed.uuid);
                    if (!stored || stored.held || stored.stuck || inFlight.current.has(stored.uuid)) continue;
                    // ‏سُئل عنها السجلُّ في هذه الجولة فلم يجدها — يُكتب معها ما يُكتب بعد ردّها
                    const entry: OutboxEntry = asked.has(stored.uuid) && !known[stored.uuid] ? { ...stored, checked: { at: askedAt, found: false } } : stored;
                    if (dependsOn(entry, blocked)) {
                        keysOf(entry).forEach((k) => blocked.add(k));
                        continue;
                    }
                    const saved = known[entry.uuid];
                    if (saved) {
                        settle(entry.uuid, null);
                        recordSynced(entry, saved.invoice, saved.total ?? null);
                        count++;
                        continue;
                    }

                    // من الطابور: بيعةٌ اكتملت ودُفع ثمنُها — يكتبها الخادمُ كما قُبضت (`replay`)
                    markSending(entry.uuid, true);
                    let res: SendResult;
                    try {
                        res = await sendOne(entry.payload, true, REPLAY_TIMEOUT);
                    } finally {
                        markSending(entry.uuid, false);
                    }
                    if (res.ok) count++;
                    if ((await handleReply(entry, res, blocked)) === 'stop') break;
                }
            });
        } finally {
            flushing.current = false;
            announce(count);
        }
    }, [sendOne, checkSaved, settle, recordSynced, markSending, handleReply, announce, ownEntry]);

    /**
     * ‏إعادةُ إرسال بيعةٍ باليد (مردودةٍ أو عالقة) — بمعرّفها نفسِه وحمولتها كما قُبضت.
     *
     * يُسأل السجلُّ أوّلًا، ولا تُرسل والطابورُ يُرسل غيرَها (ضغطتان لا تصيران
     * طلبين)، ولا من تبويبٍ آخر في الوقت نفسِه (`withQueueLock`). وإن ردّها
     * الخادمُ ثانيةً بقيت بالسبب الجديد؛ وإن كتبها ردّ فاتورتَها الأولى.
     */
    const retryOne = useCallback(
        async (uuid: string) => {
            if (flushing.current || inFlight.current.has(uuid)) return;
            const stored = storedSale(uuid);
            // ‏وبيعةُ غيره لا تُعاد باليد ممّن لا يرى تفاصيلها
            if (!stored || !ownEntry(stored) || !visible(stored)) return;

            flushing.current = true;
            let ok = false;
            try {
                await withQueueLock(async () => {
                    const entry = storedSale(uuid);
                    if (!entry) return;
                    markSending(uuid, true);
                    try {
                        const known = await checkSaved([uuid]);
                        const saved = known?.[uuid];
                        if (saved) {
                            settle(uuid, null);
                            recordSynced(entry, saved.invoice, saved.total ?? null);
                            ok = true;

                            return;
                        }
                        const res = await sendOne(entry.payload, true, REPLAY_TIMEOUT);
                        ok = !!res.ok;
                        // ‏يدٌ أعادتها: تبدأ عدَّ محاولاتها من جديد، والبيعةُ نفسُها كما كُتبت — ومعها ما قاله السجلّ
                        const asked = known ? { ...fresh(entry), checked: { at: Date.now(), found: false } } : fresh(entry);
                        await handleReply(asked, res, new Set());
                    } finally {
                        markSending(uuid, false);
                    }
                });
            } finally {
                flushing.current = false;
                announce(ok ? 1 : 0);
            }
        },
        [ownEntry, visible, markSending, checkSaved, settle, recordSynced, sendOne, handleReply, announce],
    );
    /** الاسمُ الأوّل لإعادة الإرسال باليد — يبقى لمن يناديه */
    const retryHeld = retryOne;

    useEffect(() => {
        const goOnline = () => {
            setOnline(true);
            // ‏عادت الشبكةُ نفسُها: انتظارٌ بدأ لانقطاعها لا يُمسك الطابورَ بعدها
            pause.current = { until: 0, failures: 0 };
            void flushOutbox();
        };
        const goOffline = () => setOnline(false);
        window.addEventListener('online', goOnline);
        window.addEventListener('offline', goOffline);
        // نبض: يلتقط عودة الاتصال حتى لو لم يُطلَق حدث online
        const beat = setInterval(() => {
            setOnline(navigator.onLine);
            void flushOutbox();
        }, 8000);
        void flushOutbox();

        return () => {
            window.removeEventListener('online', goOnline);
            window.removeEventListener('offline', goOffline);
            clearInterval(beat);
        };
    }, [flushOutbox]);

    /*
     * ‏وما كتبه تبويبٌ آخر للصندوق على هذا الجهاز يظهر هنا دون تحميل الصفحة.
     *
     * مئةُ بيعةٍ يُرسلها الآخرُ مئةُ حدث — فتُجمع في قراءةٍ واحدة بعد هدوئها.
     */
    useEffect(() => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const onStorage = (e: StorageEvent) => {
            if (!isQueueKey(e.key)) return;
            clearTimeout(timer);
            timer = setTimeout(refresh, 150);
        };
        window.addEventListener('storage', onStorage);
        setRoom(roomLeft());

        return () => {
            window.removeEventListener('storage', onStorage);
            clearTimeout(timer);
        };
    }, [refresh]);

    /*
     * ‏وبيعةٌ بقيت على الجهاز: يُطلب من المتصفّح مرّةً ألّا يمحو تخزينَه حين تضيق
     * مساحتُه (`navigator.storage.persist`). لا قبلها — طلبٌ بلا سببٍ يُزعج — ولا
     * مع كلّ بيعة. وليس وعدًا: مسحُ بيانات المتصفّح يمحوها مهما أُذن.
     */
    const hasUnconfirmed = pending.some((e) => ownEntry(e));
    const askedToKeep = useRef(false);
    useEffect(() => {
        if (!hasUnconfirmed || askedToKeep.current) return;
        askedToKeep.current = true;
        void keepStorage().then(setPersisted);
    }, [hasUnconfirmed]);

    /** يحفظ البيع محليًا أولًا ثم يحاول رفعه — لا ينتظر الشبكة لإتمامه */
    const checkoutSale = useCallback(
        /*
         * `details` تفاصيل طلب الورد — اختياريّة كلّها.
         *
         * تُضمّ إلى الحمولة كما هي ولا تُحسب منها قيمة: الخادم يتحقّق منها
         * ويقرّر الإلزام (التوصيل يلزمه مستلِمٌ وعنوان). وتدخل الطابور مع
         * البيعة، فبيعةٌ سُجّلت بلا اتصال ترفع موعدها ومستلِمها معها عند
         * عودة الشبكة — ولا تصل ناقصةً بعد ساعة.
         */
        async (method: string, details?: Record<string, unknown>): Promise<CheckoutResult> => {
            if (needsLanguage) {
                onToast(t('اختر لغة رسائل واتساب للعميل قبل إتمام البيع.'), 'warning');
                return { synced: false, invoice: null, points: 0, rejected: true };
            }
            if (blocked && blockOverrideReason.trim() === '') {
                onToast(t('البيع لهذا العميل موقوف.'), 'danger');
                return { synced: false, invoice: null, points: 0, rejected: true };
            }
            // ‏سلّةٌ لم تُحفظ في محاولتها السابقة تُرسل بمعرّفها نفسِه (`unkept`)
            const id = unkept.current?.sig === cartSig ? unkept.current.id : uuid();
            const payload = {
                client_uuid: id,
                items: items.map((i) => ({
                    id: i.id ?? null,
                    addon_id: i.addon_id ?? null,
                    // المقاس بمعرّفه لا بسعره: الخادم يقرأ السعر من القاعدة
                    variant_id: i.variant_id ?? null,
                    addons: (i.addons ?? []).map((a) => ({ addon_id: a.addon_id, qty: a.qty })),
                    name: i.name,
                    price: i.price,
                    qty: i.qty,
                    note: i.note ?? '',
                    // الطلبُ المخصَّص — الخادمُ يقرأ منه السعرَ والموادّ، ويحسب التكلفة بنفسه
                    custom: i.custom ?? null,
                    // موسمُ البند كما اختير — والخادمُ يقرّر (SeasonSales::attribute)
                    season_id: i.season_id ?? null,
                })),
                customer,
                customer_id: customerId,
                customer_language: selectedCustomer?.language ?? null,
                block_override_reason: blocked && blockOverrideReason.trim() !== '' ? blockOverrideReason.trim() : null,
                payment_method: method,
                // الخصم والضريبة والإجمالي تُحتسب خادميًا من أسعار القاعدة؛
                // ما يلي معروض للمستخدم فقط ولا يُقيَّد كما هو
                delivery_fee: 0,
                resume_id: resumeId,
                // الكودُ الذي يخصم على الشاشة وحدَه — وما نزلت السلّةُ تحت حدّه لا يُرسل
                coupon_code: activeCoupon?.code ?? null,
                redeem_points: redeemPointsUsed,
                // وما عُرض على الكاشير خصمًا لها — فإن حسب الخادمُ غيرَه ردّها ومعها العرضُ الصحيح
                redeem_discount: redeemPointsUsed > 0 ? redeemDiscount : null,
                /*
                 * وما يقرؤه الكاشيرُ إجماليًّا — فإن كتب الخادمُ غيرَه ردّ البيعةَ
                 * ومعها المبلغُ الصحيح (`assertScreenTotal`). وما أكّده الكاشيرُ
                 * بعد ردٍّ يُرسل هو، ما دامت السلّةُ لم تتغيّر.
                 */
                expected_total: confirmedTotal !== null && confirmedTotal.sig === cartSig ? confirmedTotal.total : total,
                // ومتى اكتملت عنده، وبأيّ قواعد نقاطٍ حسب — لبيعةٍ تصل بعد انقطاع (`reviewOffline`)
                queued_at: Date.now(),
                loyalty_rules: redeemPointsUsed > 0 ? loyaltyRules : null,
                ...(details ?? {}),
                /*
                 * ‏وتذكرةُ من أتمّها — فإن وصلت من الطابور كتبها الخادمُ باسمه لا
                 * باسم من أرسلها (`TillTicket`). بعد التفاصيل: لا يكتب فوقها حقلٌ منها.
                 */
                ...(ticket.current.token ? { till_ticket: ticket.current.token, till_ticket_seen: ticket.current.seen } : {}),
            };

            /*
             * ═══ على الجهاز أوّلًا — ويُقرأ بعد كتابته ═══
             *
             * فإن انطفأ الجهازُ أو انقطع الطريقُ قبل الردّ فالبيعةُ محفوظة. ومساحةٌ
             * ممتلئة لا توقف البيع: يُرسل كما هو، فإن كتبه الخادمُ فهو بيعٌ كأيّ بيع.
             */
            const kept = keepSale({
                uuid: id,
                payload,
                at: Date.now(),
                ...(customersScope !== null ? { business: customersScope } : {}),
                // ‏ومن باعها كما يراه الجهاز — للعرض وحده (`visibleTo`)، والخادمُ يقرأ التذكرة
                ...(viewer ? { by: { user: viewer.user, cashier: viewer.cashier } } : {}),
            });
            if (kept) {
                // ‏حُفظت بمعرّفها: سلّةٌ مثلُها بعدها بيعةٌ أخرى بمعرّفٍ جديد
                unkept.current = null;
                refresh();
            }
            // ‏ولم تتّسع لها المساحة: يُقال في الشاشة الآن، قبل أن تُحتاج بلا اتّصال
            else setRoom(roomLeft());

            // مُعلَّم كجارٍ حتى لا يلتقطه نبض الطابور ويُرسله مرّة ثانية
            inFlight.current.add(id);
            let res: Awaited<ReturnType<typeof sendOne>>;
            try {
                res = await sendOne(payload);
            } finally {
                inFlight.current.delete(id);
            }

            if (res.ok || res.drop) {
                if (kept) {
                    dropSale(id);
                    refresh();
                }
                unkept.current = null;
            }
            // ‏كُتبت أو حُفظت في الطابور بمعرّف سلّتها المعلّقة: انتهت — وما بعدها بيعةٌ مستقلّة
            if (res.ok || (kept && !res.drop)) setResumeId(null);
            /*
             * ═══ ولم يحفظها الجهازُ ولم يكتبها الخادم: ليست بيعةً بعد ═══
             *
             * لا تُقال «حُفظت وستُرسل». تبقى ورقةُ الدفع والسلّة، ويُقال لماذا،
             * والضغطةُ التالية للسلّة نفسِها بمعرّفها نفسِه — فإن كان الخادمُ
             * كتبها ولم يصل ردُّه ردّ فاتورتَها الأولى.
             */
            if (!kept && !res.ok && !res.drop) {
                unkept.current = { sig: cartSig, id };
                setOnline(navigator.onLine);
                onToast(t('لم تُحفظ البيعة: مساحة التخزين في هذا المتصفح لا تتسع لها، ولم يؤكدها الخادم. لا تعدّها مسجّلة — أعد المحاولة حين يعود الاتصال.'), 'danger');

                return { synced: false, invoice: null, points: 0, rejected: true, notSaved: true };
            }
            // ‏وبقيت على الجهاز تنتظر: يُقاس ما بقي من مساحته
            if (kept && !res.ok && !res.drop) setRoom(roomLeft());
            /*
             * ‏والجلسةُ انتهت والزبونُ واقف: البيعةُ تبقى في الطابور كبيعةٍ بلا
             * اتّصال (كما يُفعل بـ401)، وتُرسل بعد الدخول بمعرّفها — لا تُردّ
             * فيُعيد الكاشيرُ تحميلَ الصفحة ويفقد سلّته.
             */
            if (res.session) {
                setSessionLost((was) => {
                    if (!was) onToast(t('انتهت جلسة الصندوق — سجّل الدخول ليُرسَل ما على الجهاز من طلبات معلّقة'), 'danger');
                    return true;
                });
            }
            // ‏ولا يملك البيعَ مَن على الصندوق (403): تبقى في الطابور كما كانت، ويُقال لماذا
            if (res.forbidden) {
                setForbidden((was) => {
                    if (!was) onToast(t('هذا المستخدم أو الجهاز لا يملك البيع — يدخل مستخدمٌ مخوّل ليُرسَل ما على الجهاز'), 'danger');
                    return true;
                });
            }
            if (res.ok) {
                /*
                 * ═══ ورصيدُ نقاطه يُصحَّح في الحال ═══
                 *
                 * `customers` حالةٌ محليّة تُملأ مرّةً عند فتح الشاشة، وما
                 * يُجلب بعد البيع هو المنتجات وحدها. فكان الرصيدُ يبقى كما
                 * كان قبل الخصم: يُستبدَل من خمسمئة فتبقى الشاشة تقول
                 * «خمسمئة» — ثمّ تُرفض البيعةُ التالية بـ«تغيّر رصيد نقاط
                 * العميل» ولا يفهم الكاشير لماذا.
                 *
                 * والمعرّفُ شرطٌ: زبونٌ نقديٌّ بلا معرّف لا رصيد له يُكتب،
                 * ومطابقةٌ بالاسم تُصيب جاره.
                 */
                if (customerId !== null && typeof res.balance === 'number') {
                    patchCustomer(customerId, { points: res.balance });
                }

                onSynced?.();
            }
            /*
             * ═══ وعرضُ نقاطٍ تغيّر: يُكتب الجديدُ ويُسأل الكاشيرُ من جديد ═══
             *
             * الخادمُ لم يكتب شيئًا. فيُكتب الرصيدُ والقواعدُ كما ردّها، ويعود
             * التنبيهُ بزرّيه بالأرقام الصحيحة — ولا خصمَ حتّى يختار.
             */
            const changed = !!(res.drop && res.loyalty);
            if (changed && res.loyalty) {
                const offer = res.loyalty;
                if (customerId !== null) {
                    patchCustomer(customerId, { points: offer.balance });
                }
                setLiveLoyalty(offer.settings);
                setRedeemActive(false);
                setRedeemDecided(false);
                setRedeemNotice(res.error ?? '');
            }
            /*
             * ═══ ومبلغٌ تغيّر: يُقال الصحيحُ ويُؤكَّد قبل أن يُقبض ═══
             *
             * الخادمُ لم يكتب شيئًا. يُحفظ المبلغُ الصحيح لهذه السلّة بعينها،
             * فضغطةُ الدفع التالية تأكيدٌ له — وأيُّ تغييرٍ في السلّة يُسقطه
             * فيُحسب من جديد. وتُجلب الأصنافُ فتلحق الشاشةُ بأسعار الخادم.
             */
            const totalChanged = !!(res.drop && res.totals && !res.totals.stale_screen);
            if (totalChanged && res.totals) {
                setConfirmedTotal({ sig: cartSig, total: res.totals.total });
                onSynced?.();
                onPricesStale?.();
            }
            if (res.drop && res.error) {
                onToast(res.error, changed || totalChanged ? 'warning' : 'danger');
            }
            setOnline(navigator.onLine);

            return {
                synced: !!res.ok,
                invoice: res.invoice ?? null,
                points: res.points ?? 0,
                redeemed: res.redeemed ?? 0,
                balance: res.balance ?? null,
                total: res.total ?? null,
                portal: res.portal ?? null,
                rejected: !!res.drop,
                loyaltyChanged: changed,
            };
        },
        [items, customer, customerId, selectedCustomer, needsLanguage, blocked, blockOverrideReason, resumeId, activeCoupon, redeemPointsUsed, redeemDiscount, total, confirmedTotal, cartSig, loyaltyRules, refresh, sendOne, onToast, onSynced, onPricesStale, customersScope, patchCustomer, viewer],
    );

    /**
     * تعليق الطلب أو حفظه — نفس نقطة النهاية باختلاف kind.
     *
     * ═══ والسلّةُ لا تُفرَّغ إلّا حين يقول الخادمُ إنّه حفظها ═══
     *
     * كانت تُفرَّغ بعد الطلب أيًّا كان ردُّه، ويقول الصندوق «تم تعليق الطلب».
     * فجلسةٌ انتهت (419) أو خطأُ خادمٍ أو رفضٌ يمحو سلّةً لم تُحفظ في أيّ مكان.
     * وانقطاعُ الشبكة يرمي خطأً لا يُلتقط، فلا يعرف الكاشير أنّها لم تُعلَّق.
     *
     * ═══ والمستأنفةُ تُعلَّق في مكانها (`resume_id`) ═══
     *
     * كانت تُعلَّق طلبًا جديدًا ويبقى الأصليّ: طلبٌ واحد يصير اثنين، ويُستكمل
     * كلٌّ منهما فاتورة. والخادمُ يكتبها على الطلب نفسِه برقمه، ويردّها إن
     * لم يبقَ معلّقًا. وضغطتان على الزرّ لا تصيران طلبين.
     */
    const holding = useRef(false);
    const holdOrder = useCallback(
        async (kind: 'hold' | 'save') => {
            if (!items.length || holding.current) return;
            holding.current = true;
            try {
                let res: Response;
                try {
                    res = await fetch('/pos/hold', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            ...csrfHeaders(),
                            Accept: 'application/json',
                        },
                        body: JSON.stringify({
                            items: items.map((i) => ({
                                id: i.id ?? null,
                                addon_id: i.addon_id ?? null,
                                variant_id: i.variant_id ?? null,
                                addons: (i.addons ?? []).map((a) => ({ addon_id: a.addon_id, qty: a.qty })),
                                name: i.name,
                                qty: i.qty,
                                note: i.note ?? '',
                                // وتُعلَّق بموادّها: سلّةٌ تعود ناقصةً تبيع ما لا يَنقص الرفُّ به
                                custom: i.custom ?? null,
                                season_id: i.season_id ?? null,
                            })),
                            customer,
                            // الكوبون يُعلَّق مع الطلب: بدونه كان الكاشير يطبّق خصمًا،
                            // يعلّق الطلب، ثم يستكمله فيدفع الزبون السعر كاملًا بلا
                            // أن ينتبه أحد. الخادم يُعيد التحقق منه عند الدفع دائمًا.
                            coupon_code: activeCoupon?.code ?? null,
                            kind,
                            resume_id: resumeId,
                        }),
                    });
                } catch {
                    onToast(t('لا اتصال بالخادم: لم يُعلَّق الطلب، والسلة باقية كما هي.'), 'danger');

                    return;
                }
                if (!res.ok) {
                    const body = (await res.json().catch(() => null)) as { message?: string; errors?: Record<string, string[]> } | null;
                    const reason = body?.errors ? Object.values(body.errors)[0]?.[0] : undefined;
                    onToast(
                        reason ??
                            (res.status === 401 || res.status === 419
                                ? t('انتهت الجلسة: لم يُعلَّق الطلب، والسلة باقية. سجّل الدخول ثم أعد المحاولة.')
                                : t('تعذّر تعليق الطلب، والسلة باقية كما هي. أعد المحاولة.')),
                        'danger',
                    );

                    return;
                }
                const again = resumedNumber;
                clear();
                onToast(
                    again
                        ? t('حُفظت التعديلات على الطلب :number', { number: again })
                        : kind === 'hold'
                          ? t('تم تعليق الطلب')
                          : t('تم حفظ الطلب'),
                    kind === 'hold' ? 'warning' : 'success',
                );
            } finally {
                holding.current = false;
            }
        },
        [items, customer, activeCoupon, resumeId, resumedNumber, clear, onToast, t],
    );

    /**
     * ‏«إلغاء» — يُفرغ السلّة. والمستأنفةُ تبقى معلّقةً عند الخادم كما كانت (`clear`).
     *
     * فيُقال ذلك للكاشير: «إلغاء» على طلبٍ مستأنف إغلاقٌ لتعديله لا إلغاءٌ له،
     * والطلبُ في «الطلبات المعلّقة» يُستكمل منها متى شاء.
     */
    const cancel = useCallback(() => {
        const was = resumedNumber;
        clear();
        if (was) onToast(t('أُغلقت السلة، والطلب :number باقٍ في «الطلبات المعلقة» كما كان.', { number: was }), 'warning');
    }, [resumedNumber, clear, onToast, t]);

    return {
        // الحالة
        items, customer, customers, customerSearch, barcode,
        couponCode, coupon, couponLoading,
        // سببُ الرفض — أو أنّ السلّة نزلت تحت الحدّ ولم تهدأ بعد
        couponError: couponError || (coupon && couponShort ? belowMinimum(coupon) : ''),
        redeemActive, online, customersStatus,
        // ما ينتظر الإرسال وحدَه من بيعات هذا المتجر؛ وما ردّه الخادمُ باقٍ على الجهاز في قائمته
        pendingCount: pending.filter((e) => ownEntry(e) && !e.held && !e.stuck).length,
        /** ‏كلُّ ما على الجهاز لمتجر الجلسة ولم يؤكّده الخادم — المعلّقةُ والمرفوضةُ والعالقة — ممّا يرى تفاصيلَه */
        unconfirmedCount: pending.filter((e) => ownEntry(e) && visible(e)).length,
        lastTry,
        room,
        persisted,
        heldSales: pending.filter((e) => ownEntry(e) && visible(e) && e.held),
        // ‏بيعاتُ هذا المتجر في الطابور ممّا يرى تفاصيلَه، وما يحتاج منها يدًا (مردودةٌ أو عالقة)
        outbox: pending.filter((e) => ownEntry(e) && visible(e)),
        reviewCount: pending.filter((e) => ownEntry(e) && visible(e) && (e.held || e.stuck)).length,
        // ‏وبيعاتُ موظّفٍ آخر من هذا المتجر على الجهاز — عددُها وحده، وتُرسل باسم بائعها
        othersPendingCount: pending.filter((e) => ownEntry(e) && !visible(e)).length,
        sending, synced, forbidden,
        sessionLost, retryHeld, retryOne,
        // ‏بيعاتٌ معلّقةٌ لمتجرٍ آخر على هذا الجهاز — محفوظةٌ لا تُرسَل من هنا
        foreignPendingCount: pending.filter((e) => !ownEntry(e)).length,
        customerLabel, isWalkIn,
        // المحسوبات
        count, subtotal, couponDiscount, discountAmount, taxAmount, total, displayTotal, vatRate,
        selectedCustomer, selectedPoints, canRedeem, pointsToThreshold, needsLanguage, blocked, blockOverrideReason,
        redeemCap, redeemDiscount, redeemPointsUsed, redeemMaxPct, redeemMaxAmount, redeemMin,
        redeemQuote, redeemDecided, chooseRedeem, pointsWorth, pointsPercent, redeemByPercent, redeemOffline, redeemNotice,
        // البرنامجُ عاملٌ — بما ردّه الخادمُ آخرَ مرّة إن ردّ
        loyaltyOn: program.loyaltyEnabled !== false,
        pointsToEarn, hasStockWarning, filteredCustomers,
        // الأفعال
        add, inc, dec, remove, setNote, clear, cancel, resumedNumber,
        setBarcode, scanBarcode,
        setCouponCode, applyCoupon, removeCoupon,
        setRedeemActive, selectCustomer, setCustomerSearch, addCustomer, setCustomerLanguage, setBlockOverrideReason,
        reset,
        checkoutSale, holdOrder, overStock, replace,
    };
}
