<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * الاستعادةُ بالبريد أُقفلت بقرار المالك (`PasswordPolicy::recoveryOpen`) — وما صدر قبلها يموت معها.
 *
 * روابطُ التعيين تُمحى، ومحاولاتُ الاستعادة ورموزُها المفتوحة تُختم مستعملةً: لا يحيا رمزٌ قديم
 * يومَ يُفتح الباب. ولا تُمسّ كلمةُ مرورٍ ولا جلسةٌ ولا بريدُ استعادةٍ محفوظ.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('password_reset_tokens')->delete();
        DB::table('password_recovery_otps')->whereNull('used_at')->update(['used_at' => now(), 'updated_at' => now()]);
        DB::table('password_recovery_challenges')->whereNull('used_at')->update(['used_at' => now(), 'state' => 'used', 'updated_at' => now()]);
    }

    public function down(): void
    {
        // رمزٌ مات لا يُعاد
    }
};
