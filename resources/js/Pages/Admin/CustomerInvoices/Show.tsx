import { useState } from 'react';
import { SelectBox } from '@/Components/ui/device-free';
import { router, useForm, usePage } from '@inertiajs/react';
import { FileText, MessageCircle, Paperclip, Pencil, Trash2, Undo2 } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import PageHeader from '@/Components/PageHeader';
import DocumentMeta from '@/Components/DocumentMeta';
import DocumentPanel, { DocumentAside } from '@/Components/DocumentPanel';
import SmartLink from '@/Components/SmartLink';
import PaidLinkCollectionCard, { OrderLinks, type PaidCollection } from '@/Components/PaidLinkCollection';
import PaymentLinksCard, { invoiceLinkView, InvoicePaymentLink, PaymentLinkRetry, type PaymentLinkFailure, type PaymentLinksPanel } from '@/Components/PaymentLinks';
import { BoutiquePiecesHint, type BoutiquePiecesPreview, type BoutiqueShare, BoutiqueSharesCard } from './partials/BoutiqueLine';
import PreparationPanel, { type PreparationPanelData } from './partials/PreparationPanel';
import InvoiceLoyaltyPanel, { type InvoiceLoyaltyData } from './partials/InvoiceLoyaltyPanel';
import InvoiceRevisions, { type InvoiceRevision } from './partials/InvoiceRevisions';
import CorrectionRequests, { type CorrectionRequest } from './partials/CorrectionRequests';
import { Button } from '@/Components/ui/button';
import { Card } from '@/Components/ui/card';
import { Input } from '@/Components/ui/input';
import { Select } from '@/Components/Field';
import { CHEQUE } from '@/lib/cheques';
import { attemptDone, attemptKey, attemptScope } from '@/lib/collection-attempt';
import { money } from '@/lib/format';
import { vatSentence } from '@/lib/vat-review';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { PageProps } from '@/types';
import InvoiceDeliveryCard from './partials/InvoiceDeliveryCard';

interface Invoice {
    id: number;
    /** فارغٌ للمسودّة: الرقمُ يُقطع عند الإصدار */
    number: string | null;
    customer: string;
    customer_id: number;
    status: string;
    state: string;
    issued_at: string | null;
    due_at: string | null;
    total: number;
    paid: number;
    outstanding: number;
    days_overdue: number;
    po_number: string | null;
    contract_number: string | null;
    external_reference: string | null;
    department: string | null;
    cost_center: string | null;
    attention_to: string | null;
    subtotal: number;
    discount_total: number;
    loyalty_points?: number;
    loyalty_discount?: number;
    loyalty_pending?: boolean;
    loyalty_returned?: number;
    tax_total: number;
    notes: string | null;
    /** لا تُطبع ولا تخرج من هذه الشاشة */
    internal_notes: string | null;
    may_read_attachments: boolean;
    attachments: { id: number; name: string; size: number; url: string | null }[];
    orders: string[];
    cancellation_reason: string | null;
    items: {
        description: string;
        /** إضافةٌ مدفوعةٌ تحت صنفها — `InvoiceLineDetails::rows` */
        child?: boolean;
        /** ما يميّز البند: ملاحظتُه وخياراتُه — والداخليُّ معلَّم */
        details?: { label: string; text: string; internal: boolean }[];
        /** الإضافاتُ المشمولةُ في ثمنه — أسماءٌ بلا مال */
        included?: { name: string; qty: string }[];
        quantity: number;
        unit_price: number;
        discount: number;
        tax_rate: number;
        line_total: number;
    }[];
    payments: { id: number; number: string; amount: number; method: string; at: string | null }[];
    credit_notes: CreditNoteRow[];
    /**
     * الطلباتُ التي يُسمّى بها إشعارٌ وما بقي من كلٍّ منها (`CreditNoteOrders::choices`).
     * فارغةٌ لورقةٍ لا تجمع طلبات.
     */
    link_orders?: LinkOrder[];
    /** الإشعاراتُ المدينة — زياداتٌ على الفاتورة كما صدرت، كلٌّ بمستنده */
    debit_notes?: { id: number; number: string; amount: number; reason: string | null; at: string | null; revision?: number | null }[];
    debited?: number;
    /** ما على الورقة بعد مستندات تصحيحها — و`total` إجماليُّها كما صدرت */
    effective_total?: number;
    /** الفاتورةُ التي حلّت هذه محلَّها، والتي حلّت محلَّ هذه */
    replaces?: { id: number; number: string | null } | null;
    replaced_by?: { id: number; number: string | null; status: string }[];
    /**
     * بنودُ الإرجاع لورقةٍ لها أثرٌ في الولاء — إرجاعُها يسمّي بنودَه وكميّاتِها
     * (`CustomerInvoices::returnLines`). و`null` لغيرها.
     */
    return_lines?: ReturnLine[] | null;
    /** وسببُها نقاطُ الولاء — وإلّا فقطعُ البوتيك وحدها (`BoutiquePartialReturns::offered`) */
    return_lines_for_loyalty?: boolean;
}

interface ReturnLine {
    key: string;
    description: string;
    quantity: number;
    /** ما بقي منه بعد إرجاعاتٍ سبقت */
    left: number;
    line_total: number;
    tax_amount: number;
    /** سببٌ لا يُرجَع البندُ معه بإشعار (قطعةُ بوتيك من طلب) — من الخادم */
    refused?: string | null;
    /** قطعُ البوتيك في البند — تُسأل حالُ كلٍّ منها حين يُرجَع (`BoutiquePartialReturns`) */
    pieces?: ReturnPiece[];
}

interface ReturnPiece {
    /** صفُّ مستحقّ المكوّن، أو null للقطعة المنفردة نفسِها */
    due: number | null;
    name: string;
    boutique?: string | null;
    /** كم قطعةً في الوحدة الواحدة من البند */
    per_unit: number;
}

export type PieceState = { back: string; damaged: string; lost: string };

/** كم قطعةً من كلّ صنفِ بوتيكٍ في الكمّيّة المُرجَعة — وأيُّها لم تُحدَّد حالُها كلُّها بعد */
export function piecesToState(line: ReturnLine, qty: string, states: Record<string, PieceState>): { piece: ReturnPiece; count: number; set: number }[] {
    const q = Math.min(Number(qty) || 0, line.left);
    if (q <= 0) return [];
    return (line.pieces ?? []).map((piece) => {
        const s = states[String(piece.due ?? '')] ?? { back: '', damaged: '', lost: '' };
        const set = (Number(s.back) || 0) + (Number(s.damaged) || 0) + (Number(s.lost) || 0);
        return { piece, count: Math.round(q * piece.per_unit * 1000) / 1000, set };
    });
}

/**
 * ما يُردّ من بنودٍ بكميّاتها — بقاعدة الخادم نفسِها (`CustomerInvoices::returnLines`):
 * نصيبُ «كلِّ ما رُدّ حتى الآن» من إجماليّ البند وضريبته ناقصًا نصيبَ ما قبله، والأخيرُ
 * يأخذ ما بقي بالضبط. للعرض وحده — والخادمُ يحسبه ثانيةً عند الإصدار.
 */
/**
 * ما يُقال فوق بنود الإرجاع — بسببها هي: نقاطُ الولاء، أو قطعُ البوتيك وحدها.
 *
 * فاتورةٌ بلا نقاطٍ تُعرض بنودُها لأجل قطع البوتيك، فلا يُقال لها «لهذه الفاتورة نقاط ولاء».
 */
export function returnLinesHint(forLoyalty: boolean, t: (key: string) => string): string {
    return forLoyalty
        ? t('لهذه الفاتورة نقاط ولاء — حدّد البنود المُرجَعة وكمياتها، ويُحسب المبلغ والضريبة منها.')
        : t('حدّد البنود المُرجَعة وكمياتها، وحالَ كلّ قطعة بوتيك فيها — ويُحسب المبلغ والضريبة منها.');
}

export function returnTotals(lines: ReturnLine[], qty: Record<string, string>): { amount: number; tax: number } {
    let amount = 0;
    let tax = 0;
    for (const l of lines) {
        const q = Math.min(Number(qty[l.key] ?? 0) || 0, l.left);
        // وبندٌ يردّه الخادم لا يُحسب في المعاينة ولا يُرسل
        if (l.refused || q <= 0 || l.quantity <= 0) continue;
        const before = round3(l.quantity - l.left);
        const after = round3(before + q);
        const upTo = (v: number, cum: number) => (Math.abs(cum - l.quantity) < 0.0005 ? round3(v) : round3((v * cum) / l.quantity));
        amount += round3(upTo(l.line_total, after) - upTo(l.line_total, before));
        tax += round3(upTo(l.tax_amount, after) - upTo(l.tax_amount, before));
    }
    return { amount: round3(amount), tax: round3(tax) };
}

interface CreditNoteRow {
    id: number;
    number: string;
    amount: number;
    reason: string | null;
    at: string | null;
    /** التصحيحُ الذي وُلد منه — إن وُلد من تصحيح الفاتورة (#195) */
    revision?: number | null;
    /** يدويٌّ — يُسمّى طلبُه إن لم يُسمَّ. وإشعارُ إلغاء الطلب طلبُه معروف */
    manual?: boolean;
    /** الطلبُ الذي سُمّي عنه، ومن سمّاه ومتى — ولماذا إن سُمّي بعد الإصدار */
    order?: { number: string | null; by: string | null; at: string | null; reason: string | null } | null;
}

interface LinkOrder {
    /** ما يسمّيه خصمٌ أو تصحيحٌ على بنوده العاديّة — لا يُرسَل إلّا لطلبٍ فيه قطعةُ بوتيك (`BoutiqueAmountCap::normalRooms`) */
    normal_room?: number;
    id: number;
    number: string;
    /** ما بقي من الطلب لإشعاراتٍ تُسمّى عنه */
    room: number;
    room_tax: number;
}

/**
 * ما يملكه من يقرأ.
 *
 * والمقابضُ تُرسم عليه: «بابٌ معروضٌ لا يُفتح أسوأ من بابٍ لا يُعرض» — من
 * يضغط «إلغاء» فيُردّ بـ٤٠٣ يظنّ النظامَ معطوبًا لا نفسَه غيرَ مأذون.
 */
/** حسابٌ بنكيٌّ من «المالية» — اسمُه محسوبٌ في الخادم، انظر شاشةَ الإنشاء */
interface BankRow {
    id: number;
    name: string;
    is_primary: boolean;
}

interface May {
    issue: boolean;
    cancel: boolean;
    credit_note: boolean;
    /** تسميةُ طلبِ إشعارٍ سابق — `customerCreditNote.link`، فعلٌ غيرُ الإصدار */
    credit_note_link?: boolean;
    pay: boolean;
    /** طلبُ الدفع برابط — `paymentLink.create`، لا «المالية» */
    payment_link?: boolean;
}

