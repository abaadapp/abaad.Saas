import { Badge } from '@/Components/ui/badge';
import { useTranslate } from '@/lib/i18n';

/**
 * اسمُ حالِ سداد الطلب كما يُكتب على الشارة — يبنيه الخادم من تحصيلاته (`OrderPaymentState`).
 *
 * `payment_status` في الطلب يُكتب يومَ البيع ولا يتغيّر: طلبُ الدفع عند الاستلام يبقى فيه
 * «غير مدفوع» بعد أن قُبضت فاتورتُه كلُّها. فالكلمةُ من هنا، والحقلُ لما يسأله التصحيح وحده.
 *
 * نصٌّ داخل الشارة الموجودة فحسب: لا مبلغَ ولا سطرَ ولا شارةً أخرى — والشارةُ نفسُها
 * بلونها وحجمها ومكانها كما كانت.
 */
export interface PayState {
    /** مدفوع · مدفوع جزئيًا · غير مدفوع · ملغى — قاعدةُ سجلّ كل المبيعات */
    state: string;
    /** ما يُكتب على الشارة — «شيك تحت التحصيل» لما سُدّ بورقةٍ لم تُصرف، و«مسترد بالكامل» لما رُدّ كلُّه */
    label: string;
    /** «مسترد جزئيًا» — يُكتب بعد الكلمة في الشارة نفسها */
    marker: string | null;
    /** «شيك تحت التحصيل» بعد «مدفوع جزئيًا» في الشارة نفسها */
    cheque_marker?: string | null;
}

/** الكلمةُ التي تُكتب على الشارة — واحدةٌ أو كلمتان بفاصلة */
export function payStateText(pay: PayState, t: (s: string) => string): string {
    return [pay.label, pay.marker, pay.cheque_marker]
        .filter((s): s is string => !!s)
        .map((s) => t(s))
        .join(' · ');
}

/** الشارةُ كما كانت — بالكلمة الصحيحة. وإن غاب الحالُ فالحقلُ القديم */
export function PayStateBadge({ pay, fallback, variant }: { pay?: PayState | null; fallback?: string | null; variant?: 'success' }) {
    const t = useTranslate();
    if (!pay) return fallback ? <Badge variant={variant} status={fallback}>{t(fallback)}</Badge> : null;

    return (
        <Badge variant={variant} status={pay.state}>
            {payStateText(pay, t)}
        </Badge>
    );
}
