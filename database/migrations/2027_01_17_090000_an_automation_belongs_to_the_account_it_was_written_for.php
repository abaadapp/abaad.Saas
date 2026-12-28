<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/*
 * ‏‏الأتمتةُ تتبع الحسابَ الذي كُتبت له (`App\Support\AutomationAccounts`).
 *
 * عمودٌ واحدٌ يُضاف، ولا يتغيّر على أحدٍ شيءٌ يومَ النشر: الموجودُ يُنسب إلى حسابات متجره كلِّها كما هي
 * الآن — المربوطِ منها والمفصول. وما لا حسابَ لمتجره يبقى فارغًا حتى يُربط أوّلُ حساب.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('channel_automations', function (Blueprint $table) {
            $table->json('accounts')->nullable();
        });

        foreach (DB::table('channel_automations')->distinct()->orderBy('business_id')->pluck('business_id') as $bid) {
            $instagram = DB::table('instagram_connections')->where('business_id', $bid)->pluck('ig_user_id')
                ->map(fn ($id) => (string) $id)->filter(fn (string $id) => $id !== '');

            $whatsapp = DB::table('whatsapp_connections')->where('owner_type', 'business')->where('business_id', $bid)
                ->orderByDesc('id')->get(['phone_number_id', 'display_phone_number'])
                ->flatMap(function ($c) {
                    $digits = (string) preg_replace('/\D+/', '', (string) $c->display_phone_number);

                    return [(string) $c->phone_number_id, strlen($digits) >= 8 ? 'n:'.$digits : ''];
                })->filter(fn (string $key) => $key !== '');

            foreach (['instagram' => $instagram, 'whatsapp' => $whatsapp] as $channel => $accounts) {
                if ($accounts->isNotEmpty()) {
                    DB::table('channel_automations')->where('business_id', $bid)->where('channel', $channel)
                        ->update(['accounts' => json_encode($accounts->unique()
                            // ‏‏البصمةُ نفسُها التي يكتبها `AutomationAccounts::key`
                            ->map(fn (string $key) => substr(hash('sha256', $channel.'|'.$key), 0, 32))->values()->all())]);
                }
            }
        }
    }

    public function down(): void
    {
        Schema::table('channel_automations', fn (Blueprint $table) => $table->dropColumn('accounts'));
    }
};
