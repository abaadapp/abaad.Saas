<?php

namespace Tests\Feature;

use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Models\CustomerPayment;
use App\Models\Order;
use App\Models\PointTransaction;
use App\Models\Setting;
use App\Support\AccountingPolicies;
use App\Support\CustomerInvoiceEdits;
use App\Support\CustomerInvoices;
use App\Support\InvoiceLoyalty;
use App\Support\Ledger;
use App\Support\PaymentLinks;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\ASceneOfOneCustomersPoints;
use Tests\Support\CarriesATillTicket;
use Tests\Support\RacesInRealProcesses;
use Tests\Support\ReturnNote;
use Tests\Support\TurnsOnAccountingPolicies;
use Tests\TestCase;

/**
 * كلُّ بابٍ يمسّ نقاطَ عميلٍ واحدٍ يلقى بيعةَ صندوقٍ لعميله نفسِه في اللحظة نفسها — وتنتهي كلتاهما بلا جمود.
 *
 * عمليّاتٌ حقيقيّةٌ باتّصالاتٍ مستقلّة على PostgreSQL. وكلُّ يدٍ تتمهّل بعد أوّل لمسةٍ لصفّ العميل (`update customers`
 * أو `for update` عليه، أو إدراجِ صفٍّ يشير إليه) فتمسكه والأخرى تصل — فيُختبر ترتيبُ الأقفال لا الحظّ. وتُجرَّب
 * الحالتان: البابُ يمسك والصندوقُ يصل، والصندوقُ يمسك والبابُ يصل.
 *
 * وبعد كلّ سباق: لا جمودَ (40P01)، وكلُّ يدٍ انتهت، والأثرُ مرّةً واحدة، ونقاطُ العميل = رصيدُه الأوّل + مجموعُ حركاتها،
 * وميزانُ المراجعة متوازن، والذمّةُ تغيّرت بما يُتوقَّع من الأبواب وحدَه.
 *
 * على PostgreSQL وحدها: SQLite لا تُبقي معاملتين مفتوحتين معًا.
 */
class EveryDoorOnOneCustomerAtOnceBothFinishTest extends TestCase
{
    use ASceneOfOneCustomersPoints;
    use CarriesATillTicket;
    use DatabaseTruncation;
    use RacesInRealProcesses;
    use TurnsOnAccountingPolicies;

    private const START_POINTS = 20000;

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');

