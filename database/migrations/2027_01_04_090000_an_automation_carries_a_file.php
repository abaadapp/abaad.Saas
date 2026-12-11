<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * ‏‏ردٌّ آليٌّ يحمل صورةً أو ملفًّا. أعمدةٌ جديدةٌ فارغة لا تمسّ صفًّا قائمًا.
 * والملفُّ على القرص الخاصّ تحت `channel-automations/{المتجر}`.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('channel_automations', function (Blueprint $table) {
            $table->string('attachment_path', 255)->nullable();
            $table->string('attachment_name', 120)->nullable();
            $table->string('attachment_mime', 60)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('channel_automations', function (Blueprint $table) {
            $table->dropColumn(['attachment_path', 'attachment_name', 'attachment_mime']);
        });
    }
};
