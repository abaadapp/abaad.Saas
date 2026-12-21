import { milli, toMoney } from '@/lib/baisa';

/**
 * ما تقرؤه شاشاتُ سندات الموردين من الطريقة المختارة — منطقٌ خالصٌ بلا واجهة.
 *
 * الحالةُ المعروضة تأتي من الخادم (`SupplierBillState`) نصًّا عربيًّا؛ وهنا لونُ شارتها فقط، بمصدرٍ واحد
 * فلا تظهر الحالةُ الواحدة بلونين في القائمة والصفحة والتسوية.
 */
export type BadgeVariant = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'primary';

export const BILL_STATES = [
    'مسودة',
    'معتمد',
    'ضمن التسوية الشهرية',
    'مستحق',
    'مدفوع جزئيًا',
    'مدفوع بالكامل',
    'ملغى',
    'مرفوض',
] as const;

const STATE_VARIANT: Record<string, BadgeVariant> = {
    مسودة: 'neutral',
    معتمد: 'info',
    'ضمن التسوية الشهرية': 'primary',
    مستحق: 'warning',
    'مدفوع جزئيًا': 'warning',
    'مدفوع بالكامل': 'success',
    ملغى: 'neutral',
    مرفوض: 'danger',
};

/** لونُ شارة الحالة — وما لا يُعرف محايد، لا يُخفى */
export function stateVariant(state: string): BadgeVariant {
    return STATE_VARIANT[state] ?? 'neutral';
}

/**
 * ما يُترجَم للحالة: «ملغى» مفتاحٌ مشتركٌ في التطبيق تُترجمه الإنجليزيّةُ «Revoked» (للأجهزة) — وسندُ المورّد «Cancelled».
 * فيُترجَم بمفتاح «ملغي» القائم (Cancelled) دون المساس بالمفتاح المشترك.
 */
export function stateLabel(state: string): string {
    return state === 'ملغى' ? 'ملغي' : state;
}

/** حالاتُ التسوية كما يكتبها الخادم (`SupplierSettlements`) */
const SETTLEMENT_VARIANT: Record<string, BadgeVariant> = {
    مفتوحة: 'info',
    معتمدة: 'primary',
    'مسدّدة جزئيًا': 'warning',
    مسدّدة: 'success',
    ملغاة: 'neutral',
};

export function settlementVariant(status: string): BadgeVariant {
    return SETTLEMENT_VARIANT[status] ?? 'neutral';
}

/** «2027-01» ← «يناير 2027» بلغة الواجهة وأرقامٍ لاتينية */
export function monthLabel(month: string, locale: string): string {
    const m = /^(\d{4})-(\d{2})$/.exec(month);
    if (!m) return month;

    return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)).toLocaleDateString(
        locale === 'en' ? 'en-u-nu-latn' : 'ar-u-nu-latn',
        { month: 'long', year: 'numeric', timeZone: 'UTC' },
    );
}

// ─── توزيعُ سدادِ التسوية على سنداتها ─────────────────────────────────────────

export interface AllocatableInvoice {
    id: number;
    remaining: number;
    payable: boolean;
}

/**
 * نصٌّ مكتوبٌ ← بيساتٌ صحيحة؛ `null` إن لم يكن مبلغًا صالحًا (سالب، حروف، أكثرُ من ثلاث منازل).
 * فلا يُقرَّب ما كتبه المستخدمُ صامتًا — ما يكتبه هو ما يُرسل.
 */
export function parseMilli(text: string): bigint | null {
    const t = text.trim();
    if (t === '') return 0n;
    if (!/^\d+(\.\d{0,3})?$/.test(t)) return null;

    return milli(Number(t));
}

/** الأقدمُ فالأقدم بترتيب الخادم (`oldest_first`) — على السندات القابلة للسداد وبقدر متبقّي كلٍّ منها */
export function defaultAllocation(rows: AllocatableInvoice[], order: number[], amount: bigint): Record<number, bigint> {
    const byId = new Map(rows.map((r) => [r.id, r]));
    const out: Record<number, bigint> = {};
    let left = amount;

    for (const id of order) {
        const r = byId.get(id);
        if (!r || !r.payable || left <= 0n) continue;
        const room = milli(r.remaining);
        if (room <= 0n) continue;
        const take = left < room ? left : room;
        out[id] = take;
        left -= take;
    }

    return out;
}

