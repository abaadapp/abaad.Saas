<?php

namespace App\Support;

use App\Models\Business;
use App\Models\Currency;
use App\Models\Customer;
use App\Models\Product;
use App\Models\CustomerInvoice;
use App\Models\Project;
use App\Models\Quotation;
use App\Models\QuotationItem;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * عروضُ الأسعار — كتابتُها وحالُها وتحويلُها فاتورة.
 *
 * ═══ والحسابُ حسابُ الفاتورة ═══
 *
 * البنودُ تُحسب بـ`CustomerInvoices::compute` نفسِها: الضريبةُ ونسبتُها
 * وشمولُها في السعر وتدويرُ البيسات. فعرضٌ بمئةٍ وخمسة يصير فاتورةً بمئةٍ
 * وخمسة لا بمئةٍ وأربعةٍ وتسعمئةٍ وتسعةٍ وتسعين بيسة.
 *
 * ═══ ولا مال ═══
 *
 * لا قيدَ ولا ذمّةَ ولا مخزون. والتحويلُ يكتب فاتورةً **مسودّة** بالكاتب الذي
 * تُكتب به كلُّ فاتورة (`CustomerInvoices::create`)، ويُصدرها التاجرُ من
 * شاشتها كما يُصدر غيرها — فلا بابَ ثانٍ إلى الدفتر.
 */
final class Quotations
{
    public const PREFIX = 'QT-';

    /** مدّةُ الصلاحية المقترَحة بالأيام — يغيّرها التاجر في الورقة */
    public const DEFAULT_VALIDITY = 15;

    public static function nextNumber(int $businessId): string
    {
        return DocumentSequence::next($businessId, Quotation::class, self::PREFIX);
    }

    /**
     * يكتب العرضَ أو يعدّله — والمبتوتُ فيه لا يُعدَّل.
     *
     * @param  array<string, mixed>  $data
     * @param  array<int, array<string, mixed>>  $lines
     */
    public static function save(int $businessId, ?Quotation $quotation, Customer $customer, array $data, array $lines, ?int $userId = null): Quotation
    {
        if ((int) $customer->business_id !== $businessId) {
            throw new RuntimeException(__('هذا العميل ليس من عملاء متجرك.'));
        }
        if ($quotation !== null && ((int) $quotation->business_id !== $businessId || ! $quotation->isOpen())) {
            throw new RuntimeException(__('لا يُعدَّل عرض سعرٍ بُتّ فيه.'));
        }

        $project = self::project($businessId, $data['project_id'] ?? null);

        // ولا بندَ بإضافة: العرضُ يُكتب من الأصناف أو بيدٍ
        $lines = array_values(array_filter(
            array_map(fn (array $l) => array_diff_key($l, ['addon_id' => 1, 'order_item_id' => 1]), $lines),
            fn (array $l) => round((float) ($l['quantity'] ?? 0), 3) > 0,
        ));
        if ($lines === []) {
            throw new RuntimeException(__('أضف بندًا واحدًا على الأقل.'));
        }

        CustomerInvoices::assertLinesBelong($businessId, $lines);

        /*
         * ونسبةُ ضريبة الصنف نسبتُه هو — صنفٌ معفًى يُعرض معفًى (`Vat::rateFor`).
         * والبندُ المكتوب بيدٍ يأخذ نسبةَ المتجر في `compute`.
         */
        $rateOf = Vat::rateForEach($businessId);
        $products = Product::where('business_id', $businessId)
            ->whereIn('id', array_filter(array_column($lines, 'product_id')))->get()->keyBy('id');
        foreach ($lines as $k => $line) {
            unset($lines[$k]['tax_rate']);
            if (! empty($line['product_id']) && $products->has((int) $line['product_id'])) {
                $lines[$k]['tax_rate'] = $rateOf($products->get((int) $line['product_id']));
            }
        }

        $totals = CustomerInvoices::compute($businessId, $lines);

        return DB::transaction(function () use ($businessId, $quotation, $customer, $data, $lines, $totals, $project, $userId) {
            $issuedAt = isset($data['issued_at']) ? Carbon::parse($data['issued_at']) : today();

            $attributes = [
                'customer_id' => $customer->id,
                'project_id' => $project?->id,
                'issued_at' => $issuedAt->toDateString(),
                'valid_until' => ! empty($data['valid_until'])
                    ? Carbon::parse($data['valid_until'])->toDateString()
                    : $issuedAt->copy()->addDays(self::DEFAULT_VALIDITY)->toDateString(),
                'subtotal' => $totals['subtotal'],
                'discount_total' => $totals['discount'],
                'tax_total' => $totals['tax'],
                'total' => $totals['total'],
                'customer_name' => $customer->legal_name ?: $customer->name,
                'attention_to' => $data['attention_to'] ?? $customer->contact_person,
                'subject' => $data['subject'] ?? null,
                'notes' => $data['notes'] ?? null,
                'terms' => $data['terms'] ?? null,
            ];

            if ($quotation === null) {
                $quotation = Quotation::create($attributes + [
                    'business_id' => $businessId,
                    'number' => self::nextNumber($businessId),
                    'status' => Quotation::DRAFT,
                    'currency' => Currency::where('business_id', $businessId)->where('is_base', true)->value('code'),
                    'created_by' => $userId,
                ]);
                $verb = 'أنشأ عرض سعر ';
            } else {
                $quotation->update($attributes);
                $quotation->items()->delete();
                $verb = 'عدّل عرض السعر ';
            }

            foreach ($totals['items'] as $i => $item) {
                QuotationItem::create([
                    'quotation_id' => $quotation->id,
                    'product_id' => $item['product_id'],
                    'description' => $item['description'] !== '' ? $item['description'] : __('بند'),
                    'quantity' => $item['quantity'],
                    'unit' => self::unit($lines[$i]['unit'] ?? null),
                    'unit_price' => $item['unit_price'],
                    'discount' => $item['discount'],
                    'tax_rate' => $item['tax_rate'],
                    'tax_amount' => $item['tax_amount'],
                    'line_total' => $item['line_total'],
                    'sort_order' => $item['sort_order'],
                ]);
            }

            Activity::log('created', $verb.$quotation->number.' — '.$customer->name, [
                'subject_id' => $quotation->id, 'subject_type' => 'quotation', 'business_id' => $businessId,
            ]);

            return $quotation->fresh('items');
        });
    }

