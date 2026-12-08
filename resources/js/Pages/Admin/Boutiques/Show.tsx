import { useState } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import { ArrowRight, FileCheck2, Plus, Receipt } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import SmartLink from '@/Components/SmartLink';
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Select } from '@/Components/Field';
import { money, number } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { PageProps } from '@/types';
import ProductsDialog, { type PickRow } from './ProductsDialog';
import ComponentsPanel, { type BoutiqueLedger, type ComponentsPart, type SettlementComponents } from './ComponentsPanel';
import HoldsPanel, { type SheetHold } from './HoldsPanel';
import MovementsPanel from './MovementsPanel';
import AgreementsPanel, { type PriceAgreement } from './AgreementsPanel';
import ReturnsPanel, { type BoutiqueReturnsPart } from './ReturnsPanel';
import SalesPanel from './SalesPanel';
import InvoiceReviewPanel from './InvoiceReviewPanel';

interface Line {
    product_id: number | null;
    name: string;
    variant: string | null;
    rate: number;
    /** من أين: بنودُ الطلبات، أو فواتيرُ العملاء بلا طلب بعد تحصيلها */
    source?: 'orders' | 'invoices';
    quantity: number;
    gross: number;
    commission: number;
    net: number;
}

/** ما في فواتير العملاء: بنودٌ وفواتيرُ وصافٍ */
interface InvoicePart { lines: number; invoices: number; gross: number; net: number }

interface Props {
    boutique: {
        id: number; name: string; name_en: string | null; phone: string | null;
        contact_person: string | null; rate: number | null; active: boolean; notes: string | null;
        returns_terms: string | null; returns_terms_ref: string | null;
    };
    /** من يقرأ مالَ البوتيك — والخادمُ لا يُرسل لغيره الكشفَ والأوراقَ والأرصدة */
    canSeeMoney?: boolean;
    canSeeMovements?: boolean;
    canIssue?: boolean;
    canPay?: boolean;
    /** يُسند ويَنزع؟ — فعلُه `boutique.products`، والخادمُ يردّ من لا يملكه */
    canAttach?: boolean;
    /** مرتجعاتٌ بعد أوراقها — انظر `BoutiqueReturns` */
    /** تحصيلٌ أُلغي بعد صدور الورقة — `null` لمن لا يقرأ المال */
    holds?: SheetHold[] | null;
    /** يقرأ المتجرُ مستحقَّ فواتير العملاء (#271)؟ — وإلّا فشاشاتُ main ونصوصُها */
    invoice_dues?: boolean;
    /** الأسعارُ المتّفق عليها — مفتاحٌ يغيب ما لم تُشغَّل السياسةُ ولمن لا يملك فعلَها */
    agreements?: PriceAgreement[];
    returns?: BoutiqueReturnsPart | null;
    statement: {
        /** أتُصدَر على شهرٍ ما زال يبيع؟ — خبرٌ من الخادم لا حسبةٌ في المتصفّح */
        partial: boolean;
        period: string; from: string; to: string; lines: Line[];
        quantity: number; gross: number; commission: number; net: number; lines_count: number;
        /** ضريبةٌ داخل الأسعار أُخرجت قبل العمولة — صفرٌ في القاعدة القائمة */
        vat?: number;
        /** مكوّناتُ الباقات وإضافاتُها — انظر `BoutiqueDues::statement` */
        components?: ComponentsPart;
        /** المطلوب سداده: صافي المنفرد وصافي المكوّنات معًا */
        payable?: number;
        /** صدرت فواتيرُه ولم يكتمل تحصيلُها — لا تحمله ورقةٌ بعد */
        awaiting?: InvoicePart;
        /** حملته ورقةٌ ثمّ أُلغي تحصيلُ فاتورته */
        reopened?: InvoicePart;
    } | null;
    /** الرصيدُ بين المتجر والبوتيك — `null` لمن لم يُفتح له سجلُّ المكوّنات */
    ledger?: BoutiqueLedger | null;
    period: string;
    periods: { value: string; label: string }[];
    /** آخرُ ورقةٍ صدرت في هذا الشهر — وقد تكون واحدةً من عدّة */
    settlement: {
        id: number; number: string; net: number; gross: number; commission: number;
        issued_at: string | null; paid: boolean; expense_reference: string | null;
    } & Partial<SettlementComponents> | null;
    history: { id: number; number: string; period: string; gross: number; commission: number; net: number; paid: boolean }[];
    /** أصنافُ هذا البوتيك اليوم — لا ما بِيع منها في شهر */
    products: {
        id: number; name: string; sku: string | null; active: boolean;
        /** `null` لصنفٍ لا يمسك جردًا — وصفرٌ يُقرأ «نفد» وهو لم ينفد */
        quantity: number | null;
        stock: string | null;
    }[];
    /** ما يُختار منه في النافذة — مُرشَّحٌ في الخادم ومقطوعٌ عند حدّ */
    catalog: { rows: PickRow[]; more: boolean };
    /** بوتيكاتُ المتجر لمُرشِّح «مبيعات البوتيك وفواتيره» */
    boutiqueOptions?: { value: number; label: string }[];
    /** القسمُ لصاحب المتجر ومن أذن له بالمال — والخادمُ يردّ غيرهما أيضًا */
    canSeeSales?: boolean;
    q: string;
}