export interface AllocationCheck {
    ok: boolean;
    /** مجموعُ ما وُزِّع بالبيسات */
    sum: bigint;
    /** المبلغُ − المجموع: موجبٌ = ينقص التوزيع، سالبٌ = يزيد */
    diff: bigint;
    /** خطأ كلّ سند: غيرُ صالح، يتجاوز متبقّيه، أو غيرُ قابل للسداد */
    rows: Record<number, 'invalid' | 'exceeds' | 'unpayable'>;
}

/** يتحقّق من التوزيع المخصَّص: المجموعُ = المبلغ، ولا سندَ فوق متبقّيه، ولا دفعَ لسندٍ لا يُسدَّد */
export function checkAllocation(rows: AllocatableInvoice[], amount: bigint, text: Record<number, string>): AllocationCheck {
    const rowErrors: AllocationCheck['rows'] = {};
    let sum = 0n;

    for (const r of rows) {
        const raw = text[r.id] ?? '';
        const v = parseMilli(raw);

        if (v === null) {
            rowErrors[r.id] = 'invalid';
            continue;
        }
        if (v === 0n) continue;
        if (!r.payable) {
            rowErrors[r.id] = 'unpayable';
            continue;
        }
        if (v > milli(r.remaining)) rowErrors[r.id] = 'exceeds';
        sum += v;
    }

    const diff = amount - sum;

    return { ok: amount > 0n && diff === 0n && Object.keys(rowErrors).length === 0, sum, diff, rows: rowErrors };
}

/** ما يُرسل للخادم: السنداتُ ذواتُ المبلغ فقط، بالريال بثلاث منازل */
export function allocationPayload(text: Record<number, string>): { invoice_id: number; amount: number }[] {
    return Object.entries(text)
        .map(([id, v]) => ({ invoice_id: Number(id), amount: toMoney(parseMilli(v) ?? 0n) }))
        .filter((a) => a.amount > 0);
}

/** التوزيعُ الافتراضيُّ كنصوصٍ قابلةٍ للتعديل (يملأ حقولَ التخصيص) */
export function allocationText(alloc: Record<number, bigint>): Record<number, string> {
    return Object.fromEntries(Object.entries(alloc).map(([id, v]) => [id, toMoney(v).toFixed(3)]));
}

/** طبائعُ الشراء كما يكتبها الخادم (`SupplierBillNature`) ← تسميتُها العربية (تُترجَم عند العرض) */
export const NATURE_LABEL: Record<string, string> = {
    stock: 'مشتريات مخزونية',
    operating: 'مصروفات تشغيلية',
    direct_nonstock: 'مشتريات مباشرة غير مخزونية',
    boutique: 'بضاعة بوتيك',
    fixed_asset: 'أصول ثابتة',
};

export function natureLabel(nature: string | null | undefined): string | null {
    return nature ? (NATURE_LABEL[nature] ?? nature) : null;
}

// ─── بنودُ سند المشتريات المخزونية ─────────────────────────────────────────────

export interface StockLine {
    product_id: string;
    quantity: string;
    cost: string;
    discount: string;
}

const r3 = (v: number) => Math.round((v + Number.EPSILON) * 1000) / 1000;
const n = (v: string): number => (Number.isFinite(Number(v)) && v.trim() !== '' ? Number(v) : 0);

/** صافي سطرٍ: الكميّة × تكلفة الوحدة − خصمُ البند (محصورًا بقيمته) — كما `PurchaseOrderTotals::line` */
export function stockLineNet(l: StockLine): number {
    const gross = r3(n(l.cost) * n(l.quantity));

    return r3(gross - Math.min(Math.max(0, n(l.discount)), gross));
}

/** مجموعُ السند: البنودُ بعد خصومها ثمّ الضريبةُ بنسبة المتجر (لا شحنَ ولا خصمَ على الرأس في هذا المسار) */
export function stockBillTotals(lines: StockLine[], taxRate: number): { subtotal: number; tax: number; total: number } {
    const subtotal = r3(lines.reduce((s, l) => s + stockLineNet(l), 0));
    const tax = r3(subtotal * (Math.max(0, taxRate) / 100));

    return { subtotal, tax, total: r3(subtotal + tax) };
}

/** ما يمنع حفظ السند — رسالةٌ لكلّ سطر (فارغةٌ إن صحّ) */
export function stockLineError(l: StockLine): 'product' | 'quantity' | 'cost' | 'discount' | null {
    if (l.product_id === '') return 'product';
    if (!/^\d+$/.test(l.quantity.trim()) || Number(l.quantity) < 1) return 'quantity';
    if (n(l.cost) <= 0) return 'cost';
    if (n(l.discount) < 0 || n(l.discount) > r3(n(l.cost) * n(l.quantity)) + 0.0005) return 'discount';

    return null;
}
