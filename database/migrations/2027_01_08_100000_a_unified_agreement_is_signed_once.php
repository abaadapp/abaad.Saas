<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/*
 * اتفاقيةُ اشتراكٍ وخدماتٍ واحدةٌ يوقّعها العميلُ مرّةً — على محرّك التوقيع القائم.
 *
 * ═══ ما يُضاف ولا يُبدَّل ═══
 *
 * لا نظامَ توقيعٍ ثانٍ ولا رمزًا ثانيًا ولا مخزنَ توقيعٍ آخر: أعمدةٌ **اختياريّةٌ** على جدولَي القوالب والمستندات.
 * ومستندٌ قديمٌ يبقى بأعمدته الفارغة وسلوكِه كما هو (`kind = null`)؛ ولا يُكتب شيءٌ على صفٍّ قائمٍ هنا.
 *
 * ═══ شروطُ كلّ خدمة ═══
 *
 * يُعاد استعمالُ `platform_document_templates` وسجلَّ إصداراتها: صفٌّ لكلّ رمزِ خدمةٍ حقيقيّ (`general` ثمّ
 * رموز القدرات والإضافات)، بنصٍّ عربيٍّ في `terms` وإنجليزيٍّ في `terms_en`. والاعتمادُ القانونيّ لإصدارٍ **بعينه**
 * وبصمةِ نصّه: تعديلُ نصٍّ معتمدٍ إصدارٌ جديدٌ يعود مسوّدةً.
 *
 * ═══ واتفاقيةٌ واحدةٌ حيّةٌ لكلّ وثيقة ═══
 *
 * فهرسٌ فريدٌ جزئيٌّ على (`signup_document_id`, `kind`) لما لم يُلغَ: ضغطتان أو طلبان معًا لا يُنتجان اتفاقيتين.
 * وهو بصياغةٍ تقبلها SQLite وPostgreSQL معًا. والمُلغاةُ تبقى سجلًّا ولا تمنع إصدارَ بديلتها.
 *
 * ═══ الرمز ═══
 *
 * للجديد يُحفظ `token_hash` (SHA-256) وحدَه؛ و`token` (القديم، فريدٌ وغيرُ فارغ) يأخذ قيمةً **لا تُفتح بها الصفحة**
 * (البحثُ بالنصّ الصريح لا يمرّ إلّا على ما `kind` فيه فارغ).
 *
 * والرجوعُ عنه بالكود وحده (Revert PR): الأعمدةُ تبقى والكودُ القديم لا يقرؤها. و`down()` يرفض ما دام فيها بياناتٌ
 * (اتفاقيةٌ صدرت، أو شروطُ خدمةٍ كُتبت) — لا يُحذف سجلُّ توقيعٍ بحذف عمود.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('platform_document_templates', function (Blueprint $table) {
            // `general` للشروط العامّة، وإلّا رمزُ القدرة أو الإضافة؛ null لقوالب المستندات القائمة
            $table->string('service_code', 40)->nullable()->unique();
            $table->unsignedInteger('section_sort')->nullable();
            $table->json('terms_en')->nullable();
            // draft | approved — null لما ليس شروطَ خدمة
            $table->string('legal_status', 16)->nullable();
            $table->foreignId('legal_approved_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->string('legal_approved_by_name', 120)->nullable();
            $table->timestamp('legal_approved_at')->nullable();
            $table->unsignedInteger('legal_approved_version')->nullable();
            // بصمةُ النصّ الذي اعتُمد — الاعتمادُ لهذا النصّ وحده
            $table->string('legal_approved_hash', 64)->nullable();
        });

        Schema::table('platform_documents', function (Blueprint $table) {
            $table->foreignId('signup_request_id')->nullable()->index()->constrained('signup_requests')->nullOnDelete();
            $table->foreignId('signup_document_id')->nullable()->index()->constrained('signup_request_documents')->nullOnDelete();
            // agreement | addendum | null (مستندٌ قديم)
            $table->string('kind', 16)->nullable()->index();
            $table->foreignId('parent_document_id')->nullable()->index()->constrained('platform_documents')->nullOnDelete();
            $table->string('signer_role', 120)->nullable();
            $table->string('language', 2)->nullable();
            // رمزُ الخدمة ← قالبُها وإصدارُه وبصمةُ نصّه يومَ الإصدار
            $table->json('terms_versions')->nullable();
            // بصمةُ الوثيقة المبدئيّة التي رُكِّبت منها
            $table->string('source_hash', 64)->nullable();
            // الأقسامُ المركَّبةُ كما رآها العميل — نصًّا مجمَّدًا بلغتها
            $table->json('composed')->nullable();
            $table->string('consent_version', 16)->nullable();
            // طلباتُ الإضافات التي يغطّيها الملحق
            $table->json('order_ids')->nullable();
            $table->string('token_hash', 64)->nullable()->unique();
        });

        // اتفاقيةٌ حيّةٌ واحدةٌ لكلّ وثيقة مبدئيّة — فهرسٌ جزئيٌّ تقبله SQLite وPostgreSQL
        DB::statement("create unique index platform_documents_one_live_per_signup_document on platform_documents (signup_document_id, kind) where signup_document_id is not null and status <> 'cancelled'");
    }

    public function down(): void
    {
        $used = DB::table('platform_documents')->whereNotNull('kind')->count()
            + DB::table('platform_document_templates')->whereNotNull('service_code')->where('legal_status', 'approved')->count();
        if ($used > 0) {
            throw new RuntimeException('لا يُتراجع: في المنصّة اتفاقياتٌ أو شروطُ خدماتٍ معتمدةٌ لا يُحذف سجلُّها بحذف عمود. ارجع بالكود وحده (Revert PR) واترك الأعمدة.');
        }

        DB::statement('drop index if exists platform_documents_one_live_per_signup_document');
        Schema::table('platform_documents', function (Blueprint $table) {
            $table->dropForeign(['signup_request_id']);
            $table->dropForeign(['signup_document_id']);
            $table->dropForeign(['parent_document_id']);
            // SQLite لا تُسقط عمودًا ما دام في فهرس — تُسقط الفهارسُ أوّلًا (وPostgreSQL تقبلها كذلك)
            $table->dropUnique(['token_hash']);
            foreach (['signup_request_id', 'signup_document_id', 'kind', 'parent_document_id'] as $column) {
                $table->dropIndex([$column]);
            }
            $table->dropColumn(['signup_request_id', 'signup_document_id', 'kind', 'parent_document_id', 'signer_role', 'language',
                'terms_versions', 'source_hash', 'composed', 'consent_version', 'order_ids', 'token_hash']);
        });
        DB::table('platform_document_templates')->whereNotNull('service_code')->delete();
        Schema::table('platform_document_templates', function (Blueprint $table) {
            $table->dropForeign(['legal_approved_by']);
            $table->dropUnique(['service_code']);
            $table->dropIndex(['legal_approved_by']);
            $table->dropColumn(['service_code', 'section_sort', 'terms_en', 'legal_status', 'legal_approved_by', 'legal_approved_by_name',
                'legal_approved_at', 'legal_approved_version', 'legal_approved_hash']);
        });
    }
};