/** حالُ «إرسال الفاتورة عبر واتساب» — الحالُ من سجلّ الرسائل لا من ضغطتنا */
interface WhatsappSend {
    available: boolean;
    reason: string | null;
    last: { status: string; label: string; at: string | null; reason: string | null } | null;
}

/** قطعةُ بوتيكٍ باقيةٌ في الفاتورة — يُسأل عنها إشعارُ الدائن */
interface BoutiquePiece {
    /** «i12» صنفٌ منفرد، و«p34» قطعةٌ داخل باقة */
    key: string;
    item_id: number;
    name: string;
    boutique: string;
    left: number;
    /** ما تحمّله العميل عن الواحدة في هذه الورقة — يُقترح به مبلغُ الإشعار */
    each: number;
    /** حملتها ورقةُ تسوية */
    on_sheet: boolean;
    /** قطعةٌ داخل باقةٍ أو إضافة — يُسأل: عادت أم لا، ولا يُقترح بها مبلغ */
    piece?: boolean;
    parent?: string | null;
}

/** قطعٌ سُئل عنها بإشعارٍ ولم يُعرف أعادت — يُقال حالُها بعدُ */
interface WaitingPiece {
    id: number;
    name: string;
    parent: string;
    boutique: string;
    left: number;
}

interface PieceBack {
    quantity?: string;
    sellable?: string;
    damaged?: string;
}

