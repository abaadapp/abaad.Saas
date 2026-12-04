<?php

namespace App\Support;

use App\Models\Boutique;
use App\Models\Business;
use App\Models\Order;
use App\Models\OrderItem;
use Illuminate\Support\Carbon;

/**
 * تذكيرُ الجرس بمبيعات بوتيكٍ لم تُسوَّ بعد — يقرأ ولا يكتب شيئًا.
 *
 * كشفُ التسوية يُصدره صاحبُ النشاط بيده، وكشفُ شهرٍ لا يحمل إلا مبيعاتِ ذلك الشهر.
 * فمبيعاتُ شهرٍ مضى بلا كشفه تبقى بلا حَمَلة حتى يتذكّرها أحد. هذا التذكير لا يُصدر كشفًا
 * ولا يقيّد شيئًا: صفٌّ لكلّ بوتيك بمفتاحٍ ثابتٍ يغيب وحده حين يُسوّى كلُّ ما مضى.
 *
 * والجاري لا يُذكَّر به: شهرٌ لم ينتهِ ما زال يبيع.
 */
final class BoutiqueReminders
{
    /**
     * @return array<string, array<string, mixed>>
     */
    public static function bellItems(int $businessId): array
    {
        if (! Boutiques::hosts(Business::find($businessId))) {
            return [];
        }

        $monthStart = Carbon::now()->startOfMonth();

        $rows = OrderItem::query()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('orders.business_id', $businessId)
            ->whereIn('orders.id', Order::where('business_id', $businessId)->sold()->where('ordered_at', '<', $monthStart)->select('id'))
            ->whereNotNull('order_items.boutique_id')
            ->whereNull('order_items.boutique_settlement_id')
            ->groupBy('order_items.boutique_id')
            ->selectRaw('order_items.boutique_id as boutique_id, COUNT(*) as items, MIN(orders.ordered_at) as oldest')
            ->get();

        if ($rows->isEmpty()) {
            return [];
        }

        $names = Boutique::where('business_id', $businessId)->whereIn('id', $rows->pluck('boutique_id'))->pluck('name', 'id');
        $items = [];

        foreach ($rows as $row) {
            if (! isset($names[$row->boutique_id])) {
                continue;
            }

            $items['boutique-unsettled-'.$row->boutique_id] = [
                'text' => __('بوتيك «:name»: مبيعاتٌ من :month لم تُسوَّ بعد — أصدر كشف التسوية للشهر.', [
                    'name' => $names[$row->boutique_id],
                    'month' => Carbon::parse($row->oldest)->format('Y-m'),
                ]),
                'time' => __('تسوية بوتيك'),
                'icon' => 'receipt', 'color' => 'warning',
                'url' => route('admin.boutiques.show', $row->boutique_id),
            ];
        }

        return $items;
    }
}
