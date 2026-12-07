<?php

namespace App\Support\Lists;

use App\Models\CustomerInvoice;
use App\Support\Cheques;
use App\Support\Customers;
use App\Support\ReportingPeriod;
use App\Support\Search;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * قائمةُ فواتير العملاء — الاستعلامُ الواحد الذي يقرؤه الجدولُ وبطاقاتُه معًا.
 *
 * ═══ العطب الذي وُضع له ═══
 *
 * بطاقاتُ الشاشة كانت `Receivables::totals($bid)`: ذممُ المتجر كلِّه الآن، لا
 * تتبع الفترةَ ولا المرشِّحات. فمن اختار «سبتمبر» أو عميلًا بعينه رأى جدولًا
 * وفوقه أرقامَ غيره. وهنا الاستعلامُ نفسُه — بحدوده وبحثه ومرشِّحاته — يُرقَّم
 * للجدول ويُجمع للبطاقات: لا شرطٌ يُكتب مرّتين فيفترق الصفُّ عن المجموع.
 * (و`Receivables::totals` باقٍ كما هو لشاشة الذمم والملخّص المالي.)
 *
 * ═══ ما تعدّه البطاقات ═══
 *
 * الفواتيرُ **الصادرةُ** وحدها: المسودّةُ لم تُصدر والملغاةُ عُكس قيدُها، فلا
 * ذمّةَ فيهما — وإن اختار المرشِّحُ «مسودة» أو «ملغاة» فالبطاقاتُ صفرٌ لا
 * أرقامٌ مختلقة. والمبلغُ كما تقوله الورقة بعد مستنداتها: الإجماليُّ + الإشعاراتُ
 * المدينة − الدائنة (`CustomerInvoice::outstandingSql` نفسُه)، والمحصَّلُ ما
 * خُصّص لها من دفعاتٍ حيّة (`paidSql`) — فالشيكُ المرتجعُ والدفعةُ الملغاة لا يُعدّان.
 *
 * ═══ والفترةُ فترةُ الإصدار ═══
 *
 * فواتيرُ الفترة = ما **صدر** فيها (`issued_at`). و«المحصَّل» بجوارها ما خُصّص
 * لتلك الفواتير حتى اليوم — أيَّ يومٍ قُبض. وهذا غيرُ «المقبوض في الفترة»
 * (`collected_in_period`): دفعاتٌ قُبضت في الفترة على أيّ فاتورةٍ تطابق بقيّة
 * المرشِّحات، صدرت فيها أو قبلها. فلا يُقرأ أحدُهما على أنّه الآخر.
 *
 * ولا كتابةَ هنا: قراءةٌ من القاعدة، وعزلُ المتجر شرطُ `business_id` الأوّل.
 */
final class CustomerInvoiceList
{
    /** فترةُ الإصدار — «كل الفترات» ما لم يُقل غيرها؛ و`from`/`to` وحدهما فترةٌ مخصّصة كما كانتا */
    public static function period(Request $request): ReportingPeriod
    {
        return ReportingPeriod::fromQuery($request->query(), ReportingPeriod::all(), ['dates']);
    }