    /** مُرسَل · مقبول · مرفوض — والمفتوحُ وحده يُبتّ فيه */
    public static function mark(Quotation $quotation, string $status): Quotation
    {
        $allowed = [
            Quotation::SENT => [Quotation::DRAFT],
            Quotation::ACCEPTED => [Quotation::DRAFT, Quotation::SENT],
            Quotation::REJECTED => [Quotation::DRAFT, Quotation::SENT],
            // ويُعاد المرفوضُ مسودّةً لمن أراد تعديله وإرساله ثانية
            Quotation::DRAFT => [Quotation::REJECTED],
        ];

        if (! in_array($quotation->status, $allowed[$status] ?? [], true)) {
            throw new RuntimeException(__('لا يُنقل عرض السعر من «:from» إلى «:to».', ['from' => __($quotation->status), 'to' => __($status)]));
        }

        $quotation->update([
            'status' => $status,
            'decided_at' => in_array($status, [Quotation::ACCEPTED, Quotation::REJECTED], true) ? now() : null,
        ]);

        Activity::log('status', 'عرض السعر '.$quotation->number.': '.$status, [
            'subject_id' => $quotation->id, 'subject_type' => 'quotation', 'business_id' => (int) $quotation->business_id,
        ]);

        return $quotation;
    }

