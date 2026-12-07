<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Product;
use App\Support\Search;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * قاعدةُ البحث الواحدة — في الذاكرة وفي القاعدة، على SQLite وعلى PostgreSQL.
 *
 * الأمثلةُ من `tests/fixtures/search-fold.json`، ويقرؤها اختبارُ الواجهة
 * (`tests/js/one-search-rule-reads-both-languages.test.ts`) كما هي. فإن
 * افترقت قاعدةُ الخادم عن قاعدة الواجهة سقط أحدُهما — وإن افترق الاستعلامُ
 * عن الذاكرة سقط هذا.
 */
class OneSearchRuleReadsBothLanguagesTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, mixed> */
    private static function cases(): array
    {
        return json_decode((string) file_get_contents(base_path('tests/fixtures/search-fold.json')), true, 512, JSON_THROW_ON_ERROR);
    }

    private function shop(): Business
    {
        return Business::create(['name' => 'متجر البحث', 'status' => 'نشط']);
    }

    /** @param  array<int, string|null>  $fields  [الاسم، الإنجليزيّ، الرمز، الباركود] */
    private function product(Business $shop, array $fields): Product
    {
        return Product::create([
            'business_id' => $shop->id,
            'name' => $fields[0] ?? 'صنف',
            'name_en' => $fields[1] ?? null,
            'sku' => $fields[2] ?? null,
            'barcode' => $fields[3] ?? null,
            'price' => 1, 'cost' => 0, 'quantity' => 0, 'active' => true,
        ]);
    }

    public function test_the_text_is_folded_for_matching_exactly_as_the_screen_folds_it(): void
    {
        foreach (self::cases()['fold'] as [$typed, $folded]) {
            $this->assertSame($folded, Search::fold($typed), "«{$typed}»");
        }
    }

    public function test_every_word_is_found_in_some_field_in_memory(): void
    {
        foreach (self::cases()['match'] as [$query, $fields, $expected]) {
            $this->assertSame($expected, Search::matches($query, ...$fields), "«{$query}» في ".json_encode($fields, JSON_UNESCAPED_UNICODE));
        }
    }

    public function test_the_query_finds_exactly_what_memory_finds_on_this_engine(): void
    {
        $shop = $this->shop();

        foreach (self::cases()['match'] as [$query, $fields, $expected]) {
            if (($fields[0] ?? null) === null) {
                continue; // الاسمُ لا يُترك فارغًا في القاعدة
            }
            $p = $this->product($shop, $fields);

            $found = Search::match(Product::whereKey($p->id), ['name', 'name_en', 'sku', 'barcode'], $query)->exists();

            $this->assertSame($expected, $found, "«{$query}» في ".json_encode($fields, JSON_UNESCAPED_UNICODE).' على '.Product::query()->getConnection()->getDriverName());
        }
    }

    public function test_the_exact_code_comes_first_then_the_exact_name_then_its_start(): void
    {
        $shop = $this->shop();

        foreach (self::cases()['rank'] as [$query, $codes, $names, $expected]) {
            $p = $this->product($shop, [$names[0], $names[1] ?? null, $codes[0] ?? null, $codes[1] ?? null]);
            $q = Product::whereKey($p->id);
            [$sql, $bindings] = Search::rankSql($q, ['sku', 'barcode'], ['name', 'name_en'], $query);

            $this->assertSame($expected, (int) $q->selectRaw("{$sql} as r", $bindings)->value('r'), "«{$query}»");
        }
    }

    public function test_the_stored_name_is_never_touched(): void
    {
        $shop = $this->shop();
        $typed = ['  Flower Bag وَرْدَة ٢  ', 'Mohammed 2', 'SKU_١٢', null];
        $p = $this->product($shop, $typed);

        Search::match(Product::where('business_id', $shop->id), ['name', 'name_en', 'sku'], 'ورده 2')->get();

        $this->assertDatabaseHas('products', ['id' => $p->id, 'name' => $typed[0], 'name_en' => $typed[1], 'sku' => $typed[2]]);
    }

    public function test_the_words_stay_inside_this_shop(): void
    {
        $ours = $this->shop();
        $theirs = Business::create(['name' => 'متجر الجار', 'status' => 'نشط']);
        $mine = $this->product($ours, ['باقة ورد', 'Rose']);
        $this->product($theirs, ['باقة ورد', 'Rose']);

        $ids = Search::match(Product::where('business_id', $ours->id), ['name', 'name_en'], 'rose باقه')->pluck('id')->all();

        $this->assertSame([$mine->id], $ids, 'كلمةٌ بـ«أو» أفلتت من قيد المتجر');
    }

    public function test_a_word_that_is_only_a_wildcard_finds_only_itself(): void
    {
        $shop = $this->shop();
        $this->product($shop, ['باقة ورد']);
        $pct = $this->product($shop, ['خصم 50%']);

        $this->assertSame([$pct->id], Search::match(Product::where('business_id', $shop->id), ['name'], '%')->pluck('id')->all());
        $this->assertSame([], Search::match(Product::where('business_id', $shop->id), ['name'], '_')->pluck('id')->all());
    }
}
