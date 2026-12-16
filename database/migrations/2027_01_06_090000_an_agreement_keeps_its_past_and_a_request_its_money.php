<?php

use App\Support\Addons\IntegrationAddons;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * الجولةُ الثانية لطلبات التسجيل والاتفاقات — إضافاتٌ فقط، لا حذفَ ولا تعديلَ لصفٍّ قائم.
 *
 *   - الوثيقةُ تحمل بصمةَ **مدخلات الاتفاق** (`inputs_hash`) وحالَ أرشفة ملفّها صراحةً.
 *   - الطلبُ يحمل الوثيقةَ التي اعتُمدت بعينها، والزائدَ عن السداد، وتسويةَ ما دُفع عند الإلغاء.
 *   - الإرسالُ يحمل نوعَه (رابط / ملفّ) وعددَ محاولاته وأوقاتَ حالاته.
 *   - الاتفاقُ يحمل رقمَ نسخته ولقطتَه، وكلُّ نسخةٍ سابقةٍ تبقى في `subscription_agreement_versions`.
 *   - مرفقاتُ ملفّ الشركة عند المنصّة (`platform_attachments`) — قبل الإنشاء على الطلب وبعده على الشركة.
 *   - ثلاثُ إضافاتٍ جديدةٍ في الكتالوج (واتساب بزنس، واتساب API، إنستقرام): **بلا سعر وغيرُ معروضةٍ للبيع**.
 */
