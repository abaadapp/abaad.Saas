<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * عرضُ سعرٍ لجهة — ورقةٌ لا مال فيها.
 *
 * لا قيدَ ولا ذمّةَ ولا مخزون: يُقبل فيتحوّل فاتورةً مسودّة (`Quotations::convert`).
 * و«منتهٍ» ليست حالةً تُكتب: عرضٌ مضى تاريخُ صلاحيته ولم يُبتّ فيه يُقرأ منتهيًا
 * (`state`)، فلا أمرَ مجدولًا يمرّ عليه ليغيّر صفَّه.
 */
class Quotation extends Model
{
    public const DRAFT = 'مسودة';

    public const SENT = 'مُرسل';

    public const ACCEPTED = 'مقبول';

    public const REJECTED = 'مرفوض';

    /** حالةٌ تُقرأ لا تُكتب — انظر `state` */
    public const EXPIRED = 'منتهي';

    /** وعرضٌ صار فاتورة — يُكتب عند التحويل */
    public const INVOICED = 'مُفوتر';

    public const STATUSES = [self::DRAFT, self::SENT, self::ACCEPTED, self::REJECTED, self::INVOICED];

    protected $guarded = [];

    protected $casts = [
        'issued_at' => 'date',
        'valid_until' => 'date',
        'decided_at' => 'datetime',
    ];

    public function business(): BelongsTo
    {
        return $this->belongsTo(Business::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(CustomerInvoice::class, 'customer_invoice_id');
    }

    /** بنودُه بترتيبها المكتوب — PostgreSQL لا يضمن ترتيبًا بلا طلب */
    public function items(): HasMany
    {
        return $this->hasMany(QuotationItem::class)->orderBy('sort_order')->orderBy('id');
    }

    /** يُعدَّل ما لم يُبتّ فيه: المسودّةُ والمرسَل */
    public function isOpen(): bool
    {
        return in_array($this->status, [self::DRAFT, self::SENT], true);
    }

    /** الحالُ كما تُقرأ: المفتوحُ الذي مضى تاريخُه منتهٍ */
    public function state(): string
    {
        if ($this->isOpen() && $this->valid_until !== null && $this->valid_until->lt(today())) {
            return self::EXPIRED;
        }

        return (string) $this->status;
    }
}
