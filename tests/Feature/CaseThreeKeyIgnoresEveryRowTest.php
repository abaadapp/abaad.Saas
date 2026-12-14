<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\CustomerCreditNote;
use App\Support\AccountingPolicies;
use App\Support\BilledOrderCancel;
use App\Support\BoutiqueAmountCap;
use App\Support\CreditNoteOrderRefused;
use App\Support\CustomerInvoices;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\CarriesCase3Shop;
use Tests\TestCase;

/**
 * إثباتٌ مستقلّ: `boutique_order_scoped_notes` لا يُشغَّل الآن ولو كُتب صفُّه في القاعدة مباشرةً بأيّ قيمة — فيُقرأ مطفأً،
 * ولا يبلغ شيءٌ من مسارات المعالجة (ب) (التسمية، سقفُ الطلب، العكسُ الجزئيّ، عرضُ السقف للشاشة).
 * بالسجلّ الحقيقيّ (`available=false`) — لا سجلَّ بديلًا هنا ولا تشغيلَ.
 */
class CaseThreeKeyIgnoresEveryRowTest extends TestCase
{
    use CarriesCase3Shop;
    use RefreshDatabase;

    private const NAMING_REFUSED = 'يُسمّى الطلبُ في إشعار الإرجاع وحده.';

    protected function setUp(): void
    {
        parent::setUp();
        $this->case3Shop('متجر الصفوف', scoped: false);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    /** كلُّ ما قد يُكتب في صفّ الإعداد: لحظاتٌ بصيغٍ مختلفة، وقيمٌ منطقيّة وفارغة وعبثيّة وبنيويّة */
    public static function values(): array
    {
        $past = now()->subMinute()->startOfSecond()->format('Y-m-d\TH:i:sP');

        return array_map(fn ($v) => [$v], [
            $past, '2020-01-01T00:00:00+00:00', '2099-12-31T23:59:59+00:00', '2027-02-10', '2027-02-10 10:00:00', '1799999999',
            '1', '0', 'true', 'false', 'yes', 'no', 'on', 'off', 'enabled', '', ' ', 'null', 'NULL', 'garbage', '{"on":true}', '[1]',
            str_repeat('9', 40), "2027-02-10T10:00:00+04:00\n", 'now', '+1 day',
        ]);
    }

    private function writeRow(string $value, int $times = 1): void
    {
        DB::table('settings')->where('business_id', $this->shop->id)->where('key', AccountingPolicies::PREFIX.BoutiqueAmountCap::POLICY)->delete();
        for ($i = 0; $i < $times; $i++) {
            DB::table('settings')->insert([
                'business_id' => $this->shop->id, 'key' => AccountingPolicies::PREFIX.BoutiqueAmountCap::POLICY,
                'value' => $value, 'created_at' => now(), 'updated_at' => now(),
            ]);
        }
    }

    private function assertOffAndNothingReached(): void
    {
        $bid = (int) $this->shop->id;
        $this->assertFalse(AccountingPolicies::on($bid, BoutiqueAmountCap::POLICY));
        $this->assertNull(AccountingPolicies::since($bid, BoutiqueAmountCap::POLICY));
        $this->assertNull(AccountingPolicies::snapshot($bid, [BoutiqueAmountCap::POLICY])[BoutiqueAmountCap::POLICY]);
    }

    #[DataProvider('values')]
    public function test_a_row_with_any_value_is_read_as_off_and_the_b_paths_are_not_reached(string $value): void
    {
        $invoice = $this->c3Billed([[$this->bag, 1], [$this->rose, 4]]);
        $order = $invoice->orders()->firstOrFail();
        $this->writeRow($value);
        $this->assertOffAndNothingReached();

        // التسميةُ مردودةٌ كما main: الشاشةُ والخدمة
        $this->assertSame([self::NAMING_REFUSED], $this->c3Door($invoice, ['amount' => 5, 'basis' => CustomerCreditNote::DISCOUNT, 'order_id' => $order->id]));
        $this->assertSame([self::NAMING_REFUSED], $this->c3Door($invoice, ['amount' => 5, 'basis' => CustomerCreditNote::ERROR, 'order_id' => $order->id]));
        try {
            CustomerInvoices::creditNote($invoice->fresh(), 5, 0, 'سبب', $this->owner->id, basis: CustomerCreditNote::DISCOUNT, forOrderId: $order->id);
            $this->fail('the service must refuse a naming while the key is off');
        } catch (CreditNoteOrderRefused $e) {
            $this->assertSame(self::NAMING_REFUSED, $e->getMessage());
        }
        $this->assertFalse(BoutiqueAmountCap::scopesToNormalLines($invoice->fresh(), CustomerCreditNote::DISCOUNT, (int) $order->id));
        $this->assertSame([], BoutiqueAmountCap::normalRooms($invoice->fresh()));
        $this->assertSame(0, DB::table('customer_credit_note_orders')->count());

        // والخصمُ غيرُ المسمّى داخل السقف يصدر، وإلغاءُ الطلب بعده مردودٌ كما main فلا عكسَ جزئيّ ولا شيءَ يُقيَّد
        $this->assertSame([], $this->c3Door($invoice, ['amount' => 10, 'basis' => CustomerCreditNote::DISCOUNT]));
        $this->assertNull(BilledOrderCancel::cuts($order->fresh()));
        $entries = DB::table('journal_entries')->count();
        $this->assertStringContainsString('لا يُعرف أي طلب يخص', (string) $this->c3Cancel($order));
        $this->assertSame($entries, DB::table('journal_entries')->count());
        $this->assertSame(0, DB::table('journal_entries')->whereNotNull('reverses_id')->count(), 'no reversal entry of any kind');
    }

    public function test_several_rows_and_a_row_of_another_shop_do_not_open_it_either(): void
    {
        $this->writeRow(now()->subMinute()->format('Y-m-d\TH:i:sP'), times: 3);
        $other = Business::create(['name' => 'متجر آخر', 'type' => 'محل ورد', 'status' => 'نشط']);
        DB::table('settings')->insert(['business_id' => $other->id, 'key' => AccountingPolicies::PREFIX.BoutiqueAmountCap::POLICY, 'value' => now()->subMinute()->format('Y-m-d\TH:i:sP'), 'created_at' => now(), 'updated_at' => now()]);

        $this->assertOffAndNothingReached();
        $this->assertFalse(AccountingPolicies::on((int) $other->id, BoutiqueAmountCap::POLICY));
        $this->assertFalse(AccountingPolicies::registry()[BoutiqueAmountCap::POLICY]['available']);
    }
}
