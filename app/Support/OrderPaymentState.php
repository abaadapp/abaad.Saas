<?php

namespace App\Support;

use App\Models\CustomerInvoice;
use App\Models\Order;
use App\Models\Transaction;
use App\Support\Lists\SalesRegister;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * اسمُ حالِ سداد الطلب كما يُكتب على الشارة — من تحصيلاته، لا من حقلٍ يُكتب يومَ البيع.
 *
 * ═══ العطب الذي وُضع له ═══
 *
 * `orders.payment_status` يُكتب مرّةً واحدة ساعةَ البيع: «غير مدفوع» لكلّ ما لم يُقبض
 * عند البيع. ومالُ طلب الدفع عند الاستلام والبيع الآجل يُقبض بعدها على فاتورة العميل،
 * فكانت صفحةُ الطلب والصندوق ولوحةُ التجهيز والإيصال تقول «غير مدفوع» بعد أن قُبض كلُّه،
 * وتقول «مدفوع» عن طلبٍ أُلغي.
 *
 * ═══ ولماذا لا يُقلب الحقل ═══
 *
 * الحقلُ نفسُه معناه للدفتر «بيعةٌ آجلة» (`Books::recordSale`): قلبُه إلى «مدفوع» ثمّ أيُّ
 * إعادة ترحيلٍ للبيعة (`OrderCorrection::syncBooks`) يُدين الصندوقَ مرّةً ثانية. فيبقى
 * كما هو، ويُشتقّ ما يُكتب على الشارة.
 *
 * ═══ القاعدة: واحدةٌ، وهي قاعدة سجلّ كل المبيعات ═══
 *
 *   - الطلبُ الملغى: «ملغى».
 *   - وإن غطّته فاتورةٌ صادرة: من باقيها — مدفوعٌ إن لم يبقَ شيء، وجزئيٌّ إن قُبض منها
 *     شيء، وإلّا غيرُ مدفوع.
 *   - وإلّا فمن الطلب نفسه: غيرُ مدفوعٍ إن بيع آجلًا ولم يُفوتَر، وجزئيٌّ إن بقي عليه
 *     متبقٍّ بعد تصحيح، وإلّا مدفوع.
 *
 * وفوقها كلمتان لا غير، في الشارة نفسِها لا في مكانٍ جديد:
 *   - «شيك تحت التحصيل»: سُدّ بورقةٍ لم تُصرف. الدفترُ يعدّها مسدِّدة (`CustomerInvoice::paidSql`)
 *     وتلك قاعدةٌ لا تُمسّ، لكنّ المال لم يصل فلا تُكتب «مدفوع».
 *   - «مسترد جزئيًا» / «مسترد بالكامل»: فرقٌ رُدّ للعميل نقدًا بعد تصحيح (`Transaction::ORDER_REFUND`).
 *     وإشعارُ الإرجاع على الفاتورة ليس ردَّ مال: لا يُسمّى استردادًا.
 *
 * وحالُ الطلب (ملغى) غيرُ حال الدفع وغيرُ حال الاسترداد: إلغاءُ الطلب لا يعني أنّ ما قُبض رُدّ.
 *
 * للقراءة وحدها: لا تكتب صفًّا، ولا تغيّر قيدًا ولا حقلًا، ولا تُرسل مبلغًا للشاشة.
 */
final class OrderPaymentState
{
    public const PAID = SalesRegister::PAID;

    public const PARTIAL = SalesRegister::PARTIAL;

    public const UNPAID = SalesRegister::UNPAID;

    public const VOID = SalesRegister::VOID;

    public const REFUNDED = 'مسترد بالكامل';

    public const PARTLY_REFUNDED = 'مسترد جزئيًا';

    public const CHEQUE_PENDING = 'شيك تحت التحصيل';

    /** الفاتورةُ التي تغطّي الطلب — أقدمُ فاتورةٍ غيرِ ملغاة تضمّه */
    public static function joinCover(Builder $q, string $o = 'o'): Builder
    {
        return $q->leftJoin('customer_invoices', fn ($j) => $j->on('customer_invoices.id', '=', DB::raw(
            '(SELECT MIN(l.customer_invoice_id) FROM customer_invoice_orders l'
            .' JOIN customer_invoices x ON x.id = l.customer_invoice_id'
            ." WHERE l.order_id = {$o}.id AND x.status <> '".CustomerInvoice::CANCELLED."')"
        )));
    }

    /** الحالُ — بعد `joinCover` */
    public static function stateSql(string $o = 'o'): string
    {
        [$live, $unpaid, $cancelled] = self::parts($o);
        $out = CustomerInvoice::outstandingSql();
        $paidInv = CustomerInvoice::paidSql();

        return "CASE WHEN {$o}.status = {$cancelled} THEN '".self::VOID."'"
            ." WHEN {$live} THEN (CASE WHEN {$out} <= 0.0005 THEN '".self::PAID."'"
            ." WHEN {$paidInv} > 0 THEN '".self::PARTIAL."' ELSE '".self::UNPAID."' END)"
            ." WHEN {$unpaid} THEN '".self::UNPAID."'"
            ." WHEN COALESCE({$o}.balance_due, 0) > 0.0005 THEN '".self::PARTIAL."'"
            ." ELSE '".self::PAID."' END";
    }

    /** @return array{0: string, 1: string, 2: string} */
    private static function parts(string $o): array
    {
        return [
            "customer_invoices.status = '".CustomerInvoice::ISSUED."'",
            "{$o}.payment_status = 'غير مدفوع'",
            "'".OrderStatus::CANCELLED."'",
        ];
    }

