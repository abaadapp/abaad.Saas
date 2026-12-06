<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** سطر موظّفٍ في مسيرة — صافيه يُحسب ولا يُكتب */
class PayrollLine extends Model
{
    protected $guarded = [];

    protected $casts = [
        'basic' => 'decimal:3', 'allowances' => 'decimal:3', 'overtime' => 'decimal:3',
        'deductions' => 'decimal:3', 'net' => 'decimal:3', 'paid_amount' => 'decimal:3',
        'paid' => 'boolean', 'paid_at' => 'datetime',
        'eosb_accrued' => 'decimal:3', 'sp_employer' => 'decimal:3', 'sp_employee' => 'decimal:3', 'penalty_held' => 'decimal:3',
    ];

    public function run(): BelongsTo { return $this->belongsTo(PayrollRun::class, 'payroll_run_id'); }

    public function employee(): BelongsTo { return $this->belongsTo(User::class, 'user_id'); }

    /** ما بقي من راتب السطر — صفرٌ لسطرٍ دُفع كاملًا (ومنه ما دُفع قبل الصرف الجزئي) */
    public function remaining(): float
    {
        return $this->paid ? 0.0 : round(max(0, (float) $this->net - (float) $this->paid_amount), 3);
    }

    /** الصافي = (أساسي + بدلات + إضافي) − خصومات، ولا ينزل تحت الصفر */
    public function computeNet(): float
    {
        $gross = (float) $this->basic + (float) $this->allowances + (float) $this->overtime;

        // وحصّةُ الموظف المحجوزة للحماية الاجتماعية (تُكتب عند الاعتماد وحده) تنقص الصافي — NULL قبله
        return round(max(0, $gross - (float) $this->deductions - (float) ($this->sp_employee ?? 0)), 3);
    }
}