return new class extends Migration
{
    /** code => [name, name_en, capability, sort] — بلا سعر: `quote` وغيرُ معروضة حتى يعتمد المالكُ سعرًا */
    public function up(): void
    {
        Schema::table('signup_request_documents', function (Blueprint $table) {
            $table->string('inputs_hash', 64)->nullable()->after('snapshot_hash');
            $table->string('pdf_status', 10)->default('pending')->after('pdf_path');
            $table->string('pdf_error', 255)->nullable()->after('pdf_status');
            $table->string('pdf_sha256', 64)->nullable()->after('pdf_error');
            $table->timestamp('pdf_archived_at')->nullable()->after('pdf_sha256');
        });

        Schema::table('signup_requests', function (Blueprint $table) {
            $table->foreignId('approved_document_id')->nullable()->index()->constrained('signup_request_documents')->nullOnDelete();
            $table->foreignId('approved_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->foreignId('paid_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->decimal('overpaid_amount', 12, 3)->nullable();
            // none | refund_due | refunded | credited
            $table->string('settlement_status', 12)->default('none');
            $table->decimal('settlement_amount', 12, 3)->nullable();
            $table->string('settlement_method', 40)->nullable();
            $table->string('settlement_reference', 80)->nullable();
            $table->string('settlement_note', 255)->nullable();
            $table->timestamp('settled_at')->nullable();
            $table->foreignId('settled_by')->nullable()->index()->constrained('users')->nullOnDelete();
        });

        Schema::table('signup_request_sends', function (Blueprint $table) {
            // link | pdf
            $table->string('kind', 8)->default('link')->after('channel');
            $table->unsignedSmallInteger('attempts')->default(0);
            $table->timestamp('sent_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->timestamp('read_at')->nullable();
            $table->timestamp('failed_at')->nullable();
        });

        Schema::table('subscription_agreements', function (Blueprint $table) {
            $table->unsignedInteger('version')->default(1);
            // لقطةُ بنود الاتفاق الماليّة كما اعتُمدت — تُقرأ ولا تُعاد من الكتالوج
            $table->json('terms')->nullable();
            $table->foreignId('updated_by')->nullable()->index()->constrained('users')->nullOnDelete();
        });

        Schema::create('subscription_agreement_versions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->index()->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('agreement_id')->constrained('subscription_agreements')->cascadeOnDelete();
            $table->unsignedInteger('version');
            // الاتفاقُ كما كان في هذه النسخة: المزايا والحدود وسعر التجديد واللقطة
            $table->json('state');
            // ما تغيّر عن سابقتها — للعرض في السجلّ
            $table->json('changes')->nullable();
            // signup | edit
            $table->string('source', 12)->default('edit');
            $table->string('reason', 255)->nullable();
            $table->foreignId('changed_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->string('changed_by_name', 150)->nullable();
            $table->timestamp('created_at')->nullable();

            $table->unique(['agreement_id', 'version']);
        });

        Schema::create('platform_attachments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->nullable()->index()->constrained('businesses')->cascadeOnDelete();
            $table->foreignId('signup_request_id')->nullable()->index()->constrained('signup_requests')->nullOnDelete();
            $table->string('name', 190);
            $table->string('path', 255);
            $table->string('mime', 100)->nullable();
            $table->unsignedBigInteger('size')->default(0);
            $table->string('note', 255)->nullable();
            $table->foreignId('uploaded_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->string('uploaded_by_name', 150)->nullable();
            $table->timestamps();
        });

        // فاتورةُ طلب التسجيل واحدةٌ وتحمل كلَّ إضافات الاتفاق — وكان الفهرسُ الفريد يسمح بطلب إضافةٍ واحدٍ للفاتورة،
        // فيسقط إنشاءُ شركةٍ بإضافتين. يصير فهرسًا عاديًّا؛ ولا يتكرّر التفعيل: `AddonOrders::settle` يقفل ويفحص الحالة.
        // بفحصِ الوجود: تراجعُ هذه الهجرة يُبقي الفهرسَ عاديًّا، فإعادتُها تجد الفريدَ قد ذهب
        if (Schema::hasIndex('addon_orders', 'addon_orders_invoice_id_unique')) {
            Schema::table('addon_orders', fn (Blueprint $table) => $table->dropUnique(['invoice_id']));
        }
        if (! Schema::hasIndex('addon_orders', 'addon_orders_invoice_id_index')) {
            Schema::table('addon_orders', fn (Blueprint $table) => $table->index('invoice_id'));
        }

        // الإضافاتُ الثلاث لكلّ الباقات — بلا سعرٍ وغيرَ معروضةٍ للبيع (`IntegrationAddons`)
        IntegrationAddons::seed();
    }

    public function down(): void
    {
        // الفهرسُ قبل العمود في كلّ عمود ربط: SQLite لا يُسقط عمودًا يحمل فهرسًا
        Schema::dropIfExists('platform_attachments');
        Schema::dropIfExists('subscription_agreement_versions');

        Schema::table('subscription_agreements', function (Blueprint $table) {
            $table->dropForeign(['updated_by']);
            $table->dropIndex(['updated_by']);
            $table->dropColumn('updated_by');
            $table->dropColumn(['version', 'terms']);
        });
        Schema::table('signup_request_sends', function (Blueprint $table) {
            $table->dropColumn(['kind', 'attempts', 'sent_at', 'delivered_at', 'read_at', 'failed_at']);
        });
        Schema::table('signup_requests', function (Blueprint $table) {
            $table->dropForeign(['approved_document_id']);
            $table->dropIndex(['approved_document_id']);
            $table->dropColumn('approved_document_id');
            $table->dropForeign(['approved_by']);
            $table->dropIndex(['approved_by']);
            $table->dropColumn('approved_by');
            $table->dropForeign(['paid_by']);
            $table->dropIndex(['paid_by']);
            $table->dropColumn('paid_by');
            $table->dropForeign(['settled_by']);
            $table->dropIndex(['settled_by']);
            $table->dropColumn('settled_by');
            $table->dropColumn(['overpaid_amount', 'settlement_status', 'settlement_amount', 'settlement_method', 'settlement_reference', 'settlement_note', 'settled_at']);
        });
        Schema::table('signup_request_documents', function (Blueprint $table) {
            $table->dropColumn(['inputs_hash', 'pdf_status', 'pdf_error', 'pdf_sha256', 'pdf_archived_at']);
        });
        // وفهرسُ `addon_orders.invoice_id` يبقى عاديًّا: قد حملت فاتورةٌ طلبين، وإعادةُ الفريد تُسقط التراجع
        // وصفوفُ الكتالوج الثلاثة تبقى: قد عُلِّق عليها طلبٌ أو استحقاق، وحذفُها حذفُ بيانات
    }
};
