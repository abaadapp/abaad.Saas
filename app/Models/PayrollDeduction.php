<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** بندُ خصمٍ في سطر مسيرة: نوعٌ ومبلغٌ وسبب */
class PayrollDeduction extends Model
{
    public const TYPES = ['absence', 'lateness', 'advance_installment', 'penalty', 'other'];

    protected $guarded = [];

    protected $casts = ['amount' => 'decimal:3', 'penalty_notice_on' => 'date', 'penalty_hearing_on' => 'date', 'penalty_days' => 'decimal:2'];

    public function line(): BelongsTo
    {
        return $this->belongsTo(PayrollLine::class, 'payroll_line_id');
    }

    public function advance(): BelongsTo
    {
        return $this->belongsTo(EmployeeAdvance::class, 'employee_advance_id');
    }
}
