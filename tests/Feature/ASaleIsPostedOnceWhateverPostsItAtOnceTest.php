<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Currency;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\Order;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Support\Books;
use App\Support\Ledger;
use App\Support\OrderStatus;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Support\RacesInRealProcesses;
use Tests\TestCase;

/**
 * ═══ بيعةٌ واحدة في الدفتر — ولو رحّلها أكثرُ من يدٍ في اللحظة نفسِها ═══
 *
 * `Books::recordSale` كانت تسأل «أللبيعة قيد؟» قبل أن تأخذ قفلَ المتجر — والقفلُ يُؤخذ في `Ledger::post`
 * بعدها. فيدان تسألان معًا، فتجيب كلٌّ «لا»، ثمّ تصطفّان على القفل وتكتب كلٌّ قيدَيها: الإيرادُ والضريبةُ
 * وتكلفةُ البضاعة مرّتين. ويقع ذلك حين يُشغَّل `finance:post-missing-sales` بيدٍ وقتَ عمله المجدول
 * (`withoutOverlapping` يحرس المجدولَ من نفسه وحده)، أو حين يصحّح أحدٌ فاتورةً لم تُرحَّل والأمرُ يعمل.
 *
 * وصار السؤالُ يُسأل تحت قفل المتجر نفسِه الذي يُصفّ كلَّ كتابةٍ في الدفتر. والأمرُ يقرأ الطلبَ ثانيةً تحت
 * القفل قبل أن يرحّله: طلبٌ أُلغي أو رُحّل بعد أن قُرئت القائمة لا يُرحَّل منها.
 *
 * عمليّاتٌ حقيقيّة باتّصالاتٍ مستقلّة (`RacesInRealProcesses`) — فيُثبَت على PostgreSQL وحدها.
 * وكلُّ قيدٍ يُبطَّأ داخل المعاملة (حدثُ `creating`) فيتّسع ما بين السؤال والالتزام: بلا الإصلاح تسقط
 * هذه الاختباراتُ في كلّ تشغيل لا مصادفةً.
 */
class ASaleIsPostedOnceWhateverPostsItAtOnceTest extends TestCase
{
    use DatabaseTruncation;
    use RacesInRealProcesses;

    /** يُبطّئ كلَّ قيدٍ تكتبه اليدُ — داخل معاملته، بعد أن أخذ القفل */
    private const SLOW = 'App\Models\JournalEntry::creating(function () { usleep(150000); });';

    private Business $shop;

    /** @var list<int> */
    private array $orders = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->skipUnlessPostgres();
        app()->setLocale('ar');

        $this->shop = Business::create(['name' => 'متجر التزامن', 'type' => 'محل ورد', 'status' => 'نشط']);
        Currency::create(['business_id' => $this->shop->id, 'code' => 'OMR', 'name' => 'ريال', 'symbol' => 'ر.ع', 'rate' => 1, 'is_base' => true, 'active' => true]);
        Ledger::seedChart($this->shop->id);
        $branch = Branch::create(['business_id' => $this->shop->id, 'name' => 'الرئيسي']);
        $owner = User::create(['business_id' => $this->shop->id, 'name' => 'المالك', 'email' => 'owner@posted-once.om', 'password' => bcrypt('x'), 'role' => 'admin', 'status' => 'نشط']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_enabled', 'value' => '1']);
        Setting::create(['business_id' => $this->shop->id, 'key' => 'vat_rate', 'value' => '5']);
        $rose = Product::create(['business_id' => $this->shop->id, 'name' => 'وردة', 'price' => 2.5, 'cost' => 1, 'quantity' => 500, 'tracks_stock' => true, 'active' => true]);
        $vase = Product::create(['business_id' => $this->shop->id, 'name' => 'مزهريّة', 'price' => 7.25, 'cost' => 3.125, 'quantity' => 500, 'tracks_stock' => true, 'active' => true]);

        /*
         * بيعاتٌ مضت بلا قيدها كما تمضي في الإنتاج: الدفاترُ ردّته (`LedgerRefused`) والصندوقُ أمضاها.
         * ورقةُ الإيراد مغلقةٌ لحظةَ البيع ثمّ تُفتح — فيبقى استدراكُها لأمر الليل.
         */
        $this->salesAccount(false);
        $this->actingAs($owner)->withSession(['current_branch' => $branch->id]);
        foreach (range(1, 6) as $i) {
            $this->postJson('/pos/checkout', [
                'items' => [
                    ['id' => $rose->id, 'name' => 'وردة', 'qty' => $i, 'price' => 2.5],
                    ['id' => $vase->id, 'name' => 'مزهريّة', 'qty' => 1 + $i % 2, 'price' => 7.25],
                ],
                'payment_method' => $i % 3 === 0 ? 'بطاقة' : 'نقدي', 'client_uuid' => 'posted-once-'.$i,
            ])->assertOk();
        }
        $this->salesAccount(true);

        $this->orders = Order::where('business_id', $this->shop->id)->orderBy('id')->pluck('id')->all();
        $this->assertCount(6, $this->orders);
        $this->assertSame(0, JournalEntry::where('business_id', $this->shop->id)->where('sourceable_type', Order::class)->count(), 'الضابط: البيعاتُ بلا قيد');
    }

