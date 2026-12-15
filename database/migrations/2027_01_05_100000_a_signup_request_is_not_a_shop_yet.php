<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * طلبُ تسجيلٍ قبل أن توجد الشركة — مسوّدةٌ ومستنداتُها ورسائلُها.
 *
 * إضافيّةٌ بحتة: ثلاثةُ جداولَ جديدة وعمودٌ فارغٌ على `invoices` يربط الفاتورةَ الرسميّة
 * بالمستند الذي صدرت عنه. لا صفَّ قائمٌ يتغيّر، ولا كلمةُ مرورٍ تُخزَّن في أيٍّ منها.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('signup_requests', function (Blueprint $table) {
            $table->id();
            $table->string('ref', 26)->unique();
            // مفتاحُ الشاشة لهذه المحاولة — ضغطتان معًا تُنتجان طلبًا واحدًا
            $table->string('client_key', 64)->nullable()->unique();

            // الحالُ الدورةُ — وما بعدها محاورُ مستقلّة: الموافقةُ والسدادُ والمستندُ والإرسال
            $table->string('status', 20)->default('draft');
            $table->string('approval_status', 12)->default('pending');
            $table->string('payment_status', 12)->default('unpaid');
            $table->string('document_status', 12)->default('none');
            $table->string('send_status', 16)->default('none');

            // ما يُعرض في القائمة ويُبحث — يُنسخ من المسوّدة عند كلّ حفظ
            $table->string('company_name', 150)->nullable();
            $table->string('owner_name', 150)->nullable();
            $table->string('phone', 20)->nullable()->index();
            $table->string('email', 150)->nullable();
            $table->foreignId('plan_id')->nullable()->index()->constrained('plans')->nullOnDelete();
            $table->string('subscription_mode', 8)->nullable();
            $table->string('cycle', 12)->nullable();
            $table->decimal('total', 12, 3)->nullable();
            $table->decimal('renewal_amount', 12, 3)->nullable();

            // المسوّدةُ كما كُتبت — بلا كلمة مرور، ولا يُقبل مفتاحٌ بهذا الاسم
            $table->json('payload')->nullable();

            $table->foreignId('crm_lead_id')->nullable()->index()->constrained('crm_leads')->nullOnDelete();
            $table->foreignId('business_id')->nullable()->unique()->constrained('businesses')->nullOnDelete();
            $table->foreignId('assigned_to')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->index()->constrained('users')->nullOnDelete();

            $table->timestamp('approved_at')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->decimal('paid_amount', 12, 3)->nullable();
            $table->string('payment_method', 40)->nullable();
            $table->string('payment_reference', 80)->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->string('cancel_reason', 255)->nullable();
            $table->timestamps();

            $table->index(['status', 'updated_at']);
        });

        Schema::create('signup_request_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('signup_request_id')->constrained('signup_requests')->cascadeOnDelete();
            // QT-P-0001 — ترقيمٌ مستقلٌّ عن INV-P فلا يُحسب إيرادًا
            $table->string('number', 20)->unique();
            $table->unsignedSmallInteger('revision')->default(1);
            $table->boolean('is_current')->default(true);
            $table->string('status', 12)->default('issued');
            // لقطةٌ ثابتة: العميل والمُصدِر والباقة والمزايا والحدود والبنود والأسعار والإجمالي
            $table->json('snapshot');
            $table->string('snapshot_hash', 64);
            $table->decimal('total', 12, 3);
            $table->string('pdf_path', 255)->nullable();

            // رابطُ العميل الآمن — مجزَّأٌ للبحث ومشفَّرٌ لإعادة العرض، ينتهي ويُلغى
            $table->string('token_hash', 64)->unique();
            $table->text('token_enc');
            $table->timestamp('token_expires_at');
            $table->timestamp('token_revoked_at')->nullable();

            $table->timestamp('valid_until')->nullable();
            $table->string('change_reason', 255)->nullable();
            // الفاتورةُ الرسميّة التي صارت إليها — تُكتب مرّةً عند إنشاء الشركة
            $table->foreignId('invoice_id')->nullable()->index()->constrained('invoices')->nullOnDelete();
            $table->foreignId('issued_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->timestamp('issued_at');
            $table->timestamps();

            $table->unique(['signup_request_id', 'revision']);
        });

        Schema::create('signup_request_sends', function (Blueprint $table) {
            $table->id();
            $table->foreignId('signup_request_id')->index()->constrained('signup_requests')->cascadeOnDelete();
            $table->foreignId('document_id')->index()->constrained('signup_request_documents')->cascadeOnDelete();
            $table->string('channel', 12)->default('whatsapp');
            $table->string('phone', 20);
            // queued | sent | delivered | read | failed | unavailable — لا «sent» قبل ردّ المزوّد
            $table->string('status', 12)->default('queued');
            $table->string('provider_message_id', 120)->nullable()->index();
            $table->string('error', 255)->nullable();
            // مستندٌ ونصٌّ ودقيقةٌ: الضغطُ المتكرّر لا يُرسل ثانيةً
            $table->string('idempotency_key', 64)->unique();
            $table->foreignId('requested_by')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::table('invoices', function (Blueprint $table) {
            $table->foreignId('signup_document_id')->nullable()->after('plan_id')->index()
                ->constrained('signup_request_documents')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            // الفهرسُ قبل العمود: SQLite لا يُسقط عمودًا يحمل فهرسًا
            $table->dropForeign(['signup_document_id']);
            $table->dropIndex(['signup_document_id']);
            $table->dropColumn('signup_document_id');
        });
        Schema::dropIfExists('signup_request_sends');
        Schema::dropIfExists('signup_request_documents');
        Schema::dropIfExists('signup_requests');
    }
};
