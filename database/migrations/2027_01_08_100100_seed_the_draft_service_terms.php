<?php

use App\Support\Agreements\ServiceTermsDrafts;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/*
 * يزرع مسوّداتِ شروط الخدمات (عربيّةً وإنجليزيّة) — **مسوّداتٍ لم تُعتمد**.
 *
 * لا يعتمد شيئًا: الاعتمادُ القانونيّ قرارُ المالك من شاشة القوالب، ولا يُصدر اتفاقٌ ملزمٌ بما لم يُعتمد.
 * والبذرُ لا يكتب فوق صفٍّ قائم (تعديلُ المدير يبقى). و`down()` يحذف ما بقي مسوّدةً لم يُعدَّل وحده.
 */
return new class extends Migration
{
    public function up(): void
    {
        ServiceTermsDrafts::run();
    }

    public function down(): void
    {
        $ids = DB::table('platform_document_templates')->whereNotNull('service_code')->where('legal_status', 'draft')->where('version', 1)->pluck('id');
        DB::table('platform_document_template_versions')->whereIn('template_id', $ids)->delete();
        DB::table('platform_document_templates')->whereIn('id', $ids)->delete();
    }
};