/** فاتورةُ عميل — بنودُها وتحصيلاتُها وما بقي منها */
export default function CustomerInvoiceShow() {
    const { invoice, may, bank_accounts, methods, bank_methods, paper, paymentLinks, paymentLinkFailure, preparation, loyalty, collection, mayOpenReceipts, boutiquePieces = [], boutiqueShares = [], boutiqueWaiting = [], mayEdit, revisions, corrections, boutiquePiecesPreview = null, boutiqueWaitingNeeds = null, whatsappSend = null, stockQuestion = null, vatReview, context, flash } =
        usePage<
            PageProps<{
                invoice: Invoice;
                may: May;
                /** سؤالُ المخزون قبل الإصدار (#392): قرارٌ لفاتورةٍ سبقت الجرد، أو تجميدٌ، أو فرعٌ لم يُجرد */
                stockQuestion?: {
                    kind: 'frozen' | 'new_branch' | 'decision';
                    message: string;
                    at?: string;
                    lines?: { item_id: number; description: string; qty: number; max: number }[];
                } | null;
                bank_accounts: BankRow[];
                /** وسائلُ التحصيل — من `CustomerPayments::METHODS` لا مكتوبةً هنا */
                methods: string[];
                /** أيُّها يدخل مالُه بنكًا — من `CustomerPayments::sideFor` */
                bank_methods: string[];
                /** الورقةُ كما تُطبع — من بانيها الذي يُطبع منه */
                paper: { html: string; size: string };
                /** روابطُ دفع الفاتورة وحالُ Paymob — `PaymentLinks::panel` */
                paymentLinks: PaymentLinksPanel;
                /** آخرُ محاولةٍ لم تُعطِ رابطًا — `PaymentLinks::failureRow` */
                paymentLinkFailure?: PaymentLinkFailure | null;
                /** التجهيزُ بعد السداد — و`null` لمن لم يُفتح له (`CustomerInvoicePreparations`) */
                preparation: PreparationPanelData | null;
                /** نقاطُ الولاء على سدادها برابط — و`null` حين لا تُكسب عليها نقاط (`InvoiceLoyalty`) */
                loyalty?: InvoiceLoyaltyData | null;
                /** التحصيلُ الذي فُتحت منه الفاتورة في «المبيعات» (`?link=`) — `PaidLinksList::detail` */
                collection?: PaidCollection | null;
                /** سندُ القبض صفحةُ «المالية» — رابطُه لمن يفتحها */
                mayOpenReceipts?: boolean;
                /** قطعُ البوتيكات الباقيةُ فيها — لإشعار الدائن، بلا مال (`BoutiqueInvoiceDues::pieces`) */
                boutiquePieces?: BoutiquePiece[];
                /** تُراجع ضريبةُ مرتجعات هذا المتجر. late: مضت ثلاثةُ أشهرٍ على الفاتورة */
                vatReview?: { late: boolean };
                /** أنصبةُ البوتيكات — فارغةٌ لمن لا يقرأ مالَها (`BoutiqueAccess`) */
                boutiqueShares?: BoutiqueShare[];
                /** قطعُ باقاتٍ لم يُتحقَّق منها — لمن يكتب الإشعار */
                boutiqueWaiting?: WaitingPiece[];
                /** تعديلُ الورقة بحالها — `CustomerInvoiceEdits::mayOpen` */
                mayEdit?: boolean;
                /** سجلُّ تعديلاتها — و`null` لمن لا يُمنح قراءته */
                revisions?: InvoiceRevision[] | null;
                /** طلباتُ التصحيح الماليّ عليها — لمقدّمها ولمن يعتمد ولمن يقرأ السجلّ */
                corrections?: CorrectionRequest[];
                /** مسوّدةٌ: ما ستكتبه لقطعها وما سيرفضه إصدارُها — بالحاسبة نفسِها، بلا مبلغٍ لمن لا يقرأ مالَ البوتيكات */
                boutiquePiecesPreview?: BoutiquePiecesPreview | null;
                /** قطعٌ تنتظر حالَها وتنقصه صلاحيةٌ: كم، وأيُّ صلاحية — بلا مال */
                boutiqueWaitingNeeds?: { count: number; missing: string[] } | null;
                /** إرسالُها على واتساب المتجر: جاهزٌ أم لا ولماذا، وآخرُ ما في السجلّ — `InvoiceWhatsAppSend::panel` */
                whatsappSend?: WhatsappSend | null;
            }>
        >().props;
    const t = useTranslate();
    const m = (v: number) => money(v, context!.currency);
    /* ومسودّةٌ بلا رقم تُعرف بمعرّفها — والعنوانُ لا يكون فراغًا */
    const label = invoice.number ?? `${t('مسودة')} #${invoice.id}`;

    /* الرابطُ الذي يُرسَل الآن، أو سببُ تعذّره — `invoiceLinkView` */
    const linkView = invoiceLinkView(invoice, paymentLinks.links, flash, paymentLinkFailure);

    const [paying, setPaying] = useState(false);
    const [crediting, setCrediting] = useState(false);
    const [previewing, setPreviewing] = useState(false);

    const issue = useForm<{ stock_decision: { note: string; exempt: Record<number, string> } }>({ stock_decision: { note: '', exempt: {} } });
    const issueErrors = issue.errors as Record<string, string | undefined>;
    const stockBlocked = stockQuestion?.kind === 'frozen' || stockQuestion?.kind === 'new_branch';

    /*
     * والرفعُ والحذفُ يمرّان على البابين القائمين — لا نسخةَ ثانية من
     * القاعدة في المتصفّح: الخادمُ يقول ما يُقبل حجمًا وصيغةً وعددًا.
     */
    const attach = (list: FileList | null) => {
        if (! list || list.length === 0) return;
        router.post(
            `/admin/customer-invoices/${invoice.id}/attachments`,
            { attachments: Array.from(list) },
            { forceFormData: true, preserveScroll: true },
        );
    };

    const detach = (id: number) =>
        router.delete(`/admin/customer-invoices/${invoice.id}/attachments/${id}`, { preserveScroll: true });
    const cancel = useForm({ reason: '' });
    const remind = useForm({});
    const sendWa = useForm({});

    return (
        <AdminLayout title={label}>
            <PageHeader
                title={label}
                subtitle={`${invoice.customer} — ${t(invoice.state)}`}
                actions={
                    <>
                        {/*
                            «تعديل الفاتورة» للمسودّة و«تصحيح الفاتورة» لما صدر —
                            لمن يملك الفعلَ بحال الورقة. والصادرةُ لا تُعاد كتابتُها:
                            تصحيحُها مستندٌ مستقلّ. والخادمُ يسأل السؤالَ نفسَه.
                        */}
                        {mayEdit && (
                            <Button
                                variant="outline"
                                data-testid="edit-invoice"
                                onClick={() => router.visit(route('admin.customerInvoices.edit', invoice.id))}
                            >
                                <Pencil />
                                {invoice.status === 'مسودة' ? t('تعديل الفاتورة') : t('تصحيح خطأ في الفاتورة')}
                            </Button>
                        )}
                        {invoice.status === 'مسودة' && may.issue && (
                            <Button disabled={issue.processing || stockBlocked} data-testid="issue-button" onClick={() => issue.post(`/admin/customer-invoices/${invoice.id}/issue`, { preserveScroll: true })}>
                                {t('إصدار الفاتورة')}
                            </Button>
                        )}
                        {invoice.status === 'صادرة' && (
                            <>
                                {may.pay && (
                                    <Button variant="outline" onClick={() => setPaying((v) => !v)}>
                                        {t('تسجيل دفعة')}
                                    </Button>
                                )}
                                {/*
                                    يُرسَم لكلّ تاجر، ومعطَّلًا لا يختفي: الخادمُ يقول لماذا لا يُرسَل
                                    تلقائيًّا ويعرض المشاركةَ اليدويّة. ولا يُقال «أُرسلت» — الحالُ
                                    أسفل الصفحة مقروءةٌ من سجلّ الرسائل.
                                */}
                                {whatsappSend && (
                                    <Button
                                        variant="outline"
                                        data-testid="send-invoice-whatsapp"
                                        disabled={sendWa.processing}
                                        onClick={() => sendWa.post(`/admin/customer-invoices/${invoice.id}/whatsapp-send`, { preserveScroll: true })}
                                    >
                                        <MessageCircle />
                                        {t('إرسال الفاتورة عبر واتساب')}
                                    </Button>
                                )}
                                {invoice.outstanding > 0 && (
                                    <Button
                                        variant="outline"
                                        disabled={remind.processing}
                                        onClick={() => remind.post(`/admin/customer-invoices/${invoice.id}/remind`, { preserveScroll: true })}
                                    >
                                        <MessageCircle />
                                        {/* وهو يفتح واتساب التاجر ليضغط هو — لا مُرسِلَ آليّ */}
                                        {t('ذكّره بواتسابك')}
                                    </Button>
                                )}
                                {/*
                                    وإشعارُ الدائن مقبضٌ لا بابٌ في الخادم وحده.
                                    كان يعمل ولا زرَّ يفتحه: بضاعةٌ تُردّ أو خصمٌ
                                    يُتّفق عليه بعد الإصدار كان يُعالَج بإلغاء
                                    الورقة كلِّها — وورقةٌ سُلّمت لا تُلغى لأنّ
                                    عشرةً منها رُدّت.
                                */}
                                {may.credit_note && creditRoom(invoice) > 0 && (
                                    <Button variant="outline" onClick={() => setCrediting((v) => !v)}>
                                        <Undo2 />
                                        {t('إشعار دائن')}
                                    </Button>
                                )}
                            </>
                        )}
                        {/*
                            و«معاينة» على الشاشة الضيّقة وحدها.

                            كان هنا «تصدير PDF» يفتح لسانًا: فعلٌ واحد بثلاثة
                            معانٍ — أيُريك أم يحفظ أم يطبع؟ وصارت الثلاثةُ
                            مفرَّقةً بأسمائها فوق الورقة إلى جانب التفاصيل،
                            وهذا مختصرٌ إليها حين تنزل أسفل الشاشة الضيّقة.
                        */}
                        <Button variant="outline" className="xl:hidden" onClick={() => setPreviewing(true)}>
                            <FileText />
                            {t('معاينة الورقة')}
                        </Button>
                    </>
                }
            />

            {/*
                وإصدارٌ رُدّ يقول لماذا.

                الخادمُ يردّ الإصدارَ بسببه (`CustomerInvoiceController::issue`) —
                ومنه مسودّةٌ صُرف رصيدُ نقاطها أو تغيّرت قواعدُها، فيُقال الرصيدُ
                الآن وما يجوز. وكان الردُّ يقع في نموذجٍ لا يقرؤه أحد: يضغط
                التاجرُ «إصدار» فلا يصدر شيءٌ ولا يُقال شيء.
            */}
            {/* قرارُ المخزون (#392): سؤالٌ إلزاميٌّ لا يُتخطّى — والخادمُ يعيده تحت القفل ويرفض إصدارًا بلا قرار */}
            {invoice.status === 'مسودة' && stockQuestion && (
                <Card data-testid="stock-decision" className="mb-4 p-4 text-[13px]">
                    <p className="mb-2 font-semibold">{t('قرار المخزون قبل الإصدار')}</p>
                    <p className="mb-3">{stockQuestion.message}</p>
                    {stockQuestion.kind === 'decision' && (
                        <>
                            <p className="mb-2 text-[#6b7280]">{t('اكتب لكلّ بندٍ كمّيّةَ ما خرج من المحلّ قبل الجرد (صفر = لم يخرج شيء، فيُخصم كلّه الآن). لا يُقبل إلا بقدر ما غطّاه الجردُ المعتمد.')}</p>
                            <table className="mb-3 w-full">
                                <tbody>
                                    {(stockQuestion.lines ?? []).map((l) => (
                                        <tr key={l.item_id}>
                                            <td className="py-1">
                                                {l.description} × {l.qty}
                                            </td>
                                            <td className="py-1">
                                                <Input
                                                    inputMode="numeric"
                                                    dir="ltr"
                                                    data-testid={`exempt-${l.item_id}`}
                                                    className="h-8 w-24"
                                                    value={issue.data.stock_decision.exempt[l.item_id] ?? ''}
                                                    onChange={(e) =>
                                                        issue.setData('stock_decision', { ...issue.data.stock_decision, exempt: { ...issue.data.stock_decision.exempt, [l.item_id]: e.target.value } })
                                                    }
                                                />
                                                <span className="ms-2 text-[11px] text-[#9ca3af]">{t('حتى :n', { n: l.max })}</span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            <textarea
                                data-testid="stock-note"
                                className="w-full rounded border p-2"
                                rows={2}
                                placeholder={t('ملاحظة القرار (إلزامية): من أين عرفت أنّ البضاعة خرجت أو لم تخرج؟')}
                                value={issue.data.stock_decision.note}
                                onChange={(e) => issue.setData('stock_decision', { ...issue.data.stock_decision, note: e.target.value })}
                            />
                        </>
                    )}
                    {(issueErrors.stock_decision || issueErrors.stock) && (
                        <p role="alert" data-testid="stock-decision-error" className="mt-2 text-[#b91c1c]">
                            {issueErrors.stock_decision ?? issueErrors.stock}
                        </p>
                    )}
                </Card>
            )}

            {(issue.errors as Record<string, string | undefined>).invoice && (
                <Card role="alert" data-testid="issue-refused" className="mb-4 border-[#fecaca] bg-[#fef2f2] p-3 text-[13px] text-[#b91c1c]">
                    {(issue.errors as Record<string, string | undefined>).invoice}
                </Card>
            )}

            {/* وقطعُ البوتيك في باقات المسودّة وما سيرفضه إصدارُها — قبل الضغط، والإصدارُ يعيد السؤال في الخادم */}
            {invoice.status === 'مسودة' && boutiquePiecesPreview && (
                <Card className="mb-4 p-3" data-testid="draft-pieces-preview">
                    <BoutiquePiecesHint preview={boutiquePiecesPreview} />
                </Card>
            )}

            {whatsappSend && (whatsappSend.last || ! whatsappSend.available) && (
                <Card data-testid="whatsapp-send-note" className="mb-4 p-3 text-[13px]">
                    {whatsappSend.last && (
                        <p data-testid="whatsapp-send-last">
                            {t('آخر إرسال للفاتورة عبر واتساب')}: <strong>{whatsappSend.last.label}</strong>
                            {whatsappSend.last.at ? ` — ${whatsappSend.last.at}` : ''}
                            {whatsappSend.last.reason ? ` — ${whatsappSend.last.reason}` : ''}
                        </p>
                    )}
                    {! whatsappSend.available && (
                        <p data-testid="whatsapp-send-unavailable" className="text-[#92400e]">
                            {t('الإرسال التلقائي غير متاح')}: {whatsappSend.reason} {t('والضغط على الزر يعرض رابط المشاركة اليدوية عبر واتساب.')}
                        </p>
                    )}
                </Card>
            )}

            {invoice.status === 'ملغاة' && (
                <Card className="mb-4 border-[#fecaca] bg-[#fef2f2] p-3 text-[13px] text-[#b91c1c]">
                    {t('فاتورة ملغاة')} — {invoice.cancellation_reason}
                </Card>
            )}

            {/* والاستبدالُ لعميلٍ آخر طريقٌ يُقرأ في الورقتين — لا إلغاءٌ بلا أثر */}
            {(invoice.replaces || (invoice.replaced_by ?? []).length > 0) && (
                <Card className="mb-4 p-3 text-[13px] text-[#4b4b4b]" data-testid="invoice-replacement">
                    {invoice.replaces && (
                        <p>
                            {t('حلّت محلّ الفاتورة الملغاة')}{' '}
                            <SmartLink routeName="admin.customerInvoices.show" href={route('admin.customerInvoices.show', invoice.replaces.id)} className="font-mono text-[#6d28d9] hover:underline">
                                {invoice.replaces.number ?? `#${invoice.replaces.id}`}
                            </SmartLink>
                        </p>
                    )}
                    {(invoice.replaced_by ?? []).map((r) => (
                        <p key={r.id}>
                            {t('بديلتها')}{' '}
                            <SmartLink routeName="admin.customerInvoices.show" href={route('admin.customerInvoices.show', r.id)} className="font-mono text-[#6d28d9] hover:underline">
                                {r.number ?? `${t('مسودة')} #${r.id}`}
                            </SmartLink>{' '}
                            — {t(r.status)}
                        </p>
                    ))}
                </Card>
            )}

            {paying && (
                <PayForm
                    invoice={invoice}
                    accounts={bank_accounts}
                    methods={methods}
                    bankMethods={bank_methods}
                    onDone={() => setPaying(false)}
                />
            )}
            {crediting && <CreditNoteForm vatReview={vatReview} invoice={invoice} pieces={boutiquePieces} onDone={() => setCrediting(false)} />}

            {/* فُتحت من «المبيعات» على تحصيلٍ عبر رابط دفع: مبلغُه عند Paymob ويومُه ومرجعُه وسندُه */}
            {collection && (
                <div className="mb-4">
                    <PaidLinkCollectionCard collection={collection} mayOpenReceipts={!!mayOpenReceipts} />
                </div>
            )}

            {/*
                ═══ عمودان: ما يقوله الدفتر عن الفاتورة، وما ستقرؤه الجهة ═══

                وقياسُ القسمة هو قياسُ شاشة الطلب وأمر الشراء نفسُه، فلا
                يتعلّم من ينتقل بينها قراءةً ثانية.
            */}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
                <div className="min-w-0 space-y-4 xl:col-span-3">
                    {/* ما يُعرَف به المستند في نظرة — والمالُ وحده في كتلته */}
                    <DocumentMeta
                        cells={[
                            { label: 'الحالة', value: t(invoice.state) },
                            { label: 'الجهة', value: invoice.customer },
                            invoice.issued_at ? { label: 'تاريخ الإصدار', value: invoice.issued_at, ltr: true } : null,
                            invoice.due_at ? { label: 'الاستحقاق', value: invoice.due_at, ltr: true } : null,
                            invoice.po_number ? { label: 'أمر الشراء', value: invoice.po_number, ltr: true } : null,
                            invoice.contract_number
                                ? { label: 'رقم العقد', value: invoice.contract_number, ltr: true }
                                : null,
                            invoice.external_reference
                                ? { label: 'مرجع خارجي', value: invoice.external_reference, ltr: true }
                                : null,
                            invoice.department ? { label: 'القسم', value: invoice.department } : null,
                            invoice.cost_center ? { label: 'مركز التكلفة', value: invoice.cost_center } : null,
                            invoice.attention_to ? { label: 'عناية', value: invoice.attention_to } : null,
                            invoice.orders.length > 0
                                ? { label: 'طلبات مضمومة', value: <OrderLinks numbers={invoice.orders} />, wide: true }
                                : null,
                            invoice.notes ? { label: 'ملاحظات تُطبع', value: invoice.notes, wide: true } : null,
                        ]}
                    />

                    {/*
                        البنودُ وإجماليّاتُها في بطاقةٍ واحدة.

                        وكانت الإجماليّاتُ بطاقةً في عمودٍ ثانٍ، وفيها مع المال
                        رقمُ العقد والقسمُ و«عناية» — حقولُ تعريفٍ لا مبالغ.
                        فمن يبحث عن «الباقي» يمرّ على أربعة حقولٍ نصّيّة قبله.
                    */}
                    <Card className="p-4">
                        <h2 className="mb-3 font-bold text-[#111]">{t('البنود')}</h2>

                        <div className="overflow-x-auto no-scrollbar">
                            <table className="w-full min-w-[520px] text-[13px]">
                                <thead className="text-[12px] text-[#71717a]">
                                    <tr>
                                        <th className="p-2 text-start">{t('البيان')}</th>
                                        <th className="p-2 text-end">{t('الكمية')}</th>
                                        <th className="p-2 text-end">{t('السعر')}</th>
                                        <th className="p-2 text-end">{t('الإجمالي')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {invoice.items.map((it, i) => (
                                        <tr
                                            key={i}
                                            data-testid={it.child ? 'invoice-line-addon' : 'invoice-line'}
                                            className={cn('border-t border-[var(--ui-border,#e8e8e8)]', it.child && 'border-t-0 text-[12px] text-[#4b4b4b]')}
                                        >
                                            <td className={cn('p-2', it.child && 'ps-6')}>
                                                {it.child && '+ '}
                                                <bdi>{it.description}</bdi>
                                                {(it.details ?? []).map((d, k) => (
                                                    <span key={k} className={cn('block text-[12px]', d.internal ? 'font-medium text-[#b45309]' : 'text-[#6b7280]')}>
                                                        <bdi>{d.label}</bdi>: <bdi>{d.text}</bdi>
                                                    </span>
                                                ))}
                                                {(it.included ?? []).map((a, k) => (
                                                    <span key={`i${k}`} className="block text-[12px] text-[#6b7280]">
                                                        + <bdi>{a.name}</bdi> <span dir="ltr">×{a.qty}</span> — {t('ضمن السعر')}
                                                    </span>
                                                ))}
                                            </td>
                                            <td className="p-2 text-end tabular-nums">{it.quantity}</td>
                                            <td className="p-2 text-end tabular-nums">{m(it.unit_price)}</td>
                                            <td className="p-2 text-end font-semibold tabular-nums">
                                                {m(it.line_total)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* و«الباقي» أقوى ما في الكتلة — هو ما يُبحث عنه على فاتورةٍ صادرة */}
                        <dl className="mt-4 ms-auto max-w-xs space-y-1.5 border-t border-[var(--ui-border,#e8e8e8)] pt-4 text-[13px]">
                            <Row label={t('المجموع الفرعي')} value={m(invoice.subtotal)} />
                            {/*
                                خصمُ البنود وخصمُ النقاط سطران — مجموعُهما خصمُ
                                الورقة كلُّه، ولا يُعدّ أحدُهما مرّتين.
                            */}
                            {invoice.discount_total - (invoice.loyalty_discount ?? 0) > 0.0005 && (
                                <Row label={t('الخصم')} value={m(invoice.discount_total - (invoice.loyalty_discount ?? 0))} />
                            )}
                            {(invoice.loyalty_discount ?? 0) > 0 && (
                                <Row
                                    label={`${t('خصم نقاط الولاء')} (${invoice.loyalty_points} ${t('نقطة')})`}
                                    value={m(invoice.loyalty_discount ?? 0)}
                                />
                            )}
                            {invoice.loyalty_pending && (
                                <p data-testid="loyalty-pending" className="text-[11px] text-[#be185d]">
                                    {t('تُخصم النقاط من رصيد العميل عند إصدار الفاتورة.')}
                                </p>
                            )}
                            {(invoice.loyalty_returned ?? 0) > 0 && (
                                <p data-testid="loyalty-returned" className="text-[11px] text-[#6b7280]">
                                    {t('أُعيد إلى العميل')} {invoice.loyalty_returned} {t('نقطة')}
                                </p>
                            )}
                            {invoice.tax_total > 0 && <Row label={t('الضريبة')} value={m(invoice.tax_total)} />}
                            <Row label={t('الإجمالي')} value={m(invoice.total)} strong />
                            {/*
                                والإجماليُّ إجماليُّ الفاتورة كما صدرت — لا يتغيّر بتصحيح.
                                وما صحّحته المستنداتُ سطرٌ تحته: المطلوبُ بعدها.
                            */}
                            {invoice.effective_total !== undefined && Math.abs(invoice.effective_total - invoice.total) >= 0.0005 && (
                                <Row label={t('المطلوب بعد مستندات التصحيح')} value={m(invoice.effective_total)} strong />
                            )}
                            <Row label={t('المسدَّد')} value={m(invoice.paid)} />
                            <Row label={t('الباقي')} value={m(invoice.outstanding)} strong />
                        </dl>
                    </Card>

                    {/* سجلُّ تعديلات الورقة — لمن يُمنح قراءته وحده */}
                    {/* طلباتُ التصحيح بانتظار شخصٍ ثانٍ وما قُرّر فيها — `FinancialCorrections` */}
                    <CorrectionRequests requests={corrections ?? []} m={m} />
                    {revisions && <InvoiceRevisions revisions={revisions} m={m} />}

                    {/*
                        والسطرُ يفتح سندَه.

                        كان رقمُ التحصيل نصًّا لا يُفتح: مستندٌ ماليٌّ له ورقةٌ
                        تُطبع وتُسلَّم لمن دفع، ولا طريقَ إليه من الشاشة التي
                        تسمّيه. وكذلك إشعارُ الدائن.
                    */}
                    {invoice.payments.length > 0 && (
                        <Card className="p-4">
                            <h3 className="mb-2 text-[13px] font-bold">{t('التحصيلات')}</h3>
                            {invoice.payments.map((p) => (
                                <SmartLink
                                    key={p.id}
                                    routeName="admin.customerPayments.show"
                                    href={route('admin.customerPayments.show', p.id)}
                                    className="flex justify-between gap-3 border-t border-[var(--ui-border,#e8e8e8)] py-2 text-[13px] hover:bg-[#fafafa]"
                                >
                                    <span className="min-w-0 truncate text-[#6d28d9]">
                                        {p.number} — {t(p.method)}
                                    </span>
                                    <span dir="ltr">{p.at}</span>
                                    <span className="tabular-nums">{m(p.amount)}</span>
                                </SmartLink>
                            ))}
                        </Card>
                    )}

                    {/*
                        رابطُ دفع — يطلب باقيَ الفاتورة من العميل عبر Paymob.
                        يُدفع فيُكتب تحصيلٌ مخصَّصٌ لها، ولا يمسّ إيرادَها.
                    */}
                    {/*
                        والرابطُ القائمُ بارزًا — ما يُرسَل للعميل الآن. من الخادم لا
                        من رسالةٍ عابرة، فيبقى بعد التحديث. والذي أُنشئ للتوّ أوّلًا.
                    */}
                    {linkView.current && <InvoicePaymentLink link={linkView.current} issued={linkView.issued} />}

                    {linkView.retry && (
                        <PaymentLinkRetry invoiceId={invoice.id} failure={linkView.retry} can={!!paymentLinks.can && paymentLinks.ready} />
                    )}

                    {(invoice.status === 'صادرة' || paymentLinks.links.length > 0) && (
                        <PaymentLinksCard
                            panel={paymentLinks}
                            customerId={invoice.customer_id}
                            invoiceId={invoice.id}
                            outstanding={invoice.outstanding}
                            title="روابط الدفع"
                            action="إنشاء رابط دفع"
                            allowCreate={invoice.status === 'صادرة' && invoice.outstanding > 0}
                            showJustCreated={false}
                        />
                    )}

                    {/* والتجهيزُ بعد السداد — لمن فُتح له وحده */}
                    {preparation && <PreparationPanel invoiceId={invoice.id} preparation={preparation} />}

                    {/* ونقاطُ الولاء على سدادها برابط — لمن تُكسب على فاتورته وحده */}
                    {loyalty && <InvoiceLoyaltyPanel loyalty={loyalty} />}

                    {/* ونصيبُ البوتيكات في بنودها — لمن يقرأ مالَها، ولا يُطبع */}
                    <BoutiqueSharesCard shares={boutiqueShares} currency={context!.currency} />
                    <WaitingPiecesCard invoiceId={invoice.id} pieces={boutiqueWaiting} />
                    {boutiqueWaitingNeeds && (
                        <Card className="p-4 text-[13px]" data-testid="boutique-waiting-needs">
                            <h3 className="mb-1 text-[13px] font-bold">{t('قطع بوتيك لم يُتحقق منها')}</h3>
                            <p className="text-[12px] leading-5 text-[#6b7280]">
                                {t('في هذه الفاتورة :n قطعة بوتيك تنتظر أن يُقال حالها. لتسجيل حالها تحتاج صلاحيتي «إصدار إشعار دائن» و«مال البوتيك من فواتير العملاء» معًا، وتنقصك: :missing. اطلبها من صاحب النشاط.', {
                                    n: String(boutiqueWaitingNeeds.count), missing: boutiqueWaitingNeeds.missing.map((x) => `«${x}»`).join('، '),
                                })}
                            </p>
                        </Card>
                    )}

                    {(invoice.debit_notes ?? []).length > 0 && (
                        <Card className="p-4" data-testid="invoice-debit-notes">
                            <h3 className="mb-2 text-[13px] font-bold">{t('إشعارات مدينة')}</h3>
                            {(invoice.debit_notes ?? []).map((n) => (
                                <SmartLink
                                    key={n.id}
                                    routeName="admin.customerInvoices.debitNotes.show"
                                    href={route('admin.customerInvoices.debitNotes.show', n.id)}
                                    className="flex justify-between gap-3 border-t border-[var(--ui-border,#e8e8e8)] py-2 text-[13px] hover:bg-[#fafafa]"
                                >
                                    <span className="min-w-0 truncate text-[#6d28d9]">
                                        {n.number}
                                        {n.reason ? ` — ${n.reason}` : ''}
                                    </span>
                                    <span className="tabular-nums">+{m(n.amount)}</span>
                                </SmartLink>
                            ))}
                        </Card>
                    )}

                    {invoice.credit_notes.length > 0 && (
                        <Card className="p-4">
                            <h3 className="mb-2 text-[13px] font-bold">{t('إشعارات دائن')}</h3>
                            {invoice.credit_notes.map((n) => (
                                <div key={n.id} className="border-t border-[var(--ui-border,#e8e8e8)] py-2 text-[13px]">
                                    <SmartLink
                                        routeName="admin.customerInvoices.creditNotes.show"
                                        href={route('admin.customerInvoices.creditNotes.show', n.id)}
                                        className="flex justify-between gap-3 hover:bg-[#fafafa]"
                                    >
                                        <span className="min-w-0 truncate text-[#6d28d9]">
                                            {n.number}
                                            {n.reason ? ` — ${n.reason}` : ''}
                                        </span>
                                        <span className="tabular-nums">{m(n.amount)}</span>
                                    </SmartLink>
                                    {/*
                                        والطلبُ الذي كان عنه الإشعار — فلا يمنع إلغاءَ غيره
                                        (`BilledOrderCancel`). وإشعارٌ يدويٌّ لم يُسمَّ على ورقةٍ
                                        تجمع طلبات يُسمّى بعد التحقّق، لمن يملك إصدارَه.
                                    */}
                                    {n.order ? (
                                        <p className="mt-1 text-[12px] text-[#6b7280]" data-testid={`credit-note-order-${n.id}`}>
                                            {t('عن الطلب')} {n.order.number}
                                            {n.order.by ? ` — ${n.order.by}` : ''}
                                            {n.order.at ? ` · ${n.order.at}` : ''}
                                            {n.order.reason ? ` · ${n.order.reason}` : ''}
                                        </p>
                                    ) : (
                                        n.manual &&
                                        may.credit_note_link &&
                                        (invoice.link_orders ?? []).length > 0 && (
                                            <NameCreditNoteOrder note={n} orders={invoice.link_orders ?? []} />
                                        )
                                    )}
                                </div>
                            ))}
                        </Card>
                    )}

                    {/*
                        ومستنداتُ الورقة: أمرُ شراء الجهة وعقدُها وطلبُها الموقَّع.
                        على قرصٍ خاصّ تُقرأ ببابٍ يسأل عن المتجر وعن الصلاحية.
                    */}
                    <Card className="p-4">
                        <div className="mb-3 flex items-center justify-between gap-2">
                            <h2 className="font-bold text-[#111]">{t('مرفقات الفاتورة')}</h2>
                            <label className="cursor-pointer text-[13px] font-medium text-[#6d28d9] hover:underline">
                                {t('إضافة مستند')}
                                <input
                                    type="file"
                                    multiple
                                    className="hidden"
                                    accept=".jpg,.jpeg,.png,.pdf,.webp,.heic"
                                    onChange={(e) => attach(e.target.files)}
                                />
                            </label>
                        </div>

                        {invoice.attachments.length === 0 ? (
                            <p className="text-[13px] text-[#9ca3af]">{t('لا مستندات مرفقة')}</p>
                        ) : (
                            <ul className="space-y-2 text-[13px]">
                                {invoice.attachments.map((a) => (
                                    <li key={a.id} className="flex items-center gap-2">
                                        <Paperclip className="size-3.5 shrink-0 text-[#9ca3af]" />
                                        {/*
                                            ومرفقٌ لا يُقرأ يُقال موجودًا ولا يُبنى
                                            له رابط — لا يُكتم فيُظنّ غيرَ موجود.
                                        */}
                                        {a.url ? (
                                            <a
                                                href={a.url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="min-w-0 flex-1 truncate text-[#6d28d9] hover:underline"
                                            >
                                                {a.name}
                                            </a>
                                        ) : (
                                            <span
                                                className="min-w-0 flex-1 truncate text-[#9ca3af]"
                                                title={t('فتحُ المرفقات صلاحيةٌ لا تملكها')}
                                            >
                                                {a.name}
                                            </span>
                                        )}
                                        <button
                                            type="button"
                                            aria-label={t('حذف المرفق')}
                                            className="shrink-0 text-[#b91c1c]"
                                            onClick={() => detach(a.id)}
                                        >
                                            <Trash2 className="size-4" />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Card>

                    {/* والتسليمُ والمشروع — ما بقي دون تسليم ومذكّراتُه، وأيُّ مشروعٍ تخصّه */}
                    <InvoiceDeliveryCard invoiceId={invoice.id} />

                    {/* والملاحظةُ الداخليّة لا تُطبع ولا تصل العميل */}
                    <Card className="p-4">
                        <h2 className="mb-1 font-bold text-[#111]">{t('ملاحظات داخلية')}</h2>
                        <p className="mb-3 text-[12px] text-[#9ca3af]">{t('لا تظهر للعميل ولا تُطبع.')}</p>
                        <p className="whitespace-pre-line text-[13px] text-[#4b4b4b]">
                            {invoice.internal_notes || t('لا ملاحظات داخلية')}
                        </p>
                    </Card>

                    {/* والإلغاءُ آخرُ ما في العمود: فعلٌ خطِرٌ لا يُزاحم ما يُقرأ */}
                    {invoice.status !== 'ملغاة' && may.cancel && (
                        <Card className="flex flex-wrap items-end gap-2 p-4">
                            <label className="flex-1 text-[13px]">
                                {t('سبب الإلغاء')}
                                <Input
                                    value={cancel.data.reason}
                                    onChange={(e) => cancel.setData('reason', e.target.value)}
                                />
                                {cancel.errors.reason && (
                                    <p className="text-[12px] text-[#b91c1c]">{cancel.errors.reason}</p>
                                )}
                            </label>
                            {/* والسببُ مطلوب: إلغاءٌ بلا سبب لا يُقرأ بعد شهر */}
                            <Button
                                variant="danger"
                                disabled={cancel.processing}
                                onClick={() =>
                                    cancel.post(`/admin/customer-invoices/${invoice.id}/cancel`, {
                                        preserveScroll: true,
                                    })
                                }
                            >
                                {t('إلغاء الفاتورة')}
                            </Button>
                            {vatReview?.late && invoice.tax_total > 0 && (
                                <p className="basis-full rounded-md bg-[#fffbeb] p-3 text-[13px] text-[#92400e]" data-testid="invoice-vat">
                                    {vatSentence(t, { tax: invoice.tax_total, on: null, why: 'late' }, m)}
                                </p>
                            )}
                        </Card>
                    )}
                </div>

                <DocumentAside className="xl:col-span-2">
                    <DocumentPanel
                        html={paper.html}
                        size={paper.size}
                        url={route('admin.customerInvoices.pdf', invoice.id)}
                        // ومسودّةٌ بلا رقم تُسمّى بمعرّفها — لا «null.pdf»
                        filename={`${invoice.number ?? `draft-${invoice.id}`}.pdf`}
                        label={`${t('فاتورة العميل')} ${label}`}
                        open={previewing}
                        onOpenChange={setPreviewing}
                    />
                </DocumentAside>
            </div>
        </AdminLayout>
    );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
    return (
        <div className={'flex justify-between ' + (strong ? 'font-bold' : '')}>
            <span className="text-[#71717a]">{label}</span>
            <span>{value}</span>
        </div>
    );
}

export function PayForm({
    invoice,
    accounts,
    methods,
    bankMethods,
    onDone,
}: {
    invoice: Invoice;
    accounts: BankRow[];
    methods: string[];
    bankMethods: string[];
    onDone: () => void;
}) {
    const t = useTranslate();
    const { context, auth } = usePage<PageProps>().props;
    const m = (v: number) => money(v, context!.currency);
    /*
     * ومفتاحُ هذه المحاولة — يبقى حتّى يُرى نجاحُها، لا حتّى تُغلق النافذة.
     *
     * كان يولد مع النافذة: فإغلاقُها وفتحُها أو تحديثُ الصفحة بعد ردٍّ ضاع يولّد
     * مفتاحًا جديدًا، فتحصيلٌ جزئيٌّ يُعاد يُكتب ثانيةً. صار في ذاكرة الجلسة لهذا
     * المتجر والمستخدم والفاتورة مع بصمة المدخلات (`lib/collection-attempt`).
     */
    const scope = attemptScope(auth?.user?.businessId, auth?.user?.id, `invoice:${invoice.id}`);
    const form = useForm({
        customer_id: String(invoice.customer_id),
        customer_invoice_id: String(invoice.id),
        // وتركُ الزائد رصيدًا لا يُختار وحدَه — يختاره من رأى المستحقَّ والزائد
        leave_excess: false,
        amount: String(invoice.outstanding),
        // وأوّلُ ما يقبله الخادم — لا اسمًا مكتوبًا هنا قد يسقط من قائمته
        method: methods[0] ?? '',
        // والرئيسيُّ أوّلُ القائمة — انظر `CustomerInvoiceController::bankAccounts`
        bank_account_id: accounts.length > 0 ? String(accounts[0].id) : '',
        occurred_at: '',
        external_reference: '',
        cheque_due_at: '',
    });

    /*
     * والحسابُ يُسأل عنه حين يدخل المالُ بنكًا — والجوابُ من الخادم.
     *
     * كان الشرطُ `!== 'نقدي'` — يصيب اليوم ويخطئ غدًا: وسيلةٌ نقديّةٌ ثانية
     * تُضاف في `CustomerPayments::sideFor` تسأل هنا عن حسابٍ بنكيٍّ لا يمرّ
     * به مالُها.
     */
    const needsAccount = bankMethods.includes(form.data.method);

    /*
     * والشيكُ وحده يُسأل عن استحقاق.
     *
     * ولا تُقارن الوسيلةُ بنصٍّ مكتوبٍ هنا في موضعين: اسمُ الوسيلة يُكتب
     * مرّةً — فلو بُدِّل يومًا بقي أحدُ الموضعين يقارن باسمٍ لم يعد يُرسَل،
     * فيختفي الحقل بلا خبر.
     */
    const isCheque = form.data.method === CHEQUE;

    /*
     * ومبلغٌ أكبرُ من الباقي: يُقال المستحقُّ والزائدُ قبل الحفظ.
     *
     * والخيارُ «اترك المبلغ الزائد رصيدًا للعميل» لا يُختار وحدَه: بدونه يُردّ المبلغُ
     * كما كان، ومعه يُخصَّص الباقي ويبقى الزائدُ رصيدًا. ولا يظهر لفاتورةٍ لم يبقَ
     * عليها شيء — الدفعةُ المقدّمة بابُها «تحصيل على حساب العميل».
     */
    const asked = Number(form.data.amount);
    const excess = Number.isFinite(asked) && invoice.outstanding > 0 ? round3(asked - invoice.outstanding) : 0;
    const overpaid = excess > 0.0005;

    /*
     * والحفظ: المفتاحُ من بصمة ما يُرسل فعلًا — المحفوظُ إن طابقت، وجديدٌ إن تغيّرت.
     *
     * و`confirmNew` جوابُ سؤال الخادم عن تحصيلٍ مطابقٍ بمفتاحٍ آخر: «هذا تحصيل جديد»
     * عمليّةٌ أخرى ببصمةٍ أخرى. ويُمحى المفتاحُ حين يُرى النجاح — لا قبله.
     */
    const repeat = (form.errors as Record<string, string | undefined>).duplicate;
    const save = (confirmNew: boolean) => {
        const sent = {
            customer_id: form.data.customer_id,
            customer_invoice_id: form.data.customer_invoice_id,
            amount: Number.isFinite(asked) ? asked.toFixed(3) : String(form.data.amount),
            method: form.data.method,
            // وحسابٌ اختير ثمّ رُدَّت الوسيلةُ إلى النقد لا يُرسَل
            bank_account_id: needsAccount ? form.data.bank_account_id : '',
            occurred_at: form.data.occurred_at,
            external_reference: form.data.external_reference,
            // واستحقاقٌ كُتب ثمّ رُدَّت الوسيلةُ إلى غير الشيك لا يُرسَل
            cheque_due_at: isCheque ? form.data.cheque_due_at : '',
            // وخيارٌ اختير ثمّ نزل المبلغُ إلى الباقي لا يُرسَل
            leave_excess: overpaid ? Boolean(form.data.leave_excess) : false,
            confirm_new: confirmNew,
        };
        const requestKey = attemptKey(scope, sent);

        form.transform((d) => ({
            ...d,
            bank_account_id: sent.bank_account_id,
            cheque_due_at: sent.cheque_due_at,
            leave_excess: sent.leave_excess,
            confirm_new: confirmNew,
            request_key: requestKey,
        }));
        form.post('/admin/customer-payments', {
            preserveScroll: true,
            onSuccess: () => {
                attemptDone(scope);
                onDone();
            },
        });
    };

    return (
        <Card className="mb-4 flex flex-wrap items-end gap-3 p-4">
            <label className="text-[13px]">
                {t('المبلغ')}
                <Input value={form.data.amount} onChange={(e) => form.setData('amount', e.target.value)} />
                {form.errors.amount && <p className="text-[12px] text-[#b91c1c]">{form.errors.amount}</p>}
            </label>
            <label className="text-[13px]">
                {t('وسيلة الدفع')}
                <SelectBox
                    className="mt-1 block rounded-[8px] border border-[var(--ui-border,#e8e8e8)] p-2"
                    value={form.data.method}
                    onChange={(e) => form.setData('method', e.target.value)}
                >
                    {/* والقائمةُ من الخادم — كانت مكتوبةً بيدها هنا وثالثةً في شاشة الإنشاء */}
                    {methods.map((x) => (
                        <option key={x} value={x}>{t(x)}</option>
                    ))}
                </SelectBox>
            </label>

            {/*
                وأيُّ حسابٍ استقبل المال — لا «بنك» وحدَها.

                كانت النافذةُ تسأل عن الوسيلة وتسكت عن الحساب، والخادمُ يقبل
                `bank_account_id` منذ كُتب. فكلُّ تحصيلٍ غيرِ نقديٍّ كان يُكتب
                بحسابٍ فارغ، ولا تجد له مطابقةُ كشف الحساب حسابًا تُسنده إليه.
            */}
            {needsAccount && accounts.length > 0 && (
                <label className="text-[13px]">
                    {t('الحساب البنكي')}
                    <SelectBox
                        className="mt-1 block rounded-[8px] border border-[var(--ui-border,#e8e8e8)] p-2"
                        value={form.data.bank_account_id}
                        onChange={(e) => form.setData('bank_account_id', e.target.value)}
                    >
                        {accounts.map((a) => (
                            <option key={a.id} value={String(a.id)}>
                                {a.is_primary ? `${a.name} — ${t('رئيسي')}` : a.name}
                            </option>
                        ))}
                    </SelectBox>
                    {form.errors.bank_account_id && (
                        <p className="text-[12px] text-[#b91c1c]">{form.errors.bank_account_id}</p>
                    )}
                </label>
            )}

            <label className="text-[13px]">
                {t('التاريخ')}
                <Input type="date" value={form.data.occurred_at} onChange={(e) => form.setData('occurred_at', e.target.value)} />
            </label>

            {/*
                واستحقاقُ الشيك — يُقبل ولا يُشترط.

                شيكٌ بلا موعدٍ مكتوبٍ يبقى «تحت التحصيل» بلا ترتيب، وهو أصدقُ
                من موعدٍ مخترَع. ومن يكتبه ينظر إلى الورقة في يده.
            */}
            {isCheque && (
                <label className="text-[13px]">
                    {t('استحقاق الشيك')}
                    <Input
                        type="date"
                        value={form.data.cheque_due_at}
                        onChange={(e) => form.setData('cheque_due_at', e.target.value)}
                    />
                    <span className="mt-1 block text-[11px] text-[#9ca3af]">
                        {t('لا يدخل البنك حتى تسجّل صرفه')}
                    </span>
                </label>
            )}
            {overpaid && (
                <div data-testid="leave-excess" className="basis-full rounded-[8px] border border-[#fde68a] bg-[#fffbeb] p-3 text-[13px]">
                    <p>
                        {t('المستحق على الفاتورة')}: <strong data-testid="excess-due">{m(invoice.outstanding)}</strong>
                        {' — '}
                        {t('الزائد')}: <strong data-testid="excess-amount">{m(excess)}</strong>
                    </p>
                    <label className="mt-2 flex items-center gap-2">
                        <input
                            type="checkbox"
                            checked={Boolean(form.data.leave_excess)}
                            onChange={(e) => form.setData('leave_excess', e.target.checked)}
                        />
                        {t('اترك المبلغ الزائد رصيدًا للعميل')}
                    </label>
                    {!form.data.leave_excess && (
                        <p className="mt-1 text-[12px] text-[#92400e]">{t('بدون هذا الخيار يُردّ مبلغٌ أكبر من المتبقي على الفاتورة.')}</p>
                    )}
                </div>
            )}
            {repeat && (
                <div data-testid="repeat-warning" className="basis-full rounded-[8px] border border-[#fecaca] bg-[#fef2f2] p-3 text-[13px]">
                    <p>{repeat}</p>
                    <Button className="mt-2" variant="outline" disabled={form.processing} onClick={() => save(true)}>
                        {t('هذا تحصيل جديد')}
                    </Button>
                </div>
            )}
            <Button disabled={form.processing} onClick={() => save(false)}>
                {t('حفظ التحصيل')}
            </Button>
        </Card>
    );
}

/**
 * إشعارُ دائن — ما يُنقَص من ورقةٍ صدرت، بلا إعادة كتابتها.
 *
 * وورقةٌ سُلّمت لا تُعدَّل: الجهةُ تحمل نسختَها، ورقمُها في دفتر مشترياتها.
 * فالنقصُ يُكتب مستندًا ثانيًا يُقرأ بجوارها.
 *
 * والحصّةُ الضريبيّة تُقترح بنسبة الورقة نفسها لا تُترك صفرًا: إشعارٌ بلا
 * ضريبةٍ يُقيّد المبلغَ كلَّه مردودَ مبيعات، فتبقى ضريبةُ ما رُدّ مستحقّةً
 * على التاجر في الإقرار — يدفع عن بضاعةٍ رجعت إليه. وتبقى قابلةً للكتابة:
 * ما رُدّ قد يكون بندًا معفًى.
 */
function CreditNoteForm({ invoice, pieces, vatReview, onDone }: { vatReview?: { late: boolean }; invoice: Invoice; pieces: BoutiquePiece[]; onDone: () => void }) {
    const t = useTranslate();
    const { context } = usePage<PageProps>().props;
    const m = (v: number) => money(v, context!.currency);

    /* ولا يتجاوز الإشعارُ ما بقي من قيمة الورقة بعد إشعاراتٍ سبقته */
    const cap = creditRoom(invoice);
    const share = invoice.total > 0 ? invoice.tax_total / invoice.total : 0;

    /* والضريبةُ تتبع المبلغ ما لم تُكتب بيد — فمن غيّرها يملكها */
    const [touched, setTouched] = useState(false);

    /*
     * وسببُ الإشعار يُختار ولا يُفترض (`CustomerCreditNote::BASES`): تصحيحُ خطأٍ
     * في فترةٍ قُدّم إقرارُها يردّه الخادم، والإرجاعُ والخصمُ يُصدران بسببهما.
     * ورمزُ النموذج يجعل الضغطتين إشعارًا واحدًا.
     */
    const [token] = useState(() => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`);
    const form = useForm({
        amount: String(cap),
        tax_amount: String(round3(cap * share)),
        reason: '',
        basis: '',
        token,
        order_id: '',
        // ولمتجرٍ تُراجع ضريبةُ مرتجعاته وحدَه: أللخصم سياسةٌ معلنة
        ...(vatReview ? { vat_policy: false } : {}),
        // ومن قطع البوتيك كم رُدّ من كلٍّ — للإرجاع وحده، بمفتاح القطعة (بندٌ أو قطعةُ باقة)
        ...(pieces.length > 0 ? { pieces: {} as Record<string, PieceBack> } : {}),
    });
    const back = (form.data.pieces ?? {}) as Record<string, PieceBack>;
    /* ومبلغُ ما رُدّ يُقترح من الورقة ما لم يُكتب المبلغُ بيد */
    const [typed, setTyped] = useState(false);
    const setPiece = (id: string, part: Partial<PieceBack>) =>
        form.setData((d) => {
            const next = { ...((d.pieces ?? {}) as Record<string, PieceBack>), [id]: { ...back[id], ...part } };
            // والمبلغُ يُقترح من الأصناف المنفردة وحدها: قطعةُ الباقة ثمنُها ليس ما دفعه العميل
            const value = round3(pieces.reduce((sum, p) => sum + p.each * (Number(next[p.key]?.quantity) || 0), 0));

            return {
                ...d,
                pieces: next,
                ...(typed || value <= 0 ? {} : { amount: String(Math.min(cap, value)), ...(touched ? {} : { tax_amount: String(round3(Math.min(cap, value) * share)) }) }),
            };
        });

    /*
     * وإشعارُ الإرجاع يسمّي طلبَه إن شاء — على ورقةٍ تجمع طلبات (`CreditNoteOrders`).
     * فلا يمنع إلغاءَ طلباتها الأخرى. وغيرُ الإرجاع لا يُسمّي طلبًا.
     */
    const orders = invoice.link_orders ?? [];
    const naming = form.data.basis === 'return' && orders.length > 0;
    /*
     * وخصمٌ أو تصحيحٌ على فاتورةٍ فيها قطعةُ بوتيك يسمّي طلبَها فيبقى إلغاؤه ممكنًا — وسقفُه ما بقي لبنوده العاديّة.
     * والخادمُ المرجعُ: ما يُرفض هنا يُرفض هناك، وما يُعرض هنا لا يعني أنّه يُقبل.
     */
    const scopedOrders = orders.filter((o) => (o.normal_room ?? 0) > 0);
    const scoped = (form.data.basis === 'discount' || form.data.basis === 'error') && scopedOrders.length > 0;

    /*
     * وإرجاعٌ على ورقةٍ لها نقاط ولاء يسمّي بنودَه وكميّاتِها (قرارُ المالك): يُحسب مبلغُه
     * وضريبتُه منها، فلا يُكتبان بيد — والخادمُ يحسبهما ثانيةً ويردّ ما يتجاوز ما بقي.
     */
    const returnable = invoice.return_lines ?? [];
    const byLines = form.data.basis === 'return' && returnable.length > 0;
    const [qty, setQty] = useState<Record<string, string>>({});
    // وحالُ قطع البوتيك لكلّ بند: [مفتاحُ البند][صفُّ المستحقّ] — عادت / تلفت / لم تعد
    const [pieceStates, setPieceStates] = useState<Record<string, Record<string, PieceState>>>({});
    const setPieceState = (line: string, due: string, field: keyof PieceState, value: string) =>
        setPieceStates((all) => ({
            ...all,
            [line]: { ...(all[line] ?? {}), [due]: { ...{ back: '', damaged: '', lost: '' }, ...(all[line]?.[due] ?? {}), [field]: value } },
        }));
    const preview = returnTotals(returnable, qty);

    const setAmount = (value: string) => {
        setTyped(true);
        const next = Number(value);
        form.setData((d) => ({
            ...d,
            amount: value,
            tax_amount: touched || !Number.isFinite(next) ? d.tax_amount : String(round3(next * share)),
        }));
    };

    const lineErrors = (form.errors as Record<string, string | undefined>).lines;

    return (
        <Card className="mb-4 flex flex-wrap items-end gap-3 p-4">
            {pieces.length > 0 && (
                <fieldset className="w-full space-y-2 text-[13px]" data-testid="credit-boutique">
                    {/* سببُ الإشعار واحدٌ للفاتورة كلّها (`CREDIT_NOTE_BASES`): الإرجاعُ وحده يحمل القطعَ التي عادت */}
                    <legend className="mb-1 font-medium">{t('في هذه الفاتورة قطع لبوتيكات')}</legend>
                    {form.data.basis !== '' && form.data.basis !== 'return' && (
                        <p className="text-[12px] text-[#6b7280]">{t('الخصم وتصحيح الخطأ على المتجر — لا ينقص بهما مستحق أي بوتيك.')}</p>
                    )}
                    {form.data.basis === '' && (
                        <p className="text-[12px] text-[#6b7280]">{t('اختر سبب الإشعار: الإرجاع ينقص مستحق صاحب القطعة، والخصم وتصحيح الخطأ على المتجر.')}</p>
                    )}
                    {form.data.basis === 'return' && (
                        <div className="space-y-2">
                            <p className="text-[12px] text-[#6b7280]">{t('اكتب ما رُدّ من قطع البوتيكات، واترك الباقي فارغًا. ينقص به مستحق صاحب القطعة وحده.')}</p>
                            {pieces.map((p) => (
                                <div key={p.key} className="flex flex-wrap items-center gap-2" data-testid={p.piece ? 'credit-bundle-piece' : 'credit-piece'}>
                                    <span className="min-w-40 flex-1">
                                        {p.name} <span className="text-[#6b7280]">— {p.boutique}</span>
                                        {p.piece && <span className="block text-[12px] text-[#6b7280]">{t('قطعة في «:parent»: كم شملها الإشعار، وكم عاد إلى الرف، وكم لن يعود', { parent: p.parent ?? '' })}</span>}
                                    </span>
                                    <Input className="w-28" type="number" min="0" max={p.left} step="any" dir="ltr" aria-label={t('رُدّ من :name', { name: p.name })}
                                        placeholder={t('من :n', { n: String(p.left) })} value={back[p.key]?.quantity ?? ''} onChange={(e) => setPiece(p.key, { quantity: e.target.value })} />
                                    {/* حملتها ورقةٌ — أو قطعةٌ في باقة: حالُها يُحسم به ما لصاحبها */}
                                    {(p.on_sheet || p.piece) && (
                                        <>
                                            <Input className="w-28" type="number" min="0" max={p.left} step="any" dir="ltr" aria-label={t(p.piece ? 'عادت إلى الرف' : 'عاد سليمًا')} placeholder={t(p.piece ? 'عادت إلى الرف' : 'عاد سليمًا')}
                                                value={back[p.key]?.sellable ?? ''} onChange={(e) => setPiece(p.key, { sellable: e.target.value })} />
                                            <Input className="w-28" type="number" min="0" max={p.left} step="any" dir="ltr" aria-label={t('تالف أو لن يعود')} placeholder={t('تالف أو لن يعود')}
                                                value={back[p.key]?.damaged ?? ''} onChange={(e) => setPiece(p.key, { damaged: e.target.value })} />
                                        </>
                                    )}
                                </div>
                            ))}
                            {pieces.some((p) => p.piece) && (
                                <p className="text-[12px] text-[#6b7280]">{t('قطعة الباقة التي لم تعد، أو لم يُتحقق منها، تبقى لصاحبها كما عند إلغاء طلب. وما عاد منها ينقص مستحقه.')}</p>
                            )}
                        </div>
                    )}
                    {(form.errors as Record<string, string>).pieces && <p className="text-[12px] text-[#b91c1c]">{(form.errors as Record<string, string>).pieces}</p>}
                </fieldset>
            )}
            {!byLines && (
                <>
                    <label className="text-[13px]">
                        {t('المبلغ')}
                        <Input value={form.data.amount} onChange={(e) => setAmount(e.target.value)} />
                        <span className="mt-1 block text-[12px] text-[#9ca3af]">
                            {t('الحدّ الأعلى')}: {m(cap)}
                        </span>
                        {form.errors.amount && <p className="text-[12px] text-[#b91c1c]">{form.errors.amount}</p>}
                    </label>
                    <label className="text-[13px]">
                        {t('منه ضريبة')}
                        <Input
                            value={form.data.tax_amount}
                            onChange={(e) => {
                                setTouched(true);
                                form.setData('tax_amount', e.target.value);
                            }}
                        />
                        {form.errors.tax_amount && <p className="text-[12px] text-[#b91c1c]">{form.errors.tax_amount}</p>}
                    </label>
                </>
            )}
            <div className="text-[13px]" data-testid="credit-note-basis">
                {t('سبب الإشعار')}
                <Select
                    id="credit-note-basis"
                    value={form.data.basis}
                    onChange={(e) => {
                        const basis = e.target.value;
                        form.setData((d) => ({ ...d, basis, order_id: basis === 'return' || ((basis === 'discount' || basis === 'error') && d.order_id !== '' && scopedOrders.some((o) => String(o.id) === d.order_id)) ? d.order_id : '' }));
                        // أُجيب السؤال: لا تبقى رسالتُه فوق الجواب
                        form.clearErrors('basis' as never);
                    }}
                    placeholder={t('اختر')}
                    options={CREDIT_NOTE_BASES.map((b) => ({ value: b.value, label: t(b.label) }))}
                />
                {form.errors.basis && <p className="text-[12px] text-[#b91c1c]">{form.errors.basis}</p>}
            </div>
            {vatReview && Number(form.data.tax_amount) > 0 && form.data.basis === 'discount' && (
                <label className="flex basis-full items-start gap-2 text-[13px]" data-testid="credit-vat-policy">
                    <input type="checkbox" className="mt-1" checked={form.data.vat_policy === true} onChange={(e) => form.setData((d) => ({ ...d, vat_policy: e.target.checked }))} />
                    <span>
                        {t('أؤكد أن للمتجر سياسة خصم معلنة وثابتة.')}
                        {!form.data.vat_policy && <span className="block text-[12px] text-[#92400e]">{vatSentence(t, { tax: Number(form.data.tax_amount), on: null, why: 'no_policy' }, m)}</span>}
                    </span>
                </label>
            )}
            {vatReview?.late && Number(form.data.tax_amount) > 0 && (form.data.basis === 'return' || form.data.basis === 'error') && (
                <p className="basis-full rounded-md bg-[#fffbeb] p-3 text-[13px] text-[#92400e]" data-testid="credit-vat-late">
                    {vatSentence(t, { tax: Number(form.data.tax_amount), on: null, why: 'late' }, m)}
                </p>
            )}
            {naming && (
                // وقائمةُ الطلبات تُفتح بعرض زرّها: فيُعطى عرضًا يسع «رقمَ الطلب — بقي» في سطر
                <div className="w-full text-[13px] sm:w-auto sm:min-w-[16rem]" data-testid="credit-note-order">
                    {t('الطلب المُرجَع')}
                    <Select
                        id="credit-note-order"
                        className="w-full"
                        value={form.data.order_id}
                        onChange={(e) => form.setData('order_id', e.target.value)}
                        placeholder={t('بلا طلب محدّد')}
                        options={orders.map((o) => ({ value: String(o.id), label: `${o.number} — ${t('بقي')} ${m(o.room)}` }))}
                    />
                    {form.errors.order_id && <p className="text-[12px] text-[#b91c1c]">{form.errors.order_id}</p>}
                </div>
            )}
            {scoped && (
                <div className="w-full text-[13px] sm:w-auto sm:min-w-[16rem]" data-testid="credit-note-scoped-order">
                    {t('الطلب الذي فيه قطعة بوتيك')}
                    <Select
                        id="credit-note-scoped-order"
                        className="w-full"
                        value={form.data.order_id}
                        onChange={(e) => form.setData('order_id', e.target.value)}
                        placeholder={t('بلا طلب محدّد')}
                        options={scopedOrders.map((o) => ({ value: String(o.id), label: `${o.number} — ${t('بقي للبنود العاديّة')} ${m(o.normal_room ?? 0)}` }))}
                    />
                    <p className="text-[12px] text-[#6b7280]">{t('سمِّ الطلب ليبقى إلغاؤه ممكنًا. الخصمُ على ثمن القطعة نفسِها لا طريقَ له بعد.')}</p>
                    {form.errors.order_id && <p className="text-[12px] text-[#b91c1c]">{form.errors.order_id}</p>}
                </div>
            )}
            {byLines && (
                <div className="basis-full text-[13px]" data-testid="credit-note-return-lines">
                    <p className="mb-2 text-[12px] text-[#6b7280]">
                        {returnLinesHint(invoice.return_lines_for_loyalty === true, t)}
                    </p>
                    <div className="divide-y divide-[var(--ui-border,#e8e8e8)] rounded-[8px] border border-[var(--ui-border,#e8e8e8)]">
                        {returnable.map((l) => (
                            <div key={l.key} className="px-3 py-2">
                                <div className="flex items-center justify-between gap-3">
                                    <span className="min-w-0 flex-1 truncate">{l.description}</span>
                                    <span className="text-[12px] text-[#9ca3af]">
                                        {t('بقي')} {l.left}
                                    </span>
                                    <Input
                                        aria-label={`${t('الكمية المُرجَعة')} — ${l.description}`}
                                        className="w-24"
                                        inputMode="decimal"
                                        disabled={l.left <= 0 || !!l.refused}
                                        value={l.refused ? '' : (qty[l.key] ?? '')}
                                        onChange={(e) => setQty((q) => ({ ...q, [l.key]: e.target.value }))}
                                    />
                                </div>
                                {l.refused && (
                                    <p className="mt-1 text-[12px] text-[#92400e]" data-testid="credit-note-return-line-refused">
                                        {l.refused}
                                    </p>
                                )}
                                {!l.refused &&
                                    piecesToState(l, qty[l.key] ?? '', pieceStates[l.key] ?? {}).map(({ piece, count, set }) => (
                                        <div
                                            key={String(piece.due ?? 'own')}
                                            className="mt-2 rounded-[8px] bg-[#fffbeb] p-2 text-[12px]"
                                            data-testid="credit-note-return-piece"
                                        >
                                            <p className="mb-1 text-[#92400e]">
                                                {t('قطعة بوتيك')}: {piece.name}
                                                {piece.boutique ? ` — ${piece.boutique}` : ''} · {t('حدّد حال :n قطعة', { n: count })}
                                                {set !== count && <span className="ms-1 text-[#b91c1c]">({t('حدّدت :s من :n', { s: set, n: count })})</span>}
                                            </p>
                                            <div className="grid grid-cols-3 gap-2">
                                                {(
                                                    [
                                                        ['back', 'عادت إلى المخزون'],
                                                        ['damaged', 'تلفت'],
                                                        ['lost', 'لم تعد'],
                                                    ] as const
                                                ).map(([field, label]) => (
                                                    <label key={field} className="block">
                                                        <span className="text-[11px] text-[#6b7280]">{t(label)}</span>
                                                        <Input
                                                            aria-label={`${t(label)} — ${piece.name}`}
                                                            inputMode="numeric"
                                                            value={pieceStates[l.key]?.[String(piece.due ?? '')]?.[field] ?? ''}
                                                            onChange={(e) => setPieceState(l.key, String(piece.due ?? ''), field, e.target.value)}
                                                        />
                                                    </label>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                            </div>
                        ))}
                    </div>
                    <p className="mt-2 text-[12px]" data-testid="credit-note-return-total">
                        {t('المبلغ')}: {m(preview.amount)} · {t('منه ضريبة')}: {m(preview.tax)}
                    </p>
                    {lineErrors && <p className="text-[12px] text-[#b91c1c]">{lineErrors}</p>}
                </div>
            )}
            <label className="flex-1 text-[13px]">
                {t('السبب')}
                <Input
                    value={form.data.reason}
                    onChange={(e) => form.setData('reason', e.target.value)}
                    placeholder={t('مثال: رُدّت باقتان')}
                />
                {form.errors.reason && <p className="text-[12px] text-[#b91c1c]">{form.errors.reason}</p>}
            </label>
            <Button
                disabled={form.processing}
                onClick={() => {
                    // والإرجاعُ بالبنود يُرسل بنودَه وكميّاتِها — والمبلغُ والضريبةُ يحسبهما الخادم
                    form.transform((d) =>
                        byLines
                            ? {
                                  ...d,
                                  amount: null,
                                  tax_amount: null,
                                  lines: returnable
                                      .filter((l) => !l.refused && Number(qty[l.key] ?? 0) > 0)
                                      .map((l) => ({
                                          key: l.key,
                                          quantity: Number(qty[l.key]),
                                          // وحالُ كلّ قطعة بوتيكٍ فيه — يسألها الخادم ويحسبها (`BoutiquePartialReturns::plan`)
                                          ...((l.pieces ?? []).length > 0
                                              ? {
                                                    pieces: (l.pieces ?? []).map((p) => {
                                                        const st = pieceStates[l.key]?.[String(p.due ?? '')];
                                                        return { due: p.due, back: Number(st?.back) || 0, damaged: Number(st?.damaged) || 0, lost: Number(st?.lost) || 0 };
                                                    }),
                                                }
                                              : {}),
                                      })),
                              }
                            : d,
                    );
                    form.post(`/admin/customer-invoices/${invoice.id}/credit-note`, {
                        preserveScroll: true,
                        onSuccess: onDone,
                    });
                }}
            >
                {t('حفظ الإشعار')}
            </Button>
        </Card>
    );
}

/**
 * تسميةُ طلبِ إشعارٍ صدر بلا طلب — بعد التحقّق، ولماذا (`CreditNoteOrders::link`).
 *
 * سطرٌ في سجلّ التدقيق لا يُعدَّل: لا يمسّ مبلغًا ولا قيدًا، ويُبقي إلغاءَ طلبات
 * الفاتورة الأخرى ممكنًا. والطلبُ المسمّى لا يُلغى بعدها — ما بقي منه يُرَدّ
 * بإشعار إرجاعٍ آخر.
 */
function NameCreditNoteOrder({ note, orders }: { note: CreditNoteRow; orders: LinkOrder[] }) {
    const t = useTranslate();
    const { context } = usePage<PageProps>().props;
    const m = (v: number) => money(v, context!.currency);
    const [open, setOpen] = useState(false);
    const form = useForm({ order_id: '', reason: '' });

    if (!open) {
        return (
            <button
                type="button"
                className="mt-1 text-[12px] font-medium text-[#6d28d9] hover:underline"
                data-testid={`name-credit-note-order-${note.id}`}
                onClick={() => setOpen(true)}
            >
                {t('تسمية الطلب')}
            </button>
        );
    }

    return (
        <div className="mt-2 flex flex-wrap items-end gap-2" data-testid={`name-credit-note-order-form-${note.id}`}>
            <div className="w-full text-[12px] sm:w-auto sm:min-w-[16rem]">
                {t('الطلب')}
                <Select
                    id={`credit-note-${note.id}-order`}
                    className="w-full"
                    value={form.data.order_id}
                    onChange={(e) => form.setData('order_id', e.target.value)}
                    placeholder={t('اختر')}
                    options={orders.map((o) => ({ value: String(o.id), label: `${o.number} — ${t('بقي')} ${m(o.room)}` }))}
                />
            </div>
            {/* وعلى الهاتف سطرٌ كاملٌ للسبب: بجوار القائمة ينضغط حتى لا يُقرأ ما كُتب */}
            <label className="w-full text-[12px] sm:w-auto sm:min-w-[12rem] sm:flex-1">
                {t('لماذا هذا الطلب')}
                <Input value={form.data.reason} onChange={(e) => form.setData('reason', e.target.value)} placeholder={t('مثال: رُدّت بضاعة هذا الطلب')} />
            </label>
            <Button
                size="sm"
                disabled={form.processing || form.data.order_id === '' || form.data.reason.trim() === ''}
                onClick={() =>
                    form.post(route('admin.customerInvoices.creditNotes.order', note.id), {
                        preserveScroll: true,
                        onSuccess: () => setOpen(false),
                    })
                }
            >
                {t('حفظ')}
            </Button>
            {(form.errors.order_id || form.errors.reason) && (
                <p className="w-full text-[12px] text-[#b91c1c]">{form.errors.order_id || form.errors.reason}</p>
            )}
        </div>
    );
}

/** أسبابُ الإشعار اليدويّ — كما في `CustomerCreditNote::BASIS_LABELS` */
const CREDIT_NOTE_BASES = [
    { value: 'error', label: 'تصحيح خطأ في المبلغ' },
    { value: 'return', label: 'إرجاع أو إلغاء توريد' },
    { value: 'discount', label: 'خصم بعد البيع' },
];

/**
 * ما يسعه إشعارٌ دائنٌ جديد — حدُّ الخادم نفسُه (`CustomerInvoices::creditNote`).
 *
 * «الباقي + المسدَّد» وحده يُبقي فاتورةً مدفوعةً رُدّت كلُّها قابلةً لإشعارٍ
 * كاملٍ آخر في الشاشة (`outstanding` تُحصر عند الصفر) — والخادمُ يرفضه.
 * فيُحصر بالإجماليّ ناقصًا ما رُدّ.
 */
function creditRoom(invoice: Invoice): number {
    const credited = invoice.credit_notes.reduce((sum, n) => sum + n.amount, 0);

    return Math.max(0, round3(Math.min(invoice.outstanding + invoice.paid, invoice.total - credited)));
}

/** ثلاثُ خاناتٍ — كما يُخزَّن المال في هذا النظام */
function round3(v: number): number {
    return Math.round(v * 1000) / 1000;
}

/** قطعُ باقاتٍ سُئل عنها ولم يُعرف أعادت — عادت فيُنقص مستحقُّها، أو لن تعود فتبقى لصاحبها */
function WaitingPiecesCard({ invoiceId, pieces }: { invoiceId: number; pieces: WaitingPiece[] }) {
    const t = useTranslate();
    const form = useForm<{ reason: string; pieces: Record<number, { returned?: string; lost?: string }> }>({ reason: '', pieces: {} });
    if (pieces.length === 0) return null;
    const set = (id: number, part: { returned?: string; lost?: string }) =>
        form.setData('pieces', { ...form.data.pieces, [id]: { ...form.data.pieces[id], ...part } });

    return (
        <Card className="p-4 text-[13px]" data-testid="boutique-waiting-pieces">
            <h3 className="mb-1 text-[13px] font-bold">{t('قطع بوتيك لم يُتحقق منها')}</h3>
            <p className="mb-2 text-[12px] text-[#6b7280]">{t('شملها إشعار دائن ولم يُقل أعادت. تبقى لصاحبها حتى يُقال.')}</p>
            {pieces.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center gap-2 border-t border-[var(--ui-border,#e8e8e8)] py-2">
                    <span className="min-w-40 flex-1">
                        {p.name} <span className="text-[#6b7280]">— {p.boutique}</span>
                        <span className="block text-[12px] text-[#6b7280]">{t('في «:parent» · لم يُتحقق من :n', { parent: p.parent, n: String(p.left) })}</span>
                    </span>
                    <Input className="w-28" type="number" min="0" max={p.left} step="1" dir="ltr" aria-label={t('عادت إلى الرف')} placeholder={t('عادت إلى الرف')}
                        value={form.data.pieces[p.id]?.returned ?? ''} onChange={(e) => set(p.id, { returned: e.target.value })} />
                    <Input className="w-28" type="number" min="0" max={p.left} step="1" dir="ltr" aria-label={t('لن تعود')} placeholder={t('لن تعود')}
                        value={form.data.pieces[p.id]?.lost ?? ''} onChange={(e) => set(p.id, { lost: e.target.value })} />
                </div>
            ))}
            <div className="mt-2 flex flex-wrap items-end gap-2">
                <Input className="min-w-48 flex-1" aria-label={t('السبب')} placeholder={t('السبب')} value={form.data.reason} onChange={(e) => form.setData('reason', e.target.value)} />
                <Button type="button" size="sm" disabled={form.processing}
                    onClick={() => form.post(route('admin.customerInvoices.boutiquePieces', invoiceId), { preserveScroll: true, onSuccess: () => form.reset() })}>
                    {t('سجّل حالها')}
                </Button>
            </div>
            {(form.errors as Record<string, string>).pieces && <p className="mt-1 text-[12px] text-[#b91c1c]">{(form.errors as Record<string, string>).pieces}</p>}
            {form.errors.reason && <p className="mt-1 text-[12px] text-[#b91c1c]">{form.errors.reason}</p>}
        </Card>
    );
}