    protected function tearDown(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    private function salesAccount(bool $active): void
    {
        DB::table('accounts')->where('business_id', $this->shop->id)->where('system_key', 'sales')->update(['active' => $active]);
    }

    private function command(): string
    {
        return self::SLOW."\n"
            .'Illuminate\Support\Facades\Artisan::call("finance:post-missing-sales", ["--business" => $ids["shop"]]);'."\n"
            .'return "ran:".Illuminate\Support\Facades\Artisan::output();';
    }

    /** ما تفعله شاشةُ التصحيح بعد العكس (`OrderCorrection::syncBooks`) — الطلبُ مقروءًا من جديد ثمّ الباب نفسه */
    private function door(): string
    {
        return self::SLOW."\n"
            .'foreach (array_reverse($ids["orders"]) as $id) { App\Support\Books::recordSale(App\Models\Order::find($id)->fresh(["items.addons"])); }'."\n"
            .'return "ran:door";';
    }

    /** @param list<string> $outs */
    private function assertEveryHandFinished(array $outs): void
    {
        foreach ($outs as $out) {
            $this->assertStringStartsWith('ran:', $out, 'يدٌ لم تُتمّ: '.$out);
            $this->assertStringNotContainsString('40P01', $out, 'جمود: '.$out);
            $this->assertStringNotContainsStringIgnoringCase('deadlock', $out, 'جمود: '.$out);
        }
    }

    /**
     * ما يُفترض أن يكون في الدفتر: الطلبُ نفسُه — بالقاعدة التي يحسب بها `recordSale` — مرّةً لكلّ طلب.
     *
     * @return array{revenue: float, tax: float, cost: float, sales: int, costs: int}
     */
    private function expected(array $ids): array
    {
        $e = ['revenue' => 0.0, 'tax' => 0.0, 'cost' => 0.0, 'sales' => 0, 'costs' => 0];
        foreach (Order::whereIn('id', $ids)->get() as $order) {
            $e['revenue'] += round((float) $order->subtotal - (float) $order->discount + (float) $order->delivery_fee, 3);
            $e['tax'] += round((float) $order->tax, 3);
            $cost = round(Books::costOf($order), 3);
            $e['cost'] += $cost;
            $e['sales']++;
            $e['costs'] += $cost > 0 ? 1 : 0;
        }

        return array_map(fn ($v) => is_float($v) ? round($v, 3) : $v, $e);
    }

    /**
     * صافي الدفتر على هذه الطلبات — والعكسُ وأصلُه يتقابلان، فتصحيحٌ عكس ثمّ رحّل يُقرأ بما صار إليه.
     *
     * @return array{revenue: float, tax: float, cost: float, sales: int, costs: int}
     */
    private function ledger(array $ids): array
    {
        $net = fn (string $key, string $plus, string $minus) => round((float) JournalLine::query()
            ->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->join('accounts', 'accounts.id', '=', 'journal_lines.account_id')
            ->where('journal_entries.business_id', $this->shop->id)
            ->where('journal_entries.sourceable_type', Order::class)
            ->whereIn('journal_entries.sourceable_id', $ids)
            ->where('accounts.system_key', $key)
            ->sum(DB::raw("journal_lines.{$plus} - journal_lines.{$minus}")), 3);
        $live = fn (string $source) => JournalEntry::where('business_id', $this->shop->id)
            ->where('sourceable_type', Order::class)->whereIn('sourceable_id', $ids)->where('source', $source)
            ->whereNull('reversed_at')->whereNull('reverses_id')->count();

        return [
            'revenue' => $net('sales', 'credit', 'debit'), 'tax' => $net('tax_payable', 'credit', 'debit'), 'cost' => $net('cogs', 'debit', 'credit'),
            'sales' => $live(Books::SALE), 'costs' => $live(Books::SALE_COST),
        ];
    }

    private function assertEachSalePostedOnce(array $ids): void
    {
        $expected = $this->expected($ids);
        $this->assertGreaterThan(0, $expected['tax'], 'الضابط: في البيعات ضريبة');
        $this->assertSame($expected, $this->ledger($ids), 'الدفترُ لا يساوي البيعاتِ مرّةً واحدة');

        // ولكلّ طلبٍ قيدُ إيرادٍ واحد — لا مجموعٌ يتوازن بزيادةٍ هنا ونقصٍ هناك
        foreach ($ids as $id) {
            $this->assertSame(1, JournalEntry::where('sourceable_type', Order::class)->where('sourceable_id', $id)
                ->where('source', Books::SALE)->whereNull('reversed_at')->whereNull('reverses_id')->count(), "الطلب {$id}: قيدُ إيرادٍ حيٌّ ليس واحدًا");
        }
        $this->assertTrue(Ledger::trialBalance($this->shop->id)['balanced']);
    }

    public function test_four_runs_of_the_nightly_command_at_once_post_each_sale_once(): void
    {
        $outs = $this->raceInProcesses(array_fill(0, 4, $this->command()), ['shop' => $this->shop->id]);

        $this->assertEveryHandFinished($outs);
        $this->assertEachSalePostedOnce($this->orders);
    }

    public function test_the_command_and_the_correction_door_on_the_same_sales_post_each_once(): void
    {
        $outs = $this->raceInProcesses([$this->command(), $this->door()], ['shop' => $this->shop->id, 'orders' => $this->orders]);

        $this->assertEveryHandFinished($outs);
        $this->assertEachSalePostedOnce($this->orders);
    }

    /**
     * والتصحيحُ الحقيقيّ بأقفاله كلِّها — الطلب، ثمّ البند، ثمّ الرفّ، ثمّ المتجر — على بيعةٍ لم تُرحَّل
     * («فاتورةٌ لم يكن لها قيدٌ أصلًا تكسب واحدًا»، `OrderCorrection::syncBooks`) والأمرُ يعمل.
     *
     * يبدأ التصحيحُ أوّلًا ويتمهّل بعد أن حرّك الرفّ (فصار يحمل صفَّ المتجر بمفتاحه) وقبل أن يرحّل. والأمرُ
     * يبدأ بعده فيقرأ قائمتَه والطلبُ فيها (التصحيحُ لم يلتزم)، ثمّ يبلغ الطلبَ نفسَه أوّلًا وهو في منتصفه.
     * فيُرحَّل الطلبُ مرّةً واحدة — بالكمّيّة الجديدة — ولا جمود.
     */
    public function test_the_command_and_a_real_correction_of_an_unposted_sale_post_it_once(): void
    {
        $edited = $this->orders[0];
        $correct = 'App\Models\OrderItem::updating(function ($i) { if ($i->isDirty("quantity")) { usleep(1500000); } });'."\n"
            .'$o = App\Models\Order::find($ids["order"]); $item = $o->items()->orderBy("id")->first();'."\n"
            .'App\Support\OrderCorrection::setQuantity($o, $item, (int) $item->quantity + 1, "زاد واحدة والأمرُ يعمل"); return "ran:correct";';
        $outs = $this->raceInProcesses([$correct, $this->command()], ['shop' => $this->shop->id, 'order' => $edited], [], [0.0, 0.6]);

        $this->assertEveryHandFinished($outs);
        $this->assertStringContainsString('6 فاتورة بلا قيد', $outs[1], 'الضابط: الطلبُ في قائمة الأمر');
        $this->assertSame(1 + 1, (int) Order::find($edited)->items()->orderBy('id')->value('quantity'), 'الضابط: وقع التصحيح');
        $this->assertEachSalePostedOnce($this->orders);
    }

    public function test_the_same_sale_submitted_three_times_at_once_is_posted_once(): void
    {
        $one = [$this->orders[2]];
        $body = self::SLOW."\n".'App\Support\Books::recordSale(App\Models\Order::find($ids["orders"][0])); return "ran:repeat";';
        $outs = $this->raceInProcesses(array_fill(0, 3, $body), ['orders' => $one]);

        $this->assertEveryHandFinished($outs);
        $this->assertEachSalePostedOnce($one);

        // ومرّةً رابعةً بعدها — كما كان: لا شيء
        Books::recordSale(Order::find($one[0]));
        $this->assertEachSalePostedOnce($one);
    }

    /**
     * والأمرُ يقرأ قائمتَه مرّةً ثمّ يمرّ عليها قيدًا قيدًا. وطلبٌ أُلغي بينهما (بلا قيدٍ يُعكس — لم يكن له قيد)
     * كان يُرحَّل من القائمة القديمة: إيرادٌ لبيعةٍ أُلغيت. فالطلبُ يُقرأ ثانيةً تحت القفل بشرط القائمة نفسِه.
     *
     * يبدأ الإلغاءُ أوّلًا ويتمهّل وهو يحمل قفلَ المتجر، قبل أن يلتزم «ملغي». والأمرُ يقرأ قائمتَه وقتها
     * (فالطلبُ فيها) ثمّ يبلغه أوّلًا. والقراءةُ قبل القفل ترى «مكتمل» — فلا بدّ أن تكون تحته.
     */
    public function test_a_sale_cancelled_while_the_command_runs_is_not_posted(): void
    {
        $gone = $this->orders[0];
        $cancel = 'App\Models\Order::updating(function ($o) { if ($o->isDirty("status") && $o->status === App\Support\OrderStatus::CANCELLED) { usleep(1500000); } });'."\n"
            .'App\Support\OrderCorrection::cancel(App\Models\Order::find($ids["order"]), "أُلغي والأمرُ يعمل"); return "ran:cancel";';
        $outs = $this->raceInProcesses([$cancel, $this->command()], ['shop' => $this->shop->id, 'order' => $gone], [], [0.0, 0.6]);

        $this->assertEveryHandFinished($outs);
        // الضابط: قرأ الأمرُ قائمتَه والطلبُ فيها — فالإلغاءُ التزم بين القراءة والدور
        $this->assertStringContainsString('6 فاتورة بلا قيد', $outs[1]);
        $this->assertSame(OrderStatus::CANCELLED, Order::find($gone)->status);
        $this->assertSame(0, JournalEntry::where('sourceable_type', Order::class)->where('sourceable_id', $gone)
            ->whereNull('reversed_at')->whereNull('reverses_id')->count(), 'بيعةٌ أُلغيت صار لها قيدٌ حيّ');
        $this->assertEachSalePostedOnce(array_values(array_diff($this->orders, [$gone])));
    }
}