    /**
     * الفواتيرُ المرشَّحةُ بلا ترتيب ولا ترقيم — ما يرقّمه الجدولُ وما تجمعه البطاقات.
     *
     * @param  bool  $withPeriod  `false` لما لا يُقيَّد بيوم الإصدار (المقبوض في الفترة)
     */
    public static function filtered(Request $request, int $bid, bool $withPeriod = true): Builder
    {
        $q = CustomerInvoice::where('business_id', $bid)
            // والمعاملُ من `Search::like` لا مكتوبًا بيده — `like` على Postgres حسّاسٌ لحالة الأحرف
            /*
             * وبرقم هاتف العميل أيضًا — كاملًا أو جزءًا، بمفتاح عُمان أو بدونه،
             * مطبَّعًا (`Customers::idsByPhone`)، ومن عملاء هذا المتجر وحده.
             */
            ->when($request->string('q')->toString(), fn ($q, $s) => $q->where(
                fn ($w) => $w->where('number', Search::like(), "%{$s}%")
                    ->orWhere('po_number', Search::like(), "%{$s}%")
                    ->orWhereHas('customer', fn ($c) => $c->where('name', Search::like(), "%{$s}%")
                        ->orWhere('name_en', Search::like(), "%{$s}%"))
                    ->when(Customers::idsByPhone($bid, $s), fn ($w, $ids) => $w->orWhereIn('customer_id', $ids))
            ))
            ->when($request->integer('customer_id'), fn ($q, $id) => $q->where('customer_id', $id))
            // حالُ المستند: مسودة / صادرة / ملغاة
            ->when($request->string('status')->toString(), fn ($q, $s) => $q->where('status', $s))
            // وحالُ السداد غيرُها: مدفوعة / جزئيًا / غير مدفوعة / متأخرة
            ->when($request->string('state')->toString(), fn ($q, $s) => $q->paymentState($s))
            ->when($request->boolean('overdue'), fn ($q) => $q->overdue())
            ->when($request->date('due_from'), fn ($q, $d) => $q->whereDate('due_at', '>=', $d))
            ->when($request->date('due_to'), fn ($q, $d) => $q->whereDate('due_at', '<=', $d));

        if ($withPeriod) {
            self::period($request)->bound($q, 'issued_at', date: true);
        }

        return $q;
    }

    /**
     * أرقامُ البطاقات — على الاستعلام كلِّه لا على الصفحة.
     *
     * @return array{count: int, invoiced: float, collected: float, remaining: float, overdue_count: int, overdue_amount: float, collected_in_period: float}
     */
    public static function stats(Request $request, int $bid): array
    {
        $issued = fn () => self::filtered($request, $bid)->where('status', CustomerInvoice::ISSUED);

        $out = CustomerInvoice::outstandingSql();

        $agg = $issued()->toBase()->selectRaw(implode(', ', [
            'COUNT(*) as n',
            // مبلغُ الورقة بعد مستنداتها — كما يقوله `effectiveTotal`
            'SUM(customer_invoices.total + '.CustomerInvoice::debitedSql().' - '.CustomerInvoice::creditedSql().') as invoiced',
            'SUM('.CustomerInvoice::paidSql().') as collected',
            // والباقي محصورٌ عند الصفر كما في `outstanding()`: زيادةُ الدفع لا تُنقص باقيَ غيرها
            "SUM(CASE WHEN {$out} > 0.0005 THEN {$out} ELSE 0 END) as remaining",
        ]))->first();

        // والمتأخّرةُ بنطاق «متأخرة» نفسِه — فعددُها هنا عددُ ما يرشّحه الجدولُ بذلك الاسم
        $late = $issued()->overdue()->toBase()
            ->selectRaw("COUNT(*) as n, SUM(CASE WHEN {$out} > 0.0005 THEN {$out} ELSE 0 END) as amount")->first();

        /*
         * المقبوض في الفترة: تخصيصاتُ دفعاتٍ حيّةٍ تاريخُ قبضها في الفترة، على فواتيرَ
         * تطابق المرشِّحاتِ كلَّها إلّا يومَ الإصدار. بالقاعدة الحيّة نفسها (`paidSql`).
         */
        $inPeriod = DB::table('customer_payment_allocations as a')
            ->join('customer_payments as p', 'p.id', '=', 'a.customer_payment_id')
            ->whereIn('a.customer_invoice_id', self::filtered($request, $bid, withPeriod: false)
                ->where('status', CustomerInvoice::ISSUED)->select('customer_invoices.id'))
            ->where('p.business_id', $bid)
            ->whereNull('p.cancelled_at')
            ->where(fn ($w) => $w->whereNull('p.cheque_status')->orWhere('p.cheque_status', '<>', Cheques::BOUNCED));
        self::period($request)->bound($inPeriod, 'p.occurred_at', date: true);

        return [
            'count' => (int) ($agg->n ?? 0),
            'invoiced' => round((float) ($agg->invoiced ?? 0), 3),
            'collected' => round((float) ($agg->collected ?? 0), 3),
            'remaining' => round((float) ($agg->remaining ?? 0), 3),
            'overdue_count' => (int) ($late->n ?? 0),
            'overdue_amount' => round((float) ($late->amount ?? 0), 3),
            'collected_in_period' => round((float) $inPeriod->sum('a.amount'), 3),
        ];
    }
}