    /** ما يُكتب على الشارة والإيصال نصًّا — الكلمةُ وعلامتاها بفاصلة، مترجمةً */
    public static function text(array $pay): string
    {
        return implode(' · ', array_map(fn ($s) => __($s), array_filter([$pay['label'], $pay['marker'], $pay['cheque_marker']])));
    }

    /** حالُ طلبٍ واحد */
    public static function of(Order $order): array
    {
        return self::forOrders((int) $order->business_id, [(int) $order->id])[(int) $order->id] ?? self::blank();
    }

    /**
     * حالُ طلباتٍ كثيرة بأسئلةٍ معدودة — للوحة التجهيز والسجلّ وما يعرض قائمة.
     *
     * يرجع للطلب: `state` (قاعدةُ السجلّ)، و`label` (ما يُكتب على الشارة)، و`marker` (كلمةُ
     * استرداد نقديّ جزئيّ)، و`cheque_marker` (ورقةٌ لم تُصرف في فاتورةٍ سُدّ بعضُها).
     * لا مبلغَ فيها.
     *
     * @param  array<int, int>  $orderIds
     * @return array<int, array{state: string, label: string, marker: ?string, cheque_marker: ?string}>
     */
    public static function forOrders(int $businessId, array $orderIds): array
    {
        $orderIds = array_values(array_unique(array_map('intval', $orderIds)));
        if ($orderIds === []) {
            return [];
        }

        $rows = self::joinCover(DB::table('orders as o'))
            ->where('o.business_id', $businessId)
            ->whereIn('o.id', $orderIds)
            ->selectRaw(implode(', ', ['o.id', 'o.total', 'customer_invoices.id as cover_id', self::stateSql().' as pay_state']))
            ->get();

        // فرقٌ رُدّ للعميل بعد تصحيح طلبٍ مدفوع — صفوفُ الحركة الحيّة وحدها
        $refunds = Transaction::where('business_id', $businessId)->whereIn('order_id', $orderIds)
            ->where('kind', Transaction::ORDER_REFUND)
            ->groupBy('order_id')->selectRaw('order_id, COALESCE(SUM(amount), 0) as s')->pluck('s', 'order_id');

        $cheques = self::chequesPending($rows->pluck('cover_id')->filter()->map(fn ($id) => (int) $id)->unique()->values()->all());

        $out = [];
        foreach ($rows as $r) {
            $state = (string) $r->pay_state;
            $label = $state;
            $marker = $chequeMarker = null;

            if ($state !== self::VOID) {
                if ((float) ($refunds[$r->id] ?? 0) > 0.0005) {
                    // الطلبُ نقص بالتصحيح: إجماليُّه اليومَ ما بقي، والمردودُ فوقه
                    if ((float) $r->total <= 0.0005) {
                        $label = self::REFUNDED;
                    } else {
                        $marker = self::PARTLY_REFUNDED;
                    }
                }
                if ($r->cover_id && ($cheques[(int) $r->cover_id] ?? 0.0) > 0.0005) {
                    if ($label === self::PAID) {
                        $label = self::CHEQUE_PENDING;
                    } elseif ($state === self::PARTIAL) {
                        $chequeMarker = self::CHEQUE_PENDING;
                    }
                }
            }

            $out[(int) $r->id] = ['state' => $state, 'label' => $label, 'marker' => $marker, 'cheque_marker' => $chequeMarker];
        }

        return $out;
    }

    /**
     * حالُ فواتيرَ مستقلّة كما يعرضها السجلّ — الشارةُ وعلامةُ الورقة.
     *
     * @param  array<int, string>  $states  الحالُ لكلّ فاتورة كما حسبها السجلّ
     * @return array<int, array{state: string, label: string, marker: ?string, cheque_marker: ?string}>
     */
    public static function forInvoices(array $states): array
    {
        $cheques = self::chequesPending(array_map('intval', array_keys($states)));
        $out = [];
        foreach ($states as $id => $state) {
            $label = $state;
            $mark = null;
            if ($state !== self::VOID && ($cheques[(int) $id] ?? 0.0) > 0.0005) {
                if ($state === self::PAID) {
                    $label = self::CHEQUE_PENDING;
                } elseif ($state === self::PARTIAL) {
                    $mark = self::CHEQUE_PENDING;
                }
            }
            $out[(int) $id] = ['state' => $state, 'label' => $label, 'marker' => null, 'cheque_marker' => $mark];
        }

        return $out;
    }

    /**
     * ما قُبض على كلّ فاتورةٍ بشيكٍ لم يُصرف بعد — مسدَّدٌ في الدفتر، ويُقال باسمه. سؤالٌ واحدٌ لكلّ الفواتير.
     *
     * @param  array<int, int>  $invoiceIds
     * @return array<int, float>
     */
    private static function chequesPending(array $invoiceIds): array
    {
        if ($invoiceIds === []) {
            return [];
        }

        return DB::table('customer_payment_allocations as a')
            ->join('customer_payments as p', 'p.id', '=', 'a.customer_payment_id')
            ->whereIn('a.customer_invoice_id', $invoiceIds)
            ->whereNull('p.cancelled_at')
            ->where('p.cheque_status', Cheques::PENDING)
            ->groupBy('a.customer_invoice_id')
            ->selectRaw('a.customer_invoice_id as id, COALESCE(SUM(a.amount), 0) as s')
            ->pluck('s', 'id')->map(fn ($v) => (float) $v)->all();
    }

    private static function blank(): array
    {
        return ['state' => self::PAID, 'label' => self::PAID, 'marker' => null, 'cheque_marker' => null];
    }
}
