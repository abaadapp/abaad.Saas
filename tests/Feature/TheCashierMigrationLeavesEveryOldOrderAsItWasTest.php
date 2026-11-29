<?php

namespace Tests\Feature;

use App\Models\Business;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\TestCase;

/**
 * ‏هجرةُ «من باع بيعةَ الطابور» إضافةٌ وحدها: كلُّ طلبٍ قديم كما كان، حرفًا بحرف.
 *
 * تُعاد القاعدةُ إلى ما قبلها (`down`)، وتُكتب طلباتٌ بشكلها القديم، ويُؤخذ كلُّ
 * عمودٍ من كلّ صفٍّ كما خزّنته القاعدة — ثمّ تُجرى الهجرة. فلا يتغيّر عمودٌ
 * قديم ولا نوعُه ولا قيمتُه في أيّ صف، ولا يُستثنى عمودٌ من المقارنة. والأعمدةُ
 * الجديدة فارغةٌ في القديم: لم تُعرف يومئذٍ، ولا تُخمَّن.
 */
class TheCashierMigrationLeavesEveryOldOrderAsItWasTest extends TestCase
{
    use RefreshDatabase;

    private const FILE = '2026_12_10_100000_a_queued_sale_remembers_who_rang_it.php';

    private const ADDED = ['sent_by_user_id', 'till_ticket_id', 'attribution'];

    private function migration(): object
    {
        return require database_path('migrations/'.self::FILE);
    }

    /**
     * ‏كلُّ صفٍّ بهذه الأعمدة كما خزّنته القاعدة — نصًّا ونوعًا.
     *
     * PostgreSQL: `row(...)::text` يكتب القيمة كما خُزّنت (`2` غيرُ `2.000`).
     * SQLite: `quote()` و`typeof()` لكلّ عمود (العددُ غيرُ النصّ).
     */
    private function rows(array $columns): array
    {
        $quoted = array_map(fn ($c) => '"'.$c.'"', $columns);
        $raw = DB::connection()->getDriverName() === 'pgsql'
            ? '(row('.implode(', ', $quoted).'))::text'
            : implode(" || '|' || ", array_map(fn ($c) => "quote({$c}) || ':' || typeof({$c})", $quoted));

        return DB::table('orders')->orderBy('id')->selectRaw("id, {$raw} as raw")->pluck('raw', 'id')->all();
    }

    /** ‏أسماءُ الأعمدة بترتيبها في الجدول */
    private function names(): array
    {
        return array_map(fn ($c) => $c['name'], Schema::getColumns('orders'));
    }

    /** ‏أعمدةُ الجدول بأنواعها وما يقبل الفراغ وقيمها الافتراضيّة */
    private function shape(): array
    {
        $out = [];
        foreach (Schema::getColumns('orders') as $c) {
            $out[$c['name']] = [$c['type'], $c['nullable'], $c['default']];
        }
        ksort($out);

        return $out;
    }

