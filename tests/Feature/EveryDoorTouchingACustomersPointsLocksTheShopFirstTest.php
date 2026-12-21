<?php

namespace Tests\Feature;

use App\Models\CustomerPayment;
use App\Models\Order;
use App\Models\Setting;
use App\Support\AccountingPolicies;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\CustomerPayments;
use App\Support\InvoiceLoyalty;
use App\Support\OrderCorrection;
use App\Support\PaymentLinks;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use PDO;
use PDOException;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\ASceneOfOneCustomersPoints;
use Tests\Support\CarriesATillTicket;
use Tests\Support\RacesInRealProcesses;
use Tests\Support\ReturnNote;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * كلُّ بابٍ يمسّ نقاطَ عميلٍ — يقفل المتجرَ قبل أن يمسّ العميلَ، ويثبت ذلك بالأسئلة الفعليّة لا بالقراءة.
 *
 * ═══ لماذا الأقفالُ الضمنيّةُ تُحسب ═══
 *
 * بيعةُ الصندوق تأخذ `FOR UPDATE` على صفّ المتجر أوّلًا (`PosController::checkout`)، ثمّ تُنقص رصيدَ العميل
 * (`UPDATE customers`). فأيُّ بابٍ يمسك صفَّ العميل — بـ`FOR UPDATE` صريحٍ أو بـ`UPDATE` ضمنيّ، أو بإدراجِ صفٍّ
 * مفتاحُه الأجنبيّ يشير إليه — ثمّ يطلب صفَّ المتجر بعدَه، يعاكس ترتيبَ الصندوق؛ فإن لقيها في اللحظة نفسها أسقطت
 * PostgreSQL أحدَهما بـ40P01.
 *
 * ═══ الحارس ═══
 *
 * بعد كلّ جملةٍ يُنفّذها البابُ يسأل اتّصالٌ مستقلٌّ (بلا معاملة) عن حال الصفّين: يجرّب `FOR UPDATE NOWAIT` —
 * فإن نجح فالصفُّ حرٌّ؛ وإن فشل جرّب `FOR KEY SHARE NOWAIT`، فإن فشل فالممسوكُ قفلٌ كاملٌ. ثمّ يُقرأ تسلسلُ الأقفال
 * كما وقع، ويُشترط: قفلُ المتجر الكامل يسبق أوّلَ لمسةٍ لصفّ العميل.
 *
 * على PostgreSQL وحدها: SQLite لا تعرف قفلَ الصفّ ولا تُبقي معاملتين مفتوحتين معًا.
 */
class EveryDoorTouchingACustomersPointsLocksTheShopFirstTest extends TestCase
{
    use ASceneOfOneCustomersPoints;
    use CarriesATillTicket;
    use DatabaseTruncation;
    use RacesInRealProcesses;
    use TurnsOnAccountingPolicies;

    private ?PDO $probe = null;

    private bool $tracing = false;

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');

