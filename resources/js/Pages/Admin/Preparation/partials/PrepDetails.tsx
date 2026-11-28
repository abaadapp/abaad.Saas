import { useEffect, useState, type ReactNode } from 'react';
import { router, usePage } from '@inertiajs/react';
import { Check, Clock, Gift, History, MapPin, Pencil, Phone, Printer, RotateCcw, StickyNote, Store, Truck, User, Wallet } from 'lucide-react';
import PrintReceiptButton from '@/Components/PrintReceiptButton';
import { Badge } from '@/Components/ui/badge';
import { PayCollect, PayStateBadges } from '@/Components/OrderPaymentState';
import { CollectOnDeliveryButton, type CollectOptions } from '@/Components/CollectOnDelivery';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/Components/ui/dialog';
import { money, number as fmt } from '@/lib/format';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { PreparationOptions } from '@/Components/CustomerInvoicePreparationFields';
import type { PageProps } from '@/types';
import InvoiceDeliveryEdit from './InvoiceDeliveryEdit';
import { checklistKeys, TASK_LABELS, type PrepOrder } from './types';

/**
 * تفاصيلُ التجهيز — كلُّ ما كان على البطاقة، ومعه ما لم يكن.
 *
 * ═══ ولا حقلَ سقط ═══
 *
 * الأصنافُ وصورُها ومقاساتُها وكمّياتُها، الإضافات، المكوّنات، حقولُ الطلب
 * المخصَّص كما حُفظت يوم البيع، ملاحظاتُ البنود، ملاحظاتُ التوصيل والداخليّة،
 * المناسبة، بطاقةُ الإهداء، اسمُ المُهدي وإخفاؤه عن المستلِم، المستلِمُ
 * وهاتفُه وعنوانُه والفرعُ والموعد. كلُّها كانت على البطاقة وصارت هنا.
 *
 * والفرعُ زيادة: كان يُرسَل من الخادم ولا يُرسَم في موضع — متجرٌ بثلاثة فروع
 * تُعرض لوحتُه كلُّها معًا، ومن يجهّز لا يعرف إلى أيّ فرعٍ يُسلّم.
 *
 * ═══ والنافذة تُدار باللوحة ═══
 *
 * `Dialog` المبنيّ على Radix: حبسُ البؤرة، والخروجُ بـEscape، وإعادةُ البؤرة
 * إلى الزرّ الذي فتحها — بلا سطرٍ يُكتب هنا. ومربّعاتُ التحقّق `input` حقيقيّة
 * لا `div` يُضغط: المسافةُ تقلبها والقارئُ الصوتيّ يقول حالَها.
 */
interface Timeline {
    text: string;
    by: string | null;
    at: string;
}

interface Props {
    order: PrepOrder | null;
    /** فُتحت لطلبٍ لم يعد على اللوحة — نقله زميلٌ أو أُغلق */
    gone: boolean;
    busy?: boolean;
    onClose: () => void;
    onMove: (status: string) => void;
    onToggle: (key: string, checked: boolean) => void;
    deliveryNoteUrl: (number: string) => string;
    timelineUrl: (number: string) => string;
    /** فروعُ من يعدّل بيانات التسليم ومناسباتُ البطاقة — وnull لمن لا يملكه */
    detailsOptions?: PreparationOptions | null;
}