/**
 * كشفُ حساب بوتيكٍ عن شهر — ما بِيع، وما أخذه المحلّ، وما بقي له.
 *
 * وترتيبُ الشاشة ترتيبُ السؤال: الأرقامُ الثلاثة أوّلًا (فهي ما يُفتح
 * الكشفُ لأجله)، ثمّ ما بُني منه صنفًا صنفًا، ثمّ ما صدر من قبل.
 */
export default function BoutiqueShow() {
    // غيابُ المفتاح يعني «كما كان»: الحارسُ الخادمُ وهو لا يُرسل الكشفَ أصلًا لمن لا يقرؤه
    const { boutique, statement, canSeeMoney = true, canSeeMovements = false, canIssue = true, canPay = true, canAttach = true, period, periods, settlement, history, products, catalog, q, ledger, holds, returns, context, boutiqueOptions, canSeeSales, invoice_dues = false, agreements } =
        usePage<PageProps<Props>>().props;
    const [picking, setPicking] = useState(false);
    const t = useTranslate();
    const currency = context!.currency;

    /*
     * ونموذجُ الإصدار يحمل الشهرَ وحده.
     *
     * والخطأُ يُقرأ من مشترك الصفحة لا من النموذج: الخادمُ يردّ
     * `withErrors(['settlement' => …])` وهو مفتاحٌ ليس في حمولة النموذج،
     * فلا تراه `form.errors` المُقيَّدة بحقوله.
     */
    const form = useForm({ period });
    const { errors } = usePage<PageProps<Props>>().props;

    const go = (value: string) =>
        router.get(route('admin.boutiques.show', boutique.id), { period: value }, {
            preserveState: true, preserveScroll: true, replace: true,
        });

    /*
     * والنزعُ لا يحذف شيئًا.
     *
     * `boutique_id = null` وحدها: الصنفُ يبقى بمخزونه وصوره وسعره، وبنودُ
     * ما بِيع منه تحمل لقطتَها (اسمُ البوتيك ونسبتُه) فلا يتغيّر كشفُ شهرٍ
     * مضى ولا ورقةٌ صدرت. وأثرُه على ما يُباع بعد اليوم وحدَه.
     */
    const drop = (id: number) =>
        router.post(route('admin.boutiques.attach', boutique.id), { product_ids: [id], detach: true }, {
            preserveScroll: true,
        });

    const issue = () => {
        form.setData('period', period);
        form.post(route('admin.boutiques.settle', boutique.id), { preserveScroll: true });
    };

    const boxes = statement ? ([
        { key: 'gross', label: 'إجمالي المبيعات', value: statement.gross, tone: 'plain' },
        { key: 'commission', label: 'نسبة المتجر', value: statement.commission, tone: 'ours' },
        { key: 'net', label: 'المستحق للبوتيك', value: statement.net, tone: 'theirs' },
    ] as const) : [];

    return (
        <AdminLayout title={boutique.name}>
            <PageHeader
                title={boutique.name}
                subtitle={canSeeMoney ? t('نسبة المتجر :rate% — وكشف حسابه شهرًا بشهر', { rate: String(boutique.rate) }) : t('أصناف هذا البوتيك')}
                actions={
                    <Button variant="ghost" asChild>
                        <SmartLink routeName="admin.boutiques.index" href={route('admin.boutiques.index')}>
                            <ArrowRight />
                            {t('البوتيكات')}
                        </SmartLink>
                    </Button>
                }
            />

            {/* الشهرُ أوّلَ الشاشة: هو ما يُبدَّل أكثرَ من كلّ شيءٍ فيها — لمن يقرأ المال */}
            {canSeeMoney && <div className="mb-5 flex flex-wrap items-center gap-3">
                <span className="text-[13px] text-[#6b7280]">{t('الشهر')}</span>
                <Select
                    value={period}
                    onChange={(e) => go(e.target.value)}
                    options={periods}
                    aria-label={t('الشهر')}
                    className="w-56"
                />
                {!boutique.active && <Badge variant="neutral" data-testid="archived-boutique">{t('مؤرشف')}</Badge>}
            </div>}

            {statement && <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {boxes.map((b) => (
                    <Card key={b.key} className="p-4">
                        <p className="text-[12px] text-[#6b7280]">{t(b.label)}</p>
                        <p
                            className={cn(
                                'mt-1 text-[26px] font-bold tabular-nums',
                                b.tone === 'ours' && 'text-[#047857]',
                                b.tone === 'theirs' && 'text-[#6d28d9]',
                                b.tone === 'plain' && 'text-[#111]',
                            )}
                        >
                            {money(b.value, currency)}
                        </p>
                    </Card>
                ))}
            </div>}

            {/*
                التسوية — ما صدر وما يُصدَر، لا أحدُهما.

                كان الزرُّ يختفي متى وُجدت ورقةٌ لهذا الشهر، وكان صحيحًا
                يومَ كانت الورقةُ تأخذ الشهرَ كلَّه. وصارت تأخذ ما لم
                يُؤخَذ — فاختفاؤه يعني أنّ ما بِيع بعدها لا يجد بابًا
                يُصدَر منه، وهو العطبُ نفسُه الذي فُتح الشهرُ الجاري لأجله.
            */}
            {statement && <Card className="mb-5 flex flex-col gap-3 p-4">
                {settlement && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                            <FileCheck2 className="size-5 shrink-0 text-[#047857]" />
                            <div className="min-w-0">
                                <p className="text-[13px] font-semibold text-[#111]">
                                    {t('صدرت التسوية')} {settlement.number}
                                </p>
                                <p className="text-[12px] text-[#6b7280]">
                                    {settlement.issued_at} — {money(settlement.net, currency)}
                                </p>
                            </div>
                        </div>
                        {settlement.paid ? (
                            <Badge variant="success">{t('سُدِّدت')}</Badge>
                        ) : (
                            <SmartLink
                                routeName="admin.finance.dues"
                                href={route('admin.finance.dues')}
                                className="text-[13px] font-medium text-[#1d4ed8] underline"
                            >
                                {t('تُسدَّد من المبالغ المستحقة')}
                            </SmartLink>
                        )}
                    </div>
                )}

                {canIssue && (statement.lines_count > 0 || (statement.components?.count ?? 0) > 0 || ! settlement) && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                            <Receipt className="size-5 shrink-0 text-[#6b7280]" />
                            {/*
                                والشهرُ الجاري يُسوَّى — وتُقال له جزئيّتُها.

                                الورقةُ تأخذ ما بِيع ولا تُغلق الشهر: ما
                                يُباع بعدها تحمله التي تليها. لكنّ من
                                يُصدرها في العاشر يظنّها ختامَ الشهر إن
                                لم يُقَل له، فيُقال قبل الضغط لا بعده.
                            */}
                            <p className="text-[13px] leading-6 text-[#6b7280]">
                                {statement.lines_count === 0 && (statement.components?.count ?? 0) === 0
                                    ? t('لا بيعَ ينتظر ورقةً في هذا الشهر — لا تسوية بلا بيع.')
                                    : statement.partial
                                      ? t('الشهرُ ما زال يبيع — هذه ورقةٌ بما بِيع حتى الآن، وما بعده تحمله ورقةٌ تليها.')
                                      : t('إصدار التسوية يُجمّد أرقام الشهر ويكتب المستحق في «المبالغ المستحقة».')}
                            </p>
                        </div>
                        <Button onClick={issue} disabled={(statement.lines_count === 0 && (statement.components?.count ?? 0) === 0) || form.processing}>
                            {t('أصدر التسوية')}
                        </Button>
                    </div>
                )}
                {errors?.settlement && (
                    <p className="w-full text-[12px] text-[#b91c1c]">{errors.settlement}</p>
                )}
            </Card>}

            {ledger && statement?.components && (
                <ComponentsPanel
                    boutiqueId={boutique.id}
                    part={statement.components}
                    payable={statement.payable ?? statement.net}
                    ledger={ledger}
                    settlement={settlement ? { ...settlement, id: settlement.id, number: settlement.number } : null}
                    currency={currency}
                    canPay={canPay}
                />
            )}

            {holds && holds.length > 0 && <HoldsPanel boutiqueId={boutique.id} holds={holds} currency={currency} canPay={canPay} />}

            {returns && (
                <ReturnsPanel
                    boutiqueId={boutique.id}
                    terms={boutique.returns_terms}
                    termsRef={boutique.returns_terms_ref}
                    part={returns}
                    currency={currency}
                />
            )}

            {/*
                مبيعاتُ البوتيك وفواتيرُه — كلُّ بيعٍ بفاتورته: منفردًا، أو قطعةً
                داخل منتج المتجر. وشهرُها شهرُ الشاشة نفسُه: مُبدِّلٌ واحد للصفحة.
            */}
            {canSeeSales && (
                <SalesPanel
                    invoiceDues={invoice_dues}
                    boutiqueId={boutique.id}
                    boutiques={boutiqueOptions?.length ? boutiqueOptions : [{ value: boutique.id, label: boutique.name }]}
                    period={period}
                    periods={periods}
                    onPeriodChange={go}
                    currency={currency}
                />
            )}

            {/* وكلُّ حركةٍ بينه وبين المتجر بمستندها وقيدها — لمن يقرأ المال */}
            {agreements && <AgreementsPanel boutiqueId={boutique.id} agreements={agreements} products={products} currency={currency} />}

            {canSeeMoney && canSeeMovements && statement && <MovementsPanel boutiqueId={boutique.id} period={period} currency={currency} />}

            {/*
                أصنافُ البوتيك — ما يحمله اليوم، لا ما بِيع منه في شهر.
                وبابُ إضافتها هنا: صاحبُ البوتيك يأتي بعشرين قطعةً دفعةً
                واحدة، وفتحُ بطاقةِ كلّ صنفٍ لأجل حقلٍ واحدٍ عشرون رحلة.
            */}
            <Card className="mb-5 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-border,#e8e8e8)] px-4 py-3">
                    <span className="text-sm font-semibold text-[#111]">
                        {t('منتجات البوتيك')}
                        <span className="ms-2 text-[12px] font-normal text-[#9ca3af]">
                            {number(products.length)}
                        </span>
                    </span>
                    {canAttach && (
                        <Button type="button" size="sm" onClick={() => setPicking(true)}>
                            <Plus />
                            {t('إضافة منتجات')}
                        </Button>
                    )}
                </div>

                {products.length === 0 ? (
                    <p className="px-4 py-10 text-center text-[13px] text-[#9ca3af]">
                        {t('لا أصناف في هذا البوتيك بعد')}
                    </p>
                ) : (
                    <div className="overflow-x-auto no-scrollbar">
                        <table className="w-full text-sm">
                            <thead className="bg-[#fafafa] text-[12px] text-[#6b7280]">
                                <tr>
                                    <th className="px-4 py-2 text-start font-medium">{t('الصنف')}</th>
                                    <th className="px-4 py-2 text-start font-medium">{t('الرمز')}</th>
                                    <th className="px-4 py-2 text-end font-medium">{t('المخزون')}</th>
                                    <th className="px-4 py-2 text-end font-medium">{t('الحالة')}</th>
                                    <th className="px-4 py-2 text-end font-medium" />
                                </tr>
                            </thead>
                            <tbody>
                                {products.map((p) => (
                                    <tr key={p.id} className="border-t border-[var(--ui-border,#e8e8e8)]">
                                        <td className="px-4 py-2.5 text-[#111]">{p.name}</td>
                                        <td className="px-4 py-2.5 text-[12px] text-[#9ca3af]">{p.sku ?? '—'}</td>
                                        <td className="px-4 py-2.5 text-end tabular-nums">
                                            {p.quantity === null ? '—' : number(p.quantity)}
                                            {p.stock && (
                                                <span className="ms-1 text-[12px] text-[#9ca3af]">{t(p.stock)}</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-2.5 text-end">
                                            <Badge variant={p.active ? 'success' : 'neutral'}>
                                                {t(p.active ? 'مفعّل' : 'معطّل')}
                                            </Badge>
                                        </td>
                                        <td className="px-4 py-2.5 text-end">
                                            {canAttach && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => drop(p.id)}
                                                >
                                                    {t('إزالة من البوتيك')}
                                                </Button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

            <ProductsDialog
                open={picking}
                onOpenChange={setPicking}
                boutiqueId={boutique.id}
                period={period}
                catalog={catalog}
                q={q}
            />

            {/* صدرت فواتيرُه ولم يكتمل تحصيلُها: يُقال ولا يُجمع — لا تحمله ورقة */}
            {/* والضريبةُ المشمولة حين تُخرَج قبل العمولة تُقال: بها يجمع الإجماليُّ إلى ما تحته */}
            {statement && (statement.vat ?? 0) > 0 && (
                <p className="mb-5 text-[12px] text-[#6b7280]" data-testid="boutique-vat-inside">
                    {t('ضريبة داخل الأسعار أُخرجت قبل العمولة: :vat — يورّدها المتجر.', { vat: money(statement.vat ?? 0, currency) })}
                </p>
            )}

            {statement && ((statement.awaiting?.lines ?? 0) > 0 || (statement.reopened?.lines ?? 0) > 0) && (
                <Card className="mb-5 space-y-1 p-4 text-[13px] leading-6" data-testid="boutique-awaiting">
                    {(statement.awaiting?.lines ?? 0) > 0 && (
                        <p className="text-[#4b4b4b]">
                            {t('بانتظار التحصيل: :net للبوتيك في :n فاتورة عميل صدرت ولم تُسدَّد كاملة. يدخل كشف الشهر الذي يكتمل فيه السداد.', {
                                net: money(statement.awaiting!.net, currency), n: number(statement.awaiting!.invoices),
                            })}
                        </p>
                    )}
                    {(statement.reopened?.lines ?? 0) > 0 && (
                        <p className="text-[#b91c1c]">
                            {t('للمراجعة: :net حملته ورقة تسوية ثم أُلغي تحصيل فاتورته (:n فاتورة). الورقة كما صدرت، وتفصيله في «تحصيل أُلغي بعد صدور ورقة التسوية».', {
                                net: money(statement.reopened!.net, currency), n: number(statement.reopened!.invoices),
                            })}
                        </p>
                    )}
                </Card>
            )}

            {/* ما بُني منه الرقم — صنفًا صنفًا */}
            {statement && <Card className="mb-5 overflow-hidden">
                <div className="border-b border-[var(--ui-border,#e8e8e8)] px-4 py-3 text-sm font-semibold text-[#111]">
                    {t('المنتجات المباعة')}
                </div>
                {statement.lines.length === 0 ? (
                    <p className="px-4 py-10 text-center text-[13px] text-[#9ca3af]">
                        {t('لا مبيعات في هذا الشهر')}
                    </p>
                ) : (
                    <div className="overflow-x-auto no-scrollbar">
                        <table className="w-full text-sm">
                            <thead className="bg-[#fafafa] text-[12px] text-[#6b7280]">
                                <tr>
                                    <th className="px-4 py-2 text-start font-medium">{t('الصنف')}</th>
                                    <th className="px-4 py-2 text-end font-medium">{t('الكمية')}</th>
                                    <th className="px-4 py-2 text-end font-medium">{t('المبيعات')}</th>
                                    <th className="px-4 py-2 text-end font-medium">{t('النسبة')}</th>
                                    <th className="px-4 py-2 text-end font-medium">{t('نسبة المتجر')}</th>
                                    <th className="px-4 py-2 text-end font-medium">{t('الصافي')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {statement.lines.map((l, i) => (
                                    <tr key={i} className="border-t border-[var(--ui-border,#e8e8e8)]">
                                        <td className="px-4 py-2.5">
                                            <span className="text-[#111]">{l.name}</span>
                                            {l.variant && (
                                                <span className="text-[12px] text-[#9ca3af]"> — {l.variant}</span>
                                            )}
                                            {l.source === 'invoices' && (
                                                <span className="block text-[12px] text-[#6b7280]" data-testid="statement-from-invoices">{t('من فواتير عملاء اكتمل تحصيلها')}</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-2.5 text-end tabular-nums">{number(l.quantity, Number.isInteger(l.quantity) ? 0 : 3)}</td>
                                        <td className="px-4 py-2.5 text-end tabular-nums">{money(l.gross, currency)}</td>
                                        <td className="px-4 py-2.5 text-end tabular-nums text-[#6b7280]">
                                            {number(l.rate)}%
                                        </td>
                                        <td className="px-4 py-2.5 text-end tabular-nums text-[#047857]">
                                            {money(l.commission, currency)}
                                        </td>
                                        <td className="px-4 py-2.5 text-end font-medium tabular-nums text-[#6d28d9]">
                                            {money(l.net, currency)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr className="border-t-2 border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] font-semibold">
                                    <td className="px-4 py-3">{t('الإجمالي')}</td>
                                    <td className="px-4 py-3 text-end tabular-nums">{number(statement.quantity)}</td>
                                    <td className="px-4 py-3 text-end tabular-nums">{money(statement.gross, currency)}</td>
                                    <td className="px-4 py-3" />
                                    <td className="px-4 py-3 text-end tabular-nums text-[#047857]">
                                        {money(statement.commission, currency)}
                                    </td>
                                    <td className="px-4 py-3 text-end tabular-nums text-[#6d28d9]">
                                        {money(statement.net, currency)}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                )}
            </Card>}

            {/* فواتيرُ عملاءٍ فيها صنفُه ولم تدخل هذا الكشف — للمراجعة */}
            {invoice_dues && <InvoiceReviewPanel boutiqueId={boutique.id} currency={currency} />}

            {/*
                وما صدر من قبل — فيُقرأ تاريخُه بلا تنقّلٍ بين الشهور.
                ويُخفى حين لا شيء: جدولٌ فارغٌ يشغل موضعًا ولا يقول شيئًا.
            */}
            {history.length > 0 && (
                <Card className="overflow-hidden">
                    <div className="border-b border-[var(--ui-border,#e8e8e8)] px-4 py-3 text-sm font-semibold text-[#111]">
                        {t('التسويات السابقة')}
                    </div>
                    <div className="overflow-x-auto no-scrollbar">
                        <table className="w-full text-sm">
                            <thead className="bg-[#fafafa] text-[12px] text-[#6b7280]">
                                <tr>
                                    <th className="px-4 py-2 text-start font-medium">{t('الشهر')}</th>
                                    <th className="px-4 py-2 text-start font-medium">{t('الرقم')}</th>
                                    <th className="px-4 py-2 text-end font-medium">{t('المبيعات')}</th>
                                    <th className="px-4 py-2 text-end font-medium">{t('نسبة المتجر')}</th>
                                    <th className="px-4 py-2 text-end font-medium">{t('الصافي')}</th>
                                    <th className="px-4 py-2 text-end font-medium">{t('الحالة')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {history.map((h) => (
                                    <tr key={h.id} className="border-t border-[var(--ui-border,#e8e8e8)]">
                                        <td className="px-4 py-2.5 tabular-nums">{h.period}</td>
                                        <td className="px-4 py-2.5 text-[#6b7280]">{h.number}</td>
                                        <td className="px-4 py-2.5 text-end tabular-nums">{money(h.gross, currency)}</td>
                                        <td className="px-4 py-2.5 text-end tabular-nums text-[#047857]">
                                            {money(h.commission, currency)}
                                        </td>
                                        <td className="px-4 py-2.5 text-end tabular-nums text-[#6d28d9]">
                                            {money(h.net, currency)}
                                        </td>
                                        <td className="px-4 py-2.5 text-end">
                                            <Badge variant={h.paid ? 'success' : 'warning'}>
                                                {t(h.paid ? 'سُدِّدت' : 'لم تُسدَّد')}
                                            </Badge>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}
        </AdminLayout>
    );
}