    /**
     * يحوّل العرضَ فاتورةً مسودّة — مرّةً واحدة.
     *
     * والبنودُ تُنقل بلقطتها: سعرُها وخصمُها ونسبةُ ضريبتها كما عُرضت، لا كما
     * في الكتالوج اليوم. ورقمُ العرض مرجعٌ خارجيٌّ في الفاتورة، ومشروعُه مشروعُها.
     */
    public static function convert(Quotation $quotation, ?int $userId = null): CustomerInvoice
    {
        return DB::transaction(function () use ($quotation, $userId) {
            $locked = Quotation::whereKey($quotation->id)->lockForUpdate()->firstOrFail();

            if ($locked->customer_invoice_id !== null || $locked->status === Quotation::INVOICED) {
                throw new RuntimeException(__('حُوّل هذا العرض إلى فاتورة من قبل.'));
            }
            if ($locked->status === Quotation::REJECTED) {
                throw new RuntimeException(__('لا يُحوَّل عرضٌ مرفوض إلى فاتورة.'));
            }

            $customer = $locked->customer;
            if ($customer === null) {
                throw new RuntimeException(__('عميلُ هذا العرض حُذف — لا تُكتب فاتورةٌ بلا جهة.'));
            }

            $lines = $locked->items->map(fn (QuotationItem $i) => [
                'product_id' => $i->product_id,
                'description' => filled($i->unit) && ! str_contains((string) $i->description, (string) $i->unit)
                    ? $i->description.' ('.$i->unit.')'
                    : $i->description,
                'quantity' => (float) $i->quantity,
                'unit_price' => (float) $i->unit_price,
                'discount' => (float) $i->discount,
                'tax_rate' => (float) $i->tax_rate,
            ])->all();

            $invoice = CustomerInvoices::create((int) $locked->business_id, $customer, [
                'external_reference' => $locked->number,
                'attention_to' => $locked->attention_to,
                'notes' => $locked->notes,
            ], $lines, $userId);

            if ($locked->project_id !== null) {
                $invoice->update(['project_id' => $locked->project_id]);
            }

            $locked->update([
                'status' => Quotation::INVOICED,
                'customer_invoice_id' => $invoice->id,
                'decided_at' => $locked->decided_at ?? now(),
            ]);

            Activity::log('updated', 'حوّل عرض السعر '.$locked->number.' إلى فاتورة مسودّة', [
                'subject_id' => $locked->id, 'subject_type' => 'quotation', 'business_id' => (int) $locked->business_id,
            ]);

            return $invoice;
        });
    }

    /** المسودّةُ وحدها تُحذف — ما أُرسل صار في يد الجهة */
    public static function delete(Quotation $quotation): void
    {
        if ($quotation->status !== Quotation::DRAFT) {
            throw new RuntimeException(__('لا يُحذف إلا عرضٌ مسودّة — ما أُرسل يُرفض ولا يُحذف.'));
        }

        Activity::log('deleted', 'حذف مسودّة عرض السعر '.$quotation->number, [
            'subject_id' => $quotation->id, 'subject_type' => 'quotation', 'business_id' => (int) $quotation->business_id,
        ]);

        $quotation->delete();
    }

    /**
     * هل يُؤوي هذا المحلُّ البيعَ للجهات — عروضَ الأسعار والمشاريعَ ومذكّراتِ التسليم.
     *
     * محلُّ ورودٍ لا يكتب عرضَ سعرٍ لجهة، وبابٌ في قائمته لا يدخله يزاحم ما
     * يدخله كلَّ يوم. فيُفتح لنشاطٍ يبيع للجهات (`BusinessTypes::B2B`).
     *
     * وبنوعه وحده لا بسؤالٍ للقاعدة: يُنادى في كلّ صفحةٍ لكلّ متجر
     * (`HandleInertiaRequests`)، وسؤالان في كلّ طلبٍ ثمنٌ لا يُدفع لبابٍ في قائمة.
     */
    public static function hosted(?Business $business): bool
    {
        return $business !== null && in_array($business->type, BusinessTypes::B2B, true);
    }

    /** مشروعُ المتجر نفسِه أو لا شيء — رقمٌ مُخمَّن لا يربط عرضًا بمشروع جار */
    public static function project(int $businessId, mixed $id): ?Project
    {
        if (blank($id)) {
            return null;
        }

        return Project::where('business_id', $businessId)->whereKey((int) $id)->first()
            ?? throw new RuntimeException(__('هذا المشروع ليس من مشاريع متجرك.'));
    }

    private static function unit(mixed $unit): ?string
    {
        $unit = trim((string) $unit);

        return $unit === '' ? null : mb_substr($unit, 0, 30);
    }
}
