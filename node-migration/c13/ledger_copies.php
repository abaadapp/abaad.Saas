<?php
// C13 — the reference side of c13/ledger_copies.mjs.  --fixtures writes the entries once through Ledger::post; otherwise answers the cases on stdin, each in a rolled-back transaction.
require __DIR__.'/../t4/boot.php';
use App\Models\{Expense, JournalEntry};
use App\Support\Ledger;
use Illuminate\Support\Facades\DB;
if (($argv[1] ?? '') === '--fixtures') {
    $two = [['account' => 'cash', 'debit' => 5.125, 'memo' => 'م'], ['account' => 'sales', 'credit' => 5.125]];
    $exp = fn () => Expense::create(['business_id' => 1, 'branch_id' => 1, 'reference' => 'C13-'.bin2hex(random_bytes(4)), 'type' => 'إيجار', 'amount' => 1, 'method' => 'نقدي', 'status' => 'مدفوع', 'spent_at' => '2026-12-10']);
    $e = []; $live = $exp(); $gone = $exp();
    $e['plain'] = Ledger::post(1, 'قيدٌ بلا مستند', $two, null, 'يدوي', 1, 1)->id;
    $e['long'] = Ledger::post(1, mb_substr(str_repeat('وصفٌ طويل 🌹 ', 40), 0, 250), $two, null, 'مصدرٌ طويلٌ جدًّا للتجربة هنا', null, null)->id;
    $e['doc'] = Ledger::post(1, 'مستندٌ قائم', $two, null, 'مصروفات', 1, 1, $live)->id;
    $e['deleted-doc'] = Ledger::post(1, 'مستندٌ محذوف', $two, null, 'مصروفات', 1, 1, $gone)->id; $gone->delete();
    $e['reversed'] = Ledger::post(1, 'معكوسٌ من قبل', $two, null, 'يدوي', 1, 1)->id; Ledger::reverse(JournalEntry::find($e['reversed']));
    echo json_encode($e), "\n"; exit;
}
$show = function (?int $id, ?int $of) {
    if (! $id) return null;
    $r = (array) DB::selectOne('select branch_id, entry_date::text, description, source, sourceable_type, sourceable_id, created_by, posted, reverses_id from journal_entries where id = ?', [$id]);
    $r['lines'] = array_map(fn ($l) => (array) $l, DB::select('select account_id, debit::text, credit::text, memo from journal_lines where journal_entry_id = ? order by id', [$id]));
    if ($of) $r['original_reversed'] = DB::selectOne('select reversed_at is not null r from journal_entries where id = ?', [$of])->r;
    return $r;
};
while (($l = fgets(STDIN)) !== false) {
    $c = json_decode($l, true); app()->setLocale($c['locale'] ?? 'ar'); DB::beginTransaction();
    foreach ($c['before'] ?? [] as $sql) DB::statement($sql);
    try {
        $out = $c['fn'] === 'reverse' ? $show(Ledger::reverse(JournalEntry::find($c['entry']), null, 1, $c['reason'])?->id, $c['entry'])
            : $show(Ledger::post(1, $c['description'], $c['lines'], isset($c['date']) ? Illuminate\Support\Carbon::parse($c['date']) : null, $c['source'], 1, 1)->id, null);
    } catch (Throwable $t) { $out = ['refused' => class_basename($t), 'message' => $t->getMessage()]; }
    while (DB::transactionLevel()) DB::rollBack();
    echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), "\n";
}
