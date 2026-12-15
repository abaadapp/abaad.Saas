<?php

namespace App\Support;

use App\Models\Branch;
use App\Models\BranchStock;
use App\Models\Business;
use App\Models\CustomerInvoice;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\StockAdjustment;
use App\Models\StockCount;
use App\Models\StockCountLine;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * جردٌ معتمدٌ لفرع — الأساسُ الذي يُبنى عليه تشغيلُ `invoice_stock` (#392).
 *
 * يمتدّ على الجرد القائم (`applyStocktake`) ولا يستبدله: الجردُ السريع يبقى كما هو ولا يؤهّل للتشغيل.
 * هنا: عدٌّ بلا أثر (سطورٌ بلقطة دفترٍ لحظةَ كلّ إدخال) ← مراجعةٌ بسببٍ لكلّ فرق ← اعتمادٌ يطبّق الفرقَ
 * ويقيّده في معاملةٍ واحدة ← تشغيلُ السياسة (يربط الجردَ بلحظتها).
 *
 * الأسباب (لا افتراضيّ): unrecorded_cost (5100 بسقف الفواتير المطابقة والباقي 5120) · damage · loss (5120) ·
 * surplus (زيادةٌ غير مفسَّرة: مدين 1400 دائن 5120) · opening (رصيدٌ افتتاحيّ حيث الدفتري صفر: 3150).
 */
final class StockCounts
{
    /** أطولُ ما يفصل بدءَ الجرد عن تشغيل السياسة — بعده يُعاد */
    public const HOURS = 72;

    public const OWN_LOSS = ['unrecorded_cost', 'damage', 'loss'];

    /* ═══════════ القراءة ═══════════ */

    /** الأساسُ الحيّ لفرع: جردٌ اعتُمد وصار أساسَ التشغيل ولم يُسحب */
    public static function baseline(int $businessId, ?int $branchId): ?StockCount
    {
        return StockCount::where('business_id', $businessId)->where('branch_id', $branchId)
            ->where('status', StockCount::APPROVED)->whereNotNull('activated_at')->whereNull('retired_at')
            ->latest('id')->first();
    }

    /** فروعُ المتجر التي يُعدّ كلٌّ منها — `[null]` لمتجرٍ بلا فروع */
    public static function branchIds(int $businessId): array
    {
        $ids = Branch::where('business_id', $businessId)->orderBy('id')->pluck('id')->map(fn ($i) => (int) $i)->all();

        return $ids === [] ? [null] : $ids;
    }

    /**
     * أمجمَّدٌ إصدارُ الفواتير اليدويّة في هذا الفرع؟ — من بدء جردٍ إلى تشغيل السياسة (72 ساعة كحدّ أعلى).
     * بعد التشغيل لا تجميد: لقطةُ كلّ سطرٍ تكفي.
     */
    public static function frozen(int $businessId, ?int $branchId): bool
    {
        // سياسةٌ غيرُ متاحةٍ أو موقوفة: لا شيءَ يُجمَّد — الشاشةُ لا تغيّر طريقَ أحدٍ ما دامت السياسةُ مغلقة
        if (! AccountingPolicies::available(InvoiceStock::KEY) || AccountingPolicies::killed(InvoiceStock::KEY) || InvoiceStock::on($businessId)) {
            return false;
        }

        return StockCount::where('business_id', $businessId)->where('branch_id', $branchId)
            ->whereIn('status', [StockCount::COUNTING, StockCount::APPROVED])
            ->whereNull('activated_at')->whereNull('retired_at')
            ->where('started_at', '>=', now()->subHours(self::HOURS))->exists();
    }

    /**
     * ما ينقص قبل تشغيل السياسة — نصوصٌ للشاشة والخادم معًا. فارغةٌ = جاهز.
     *
     * @return list<string>
     */
    public static function activationMissing(int $businessId): array
    {
        $missing = [];
        foreach (self::branchIds($businessId) as $branchId) {
            $name = $branchId === null ? __('المتجر') : (string) Branch::where('business_id', $businessId)->whereKey($branchId)->value('name');
            $counts = StockCount::where('business_id', $businessId)->where('branch_id', $branchId)->whereNull('retired_at')->whereNull('activated_at')
                ->where('started_at', '>=', now()->subHours(self::HOURS))->get();

            if ($counts->contains('status', StockCount::COUNTING)) {
                $missing[] = __('جردُ «:b» لم يُعتمد بعد — راجع الفروق واعتمده.', ['b' => $name]);
            } elseif (! $counts->contains('status', StockCount::APPROVED)) {
                $missing[] = __('لا جردَ معتمدًا حديثًا (خلال :h ساعة) لـ«:b» — ابدأ جردًا واعتمده.', ['b' => $name, 'h' => self::HOURS]);
            }
        }

        return $missing;
    }

    /* ═══════════ العدّ ═══════════ */

    public static function start(User $by, ?int $branchId): StockCount
    {
        $bid = (int) $by->business_id;
        if (! InvoiceStock::screenOpen()) {
            throw new AuthorizationException(__('بدءُ الجرد لمن يملك صلاحية الجرد.'));
        }
        if (! $by->may(Permissions::STOCK_COUNT)) {
            throw new AuthorizationException(__('بدءُ الجرد لمن يملك صلاحية الجرد.'));
        }
        if ($branchId === null ? Branch::where('business_id', $bid)->exists() : ! Branch::where('business_id', $bid)->whereKey($branchId)->exists()) {
            throw ValidationException::withMessages(['branch_id' => __('الفرع المحدد غير صالح.')]);
        }

        return DB::transaction(function () use ($bid, $branchId, $by) {
            Business::whereKey($bid)->lockForUpdate()->first();

            return StockCount::where('business_id', $bid)->where('branch_id', $branchId)->where('status', StockCount::COUNTING)->first()
                ?? StockCount::create(['business_id' => $bid, 'branch_id' => $branchId, 'status' => StockCount::COUNTING, 'started_at' => now(), 'created_by' => $by->id]);
        });
    }

    /**
     * يحفظ سطورًا: لقطةُ الدفتر تُؤخذ لحظةَ كلّ إدخال لا لحظةَ الانتهاء — فبيعٌ بعد العدّ لا يصير فرقًا كاذبًا.
     *
     * @param  array<int, array{counted: mixed, reason?: ?string}>  $rows  [معرّف المنتج => ...]
     */
    public static function saveLines(User $by, StockCount $count, array $rows): void
    {
        if (! $by->may(Permissions::STOCK_COUNT) || (int) $count->business_id !== (int) $by->business_id) {
            throw new AuthorizationException(__('العدُّ لمن يملك صلاحية الجرد.'));
        }
        $bid = (int) $count->business_id;

        DB::transaction(function () use ($rows, $count, $bid) {
            $fresh = StockCount::lockForUpdate()->findOrFail($count->id);
            if ($fresh->status !== StockCount::COUNTING) {
                throw ValidationException::withMessages(['count' => __('هذا الجرد لم يعد مفتوحًا للعدّ.')]);
            }
            $books = BranchStock::books($bid);
            foreach ($rows as $productId => $row) {
                $counted = $row['counted'] ?? null;
                if ($counted === null || $counted === '') {
                    continue;
                }
                $product = Product::where('business_id', $bid)->find((int) $productId);
                if (! $product || ! is_numeric($counted) || (int) $counted < 0) {
                    continue;
                }
                $book = (int) ($books[$product->id][(int) $fresh->branch_id] ?? ($fresh->branch_id === null ? (int) $product->quantity : 0));
                StockCountLine::updateOrCreate(
                    ['stock_count_id' => $fresh->id, 'product_id' => $product->id],
                    [
                        'counted_qty' => (int) $counted, 'book_qty' => $book, 'delta' => (int) $counted - $book, 'entered_at' => now(),
                        'kind' => $product->boutique_id ? 'consigned' : 'own',
                        'reason' => ($row['reason'] ?? null) ?: null,
                        'source_kind' => ($row['source_kind'] ?? null) ?: null,
                        'source_note' => ($row['source_note'] ?? null) ?: null,
                        'recounted' => array_key_exists('recounted', $row) && $row['recounted'] !== null && $row['recounted'] !== '' ? filter_var($row['recounted'], FILTER_VALIDATE_BOOLEAN) : null,
                        'approver_name' => ($row['approver_name'] ?? null) ?: null,
                    ],
                );
            }
        });
    }

    public static function void(User $by, StockCount $count): void
    {
        if (! $by->may(Permissions::STOCK_COUNT) || (int) $count->business_id !== (int) $by->business_id) {
            throw new AuthorizationException(__('العدُّ لمن يملك صلاحية الجرد.'));
        }
        StockCount::where('id', $count->id)->where('status', StockCount::COUNTING)->update(['status' => StockCount::VOID, 'updated_at' => now()]);
    }

    /* ═══════════ الاعتماد ═══════════ */

    /** أسبابُ الزيادة (لا يوجد افتراضيّ): افتتاحيّ بدليلٍ كامل، أو زيادةٌ غيرُ مفسَّرةٍ بسجلّ تحقيق، أو مشتريات قُيّدت مصروفًا */
    public const GAIN_REASONS = ['opening', 'surplus', 'prior_expense'];

    public const OPENING_SOURCES = ['purchase_invoice', 'owner_declaration', 'in_kind'];

    /**
     * يعتمد الجرد: يطبّق فرقَ كلّ سطرٍ عن لقطته (لا «المعدود يصير الرصيد») ويقيّده بسببه، في معاملةٍ واحدة.
     * لمن يملك `stock.countApprove` (غيرُ العدّ `stock.count` وغيرُ تشغيل السياسة `ACCOUNTING_POLICY_TOGGLE`)، بملاحظةٍ تسمّي المحاسبَ المعتمِد.
     *
     * @throws AuthorizationException|ValidationException
     */
    public static function approve(User $by, StockCount $count, string $note): StockCount
    {
        $bid = (int) $count->business_id;
        if ((int) $by->business_id !== $bid || ! $by->may(Permissions::STOCK_COUNT_APPROVE)) {
            throw new AuthorizationException(__('اعتمادُ الجرد لمن مُنح صلاحية اعتماد الجرد.'));
        }
        if (mb_strlen(trim($note)) < 3) {
            throw ValidationException::withMessages(['note' => __('اكتب اسم المحاسب الذي اعتمد الجرد.')]);
        }

        return DB::transaction(function () use ($by, $count, $bid, $note) {
            // الرفوفُ بترتيب الرقم قبل المتجر — ترتيبُ الأقفال المعتمد
            $productIds = StockCountLine::where('stock_count_id', $count->id)->pluck('product_id')->map(fn ($i) => (int) $i)->all();
            sort($productIds);
            StockLedger::lockShelves($bid, $productIds);
            Business::whereKey($bid)->lockForUpdate()->first();

            $count = StockCount::lockForUpdate()->findOrFail($count->id);
            if ($count->status !== StockCount::COUNTING) {
                throw ValidationException::withMessages(['count' => __('هذا الجرد لم يعد مفتوحًا.')]);
            }

            $lines = StockCountLine::where('stock_count_id', $count->id)->orderBy('product_id')->get();
            $products = Product::where('business_id', $bid)->whereIn('id', $lines->pluck('product_id'))->get()->keyBy('id');
            $eligible = self::eligible($bid, $count);
            $branch = $count->branch_id === null ? null : Branch::find($count->branch_id);

            // التحقّق كلُّه قبل أيّ كتابة: لا جردَ فارغٌ يتجاوز الشروط ورفُّه فيه بضاعة
            self::assertComplete($bid, $count, $lines);
            foreach ($lines as $l) {
                $l->reason = self::checkReason($l, $products->get($l->product_id), $count);
            }
            self::assertOpeningCap($bid, $lines, $products);

            $sums = ['covered' => 0.0, 'loss' => 0.0, 'gain' => 0.0, 'opening' => 0.0, 'prior' => 0.0];
            $serial = (int) substr(StockAdjustment::nextNumber($bid), 3);
            $label = $branch?->name ?? __('المتجر');
            $alloc = [];

            foreach ($lines as $l) {
                if ($l->delta === 0) {
                    continue;
                }
                $product = $products->get($l->product_id);
                $delta = (int) $l->delta;
                BranchStock::ensureAllocated($bid, $product->id, (int) $product->quantity);
                if ($count->branch_id !== null) {
                    BranchStock::adjust($bid, (int) $count->branch_id, $product->id, $delta);
                }
                $product->increment('quantity', $delta);
                InventoryMovement::create([
                    'business_id' => $bid, 'branch_id' => $count->branch_id, 'product_id' => $product->id,
                    'product_name' => $product->name, 'sku' => $product->sku, 'type' => 'تسوية جرد',
                    'quantity' => ($delta >= 0 ? '+' : '').$delta, 'employee_name' => $by->name,
                ]);
                $cost = round((float) $product->cost, 3);
                $adjustment = StockAdjustment::create([
                    'business_id' => $bid, 'branch_id' => $count->branch_id, 'product_id' => $product->id,
                    'number' => 'SA-'.str_pad((string) $serial++, 6, '0', STR_PAD_LEFT),
                    'quantity_delta' => $delta, 'cost_at_time' => $cost,
                    'reason' => in_array($l->reason, ['damage', 'loss'], true) ? StockAdjustment::STOCKTAKE_LOSS : StockAdjustment::STOCKTAKE_GAIN,
                    'notes' => __('جرد معتمد — :branch: الدفتري :book والمعدود :counted (:reason)', ['branch' => $label, 'book' => $l->book_qty, 'counted' => $l->counted_qty, 'reason' => $l->reason]),
                    'created_by' => $by->id, 'adjusted_at' => now(),
                ]);
                $l->stock_adjustment_id = $adjustment->id;

                if ($l->kind === 'consigned') {
                    // كميةٌ لا مال، والنقصُ بمسار الأمانة القائم وحده (لا قيدَ إن لم يُعرف المتحمِّل)
                    StockLosses::consigned($product, $delta, null, __('فاقد جرد معتمد — :b', ['b' => $label]).' — '.$product->name, now(), $count->branch_id, $by->id, $by->name, $count);
                } elseif ($delta < 0) {
                    $q = abs($delta);
                    if ($l->reason === 'unrecorded_cost') {
                        // السقفُ لكلّ صنفٍ وكمّيّته: فواتيرُ صنفٍ لا تغطّي نقصَ صنفٍ آخر، ولا تُحسب فاتورةٌ في جردَين
                        $l->covered_qty = min($q, array_sum($eligible[$product->id] ?? []));
                        $left = $l->covered_qty;
                        foreach ($eligible[$product->id] ?? [] as $invoiceId => $n) {
                            if ($left <= 0) {
                                break;
                            }
                            $take = min($left, $n);
                            $alloc[] = ['stock_count_id' => $count->id, 'customer_invoice_id' => (int) $invoiceId, 'product_id' => (int) $product->id, 'quantity' => $take, 'business_id' => $bid, 'created_at' => now(), 'updated_at' => now()];
                            $left -= $take;
                        }
                        $sums['covered'] += $l->covered_qty * $cost;
                        $sums['loss'] += ($q - $l->covered_qty) * $cost;
                    } else {
                        $sums['loss'] += $q * $cost;
                    }
                } elseif ($l->reason === 'opening') {
                    $sums['opening'] += $delta * $cost;
                } elseif ($l->reason === 'prior_expense') {
                    $sums['prior'] += $delta * $cost;
                } else {
                    // زيادةٌ غيرُ مفسَّرة بتحقيقٍ مكتوب؛ وتكلفةٌ صفرٌ أو مجهولةٌ لا قيدَ لها (الكمّيّةُ وحدها)
                    $sums['gain'] += $delta * $cost;
                }
                $l->save();
            }
            if ($alloc !== []) {
                DB::table('stock_count_covered_invoices')->insert($alloc);
            }

            $when = now();
            $uid = (int) $by->id;
            $d = fn (string $what) => __(':what — :b (جرد معتمد #:n)', ['what' => $what, 'b' => $label, 'n' => $count->id]);
            if (round($sums['covered'], 3) > 0) {
                Ledger::post($bid, $d(__('تكلفة مبيعات غير مسجّلة')), [
                    ['account' => 'cogs', 'debit' => round($sums['covered'], 3)],
                    ['account' => 'inventory', 'credit' => round($sums['covered'], 3)],
                ], $when, StockLosses::SOURCE, $count->branch_id, $uid, $count);
            }
            StockLosses::record($bid, $sums['loss'], true, $d(__('فاقد وتلف جرد')), $when, $count->branch_id, $uid, $by->name, 'فاقد جرد', $count, 'stock_loss');
            StockLosses::record($bid, $sums['gain'], false, $d(__('زيادة جرد غير مفسَّرة')), $when, $count->branch_id, $uid, $by->name, 'فاقد جرد', $count, 'stock_loss', 'stock_loss');
            if (round($sums['opening'], 3) > 0) {
                Ledger::post($bid, $d(__('رصيد افتتاحيّ للمخزون')), [
                    ['account' => 'inventory', 'debit' => round($sums['opening'], 3)],
                    ['account' => 'opening_balance_equity', 'credit' => round($sums['opening'], 3)],
                ], $when, StockLosses::SOURCE, $count->branch_id, $uid, $count);
            }
            if (round($sums['prior'], 3) > 0) {
                // مشتريات قُيّدت مصروفًا من قبل: يُصحَّح المصروف لا حقوقُ الملكية (بموافقة المحاسب المسمّى في السطر)
                Ledger::post($bid, $d(__('مشتريات قُيّدت مصروفًا سابقًا')), [
                    ['account' => 'inventory', 'debit' => round($sums['prior'], 3)],
                    ['account' => 'other_expenses', 'credit' => round($sums['prior'], 3)],
                ], $when, StockLosses::SOURCE, $count->branch_id, $uid, $count);
            }

            $count->update([
                'status' => StockCount::APPROVED, 'approved_at' => $when, 'approved_by' => $uid, 'approval_note' => trim($note),
                // سياسةٌ مشغّلةٌ وفرعٌ بلا أساس (فرعٌ جديد): هذا الجردُ أساسُه من الآن
                'activated_at' => InvoiceStock::on($bid) && self::baseline($bid, $count->branch_id) === null ? $when : null,
            ]);

            Activity::log('updated', 'اعتمد جردًا للفرع: '.$label.' — '.$lines->where('delta', '!=', 0)->count().' صنفًا؛ المحاسب: '.trim($note), ['business_id' => $bid]);

            return $count->fresh();
        });
    }

    /** كلُّ صنفٍ له رصيدٌ في دفتر الفرع لا بدّ من سطره (ولو بصفر): الجردُ جردٌ لا اقتراحُ أرقام */
    private static function assertComplete(int $bid, StockCount $count, $lines): void
    {
        $books = BranchStock::books($bid);
        $have = $lines->pluck('product_id')->map(fn ($i) => (int) $i)->flip();
        $missing = Product::where('business_id', $bid)->where('tracks_stock', true)->where('is_gift_card', false)->orderBy('id')->get(['id', 'name', 'quantity'])
            ->filter(fn ($p) => ! $have->has((int) $p->id) && (int) ($books[$p->id][(int) $count->branch_id] ?? ($count->branch_id === null ? (int) $p->quantity : 0)) !== 0);
        if ($missing->isNotEmpty()) {
            throw ValidationException::withMessages(['count' => __('أصنافٌ لها رصيدٌ في هذا الفرع لم تُعدّ: :names — أدخل عدّها (ولو صفرًا) قبل الاعتماد.', ['names' => $missing->take(5)->pluck('name')->implode('، ')])]);
        }
    }

    /**
     * أللصنف تاريخٌ يدلّ على أنّ صفرَ دفتره ليس بدايةً؟ — حركةٌ في أيّ فرع، أو تسويةٌ، أو استلامُ بضاعة، أو أمرُ شراء،
     * أو `opening` سابقٌ في جردٍ معتمد. (قيودُ 1400 لا تُفصَّل بالصنف: أثرُها المتتبَّع هو ما سبق.)
     */
    public static function hasHistory(int $bid, int $productId): bool
    {
        return InventoryMovement::where('business_id', $bid)->where('product_id', $productId)->exists()
            || StockAdjustment::where('business_id', $bid)->where('product_id', $productId)->exists()
            || DB::table('goods_receipt_note_items')->where('product_id', $productId)->exists()
            || DB::table('purchase_order_items')->where('product_id', $productId)->exists()
            || DB::table('stock_count_lines')->join('stock_counts', 'stock_counts.id', '=', 'stock_count_lines.stock_count_id')
                ->where('stock_counts.business_id', $bid)->where('stock_counts.status', StockCount::APPROVED)
                ->where('stock_count_lines.product_id', $productId)->where('stock_count_lines.reason', 'opening')->exists();
    }

    /** رصيدُ الصنف عبر كلّ الفروع */
    private static function totalBook(int $bid, Product $product): int
    {
        $rows = (int) DB::table('branch_stocks')->where('business_id', $bid)->where('product_id', $product->id)->sum('quantity');

        return max((int) $product->quantity, $rows);
    }

    /** يتحقّق من سبب السطر وفق نوعه — لا افتراضيّ */
    private static function checkReason(StockCountLine $l, ?Product $product, StockCount $count): ?string
    {
        if ($l->delta === 0) {
            return null;
        }
        $bad = fn (string $m) => ValidationException::withMessages(['reason' => $m.' — '.($product?->name ?? '#'.$l->product_id)]);
        $r = $l->reason;
        $note = trim((string) $l->source_note);

        if ($l->kind === 'consigned') {
            // قطعةُ بوتيك: كميةٌ فقط؛ «تكلفة مبيعات غير مسجّلة» محظورة (تكلفتُها صفر ومستحقُّها مسارٌ آخر)
            if ($r === 'unrecorded_cost') {
                throw $bad(__('«تكلفة مبيعات غير مسجّلة» لا تسري على قطع البوتيك'));
            }
            $allowed = $l->delta < 0 ? ['damage', 'loss'] : ['surplus'];
        } elseif ($l->delta < 0) {
            $allowed = self::OWN_LOSS;
        } else {
            $allowed = self::GAIN_REASONS;
        }
        if (! in_array($r, $allowed, true)) {
            $names = ['unrecorded_cost' => __('تكلفة مبيعات غير مسجّلة'), 'damage' => __('تلف'), 'loss' => __('فقد'), 'surplus' => __('زيادة غير مفسَّرة'), 'opening' => __('رصيد افتتاحيّ'), 'prior_expense' => __('مشتريات قُيّدت مصروفًا سابقًا')];
            throw $bad(__('اختر سببًا لكلّ فرق (:r)', ['r' => implode(' | ', array_map(fn ($k) => $names[$k] ?? $k, $allowed))]));
        }
        if ($l->kind === 'consigned' || $l->delta < 0) {
            return $r;
        }

        $name = trim((string) $l->approver_name);
        if ($name === '') {
            throw $bad(__('اكتب اسم المعتمِد لهذا السطر'));
        }

        if ($r === 'opening') {
            // الصفرُ وحدَه ليس برهانًا: رصيدُ الصنف في كلّ الفروع صفر، ولا تاريخَ له، ولا افتتاحيّ سابق، وتكلفتُه معلومة، ومصدرٌ موثَّق
            if (! $product || self::totalBook((int) $product->business_id, $product) !== 0 || (int) $l->book_qty !== 0) {
                throw $bad(__('رصيدٌ افتتاحيّ مرفوض: للصنف رصيدٌ في فرعٍ آخر — قد يكون تحويلًا بين فروع لم يُسجَّل؛ سجّل تحويلًا'));
            }
            if (self::hasHistory((int) $product->business_id, (int) $product->id)) {
                throw $bad(__('رصيدٌ افتتاحيّ مرفوض: للصنف حركةٌ أو استلامٌ أو افتتاحيّ سابق — الفرقُ يُحقَّق فيه كزيادةٍ غير مفسَّرة أو يُحال إلى المحاسب'));
            }
            if ((float) $product->cost <= 0) {
                throw $bad(__('رصيدٌ افتتاحيّ مرفوض: تكلفةُ الصنف صفرٌ أو مجهولة'));
            }
            if (! in_array($l->source_kind, self::OPENING_SOURCES, true) || mb_strlen($note) < 5) {
                throw $bad(__('مصدرُ الرصيد الافتتاحيّ مطلوب: فاتورةُ شراء، أو إقرارُ مالكٍ مؤرَّخ، أو مساهمةٌ عينيّة — مع تفصيله'));
            }
        } else {
            // زيادةٌ غيرُ مفسَّرة / مشتريات قُيّدت مصروفًا: سجلُّ تحقيقٍ مكتوب (إعادةُ عدٍّ نعم/لا، وسببٌ، واسمُ المعتمِد)
            if (($r === 'surplus' && $l->recounted === null) || mb_strlen($note) < 10) {
                throw $bad(__('زيادةٌ تحتاج سجلَّ تحقيق: أأُعيد العدّ (نعم/لا) وسببٌ مكتوب (10 أحرفٍ على الأقل)'));
            }
        }

        return $r;
    }

    /** سقفٌ ماليّ: ما يُقيَّد في 3150 لا يتجاوز قيمةَ المعدود ناقصَ رصيدِ 1400 — فمخزونٌ مقيَّدٌ أصلًا لا يُضاعَف */
    private static function assertOpeningCap(int $bid, $lines, $products): void
    {
        $open = $lines->filter(fn ($l) => $l->reason === 'opening' && $l->delta > 0);
        if ($open->isEmpty()) {
            return;
        }
        $value = fn ($set) => $set->sum(fn ($l) => (int) $l->delta * (float) ($products->get($l->product_id)?->cost ?? 0));
        $counted = $lines->where('kind', 'own')->sum(fn ($l) => max(0, (int) $l->counted_qty) * (float) ($products->get($l->product_id)?->cost ?? 0));
        $cap = max(0.0, round($counted - (float) Ledger::balance($bid, 'inventory'), 3));
        if (round($value($open), 3) > $cap) {
            throw ValidationException::withMessages(['reason' => __('الرصيدُ الافتتاحيّ يفوق قيمةَ المعدود ناقصَ رصيد المخزون في الدفتر — بعضُه مقيَّدٌ أصلًا.')]);
        }
    }

    /**
     * ما يسعه سببُ «تكلفة مبيعات غير مسجّلة» لكلّ صنفٍ وفاتورة: فواتيرُ العملاء اليدويّة المطابقة (مسوّداتٌ وصادرةٌ بلا حركة مخزون)
     * في الفرع قبل بدء هذا الجرد — بالوقت لا بالتاريخ، وبلا ما بُتّ في مخزونه (`stock_decided_at`) ولا ما دخل في تغطية جردٍ سابق.
     * المسوّداتُ أوّلًا في التوزيع: هي وحدَها التي تستهلك التغطية لاحقًا بالإعفاء.
     *
     * @return array<int, array<int, int>> [الصنف => [الفاتورة => الكمّيّة]]
     */
    public static function eligible(int $businessId, StockCount $count): array
    {
        $since = StockCount::where('business_id', $businessId)->where('branch_id', $count->branch_id)
            ->where('status', StockCount::APPROVED)->where('id', '<', $count->id)->max('approved_at');
        $since = $since ? Carbon::parse($since) : $count->started_at->copy()->subDays(90);
        $main = Branch::where('business_id', $businessId)->orderBy('id')->value('id');

        $invoices = CustomerInvoice::where('business_id', $businessId)
            ->whereIn('status', [CustomerInvoice::DRAFT, CustomerInvoice::ISSUED])
            ->where('created_at', '<', $count->started_at)
            ->whereNull('stock_decided_at')
            ->where(fn ($q) => $q->where('status', CustomerInvoice::DRAFT)->orWhere('issued_by_at', '>=', $since))
            ->whereNotExists(fn ($q) => $q->from('inventory_movements')->whereColumn('inventory_movements.source_id', 'customer_invoices.id')
                ->where('inventory_movements.source_type', InvoiceStock::SOURCE))
            ->whereNotExists(fn ($q) => $q->from('stock_count_covered_invoices')->whereColumn('stock_count_covered_invoices.customer_invoice_id', 'customer_invoices.id'))
            ->orderByRaw("CASE WHEN status = ? THEN 0 ELSE 1 END", [CustomerInvoice::DRAFT])->orderBy('id')
            ->get();

        $out = [];
        foreach ($invoices as $inv) {
            $shelf = $inv->branch_id !== null ? (int) $inv->branch_id : ($main !== null ? (int) $main : null);
            if ($shelf !== $count->branch_id || $inv->coversOrders()) {
                continue;
            }
            // ما كان سيخرج من الرفّ بكلّ أنواعه (الصنفُ، ومكوّناتُ وصفته، وما تأكله إضافاتُه): لكلّ صنفٍ كمّيّتُه
            foreach (InvoiceStock::moves(InvoiceStock::lines($inv)) as $units) {
                foreach ($units as $pid => $n) {
                    $out[(int) $pid][(int) $inv->id] = ($out[(int) $pid][(int) $inv->id] ?? 0) + (int) $n;
                }
            }
        }

        return $out;
    }

    /* ═══════════ التشغيل ═══════════ */

    /** تُنادى داخل معاملة تشغيل السياسة: تجعل آخرَ جردٍ معتمدٍ لكلّ فرعٍ أساسَه */
    public static function activate(int $businessId, Carbon $at, ?int $by = null): void
    {
        foreach (self::branchIds($businessId) as $branchId) {
            $counts = StockCount::where('business_id', $businessId)->where('branch_id', $branchId)->where('status', StockCount::APPROVED)
                ->whereNull('activated_at')->whereNull('retired_at')->where('started_at', '>=', now()->subHours(self::HOURS))->orderBy('id')->get();
            $baseline = $counts->last();
            if ($baseline) {
                $baseline->update(['activated_at' => $at, 'activated_by' => $by]);
            }
        }
    }

    /** تُنادى حين تُطفأ السياسة: الأساسُ يُسحب — ولا تشغيلَ ثانيةً بلا جردٍ جديد */
    public static function retire(int $businessId): void
    {
        StockCount::where('business_id', $businessId)->whereNotNull('activated_at')->whereNull('retired_at')->update(['retired_at' => now()]);
    }
}