    public function test_every_old_order_and_column_is_byte_identical_after_the_migration(): void
    {
        $this->migration()->down();
        $this->assertFalse(Schema::hasColumn('orders', 'attribution'));
        $this->assertFalse(Schema::hasTable('pos_till_tickets'));

        $shop = Business::create(['name' => 'متجر قديم', 'type' => 'عام', 'status' => 'نشط']);
        $old = $this->names();
        $base = ['business_id' => $shop->id, 'created_at' => '2026-11-01 10:00:00', 'updated_at' => '2026-11-01 10:00:00'];
        foreach ([
            ['number' => 'INV-OLD-1', 'customer_name' => 'عميل نقدي', 'employee_name' => 'أحمد', 'user_id' => 7, 'total' => 12.345, 'client_uuid' => 'old-q-1'],
            ['number' => 'INV-OLD-2', 'customer_name' => 'مريم', 'employee_name' => 'المالك', 'user_id' => null, 'total' => 0.5, 'client_uuid' => null],
            ['number' => 'INV-OLD-3', 'customer_name' => 'شركة', 'employee_name' => null, 'user_id' => 9, 'total' => 1000, 'client_uuid' => 'old-q-3'],
        ] as $row) {
            DB::table('orders')->insert(array_intersect_key($base + $row, array_flip($old)));
        }

        $before = $this->rows($old);
        $shapeBefore = $this->shape();
        $this->assertCount(3, $before);

        $this->migration()->up();

        // ‏الأعمدةُ القديمة كما كانت: نوعًا وفراغًا وقيمةً افتراضيّة — ولا جديدَ غيرُ الثلاثة
        $shapeAfter = $this->shape();
        foreach ($shapeBefore as $name => $shape) {
            $this->assertSame($shape, $shapeAfter[$name] ?? null, "العمود {$name} تغيّر");
        }
        $added = array_values(array_diff(array_keys($shapeAfter), array_keys($shapeBefore)));
        sort($added);
        $expected = self::ADDED;
        sort($expected);
        $this->assertSame($expected, $added, 'لا عمودَ جديدٌ غيرُ الثلاثة');
        foreach (self::ADDED as $name) {
            $this->assertTrue($shapeAfter[$name][1], "{$name} يقبل الفراغ");
            $this->assertNull($shapeAfter[$name][2], "{$name} بلا قيمةٍ افتراضيّة");
        }

        // ‏وكلُّ صفٍّ قديم: كلُّ عمودٍ قديمٍ حرفًا بحرف، والجديدةُ فارغة
        $this->assertSame($before, $this->rows($old), 'لا صفَّ قديمًا تغيّر');
        $this->assertSame(array_fill_keys(array_keys($before), implode('|', array_fill(0, 3, DB::connection()->getDriverName() === 'pgsql' ? '' : 'NULL:null'))),
            DB::connection()->getDriverName() === 'pgsql'
                ? array_map(fn ($r) => str_replace(['(', ')', ','], ['', '', '|'], $r), $this->rows(self::ADDED))
                : $this->rows(self::ADDED), 'والأعمدةُ الجديدة فارغةٌ في كلّ صفٍّ قديم');
    }

    /**
     * ‏ما يُرفض الرجوعُ لأجله: كلُّ عمودٍ وحده، وصفُّ تذكرة.
     *
     * @return array<string, array{0: string}>
     */
    public static function evidence(): array
    {
        return [
            'المرسل وحده' => ['sent_by_user_id'],
            'التذكرة وحدها' => ['till_ticket_id'],
            'طريقة المعرفة وحدها' => ['attribution'],
            'صفّ تذكرة وحده' => ['ticket_row'],
        ];
    }

    /**
     * ‏الرجوعُ (`down`) لا يمحو شاهدًا: يُرفض قبل أن يُمسّ شيء، ويبقى كلُّ شيءٍ كما كان.
     */
    #[DataProvider('evidence')]
    public function test_rolling_back_is_refused_while_any_column_or_ticket_holds_evidence_and_nothing_changes(string $what): void
    {
        $shop = Business::create(['name' => 'متجر الرجوع', 'type' => 'عام', 'status' => 'نشط']);
        $order = ['business_id' => $shop->id, 'number' => 'INV-RB-1', 'customer_name' => 'عميل نقدي', 'total' => 5, 'created_at' => now(), 'updated_at' => now()];
        if ($what === 'ticket_row') {
            DB::table('pos_till_tickets')->insert([
                'business_id' => $shop->id, 'user_id' => 1, 'cashier_id' => 1, 'nonce' => str_repeat('n', 40),
                'issued_at' => now(), 'expires_at' => now()->addDay(), 'created_at' => now(), 'updated_at' => now(),
            ]);
        } else {
            $order[$what] = $what === 'attribution' ? 'unverified' : 7;
        }
        DB::table('orders')->insert(array_intersect_key($order, array_flip($this->names())));

        $all = $this->names();
        $before = $this->rows($all);
        $tickets = DB::table('pos_till_tickets')->count();

        try {
            $this->migration()->down();
            $this->fail('الرجوعُ مضى وفي القاعدة شاهدٌ: '.$what);
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('refusing', $e->getMessage());
        }

        $this->assertSame($all, $this->names(), 'لا عمودَ سقط');
        $this->assertTrue(Schema::hasTable('pos_till_tickets'), 'ولا جدول');
        $this->assertSame($before, $this->rows($all), 'ولا صفَّ تغيّر');
        $this->assertSame($tickets, DB::table('pos_till_tickets')->count(), 'ولا تذكرةَ مُحيت');
    }
}
