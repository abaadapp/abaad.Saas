<?php

namespace App\Support;

use App\Models\Order;
use App\Models\OrderEdit;
use App\Models\OrderLineRemoval;
use App\Models\OrderLineRemovalLink;
use Illuminate\Support\Facades\DB;
use LogicException;
use RuntimeException;

/**
 * ‏سجلُّ ما أُزيل من بيعة — يُلتقط قبل الحذف، ويُكتب مع أثر التصحيح.
 *
 * ═══ لمَ لا يُترك البندُ بكمّيّة صفر، ولا يُحذف حذفًا ناعمًا ═══
 *
 * الحذفُ نفسُه باقٍ كما هو: كلُّ من يقرأ `order_items` (الإيصالُ والفاتورة
 * والتقاريرُ وورقةُ البوتيك وأعدادُ الأصناف وأكثرُ الأصناف مبيعًا) يقرأ ما كان
 * يقرؤه بالبايت. والبندُ بصفرٍ يُطبع ويُعدّ ويُفوتَر، والحذفُ الناعم يراه
 * القارئُ الخامّ بإجماليّه القديم فيعدّه مرّتين. انظر دراسة
 * `round16/zero-line/STUDY.md`.
 *
 * ═══ ما يُلتقط ═══
 *
 *   - الصفُّ كما هو لحظةَ حذفه (من `DB::table` لا من النموذج: الـaccessors
 *     تُخفي الأعمدة الخامّ)؛
 *   - وما يُمحى معه بالتتابع (`cascade`) صفوفًا كاملة؛
 *   - ورقمُ كلِّ صفٍّ يشير إليه أو إلى ما مُحي معه (`links`) — وهو ما يُفرَّغ
 *     ربطُه (`SET NULL`) أو يبقى رقمًا يشير إلى لا شيء.
 *
 * والقائمةُ (`POINTERS`) يحرسها المخطّط نفسه: كلُّ مفتاحٍ أجنبيّ وكلُّ عمودٍ
 * باسم `order_item_id`/`order_item_addon_id` في القاعدة المهاجَرة مسجَّلٌ فيها،
 * وإلّا سقط `EveryPointerToARemovedSaleLineIsRecordedTest`.
 *
 * ═══ متى ═══
 *
 * الالتقاطُ قبل الحذف بلحظة — بعد عكس مستحقّ البوتيك، فيُلتقط صفُّ العكس معه —
 * تحت قفل الطلب والبند الذي يأخذه البابُ أصلًا. لا قفلَ جديد ولا ترتيبَ جديد.
 * والكتابةُ بعد أثر التصحيح، في المعاملة نفسها: إمّا أن يقع التصحيحُ وسجلُّه
 * معًا، وإمّا ألّا يقع شيء. فإن سقط الحذفُ لم يُكتب سجلّ، وإن سقطت كتابةُ
 * السجلّ أو ما بعدها (القيدُ والردّ) رجع الحذفُ معها. انظر
 * `ARemovedSaleLineIsRecordedOnceAndOnlyWithItsDeleteTest`.
 *
 * ═══ ومرّةً واحدة ═══
 *
 * الصفُّ يُقرأ مقفلًا في كلّ بابٍ قبل حذفه، فالمحاولةُ الثانية تجده ذهب فتُرفض
 * برسالتها قبل أن تبلغ هنا. والمفتاحُ الفريد على السجلّ (المتجر والجدول والرقم)
 * حارسٌ ثانٍ: لو بلغ سجلٌّ ثانٍ لصفٍّ واحد رُفض بلا تكرار.
 */
final class OrderLineRemovals
{
    /**
     * ما يشير إلى صفٍّ يُحذف — لكلّ جدولٍ يُحذف منه.
     *
     * `cascade`: يُمحى معه، فيُحفظ صفًّا كاملًا (ويُلتقط ما يشير إليه هو أيضًا).
     * `links`: يبقى، فيُحفظ رقمُه — `SET NULL` أو عمودٌ بلا قيد.
     */
    public const POINTERS = [
        'order_items' => [
            'cascade' => [
                'order_item_addons' => 'order_item_id',
                'order_item_components' => 'order_item_id',
            ],
            'links' => [
                'boutique_component_dues' => 'order_item_id',
                'customer_invoice_items' => 'order_item_id',
                'reviews' => 'order_item_id',
                'boutique_returns' => 'order_item_id',
                'order_edits' => 'order_item_id',
                'boutique_return_nettings' => 'order_item_id',
                'boutique_piece_checks' => 'order_item_id',
                'boutique_sheet_holds' => 'order_item_id',
            ],
        ],
        'order_item_addons' => [
            'cascade' => [],
            'links' => [
                'boutique_component_dues' => 'order_item_addon_id',
            ],
        ],
    ];

