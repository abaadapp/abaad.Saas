<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * رمزُ محاولة الاستعادة يُحفظ بصمةً — كرمز التحقّق وجهازِ نقطة البيع.
 *
 * كان يُكتب نصًّا، فمن قرأ الجدولَ والمحاولةُ مأذونٌ لها غيّر كلمةَ مرور صاحبها. والعمودُ نفسُه
 * (٦٤ حرفًا) يسع البصمة، فيُستبدل ما فيه مكانَه: محاولةٌ مفتوحةٌ لحظةَ النشر تبقى صالحةً لصاحبها،
 * والقديمةُ المنتهية لا يبقى رمزُها.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('password_recovery_challenges')->select('id', 'token')->orderBy('id')->chunkById(500, function ($rows) {
            foreach ($rows as $row) {
                // بصمةٌ كُتبت من قبلُ لا تُبصَم ثانيةً: الرمزُ ٤٨ حرفًا والبصمةُ ٦٤
                if (strlen($row->token) !== 64) {
                    DB::table('password_recovery_challenges')->where('id', $row->id)->update(['token' => hash('sha256', $row->token)]);
                }
            }
        });
    }

    /** البصمةُ لا تُردّ إلى رمزها: تُقفل المحاولاتُ المفتوحة، ويبدأ صاحبُها من جديد */
    public function down(): void
    {
        DB::table('password_recovery_challenges')->whereNull('used_at')->update(['used_at' => now(), 'state' => 'used']);
    }
};
