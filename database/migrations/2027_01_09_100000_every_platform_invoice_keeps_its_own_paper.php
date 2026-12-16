<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * كلُّ فاتورةٍ للمنصّة تحمل ورقتَها هي — وتعرف اتفاقيتَها ورابطَها وما أُرسل منها.
 *
 * ═══ ما يُضاف (كلُّه فارغٌ لما سبق — لا صفَّ قائمًا يُمسّ) ═══
 *
 * `invoices.paper`: لقطةُ الورقة يومَ الإصدار (البائعُ والعميلُ والبنودُ والأسعارُ والدورةُ واللغةُ والتصميمُ والشعار).
 * الفاتورةُ التي تحملها تُرسم بمحرّك الورق منها وحدَها؛ والتي لا تحملها (كلُّ ما صدر قبل هذه الهجرة) تبقى على
 * طريقها كما كان حرفًا: فاتورةُ طلب التسجيل من لقطة وثيقتها، وما سواها بقالبها القديم.
 *
 * `invoices.agreement_document_id`: الاتفاقيةُ أو الملحقُ الذي يحكم **هذه** العمليّة بعينها — فلا تُجمع فاتورةٌ
 * قديمةٌ مع اتفاقيةٍ جديدة. و`platform_documents.invoice_id` الوجهُ الآخر للرابط نفسِه.
 *
 * `invoices.share_token_hash` / `share_token_enc`: الرابطُ الآمنُ للفاتورة النهائيّة — يُنشأ عند أوّل طلبٍ له.
 * `invoices.share_expires_at` / `share_revoked_at`: عمرُ الرابط وإلغاؤه — بابُ وصولٍ لا يمسّ لقطةَ الفاتورة ولا أصلَها.
 *
 * `platform_invoice_sends`: سجلُّ ما أرسله المديرُ من فاتورةٍ بعينها — لأيّ شركةٍ، قديمةً كانت أو من طلب تسجيل.
 *
 * ═══ التراجع ═══
 *
 * إسقاطُ الأعمدة والجدول. الفواتيرُ نفسُها لا تُمسّ (رقمُها ومبلغُها وحالُها)، وما حُفظ من ملفّاتٍ يبقى على القرص
 * وفي `platform_attachments`؛ وتعود الفواتيرُ التي صدرت بعد الهجرة تُرسم بالقالب القديم.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->json('paper')->nullable();
            $table->unsignedBigInteger('agreement_document_id')->nullable()->index();
            $table->string('share_token_hash', 64)->nullable()->unique();
            $table->text('share_token_enc')->nullable();
            $table->timestamp('share_expires_at')->nullable();
            $table->timestamp('share_revoked_at')->nullable();
        });

        Schema::table('platform_documents', function (Blueprint $table) {
            $table->unsignedBigInteger('invoice_id')->nullable()->index();
        });

        Schema::create('platform_invoice_sends', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('business_id')->index();
            $table->unsignedBigInteger('invoice_id')->index();
            $table->string('kind', 16);
            $table->string('language', 2)->default('ar');
            $table->string('phone', 32)->default('');
            $table->string('status', 16)->default('queued');
            $table->string('error', 255)->nullable();
            $table->string('provider_message_id', 191)->nullable()->index();
            $table->unsignedInteger('attempts')->default(0);
            $table->unsignedBigInteger('requested_by')->nullable();
            $table->string('requested_by_name', 150)->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->timestamp('read_at')->nullable();
            $table->timestamp('failed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_invoice_sends');

        Schema::table('platform_documents', function (Blueprint $table) {
            $table->dropIndex(['invoice_id']);
            $table->dropColumn('invoice_id');
        });

        Schema::table('invoices', function (Blueprint $table) {
            $table->dropUnique(['share_token_hash']);
            $table->dropIndex(['agreement_document_id']);
            $table->dropColumn(['paper', 'agreement_document_id', 'share_token_hash', 'share_token_enc', 'share_expires_at', 'share_revoked_at']);
        });
    }
};
