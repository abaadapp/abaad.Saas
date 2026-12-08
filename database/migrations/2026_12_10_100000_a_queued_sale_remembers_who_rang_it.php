<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * ‏بيعةُ الطابور تُنسب إلى من باعها فعلًا — لا إلى من أرسلها بعد الانقطاع.
 *
 * ═══ ما كان ═══
 *
 * البيعةُ المحفوظة على الجهاز بلا اتصال تُرسل حين تعود الشبكة بجلسة من يقف
 * على الصندوق **يومئذٍ**، فيكتبها الخادمُ باسمه (`PosCashier::id()`). فإن خرج
 * البائعُ ودخل غيرُه على الجهاز نفسِه كُتبت نقديّةُ الأوّل باسم الثاني.
 *
 * ═══ ما يضيفه هذا الملفّ — إضافاتٌ وحدها ═══
 *
 *   - جدولٌ جديد `pos_till_tickets`: تذكرةُ الصندوق التي يوقّعها الخادمُ لمن
 *     يقف عليه (الحساب، والكاشير المختار، والمتجر، والفرع، والجهاز، والجلسة)،
 *     وتُلغى حين يخرج أو يُعطَّل أو تتغيّر كلمتُه أو صلاحيّاتُه أو يُبدَّل
 *     الكاشير. انظر `App\Support\TillTicket`.
 *   - ثلاثةُ أعمدةٍ جديدة فارغة على `orders`: من أرسلها (`sent_by_user_id`)،
 *     وبأيّ تذكرة (`till_ticket_id`)، وكيف عُرف بائعُها (`attribution`).
 *
 * لا يُكتب صفٌّ قديم، ولا يُغيَّر عمودٌ قائم، ولا يُضاف فهرسٌ على `orders`
 * (بناءُ الفهرس يقفل الكتابة فيها لحظةَ بنائه، ولا يُحتاج إليه). والطلباتُ
 * القديمة تبقى بأعمدتها الجديدة فارغة: لم تُعرف يومئذٍ، ولا تُخمَّن.
 *
 * وهي حمايةٌ لا يُرجَع عنها بالكود وحده (`deploy/rollback-barriers.txt`): الكودُ الأقدم
 * لا يقرأ التذكرة، فرجوعٌ يعبرها يكتب بيعةَ الانقطاع باسم من أرسلها من جديد. فيُردّ
 * ما لم تُسمَّ في `ALLOW_SECURITY_ROLLBACK` فوق `ALLOW_MIGRATIONS` — بقرار المالك.
 * ورجوعٌ مسمّى كذلك آمنٌ تشغيليًّا: شُغّل كودُ main على قاعدةٍ هاجرها هذا الملفّ وكتب
 * فيها كودُه (بيعةٌ بلا بائع، وتذكرة) فباع، وقرأ كلَّ شاشة طلبات، وردّ ما كُتب مكرَّرًا.
 * ولا يغيّر الرجوعُ ما كُتب قبله.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('pos_till_tickets')) {
            Schema::create('pos_till_tickets', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('business_id')->index();
                // ‏الحسابُ الداخل بجلسته — وهو من يملك الصلاحيّات
                $table->unsignedBigInteger('user_id')->index();
                // ‏والكاشيرُ الواقف على الصندوق (`PosCashier`) — من تُنسب إليه البيعة
                $table->unsignedBigInteger('cashier_id')->index();
                $table->unsignedBigInteger('branch_id')->nullable();
                $table->unsignedBigInteger('pos_device_id')->nullable();
                // ‏بصمةُ الجلسة لا معرّفُها: يُعرف بها ما أُصدر لها فيُلغى معها
                $table->string('session_hash', 64)->nullable()->index();
                $table->string('nonce', 40)->unique();
                $table->timestamp('issued_at');
                $table->timestamp('expires_at');
                $table->timestamp('revoked_at')->nullable();
                $table->string('revoked_reason', 40)->nullable();
                $table->timestamps();
            });
        }

        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'sent_by_user_id')) {
                $table->unsignedBigInteger('sent_by_user_id')->nullable();
            }
            if (! Schema::hasColumn('orders', 'till_ticket_id')) {
                $table->unsignedBigInteger('till_ticket_id')->nullable();
            }
            if (! Schema::hasColumn('orders', 'attribution')) {
                $table->string('attribution', 16)->nullable();
            }
        });
    }

    public function down(): void
    {
        /*
         * ‏ولا يُمحى ما يقول من باع ومن أرسل وبأيّ تذكرة: إن كُتب في أيّ طلبٍ
         * شيءٌ من الأعمدة الثلاثة رُفض الرجوع كلُّه قبل أن يُمسّ شيء — فمحوُها
         * يُسقط الشاهدَ الوحيد على بائع البيعة ومرسلها.
         *
         * ‏والتذاكرُ ليست عابرة: `orders.till_ticket_id` يسمّي تذكرةً بعينها،
         * وسببُ «لا يُعرف بائعها» في سجلّ النشاط يُقرأ بها (أُلغيت متى، ولماذا).
         * فما دام في الجدول صفٌّ واحد رُفض الرجوع أيضًا. والرجوعُ المسموح
         * بالكود وحده (`deploy/rollback-code.sh`) لا يشغّل `down()` أصلًا.
         */
        foreach (['sent_by_user_id', 'till_ticket_id', 'attribution'] as $column) {
            if (Schema::hasColumn('orders', $column)
                && DB::table('orders')->whereNotNull($column)->exists()) {
                throw new RuntimeException("orders.{$column} records who rang or sent a till sale — refusing to drop it.");
            }
        }

        if (Schema::hasTable('pos_till_tickets') && DB::table('pos_till_tickets')->exists()) {
            throw new RuntimeException('pos_till_tickets holds the tickets orders name — refusing to drop it.');
        }

        Schema::table('orders', function (Blueprint $table) {
            foreach (['attribution', 'till_ticket_id', 'sent_by_user_id'] as $column) {
                if (Schema::hasColumn('orders', $column)) {
                    $table->dropColumn($column);
                }
            }
        });

        Schema::dropIfExists('pos_till_tickets');
    }
};