        $this->makeShop();
    }

    protected function tearDown(): void
    {
        $this->tracing = false;
        AccountingPolicies::fake(null);
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    // ═══ أدواتُ الحارس ═══

    private function probe(): PDO
    {
        if (! $this->probe) {
            $c = DB::connection()->getConfig();
            $this->probe = new PDO(
                sprintf('pgsql:host=%s;port=%s;dbname=%s', $c['host'], $c['port'] ?? 5432, $c['database']),
                (string) $c['username'], (string) ($c['password'] ?? ''), [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION],
            );
        }

        return $this->probe;
    }

    /** 0 حرّ · 1 ممسوكٌ بقفلٍ لا يمنع المشاركة (UPDATE ضمنيّ أو مفتاح أجنبيّ) · 2 قفلٌ كامل (FOR UPDATE) */
    private function level(string $table, int $id): int
    {
        $p = $this->probe();
        try {
            $p->query("select 1 from {$table} where id = {$id} for update nowait")->fetchAll();

            return 0;
        } catch (PDOException) {
        }
        try {
            $p->query("select 1 from {$table} where id = {$id} for key share nowait")->fetchAll();

            return 1;
        } catch (PDOException) {
            return 2;
        }
    }

    /**
     * يُنفّذ البابَ ويُرجع تسلسلَ تغيّر الأقفال على المتجر والعميل.
     *
     * @return list<array{0: int, 1: int, 2: int, 3: string}> [رقمُ الجملة، حالُ المتجر، حالُ العميل، أوّلُ الجملة]
     */
    private function trace(\Closure $door): array
    {
        $events = [];
        $n = 0;
        $last = [0, 0];
        $this->tracing = true;
        DB::listen(function ($q) use (&$events, &$n, &$last) {
            if (! $this->tracing) {
                return;
            }
            $n++;
            $now = [$this->level('businesses', $this->shop->id), $this->level('customers', $this->customer->id)];
            if ($now !== $last) {
                $events[] = [$n, $now[0], $now[1], mb_substr(preg_replace('/\s+/', ' ', $q->sql), 0, 90)];
                $last = $now;
            }
        });
        try {
            $door();
        } finally {
            $this->tracing = false;
        }

        if ($file = getenv('LOCK_TRACE_FILE')) {
            file_put_contents($file, json_encode(['door' => $this->name(), 'data' => $this->dataName(), 'events' => $events], JSON_UNESCAPED_UNICODE)."\n", FILE_APPEND);
        }

        return $events;
    }

    /** @return array<string, array{string}> */
    public static function doors(): array
    {
        return array_combine($n = [
            'till sale redeeming points', 'partial return of a goods line', 'partial return of a service line', 'order cancel',
            'draft issue spending points', 'invoice cancel returning points', 'credit note returning points',
            'payment collection', 'payment collection asking if repeated', 'payment cancel', 'month billing',
            'paymob notice earning points', 'payment cancel reversing link points', 'credit note on a link-paid invoice', 'admin points adjustment',
            'return by lines on a link-paid invoice (return rules on)', 'debit note restoring a returned link-paid invoice (return rules on)',
            'manual return on an invoice of orders that earned points (return rules on)',
        ], array_map(fn ($x) => [$x], $n));
    }

    /** يجهّز البابَ بلا تتبّعٍ ثمّ يُرجع ما يُتتبَّع */
    private function door(string $name): \Closure
    {
        $this->actingAs($this->owner);

        switch ($name) {
            case 'till sale redeeming points':
                return fn () => $this->sell(300)->assertOk();
            case 'partial return of a goods line':
            case 'partial return of a service line':
                $order = $this->soldWithPoints($name === 'partial return of a goods line' ? $this->goods : $this->service);

                return fn () => OrderCorrection::setQuantity($order, $order->items()->firstOrFail(), 1, 'إرجاع');
            case 'order cancel':
                $order = $this->soldWithPoints($this->goods);

                return fn () => OrderCorrection::cancel($order, 'أُلغيت');
            case 'draft issue spending points':
                $draft = $this->draft();

                return fn () => CustomerInvoices::issue($draft, $this->owner->id);
            case 'invoice cancel returning points':
                $invoice = $this->issued();

                return fn () => CustomerInvoices::cancel($invoice, 'أُلغيت', $this->owner->id);
            case 'credit note returning points':
                $invoice = $this->issued();

                return fn () => ReturnNote::issue($invoice, 47.5, $this->owner->id);
            case 'payment collection':
            case 'payment collection asking if repeated':
                $invoice = $this->issued(0);
                $ask = $name === 'payment collection asking if repeated';

                return fn () => CustomerPayments::record($this->shop->id, $this->customer, (float) $invoice->total, ['method' => 'نقدي'],
                    [$invoice->id => (float) $invoice->total], $this->owner->id, $ask ? 'k-'.uniqid() : null, askBeforeRepeat: $ask);
            case 'payment cancel':
                $invoice = $this->issued(0);
                $payment = CustomerPayments::record($this->shop->id, $this->customer, (float) $invoice->total, ['method' => 'نقدي'], [$invoice->id => (float) $invoice->total], $this->owner->id);

                return fn () => CustomerPayments::cancel($payment, 'خطأ', $this->owner->id);
            case 'month billing':
                $this->sell(0, $this->goods, 1, true)->assertOk();
                $id = (int) Order::where('business_id', $this->shop->id)->latest('id')->value('id');

                return fn () => CustomerInvoices::consolidate($this->customer, [$id], [], $this->owner->id);
            case 'paymob notice earning points':
                [, , [[$obj, $hmac]]] = $this->paymobScene();

                return fn () => PaymentLinks::callback($obj, $hmac);
            case 'payment cancel reversing link points':
                [, , [[$obj, $hmac]]] = $this->paymobScene();
                PaymentLinks::callback($obj, $hmac);
                $payment = CustomerPayment::where('business_id', $this->shop->id)->firstOrFail();

                return fn () => CustomerPayments::cancel($payment, 'خطأ', $this->owner->id);
            case 'credit note on a link-paid invoice':
                [$invoice, , [[$obj, $hmac]]] = $this->paymobScene();
                PaymentLinks::callback($obj, $hmac);

                return fn () => ReturnNote::issue($invoice->fresh(), 4, $this->owner->id);
            case 'return by lines on a link-paid invoice (return rules on)':
                $this->turnOnPolicy($this->shop->id, CustomerInvoiceEdits::POLICY, InvoiceLoyalty::RETURN_RULES);
                [$invoice, , [[$obj, $hmac]]] = $this->paymobScene();
                PaymentLinks::callback($obj, $hmac);

                return fn () => ReturnNote::lines($invoice->fresh(), [0 => 1], $this->owner->id);
            case 'debit note restoring a returned link-paid invoice (return rules on)':
                $this->turnOnPolicy($this->shop->id, CustomerInvoiceEdits::POLICY, InvoiceLoyalty::RETURN_RULES);
                [$invoice, , [[$obj, $hmac]]] = $this->paymobScene();
                PaymentLinks::callback($obj, $hmac);
                ReturnNote::lines($invoice->fresh(), [0 => 1], $this->owner->id); // يسحب نقاطَ المكتسَب — فيعيدها الإشعارُ المدين

                return fn () => CustomerInvoices::debitNote($invoice->fresh(), 5.0, 0.0, 'زيادة', [], null, null, $this->owner->id);
            case 'manual return on an invoice of orders that earned points (return rules on)':
                $this->turnOnPolicy($this->shop->id, CustomerInvoiceEdits::POLICY, InvoiceLoyalty::RETURN_RULES);
                Setting::where('business_id', $this->shop->id)->where('key', 'loyalty_earn_rate')->update(['value' => '5']);
                $this->sell(0, $this->goods, 1, true)->assertOk();
                $id = (int) Order::where('business_id', $this->shop->id)->latest('id')->value('id');
                $this->assertGreaterThan(0, (int) Order::findOrFail($id)->points_earned);
                $invoice = CustomerInvoices::consolidate($this->customer, [$id], [], $this->owner->id);
                CustomerInvoices::issue($invoice, $this->owner->id);

                return fn () => ReturnNote::issue($invoice->fresh(), 20.0, $this->owner->id);
            case 'admin points adjustment':
                return fn () => $this->actingAs($this->owner)->post(route('admin.customers.points.adjust', $this->customer->id), [
                    'direction' => 'add', 'points' => 10, 'reason' => 'تصحيح',
                ])->assertRedirect();
        }

        $this->fail('بابٌ مجهول: '.$name);
    }

    /**
     * الأبوابُ التي تمسّ العميلَ في معاملةٍ لا تلمس المتجرَ أصلًا — لا تنتظره فلا تدور معه دورةً.
     * ما ينتظره هذان الاثنان غيرُ المتجر (صفوفُ الفاتورة والتحصيل) وتحرسه اختباراتُ التزامن في `EveryDoorOnOneCustomerAtOnceBothFinishTest`.
     */
    private const INDEPENDENT_OF_THE_SHOP = ['paymob notice earning points', 'admin points adjustment'];

    #[DataProvider('doors')]
    public function test_the_door_locks_the_shop_before_it_touches_the_customer(string $name): void
    {
        $door = $this->door($name);

        $events = $this->trace($door);

        // كلُّ معاملةٍ على حدة: تنتهي حين يعود الصفّان حرّين
        $segments = [];
        $current = [];
        foreach ($events as $event) {
            if ($event[1] === 0 && $event[2] === 0) {
                $current && $segments[] = $current;
                $current = [];

                continue;
            }
            $current[] = $event;
        }
        $current && $segments[] = $current;

        $independent = false;
        foreach ($segments as $segment) {
            $shopAny = $shopFull = $customerAny = null;
            foreach ($segment as [$n, $shop, $customer]) {
                $shopAny ??= $shop >= 1 ? $n : null;
                $shopFull ??= $shop === 2 ? $n : null;
                $customerAny ??= $customer >= 1 ? $n : null;
            }
            if ($customerAny === null) {
                continue;
            }
            if ($shopAny === null) {
                $independent = true;

                continue;
            }
            $trace = json_encode($segment, JSON_UNESCAPED_UNICODE);
            $this->assertNotNull($shopFull, "«{$name}» يمسّ العميل ويمسّ المتجر بلا قفلٍ كاملٍ عليه: ".$trace);
            $this->assertLessThan($customerAny, $shopFull, "«{$name}» مسّ العميل (#{$customerAny}) قبل قفل المتجر (#{$shopFull}): ".$trace);
        }

        $this->assertSame(in_array($name, self::INDEPENDENT_OF_THE_SHOP, true), $independent,
            "«{$name}»: تغيّر حكمُ استقلاله عن المتجر — راجع جدولَ الأقفال: ".json_encode($events, JSON_UNESCAPED_UNICODE));
    }
}
