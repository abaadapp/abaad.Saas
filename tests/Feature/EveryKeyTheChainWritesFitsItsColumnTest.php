<?php

namespace Tests\Feature;

use App\Models\CustomerCreditNote;
use App\Models\CustomerInvoice;
use App\Support\EarnedPointsOnReturn;
use App\Support\FinancialCorrections;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * ما تكتبه هذه السلسلةُ في أعمدةٍ ذاتِ طولٍ لا يتجاوزُ طولَها — PostgreSQL تُنفّذ الطولَ وSQLite لا.
 *
 * سقط ٥ اختباراتٍ على PostgreSQL بـ`value too long for type character varying(64)` على `point_transactions.source_key`
 * (حدُّها ٦٤) وما يراه SQLite يمرّ. فهذا الاختبارُ يقرأ الطولَ الحقيقيَّ من المخطّط، ويكتب أطولَ المفاتيح الممكنة (أكبرُ معرّفٍ
 * صحيحٍ في كلّ موضع)، فلا يعتمد على أنّ قاعدةً بعينها تُنفّذه.
 */
class EveryKeyTheChainWritesFitsItsColumnTest extends TestCase
{
    use RefreshDatabase;

    /** العرضُ المعلَن في الهجرات — وعلى PostgreSQL يُقارَن بالمخطّط الحقيقيّ (SQLite لا تحفظ الطول) */
    private const DECLARED = [
        'point_transactions.source_key' => 64, 'financial_corrections.edit_token' => 64,
        'point_transactions.note' => 255, 'point_transactions.type' => 16,
        'customer_credit_notes.points_rule' => 8, 'activity_logs.description' => 255,
    ];

    private function width(string $table, string $column): int
    {
        $declared = self::DECLARED[$table.'.'.$column] ?? null;
        $this->assertNotNull($declared, "$table.$column غيرُ مُعلَن");

        if (\DB::getDriverName() === 'pgsql') {
            $c = collect(Schema::getColumns($table))->firstWhere('name', $column);
            preg_match('/\((\d+)\)/', (string) ($c['type'] ?? ''), $m);
            $this->assertSame($declared, (int) ($m[1] ?? 0), "عرضُ $table.$column في PostgreSQL ليس المعلَن");
        }

        return $declared;
    }

    private function reversalKey(int $invoice, int $note, int $order): string
    {
        $i = new CustomerInvoice();
        $i->id = $invoice;
        $n = new CustomerCreditNote();
        $n->id = $note;

        return (new \ReflectionMethod(EarnedPointsOnReturn::class, 'key'))->invoke(null, $i, $n, $order);
    }

    public function test_the_reversal_and_shortfall_keys_fit_even_for_the_largest_ids(): void
    {
        $width = $this->width('point_transactions', 'source_key');
        $this->assertSame(64, $width, 'تغيّر عرضُ العمود — راجع `EarnedPointsOnReturn::fit`');

        foreach ([[1, 1, 1], [999999, 999999, 999999], [PHP_INT_MAX, PHP_INT_MAX, PHP_INT_MAX]] as [$i, $n, $o]) {
            $key = $this->reversalKey($i, $n, $o);
            $this->assertLessThanOrEqual($width, strlen($key.':short'), "مفتاحُ العجز أطولُ من العمود: $key:short");
            $this->assertLessThanOrEqual($width, strlen($key));
        }

        // حتميٌّ: المفتاحُ نفسُه للمدخلات نفسِها، ومفتاحان مختلفان للمدخلين المختلفين
        $a = $this->reversalKey(PHP_INT_MAX, PHP_INT_MAX - 1, PHP_INT_MAX);
        $this->assertSame($a, $this->reversalKey(PHP_INT_MAX, PHP_INT_MAX - 1, PHP_INT_MAX));
        $this->assertNotSame($a, $this->reversalKey(PHP_INT_MAX, PHP_INT_MAX - 2, PHP_INT_MAX));
        // والمعتادُ يبقى مقروءًا لا يُجزَّأ
        $this->assertSame('cinv:12:earned:cn:34:o56', $this->reversalKey(12, 34, 56));
    }

    public function test_the_correction_shortfall_key_fits(): void
    {
        $width = $this->width('point_transactions', 'source_key');

        $this->assertLessThanOrEqual($width, strlen(EarnedPointsOnReturn::fit('order:'.PHP_INT_MAX.':cs:'.PHP_INT_MAX)));
        $this->assertSame('order:7:cs:2', EarnedPointsOnReturn::fit('order:7:cs:2'));
    }

    public function test_the_credit_note_form_token_fits_the_approval_request_column_and_stays_unique(): void
    {
        $width = $this->width('financial_corrections', 'edit_token');

        // النموذجُ يقبل رمزًا حتى ٦٤ حرفًا (`max:64`) ويسبقه «credit-note:»
        $long = str_repeat('a', 64);
        $token = FinancialCorrections::creditNoteToken($long);
        $this->assertLessThanOrEqual($width, strlen($token));
        $this->assertSame($token, FinancialCorrections::creditNoteToken($long));
        $this->assertNotSame($token, FinancialCorrections::creditNoteToken(str_repeat('a', 63).'b'));
        // وما يتّسع يبقى كما هو (توأمُه يُعرف به)
        $this->assertSame('credit-note:abc', FinancialCorrections::creditNoteToken('abc'));
    }

    public function test_the_text_columns_the_chain_writes_are_wide_enough_for_their_longest_text(): void
    {
        // `point_transactions.note` (نصٌّ مقصوصٌ إلى ٢٥٠) و`type` (redeem) و`customer_credit_notes.points_rule` ('earned')
        $this->assertGreaterThanOrEqual(250, $this->width('point_transactions', 'note'));
        $this->assertGreaterThanOrEqual(strlen('redeem'), $this->width('point_transactions', 'type'));
        $this->assertGreaterThanOrEqual(strlen(CustomerCreditNote::POINTS_EARNED), $this->width('customer_credit_notes', 'points_rule'));
        $this->assertGreaterThanOrEqual(250, $this->width('activity_logs', 'description'));
    }
}
