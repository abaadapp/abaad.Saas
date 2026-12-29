<?php

namespace App\Support;

use Illuminate\Http\Request;

/** إقرارُ من نُبِّه أنّ المصروف والسند قد يكونان الثمنَ نفسَه: أمضى رغم التنبيه؟ ولِمَ؟ — انظر `SupplierBillOverlap` */
final readonly class OverlapAck
{
    /** حقلا الإقرار — واحدان في كلّ بابٍ يُسأل فيه */
    public const RULES = [
        'acknowledge_overlap' => ['nullable', 'boolean'],
        'overlap_reason' => ['nullable', 'string', 'max:255'],
    ];

    public function __construct(public bool $given = false, public ?string $reason = null) {}

    public static function from(Request $request): self
    {
        $data = $request->validate(self::RULES);
        $reason = trim((string) ($data['overlap_reason'] ?? ''));

        return new self($request->boolean('acknowledge_overlap'), $reason === '' ? null : $reason);
    }
}