        $this->makeShop();
        $this->customer->update(['points' => self::START_POINTS]);
    }

    protected function tearDown(): void
    {
        AccountingPolicies::fake(null);
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    /** يُمسك ما أمسكه برهةً بعد أوّل لمسةٍ للعميل — فيصل الآخرُ وهو ممسوك */
    private const HOLD = <<<'PHP'
$held = false;
Illuminate\Support\Facades\DB::listen(function ($q) use (&$held) {
    if (! $held && preg_match(%s, $q->sql)) {
        $held = true;
        usleep(%d);
    }
});
PHP;

    /** أوّلُ لمسةٍ لصفّ العميل: تحديثُه، أو قفلُه، أو إدراجُ ما يشير إليه بمفتاحٍ أجنبيّ */
    private const TOUCH_DEFAULT = '/^update "customers"|"customers" where.* for update|^insert into "(orders|customer_invoices|customer_payments)"/s';

    /** وما يخالف ذلك: الإشعارُ تُحسم نقاطُه في معاملةٍ ثانيةٍ بعد التحصيل — فيُمسك عند قفل العميل فيها لا عند إدراج التحصيل */
    private const TOUCH = [
        'paymob notice earning points' => '/"customers" where.* for update/s',
        'admin points adjustment' => '/^update "customers"/s',
        'till sale' => '/^update "customers"/s',
    ];

    /** نداءُ طلبٍ كما يرسله المتصفّح — داخل العمليّة، باتّصالها هي */
    private const HTTP = <<<'PHP'
$http = function (string $uri, array $payload) use ($ids) {
    auth()->setUser(App\Models\User::findOrFail($ids['owner']));
    $request = Illuminate\Http\Request::create($uri, 'POST', [], [], [], ['HTTP_ACCEPT' => 'application/json', 'CONTENT_TYPE' => 'application/json'], json_encode($payload));
    $request->setLaravelSession(app('session.store'));
    session(['current_branch' => $ids['branch']]);
    $response = app()->handle($request);
    if ($response->getStatusCode() >= 400) { throw new RuntimeException('HTTP '.$response->getStatusCode().' '.mb_substr((string) $response->getContent(), 0, 160)); }
    return 'ok';
};
PHP;

    /** @return array<string, string> شيفرةُ كلِّ بابٍ كما تجري في عمليّته (بعد HOLD وHTTP) */
    private static function bodies(): array
    {
        return [
            'till sale' => 'return $http("/pos/checkout", ["items" => [["id" => $ids["goods"], "name" => "باقة", "qty" => 1]], "payment_method" => "نقدي", "customer_id" => $ids["customer"], "client_uuid" => uniqid("race", true), "redeem_points" => 300, "redeem_discount" => 3.0]);',
            'partial return of a goods line' => '$o = App\Models\Order::findOrFail($ids["order_goods"]); App\Support\OrderCorrection::setQuantity($o, $o->items()->firstOrFail(), 1, "إرجاع");',
            'partial return of a service line' => '$o = App\Models\Order::findOrFail($ids["order_service"]); App\Support\OrderCorrection::setQuantity($o, $o->items()->firstOrFail(), 1, "إرجاع");',
            'order cancel' => 'App\Support\OrderCorrection::cancel(App\Models\Order::findOrFail($ids["order_cancel"]), "أُلغيت");',
            'draft issue spending points' => 'App\Support\CustomerInvoices::issue(App\Models\CustomerInvoice::findOrFail($ids["draft"]));',
            'invoice cancel returning points' => 'App\Support\CustomerInvoices::cancel(App\Models\CustomerInvoice::findOrFail($ids["inv_cancel"]), "أُلغيت");',
            'credit note returning points' => 'Tests\Support\ReturnNote::issue(App\Models\CustomerInvoice::findOrFail($ids["inv_note"]), 47.5);',
            'payment collection' => '$c = App\Models\Customer::findOrFail($ids["customer"]); App\Support\CustomerPayments::record($ids["shop"], $c, 100.0, ["method" => "نقدي"], [$ids["inv_pay"] => 100.0], null, "k-".uniqid(), askBeforeRepeat: true);',
            'month billing' => 'App\Support\CustomerInvoices::consolidate(App\Models\Customer::findOrFail($ids["customer"]), [$ids["order_credit"]]);',
            'paymob notice earning points' => 'App\Support\PaymentLinks::callback($ids["notice"][0], $ids["notice"][1]);',
            'return by lines on a link-paid invoice (return rules on)' => 'Tests\\Support\\ReturnNote::lines(App\\Models\\CustomerInvoice::findOrFail($ids["inv_lines"]), [0 => 1]);',
            'debit note restoring a returned link-paid invoice (return rules on)' => 'App\\Support\\CustomerInvoices::debitNote(App\\Models\\CustomerInvoice::findOrFail($ids["inv_debit"]), 5.0, 0.0, "زيادة", [], null, null, null);',
            'manual return on an invoice of orders that earned points (return rules on)' => 'Tests\\Support\\ReturnNote::issue(App\\Models\\CustomerInvoice::findOrFail($ids["inv_cons"]), 20.0);',
            'admin points adjustment' => 'return $http("/admin/customers/".$ids["customer"]."/points-adjust", ["direction" => "add", "points" => 10, "reason" => "تصحيح"]);',
        ];
    }

    /** ما يغيّره كلُّ بابٍ في الذمّة (receivable) — ريالات */
    private const RECEIVABLE_DELTA = [
        'till sale' => 0.0, 'partial return of a goods line' => 0.0, 'partial return of a service line' => 0.0, 'order cancel' => 0.0,
        'draft issue spending points' => 95.0, 'invoice cancel returning points' => -95.0, 'credit note returning points' => -47.5,
        'payment collection' => -100.0, 'month billing' => 0.0, 'paymob notice earning points' => -10.0, 'admin points adjustment' => 0.0,
        'return by lines on a link-paid invoice (return rules on)' => -10.0, 'debit note restoring a returned link-paid invoice (return rules on)' => 5.0,
        'manual return on an invoice of orders that earned points (return rules on)' => -20.0,
    ];

    /** يجهّز مشاهدَ كلِّ الأبواب — كلٌّ على أوراقه — ويُرجع ما تحتاجه الأيدي */
    private function prepare(array $doors): array
    {
        $this->actingAs($this->owner);
        $ids = ['owner' => $this->owner->id, 'branch' => $this->branch->id, 'shop' => $this->shop->id, 'customer' => $this->customer->id, 'goods' => $this->goods->id];

        foreach ($doors as $door) {
            switch ($door) {
                case 'partial return of a goods line':
                    $ids['order_goods'] = $this->soldWithPoints($this->goods)->id;
                    break;
                case 'partial return of a service line':
                    $ids['order_service'] = $this->soldWithPoints($this->service)->id;
                    break;
                case 'order cancel':
                    $ids['order_cancel'] = $this->soldWithPoints($this->goods)->id;
                    break;
                case 'draft issue spending points':
                    $ids['draft'] = $this->draft()->id;
                    break;
                case 'invoice cancel returning points':
                    $ids['inv_cancel'] = $this->issued()->id;
                    break;
                case 'credit note returning points':
                    $ids['inv_note'] = $this->issued()->id;
                    break;
                case 'payment collection':
                    $ids['inv_pay'] = $this->issued(0)->id;
                    break;
                case 'month billing':
                    $this->sell(0, $this->goods, 1, true)->assertOk();
                    $ids['order_credit'] = (int) Order::where('business_id', $this->shop->id)->latest('id')->value('id');
                    break;
                case 'return by lines on a link-paid invoice (return rules on)':
                case 'debit note restoring a returned link-paid invoice (return rules on)':
                    $this->turnOnPolicy($this->shop->id, CustomerInvoiceEdits::POLICY, InvoiceLoyalty::RETURN_RULES);
                    [$invoice, , [[$obj, $hmac]]] = $this->paymobScene();
                    PaymentLinks::callback($obj, $hmac);
                    if (str_starts_with($door, 'return')) {
                        $ids['inv_lines'] = $invoice->id;
                    } else {
                        ReturnNote::lines($invoice->fresh(), [0 => 1]);
                        $ids['inv_debit'] = $invoice->id;
                    }
                    break;
                case 'manual return on an invoice of orders that earned points (return rules on)':
                    $this->turnOnPolicy($this->shop->id, CustomerInvoiceEdits::POLICY, InvoiceLoyalty::RETURN_RULES);
                    Setting::where('business_id', $this->shop->id)->where('key', 'loyalty_earn_rate')->update(['value' => '5']);
                    $this->sell(0, $this->goods, 1, true)->assertOk();
                    $consolidated = CustomerInvoices::consolidate($this->customer, [(int) Order::where('business_id', $this->shop->id)->latest('id')->value('id')], [], $this->owner->id);
                    $ids['inv_cons'] = CustomerInvoices::issue($consolidated, $this->owner->id)->id;
                    break;
                case 'paymob notice earning points':
                    [$invoice, , $notices] = $this->paymobScene();
                    $ids['notice'] = $notices[0];
                    break;
            }
        }

        return $ids;
    }

    private function receivable(): float
    {
        return round(Ledger::balance($this->shop->id, 'receivable'), 3);
    }

    /** @return array{points: int, rows: int, orders: int, payments: int, notes: int, invoices: int} */
    private function facts(): array
    {
        return [
            'points' => (int) DB::table('customers')->where('id', $this->customer->id)->value('points'),
            'rows' => (int) DB::table('point_transactions')->where('customer_id', $this->customer->id)->sum('points'),
            'orders' => Order::where('business_id', $this->shop->id)->count(),
            'payments' => CustomerPayment::where('business_id', $this->shop->id)->count(),
            'notes' => CustomerCreditNote::where('business_id', $this->shop->id)->count(),
            'invoices' => CustomerInvoice::where('business_id', $this->shop->id)->count(),
        ];
    }

    /**
     * @param  list<string>  $doors  أسماءُ الأبواب (ويُضاف الصندوقُ إن لم يكن فيها)
     * @param  array<string, float>  $gaps  تأخيرُ كلِّ بابٍ بالثواني
     * @param  array<string, int>  $holds  إمساكُ كلِّ بابٍ بالميكروثانية بعد أوّل لمسةٍ للعميل
     */
    private function raceDoors(array $doors, array $gaps, array $holds): void
    {
        $ids = $this->prepare($doors);
        $before = $this->facts();
        $arBefore = $this->receivable();
        $bodies = self::bodies();

        $scripts = [];
        $delays = [];
        foreach ($doors as $i => $door) {
            $scripts[] = sprintf(self::HOLD, var_export(self::TOUCH[$door] ?? self::TOUCH_DEFAULT, true), $holds[$door] ?? 0)."\n".self::HTTP."\n".$bodies[$door];
            $delays[] = $gaps[$door] ?? 0.0;
        }

        $rules = array_filter($doors, fn ($d) => str_contains($d, '(return rules on)')) !== [];
        $outs = $this->raceInProcesses($scripts, $ids, $rules ? [CustomerInvoiceEdits::POLICY, InvoiceLoyalty::RETURN_RULES] : [], $delays);

        foreach ($outs as $i => $out) {
            $this->assertStringNotContainsString('deadlock', $out, "«{$doors[$i]}» سقط بجمود");
            $this->assertSame('ok', $out, "«{$doors[$i]}» لم تنتهِ: ".$out);
        }

        $after = $this->facts();
        $this->assertSame(self::START_POINTS + $after['rows'], $after['points'], 'رصيدُ النقاط ≠ الرصيدُ الأوّل + مجموعُ دفتر النقاط');

        $this->assertSame($before['orders'] + 1, $after['orders'], 'بيعةُ الصندوق مرّةً واحدةً بالضبط');

        // ميزانُ المراجعة
        $sums = DB::table('journal_lines')->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->where('journal_entries.business_id', $this->shop->id)->selectRaw('sum(debit) as d, sum(credit) as c')->first();
        $this->assertEqualsWithDelta((float) $sums->d, (float) $sums->c, 0.0005, 'ميزانُ المراجعة غير متوازن');

        $expected = round($arBefore + array_sum(array_map(fn ($d) => self::RECEIVABLE_DELTA[$d], $doors)), 3);
        $this->assertEqualsWithDelta($expected, $this->receivable(), 0.0005, 'الذمّةُ لا تطابق أثرَ الأبواب');
    }

    /** @return array<string, array{string, bool}> */
    public static function pairs(): array
    {
        $rows = [];
        foreach (array_keys(self::bodies()) as $door) {
            if ($door === 'till sale') {
                continue;
            }
            $rows[$door.' holds, then the till arrives'] = [$door, true];
            $rows[$door.' arrives while the till holds'] = [$door, false];
        }

        return $rows;
    }

    #[DataProvider('pairs')]
    public function test_a_door_and_a_till_sale_for_one_customer_both_finish(string $door, bool $doorHoldsFirst): void
    {
        $this->raceDoors(
            [$door, 'till sale'],
            $doorHoldsFirst ? ['till sale' => 0.6] : [$door => 0.6],
            $doorHoldsFirst ? [$door => 1_300_000] : ['till sale' => 1_300_000],
        );
    }

    /** ما بعد السباق على أيّ بابين: دفترُ النقاط والميزان */
    private function assertTheBooksAgree(): void
    {
        $f = $this->facts();
        $this->assertSame(self::START_POINTS + $f['rows'], $f['points'], 'رصيدُ النقاط ≠ الرصيدُ الأوّل + مجموعُ دفتر النقاط');
        $sums = DB::table('journal_lines')->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->where('journal_entries.business_id', $this->shop->id)->selectRaw('sum(debit) as d, sum(credit) as c')->first();
        $this->assertEqualsWithDelta((float) $sums->d, (float) $sums->c, 0.0005, 'ميزانُ المراجعة غير متوازن');
    }

    /**
     * سداد رابطٍ ثانٍ على فاتورةٍ وإشعارٌ دائنٌ عليها في اللحظة نفسها — تنتهيان.
     *
     * حسمُ نقاط الرابط (`InvoiceLoyalty::award`) يمسك العميلَ ثمّ يكتب حركةً مفتاحُها الأجنبيّ يشير إلى الفاتورة
     * (FOR KEY SHARE)؛ والإشعارُ (`followNet`) يقفل الفاتورةَ ثمّ العميل. فلو التقيا والحسمُ ممسوكٌ عند العميل
     * انتظر كلٌّ ما في يد الآخر. وهو بابٌ لا يمرّ بالمتجر أصلًا فلا يحميه ترتيبُ «المتجر ثمّ العميل».
     */
    #[DataProvider('orders')]
    public function test_a_second_link_paid_and_a_credit_note_on_its_invoice_both_finish(bool $awardHoldsFirst): void
    {
        $this->actingAs($this->owner);
        [$invoice, , $notices] = $this->paymobScene(2);
        PaymentLinks::callback($notices[0][0], $notices[0][1]); // الرابطُ الأوّل سُدّد وكُسبت نقاطُه: صار للإشعار ما يتبعه
        $this->assertGreaterThan(0, (int) PointTransaction::where('customer_invoice_id', $invoice->id)->where('source_key', 'like', 'link:%')->count());

        $ids = ['invoice' => $invoice->id, 'notice' => $notices[1]];
        $award = sprintf(self::HOLD, var_export(self::TOUCH['paymob notice earning points'], true), 1_500_000)."\n".self::bodies()['paymob notice earning points'];
        $note = 'Tests\\Support\\ReturnNote::issue(App\\Models\\CustomerInvoice::findOrFail($ids["invoice"]), 4);';

        $outs = $this->raceInProcesses([$award, $note], $ids, [], $awardHoldsFirst ? [0.0, 0.7] : [0.7, 0.0]);

        $this->assertStringNotContainsString('deadlock', implode('|', $outs));
        $this->assertSame('ok', $outs[0], 'الحسمُ انتهى');
        if ($awardHoldsFirst) {
            // الرابطُ سُدِّد قبل وصول الإشعار: يصدر بعد الحسم
            $this->assertSame('ok', $outs[1]);
            $this->assertSame(1, CustomerCreditNote::where('business_id', $this->shop->id)->count(), 'إشعارٌ واحد');
        } else {
            // والإشعارُ سبق والرابطُ لم يُسدَّد بعد: يُرفض بسببٍ معلن (رابطٌ معلّق) ولا يكتب شيئًا
            $this->assertStringContainsString('رابط دفع', $outs[1]);
            $this->assertSame(0, CustomerCreditNote::where('business_id', $this->shop->id)->count());
        }
        $this->assertSame(2, CustomerPayment::where('business_id', $this->shop->id)->count(), 'تحصيلان: واحدٌ لكلّ رابط');
        $this->assertSame(2, PointTransaction::where('customer_invoice_id', $invoice->id)->where('source_key', 'like', 'link:%')->where('source_key', 'not like', '%:reverse')->count(), 'حسمُ نقاطٍ لكلّ رابطٍ مرّةً واحدة');
        $this->assertTheBooksAgree();
    }

    /** @return array<string, array{bool}> */
    public static function orders(): array
    {
        return ['the award holds, the other arrives' => [true], 'the other holds, the award arrives' => [false]];
    }

    /** سدادُ رابطٍ ثانٍ وإلغاءُ تحصيلِ الرابط الأوّل (فتُعكس نقاطُه) معًا — تنتهيان */
    #[DataProvider('orders')]
    public function test_a_second_link_paid_and_the_first_payment_cancelled_both_finish(bool $awardHoldsFirst): void
    {
        $this->actingAs($this->owner);
        [$invoice, , $notices] = $this->paymobScene(2);
        PaymentLinks::callback($notices[0][0], $notices[0][1]);
        $first = CustomerPayment::where('business_id', $this->shop->id)->firstOrFail();

        $ids = ['payment' => $first->id, 'notice' => $notices[1]];
        $award = sprintf(self::HOLD, var_export(self::TOUCH['paymob notice earning points'], true), 1_500_000)."\n".self::bodies()['paymob notice earning points'];
        $cancel = 'App\\Support\\CustomerPayments::cancel(App\\Models\\CustomerPayment::findOrFail($ids["payment"]), "خطأ");';

        $outs = $this->raceInProcesses([$award, $cancel], $ids, [], $awardHoldsFirst ? [0.0, 0.7] : [0.7, 0.0]);

        foreach ($outs as $out) {
            $this->assertStringNotContainsString('deadlock', $out);
            $this->assertSame('ok', $out);
        }
        $this->assertNotNull(CustomerPayment::findOrFail($first->id)->cancelled_at);
        $this->assertSame(1, PointTransaction::where('customer_payment_id', $first->id)->where('source_key', 'like', '%:reverse')->count(), 'عكسُ نقاط التحصيل الملغى مرّةً واحدة');
        $this->assertTheBooksAgree();
    }

    /** كلُّ أبواب النقاط معًا على عميلٍ واحدٍ ومتجرٍ واحد — وقواعدُ نقاط الإرجاع مطفأة (الافتراض) — وبيعةُ صندوق: تنتهي كلُّها */
    public function test_every_door_and_a_till_sale_for_one_customer_all_at_once_all_finish(): void
    {
        $this->raceAllTogether(array_values(array_filter(array_keys(self::bodies()), fn ($d) => ! str_contains($d, '(return rules on)'))));
    }

    /**
     * وقواعدُ نقاط الإرجاع مشغّلة: إشعارُ المبلغ الدائن على ورقةٍ لها نقاطٌ يُرفض بالقاعدة نفسِها (النقاطُ لا تُخمَّن من مبلغ)،
     * فيُستبدل بأبواب الإرجاع بالبنود والإشعار المدين وعكسِ المكتسَب عند الإرجاع.
     */
    public function test_every_door_and_a_till_sale_for_one_customer_all_at_once_with_the_return_rules_on_all_finish(): void
    {
        $this->raceAllTogether(array_values(array_filter(array_keys(self::bodies()), fn ($d) => $d !== 'credit note returning points')));
    }

    /** @param  list<string>  $doors */
    private function raceAllTogether(array $doors): void
    {
        $gaps = [];
        $holds = [];
        foreach ($doors as $i => $door) {
            $gaps[$door] = $i * 0.06;
            $holds[$door] = 700_000;
        }

        $this->raceDoors($doors, $gaps, $holds);
    }
}