export default function PrepDetails({
    order: o,
    gone,
    busy,
    onClose,
    onMove,
    onToggle,
    deliveryNoteUrl,
    timelineUrl,
    detailsOptions = null,
}: Props) {
    const t = useTranslate();
    const currency = usePage<PageProps>().props.context?.currency;
    // ووسائلُ «قبض عند التسليم» مرّةً للوحة — تُرسل حين تحمل بطاقةٌ زرَّه
    const collectOptions = (usePage<PageProps>().props as { collectOptions?: CollectOptions | null }).collectOptions ?? null;
    const m = (v: number) => (currency ? money(v, currency) : String(v));
    const [events, setEvents] = useState<Timeline[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [editing, setEditing] = useState(false);
    // والسجلُّ بمفتاح المهمّة لفاتورة العميل، وبرقم الطلب للطلب — كما كان
    const number = o ? (o.kind === 'invoice' ? (o.key ?? null) : o.number) : null;

    /*
     * الملاحظاتُ الثلاث على الطلب — كلٌّ باسمه، وما فرغ منها لا يُرسم.
     *
     * والعنوانُ مفتاحٌ يُترجَم عند الرسم، والنصُّ لا: ما كتبه صاحبُه
     * بالعربيّة أو بالإنجليزيّة يُقرأ كما كتبه.
     */
    const notesList = [
        { key: 'order', label: 'ملاحظات الطلب', text: o?.order_notes },
        { key: 'delivery', label: 'تعليمات التوصيل', text: o?.delivery_notes },
        { key: 'internal', label: 'ملاحظات داخلية', text: o?.internal_notes },
    ].filter((n): n is { key: string; label: string; text: string } => !!n.text && n.text.trim() !== '');

    /*
     * الخطُّ الزمنيّ يُجلب عند الفتح لا مع اللوحة.
     *
     * مئتا بطاقةٍ تُعرض، وواحدةٌ تُفتح. فجلبُه للكلّ يعني مئتي استعلامٍ في كلّ
     * استطلاع لأجل سطورٍ لا تُقرأ.
     */
    useEffect(() => {
        if (!number) return;
        let alive = true;
        setEvents(null);
        setFailed(false);

        fetch(timelineUrl(number), { headers: { Accept: 'application/json' } })
            .then((r) => (r.ok ? r.json() : Promise.reject(new Error('http'))))
            .then((d: { events?: Timeline[] }) => {
                if (alive) setEvents(Array.isArray(d.events) ? d.events : []);
            })
            .catch(() => {
                if (alive) setFailed(true);
            });

        return () => {
            alive = false;
        };
    }, [number, timelineUrl]);

    if (!o) return null;

    /*
     * «تعديل تفاصيل التسليم» — لمهمّة فاتورةٍ على اللوحة، ولمن يملك الفعلَ باسمه:
     * الخادمُ يرسل `details` له وحده. ومهمّةٌ نُقلت أو أُغلقت لا تُعدَّل من هنا.
     */
    const editable = o.kind === 'invoice' && !!o.prep_id && !!o.details && !!detailsOptions && !gone;

    const keys = checklistKeys(o);
    const done = keys.filter((k) => o.checks?.[k]).length;

    const box = (key: string, label: ReactNode, hint?: ReactNode) => {
        const mark = o.checks?.[key];

        return (
            <label
                key={key}
                className="flex cursor-pointer items-start gap-2.5 rounded-[10px] p-2 transition-colors hover:bg-[#fafafa]"
            >
                <input
                    type="checkbox"
                    checked={!! mark}
                    disabled={gone}
                    data-testid={`prep-check-${key}`}
                    onChange={(e) => onToggle(key, e.target.checked)}
                    className="mt-0.5 size-4 shrink-0 accent-[#047857]"
                />
                <span className="min-w-0 flex-1 text-sm">
                    <span className={cn(mark && 'text-[#6b7280] line-through')}>{label}</span>
                    {hint && <span className="block text-[12px] text-[#9ca3af]">{hint}</span>}
                    {/* من وضعها ومتى — يُسأل عنهما حين يُختلف، فيُقالان في موضعهما */}
                    {mark && (
                        <span className="block text-[11px] text-[#9ca3af]">
                            {mark.by ?? t('غير معروف')} · <span dir="ltr">{mark.at}</span>
                        </span>
                    )}
                </span>
            </label>
        );
    };

    return (
        <Dialog open onOpenChange={(open) => ! open && onClose()}>
            <DialogContent className="max-w-2xl p-0" data-testid="prep-details">
                <DialogHeader className="border-b border-[var(--ui-border,#e8e8e8)] p-5">
                    <DialogTitle className="flex flex-wrap items-center gap-2">
                        <span>{o.customer ?? t('بلا اسم')}</span>
                        <Badge status={o.status}>{t(o.status)}</Badge>
                        <span className="text-[12px] font-normal text-[#9ca3af]">{o.number}</span>
                    </DialogTitle>
                </DialogHeader>

                <div className="flex flex-col gap-5 p-5">
                    {gone && (
                        <p className="rounded-[10px] bg-[#fffbeb] p-3 text-[12px] text-[#92400e]">
                            {t('هذا الطلب لم يعد على اللوحة — نُقل أو أُغلق من شاشةٍ أخرى.')}
                        </p>
                    )}

                    {/* ═══ الموعد والوجهة ═══ */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-[#6b7280]">
                        <span className="flex items-center gap-1.5">
                            <Clock className="size-3.5" />
                            <span dir="ltr">{o.scheduled_for ?? '—'}</span>
                        </span>
                        {o.fulfillment && (
                            <span className="flex items-center gap-1.5">
                                {o.fulfillment === 'delivery' ? <Truck className="size-3.5" /> : <Store className="size-3.5" />}
                                {t(o.fulfillment === 'delivery' ? 'توصيل' : 'استلام من المحل')}
                            </span>
                        )}
                        {o.branch && (
                            <span className="flex items-center gap-1.5">
                                <Store className="size-3.5" />
                                {o.branch}
                            </span>
                        )}
                        {/* هاتفُ صاحب الطلب — غيرُ هاتف المستلِم بعده */}
                        {o.customer_phone && (
                            <a
                                href={`tel:${o.customer_phone}`}
                                data-testid="prep-details-customer-phone"
                                className="flex items-center gap-1.5"
                                dir="ltr"
                            >
                                <Phone className="size-3.5" />
                                {o.customer_phone}
                            </a>
                        )}
                        {o.recipient && (
                            <span className="flex items-center gap-1.5">
                                <User className="size-3.5" />
                                {o.recipient}
                            </span>
                        )}
                        {o.recipient_phone && (
                            <span className="flex items-center gap-1.5" dir="ltr">
                                <Phone className="size-3.5" />
                                {o.recipient_phone}
                            </span>
                        )}
                        {o.occasion && <span>{t(o.occasion)}</span>}
                    </div>

                    {o.is_gift && (
                        <p className="text-[12px] font-semibold text-[#9d174d]" data-testid="prep-gift-badge">🎁 {t('طلب هدية')}</p>
                    )}

                    {o.address && (
                        <p className="flex items-start gap-1.5 text-[12px] text-[#6b7280]">
                            <MapPin className="mt-0.5 size-3.5 shrink-0" />
                            {o.address}
                        </p>
                    )}
                    {!o.address && o.location_label && (
                        <p className="flex items-start gap-1.5 text-[12px] text-[#b45309]">
                            <MapPin className="mt-0.5 size-3.5 shrink-0" />
                            {o.location_label}
                        </p>
                    )}

                    {/*
                        ═══ قائمةُ التحقّق — وهي البنودُ نفسُها لا قائمةٌ ثانية ═══

                        ومهمّةُ الفاتورة: بنودُها من الفاتورة بكميّاتها — بلا
                        مربّعات: لا علاماتٍ مخزَّنةً لها (`PrepChecklist` للطلبات).
                    */}
                    {o.kind === 'invoice' ? (
                        <section data-testid="prep-invoice-items">
                            <h4 className="mb-2 text-sm font-bold text-[#111]">{t('الأصناف')}</h4>
                            <ul className="flex flex-col divide-y divide-[var(--ui-border,#e8e8e8)] text-sm">
                                {o.items.map((i) => (
                                    <li key={i.id} className="flex items-start justify-between gap-3 py-1.5">
                                        <span dir="auto">{i.name}</span>
                                        <span className="shrink-0 font-bold tabular-nums" dir="ltr">×{fmt(i.qty)}</span>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ) : (
                        <section>
                            <h4 className="mb-2 flex items-center justify-between text-sm font-bold text-[#111]">
                                <span>{t('قائمة التجهيز')}</span>
                                <span className="text-[12px] font-normal tabular-nums text-[#6b7280]">
                                    {done}/{keys.length}
                                </span>
                            </h4>
                            <div className="flex flex-col divide-y divide-[var(--ui-border,#e8e8e8)]">
                                {o.items.map((i) => (
                                    <div key={i.id} className="py-1">
                                        <div className="flex items-start gap-2.5">
                                            {i.image ? (
                                                <img src={i.image} alt="" className="mt-2 size-9 shrink-0 rounded-[8px] object-cover" />
                                            ) : (
                                                <span className="mt-2 size-9 shrink-0 rounded-[8px] bg-gray-100" />
                                            )}
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-start gap-2">
                                                    <div className="min-w-0 flex-1">
                                                        {/* وملاحظةُ البند باسمها تحته — لا يُخمَّن أهي للمنتج أم رسالةُ كرت */}
                                                        {box(
                                                            `item:${i.id}`,
                                                            /* الاسمُ معزولٌ باتّجاهه والكميّةُ من اليسار — انظر `PrepCard` */
                                                            <>
                                                                <bdi>{i.name}</bdi> <span dir="ltr">×{i.qty}</span>
                                                            </>,
                                                            i.note ? (
                                                                <>
                                                                    <span data-testid="prep-item-note-kind">{t(i.card_line ? 'رسالة الكرت' : 'ملاحظة المنتج')}:</span>{' '}
                                                                    <span dir="auto">{i.note}</span>
                                                                </>
                                                            ) : undefined,
                                                        )}
                                                    </div>
                                                    {/* إجماليُّ السطر كما بيع — لا تكلفتُه */}
                                                    {i.total !== undefined && (
                                                        <span className="mt-2 shrink-0 text-[12px] tabular-nums text-[#6b7280]">
                                                            {m(i.total)}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="ms-6">
                                                    {(i.addons ?? []).map((a) => (
                                                        <div key={a.id} className="text-[#7c3aed]">
                                                            {box(
                                                                `addon:${a.id}`,
                                                                <>
                                                                    + <bdi>{a.name}</bdi>
                                                                    {a.qty > 1 && (
                                                                        <>
                                                                            {' '}
                                                                            <span dir="ltr">×{a.qty}</span>
                                                                        </>
                                                                    )}
                                                                </>,
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                                {/*
                                                  * والمكوّناتُ تُعرض ولا تُؤشَّر.
                                                  *
                                                  * هي موادُّ البند الواحد — ستُّ لفّاتِ ورقٍ وثلاثُ ورداتٍ
                                                  * لباقةٍ واحدة. ومربّعٌ لكلٍّ منها يجعل قائمةَ التحقّق
                                                  * أربعين سطرًا لطلبٍ فيه بندان، فلا تُقرأ أصلًا.
                                                  */}
                                                {(i.components ?? []).length > 0 && (
                                                    <ul className="ms-8 mt-1 text-[12px] text-[#047857]">
                                                        {(i.components ?? []).map((c, k) => (
                                                            <li key={k}>
                                                                <bdi>{c.name}</bdi> <span dir="ltr">×{fmt(c.qty, Number.isInteger(c.qty) ? 0 : 3)}</span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                )}
                                                {(i.custom?.fields ?? []).map((f, k) => (
                                                    <p
                                                        key={k}
                                                        className={cn(
                                                            'ms-8 text-[12px]',
                                                            f.internal ? 'font-medium text-[#b45309]' : 'text-[#6b7280]',
                                                        )}
                                                    >
                                                        <bdi>{f.label}</bdi>: <bdi>{f.values.join(' + ')}</bdi>
                                                    </p>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {Object.keys(TASK_LABELS).map((k) => (
                                    <div key={k} className="py-1">{box(k, t(TASK_LABELS[k]))}</div>
                                ))}
                            </div>
                        </section>
                    )}

                    {(o.card_message || o.card_file) && (
                        <div className="rounded-[10px] bg-[#fdf2f8] p-3 text-[12px] text-[#831843]">
                            <p className="mb-1 flex items-center gap-1.5 font-medium">
                                <Gift className="size-3.5" />
                                {t('بطاقة الإهداء')}
                            </p>
                            {/*
                                والنصُّ يُعرض مرتَّبًا كما رتّبه من دفع ثمنه.

                                `whitespace-pre-wrap` لأنّ أسطرَه جزءٌ ممّا كتب:
                                بيتُ شعرٍ في سطرين يُقرأ سطرًا واحدًا بلا هذا.
                            */}
                            {o.card_message && (
                                <p
                                    className="whitespace-pre-wrap leading-relaxed"
                                    style={{ textAlign: (o.card_align as 'right' | 'center' | 'left') || 'right' }}
                                >
                                    {o.card_message}
                                </p>
                            )}
                            {o.sender && (
                                <p className="mt-1 text-[#9d174d]">
                                    {t('من')}: {o.sender}
                                    {o.hide_sender && ` · ${t('مخفيّ عن المستلِم')}`}
                                </p>
                            )}
                        </div>
                    )}

                    {/* ═══ ما يُحصَّل عند التسليم ═══ */}
                    {o.total !== undefined && (
                        <div
                            data-testid="prep-details-money"
                            className="flex flex-wrap items-center gap-3 rounded-[10px] bg-gray-50 p-3 text-[13px]"
                        >
                            <span className="flex items-center gap-1.5 font-bold tabular-nums text-[#111]">
                                <Wallet className="size-4" />
                                {t('الإجمالي')}: {m(o.total)}
                            </span>
                            {/* والحالُ من تحصيلاته، وما يُحصَّل هو الباقي — لا يُطلب مالُ طلبٍ دُفع */}
                            {o.pay_state ? (
                                <>
                                    <PayStateBadges pay={o.pay_state} />
                                    <PayCollect pay={o.pay_state} m={m} />
                                </>
                            ) : (
                                o.payment_status && <Badge status={o.payment_status}>{t(o.payment_status)}</Badge>
                            )}
                            {o.payment_method && <span className="text-[12px] text-[#6b7280]">{t(o.payment_method)}</span>}
                        </div>
                    )}
                    {/* و«قبض عند التسليم» — يكتب ما قبضه المندوبُ تحصيلًا؛ والتسليمُ وحده لا يكتب قبضًا */}
                    {o.collect_on_delivery && collectOptions && (
                        <CollectOnDeliveryButton number={o.number} offer={o.collect_on_delivery} options={collectOptions} m={m} />
                    )}

                    {/*
                        وكلُّ ملاحظةٍ باسمها — لا نصوصٌ متراصّةٌ لا يُعرف أيُّها للسائق
                        وأيُّها لمن يجهّز. والعنوانُ يُترجَم، والنصُّ نصُّ كاتبه كما هو.
                    */}
                    {notesList.length > 0 && (
                        <div className="rounded-[10px] bg-gray-50 p-3 text-[12px] text-[#6b7280]" data-testid="prep-notes">
                            <p className="mb-1 flex items-center gap-1.5 font-medium text-[#4b4b4b]">
                                <StickyNote className="size-3.5" />
                                {t('ملاحظات')}
                            </p>
                            {notesList.map((n, i) => (
                                <div key={n.label} className={cn(i > 0 && 'mt-2')} data-testid={`prep-note-${n.key}`}>
                                    <p className="font-medium text-[#4b4b4b]">{t(n.label)}:</p>
                                    <p className="whitespace-pre-line" dir="auto">
                                        {n.text}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* ═══ خطُّ الحال — من سجلّ النشاط، وما لم يُسجَّل لا يُخترع ═══ */}
                    <section>
                        <h4 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-[#111]">
                            <History className="size-4" />
                            {t('سجل الحركة')}
                        </h4>
                        {failed ? (
                            <p className="text-[12px] text-[#b91c1c]">{t('تعذّر جلب سجل الحركة.')}</p>
                        ) : events === null ? (
                            <p className="text-[12px] text-[#9ca3af]">{t('جارٍ التحميل…')}</p>
                        ) : events.length === 0 ? (
                            <p className="text-[12px] text-[#9ca3af]">
                                {t('لا حركات مسجّلة لهذا الطلب.')}
                            </p>
                        ) : (
                            <ol data-testid="prep-timeline" className="flex flex-col gap-2 text-[12px]">
                                {events.map((e, k) => (
                                    <li key={k} className="flex flex-wrap items-baseline gap-x-2 text-[#6b7280]">
                                        <span dir="ltr" className="tabular-nums text-[#9ca3af]">{e.at}</span>
                                        <span className="text-[#111]">{e.text}</span>
                                        {e.by && <span className="text-[#9ca3af]">— {e.by}</span>}
                                    </li>
                                ))}
                            </ol>
                        )}
                    </section>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-[var(--ui-border,#e8e8e8)] p-5">
                    {/*
                        «طباعة تفاصيل التجهيز» — لكلّ بطاقةٍ على اللوحة، طلبًا كانت أو
                        مهمّةَ فاتورة. ورقةٌ داخليّةٌ بلا مال (`PrepSheet`) على شريط
                        طابعة الصندوق، بالجسر القائم في التطبيق والمتصفّح، وبضغطةٍ
                        وحدها: لا تُطبع عند فتح النافذة، ولا تنقل حالًا ولا علامة.
                    */}
                    <PrintReceiptButton
                        number={o.kind === 'invoice' && o.prep_id ? String(o.prep_id) : o.number}
                        routeName={o.kind === 'invoice' ? 'admin.preparation.invoiceSheet' : 'admin.preparation.sheet'}
                        label={t('طباعة تفاصيل التجهيز')}
                        variant="outline"
                        size="sm"
                    />
                    {/*
                        سندُ تسليمٍ واحد لا اثنان: على شريط طابعة الصندوق لطلب
                        موقعٍ في متجرٍ فُتح له — يضعه المجهِّزُ في الصندوق بلا
                        طابعة مكتب — وورقةُ A4 لكلّ ما سواه كما كانت. والخادمُ
                        يقول أيَّهما (`delivery_paper`)، وبابُ الشريط يسأل السؤالَ
                        نفسَه. ولا طباعةَ بلا ضغطة.
                    */}
                    {/*
                        ومهمّةُ فاتورة العميل: سندُ التسليم شريطًا — بيدٍ وحدها، وحمولتُه
                        آمنةٌ للمستلِم في الخادم — والنسخةُ الداخليّة بأثمانها تُعاد
                        طباعتُها من هنا. وورقةُ الصندوق إن لم تخرج تُعاد إلى طابوره.

                        و«خرجت الورقة» تقولها اللوحةُ عن ورقةٍ طُبعت بيدٍ من هنا، أو
                        فُتح حوارُها على الصندوق ولم يُؤكَّد — فلا يطبعها الصندوقُ بعدُ.
                        والزرّان بما يقبله الخادم (`print.confirmable` و`requeueable`).
                    */}
                    {o.kind === 'invoice' && o.prep_id ? (
                        <>
                            {editable && (
                                <Button variant="outline" size="sm" data-testid="prep-edit-details" onClick={() => setEditing(true)}>
                                    <Pencil className="size-3.5" />
                                    {t('تعديل تفاصيل التسليم')}
                                </Button>
                            )}
                            <PrintReceiptButton
                                number={String(o.prep_id)}
                                routeName="admin.preparation.invoiceDeliveryNote"
                                label={t('طباعة سند التسليم')}
                                variant="outline"
                                size="sm"
                            />
                            <PrintReceiptButton
                                number={String(o.prep_id)}
                                routeName="admin.preparation.invoiceInternalPdf"
                                label={t('طباعة الفاتورة الداخلية')}
                                variant="outline"
                                size="sm"
                            />
                            {o.print?.confirmable && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    data-testid="prep-print-confirm"
                                    onClick={() => router.post(route('admin.preparation.invoicePrintConfirm', o.prep_id), {}, { preserveScroll: true })}
                                >
                                    <Check className="size-3.5" />
                                    {o.print.status === 'pending' ? t('طبعتها يدويًا — لا تطبعها على الصندوق') : t('خرجت الورقة')}
                                </Button>
                            )}
                            {o.print?.requeueable && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    data-testid="prep-requeue"
                                    onClick={() => router.post(route('admin.preparation.invoiceRequeue', o.prep_id), {}, { preserveScroll: true })}
                                >
                                    <RotateCcw className="size-3.5" />
                                    {t('إعادة الإرسال إلى الصندوق')}
                                </Button>
                            )}
                            {o.print?.label && (
                                <p data-testid="prep-print-status" className="w-full text-[12px] text-[#6b7280]">
                                    {t('فاتورة عميل — نسخة داخلية')}: {o.print.label}
                                    {o.print.error ? ` — ${o.print.error}` : ''}
                                </p>
                            )}
                        </>
                    ) : o.delivery_paper === 'thermal' ? (
                        <PrintReceiptButton
                            number={o.number}
                            routeName="admin.preparation.deliveryNoteThermal"
                            label={t('طباعة سند التسليم')}
                            variant="outline"
                            size="sm"
                        />
                    ) : (
                        <Button variant="outline" size="sm" asChild>
                            <a href={deliveryNoteUrl(o.number)} target="_blank" rel="noreferrer">
                                <Printer className="size-3.5" />
                                {t('سند تسليم')}
                            </a>
                        </Button>
                    )}
                    {o.next.map((s) => (
                        <Button key={s} variant="outline" size="sm" disabled={busy || gone} onClick={() => onMove(s)}>
                            {t(s)}
                        </Button>
                    ))}
                </div>
            </DialogContent>
            {editing && editable && o.prep_id && o.details && detailsOptions && (
                <InvoiceDeliveryEdit prepId={o.prep_id} details={o.details} options={detailsOptions} onClose={() => setEditing(false)} />
            )}
        </Dialog>
    );
}
