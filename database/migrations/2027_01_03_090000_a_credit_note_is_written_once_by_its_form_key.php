<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * إشعارُ الدائن يُكتب مرّةً واحدة — رمزُ نموذجه وبصمتُه على الإشعار، والرمزُ فريدٌ في متجره.
 *
 * كان النموذجُ المُرسَل مرّتين يُحرس بقفلٍ على رمزه في الذاكرة المؤقّتة ليومٍ واحد وحده
 * (`CustomerInvoiceController::creditNote`): ذاكرةٌ تُفرَّغ أو لا تُشارَك بين خادمين تفتح البابَ
 * لإشعارٍ ثانٍ بالطلب نفسِه. الآن يُكتب الرمزُ (`request_key`) وبصمةُ ما طُلب به
 * (`request_fingerprint`) على الإشعار نفسِه في معاملته: الرمزُ نفسُه بالبصمة نفسِها يُجاب بالإشعار
 * الأوّل ولا يُكتب غيرُه، وبغيرها يُردّ (`CustomerInvoices::creditNote`). والإشعارُ المعتمَد بيدين
 * يحمل رمزَ طلبه (`FinancialCorrections::issueApprovedCreditNote`). كما فعل سدادُ المورّد
 * (`2026_12_31_090000_a_supplier_payment_is_written_once`).
 *
 * ═══ آمنةٌ على البيانات القديمة ═══
 *
 * العمودان يقبلان الفراغ ولا يُملآن لماضٍ: الإشعاراتُ القائمة تبقى بلا رمز، والفراغُ لا يصطدم
 * بالفراغ في الفهرس الفريد. ومع ذلك يُسأل قبل بنائه عن رمزٍ مكرَّرٍ في متجرٍ واحد: إن وُجد توقّفت
 * الهجرة برسالةٍ تسمّيه، ولا يُحذف صفٌّ ولا يُدمج.
 *
 * ينتظر موافقةَ المالك قبل أن يُشغَّل على الإنتاج. لا يُطبَّق إلّا على قواعد الاختبار المحلّيّة.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('customer_credit_notes', function (Blueprint $table) {
            if (! Schema::hasColumn('customer_credit_notes', 'request_key')) {
                $table->string('request_key', 64)->nullable();
            }
            if (! Schema::hasColumn('customer_credit_notes', 'request_fingerprint')) {
                $table->char('request_fingerprint', 64)->nullable();
            }
        });

        $twice = DB::table('customer_credit_notes')->whereNotNull('request_key')
            ->select('business_id', 'request_key')->groupBy('business_id', 'request_key')
            ->havingRaw('count(*) > 1')->limit(5)->get();

        if ($twice->isNotEmpty()) {
            throw new RuntimeException('لا يُبنى فهرسُ رمز إشعار الدائن: في القاعدة رموزٌ مكرّرة في متجرٍ واحد ('
                .$twice->map(fn ($r) => $r->business_id.':'.$r->request_key)->implode('، ')
                .'). لم يُحذف شيءٌ ولم يُدمج — تُراجَع بيدٍ ثمّ تُعاد الهجرة.');
        }

        if (! Schema::hasIndex('customer_credit_notes', ['business_id', 'request_key'], 'unique')) {
            Schema::table('customer_credit_notes', function (Blueprint $table) {
                $table->unique(['business_id', 'request_key']);
            });
        }
    }

    /** ولا يُتراجع عنه وفيه رموز — نزولُه يمحو ما يمنع كتابةَ الإشعار نفسِه مرّتين */
    public function down(): void
    {
        $held = DB::table('customer_credit_notes')->whereNotNull('request_key')->count();

        if ($held > 0) {
            throw new RuntimeException('لا يُتراجع عن رمز إشعار الدائن وفي القاعدة '.$held.' إشعارًا يحمله — ارجع بالكود وحده فيبقى العمود.');
        }

        if (Schema::hasIndex('customer_credit_notes', ['business_id', 'request_key'], 'unique')) {
            Schema::table('customer_credit_notes', function (Blueprint $table) {
                $table->dropUnique(['business_id', 'request_key']);
            });
        }
        Schema::table('customer_credit_notes', function (Blueprint $table) {
            $table->dropColumn(array_values(array_filter(
                ['request_key', 'request_fingerprint'],
                fn ($c) => Schema::hasColumn('customer_credit_notes', $c),
            )));
        });
    }
};