    /**
     * يلتقط الصفَّ وما يتبعه — قبل الحذف. لا يكتب شيئًا.
     *
     * @return array{table: string, id: int, row: array<string, mixed>, children: array<string, list<array<string, mixed>>>, links: list<array{0: string, 1: string, 2: int}>}
     */
    public static function capture(string $table, int $id): array
    {
        if (! isset(self::POINTERS[$table])) {
            throw new LogicException("No removal record is defined for {$table}.");
        }

        $row = DB::table($table)->where('id', $id)->first();

        if ($row === null) {
            throw new RuntimeException("{$table} #{$id} is already gone — nothing to record.");
        }

        $children = [];
        $links = [];
        self::follow($table, [$id], $children, $links);

        return ['table' => $table, 'id' => $id, 'row' => (array) $row, 'children' => $children, 'links' => $links];
    }

    /**
     * يكتب السجلَّ وروابطه — بعد أثر التصحيح، في معاملته.
     *
     * @param  array{table: string, id: int, row: array<string, mixed>, children: array<string, list<array<string, mixed>>>, links: list<array{0: string, 1: string, 2: int}>}  $captured
     */
    public static function record(array $captured, Order $order, string $kind, OrderEdit $edit, string $reason): OrderLineRemoval
    {
        // ‏بنقطة حفظ (`Contention`): الاصطدامُ بالمفتاح الفريد لا يُجهض المعاملة على PostgreSQL
        $removal = Contention::attempt(fn () => self::write($captured, $order, $kind, $edit, $reason));

        if ($removal === null) {
            // ‏سجلُّ هذا الصفّ كُتب من قبل — الصفُّ نفسُه ذهب، فإعادةُ المحاولة تُرفض ولا تكرّره
            throw new RuntimeException(__('سُجّلت إزالةُ هذا البند من قبل — لا تُكتب مرّتين.'));
        }

        foreach ($captured['links'] as [$table, $column, $rowId]) {
            OrderLineRemovalLink::create([
                'order_line_removal_id' => $removal->id,
                'table_name' => $table,
                'column_name' => $column,
                'row_id' => $rowId,
            ]);
        }

        return $removal;
    }

    /** @param  array{table: string, id: int, row: array<string, mixed>, children: array<string, list<array<string, mixed>>>, links: list<array{0: string, 1: string, 2: int}>}  $captured */
    private static function write(array $captured, Order $order, string $kind, OrderEdit $edit, string $reason): OrderLineRemoval
    {
        return OrderLineRemoval::create([
            'business_id' => $order->business_id,
            'order_id' => $order->id,
            'order_edit_id' => $edit->id,
            'kind' => $kind,
            'removed_table' => $captured['table'],
            'removed_id' => $captured['id'],
            'snapshot' => ['row' => $captured['row'], 'children' => $captured['children']],
            'reason' => mb_substr($reason, 0, 255),
            'user_id' => $edit->user_id,
            'employee_name' => $edit->employee_name,
        ]);
    }

    /** أيُّ بندٍ أزيل كان هذا الصفُّ يشير إليه؟ — من مستحقٍّ أو سطرِ فاتورةٍ فُرِّغ ربطُه */
    public static function forRow(int $businessId, string $table, int $rowId): ?OrderLineRemoval
    {
        return OrderLineRemoval::where('business_id', $businessId)
            ->whereIn('id', OrderLineRemovalLink::where('table_name', $table)->where('row_id', $rowId)->select('order_line_removal_id'))
            ->latest('id')
            ->first();
    }

    /** سجلُّ الإزالة الذي كتبه أثرُ تصحيحٍ بعينه */
    public static function forEdit(OrderEdit $edit): ?OrderLineRemoval
    {
        return OrderLineRemoval::where('business_id', $edit->business_id)->where('order_edit_id', $edit->id)->first();
    }

    /**
     * @param  list<int>  $ids
     * @param  array<string, list<array<string, mixed>>>  $children
     * @param  list<array{0: string, 1: string, 2: int}>  $links
     */
    private static function follow(string $table, array $ids, array &$children, array &$links): void
    {
        if ($ids === []) {
            return;
        }

        foreach (self::POINTERS[$table]['links'] as $pointer => $column) {
            foreach (DB::table($pointer)->whereIn($column, $ids)->orderBy('id')->pluck('id') as $rowId) {
                $links[] = [$pointer, $column, (int) $rowId];
            }
        }

        foreach (self::POINTERS[$table]['cascade'] as $child => $column) {
            $rows = DB::table($child)->whereIn($column, $ids)->orderBy('id')->get()->map(fn ($r) => (array) $r)->all();

            if ($rows === []) {
                continue;
            }

            $children[$child] = array_merge($children[$child] ?? [], $rows);

            if (isset(self::POINTERS[$child])) {
                self::follow($child, array_map(fn ($r) => (int) $r['id'], $rows), $children, $links);
            }
        }
    }
}
