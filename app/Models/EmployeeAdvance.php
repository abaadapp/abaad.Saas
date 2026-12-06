<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** سلفةٌ صُرفت لموظّف. رصيدُها يُحسب من الأقساط المعتمدة ولا يُكتب. */
class EmployeeAdvance extends Model
{
    protected $guarded = [];

    protected $casts = ['amount' => 'decimal:3', 'granted_on' => 'date'];

    public function employee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function installments(): HasMany
    {
        return $this->hasMany(PayrollDeduction::class, 'employee_advance_id');
    }

    /**
     * ما بقي منها = المبلغ − أقساطُ مسيراتٍ معتمدة. أقساط المسودّات لا تُنقص
     * (يمكن حذفها)، لكنّ `reserved()` يحسبها كي لا يُقسَّط ما يتجاوز الرصيد في مسودتين.
     */
    public function remaining(): float
    {
        return round((float) $this->amount - $this->installmentsSum(true), 3);
    }

    /** ما يمكن تقسيطه الآن = المبلغ − كل الأقساط (معتمدة أو في مسودة) */
    public function reserved(?int $exceptLineId = null): float
    {
        return round((float) $this->amount - $this->installmentsSum(false, $exceptLineId), 3);
    }

    private function installmentsSum(bool $approvedOnly, ?int $exceptLineId = null): float
    {
        $q = PayrollDeduction::where('employee_advance_id', $this->id);
        if ($exceptLineId) {
            $q->where('payroll_line_id', '!=', $exceptLineId);
        }
        if ($approvedOnly) {
            $q->whereHas('line.run', fn ($r) => $r->where('status', '!=', 'مسودة'));
        }

        return (float) $q->sum('amount');
    }
}
