<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * الرجوعُ بعد نشرٍ سيّئ رجوعُ كود — والقاعدةُ الحيّة لا تُستعاد فوقها.
 *
 * ═══ ما كان ═══
 *
 * حين يفشل فحصُ الموقع بعد النشر كان `deploy.sh` يطبع «أرجِع فورًا» وتحتها
 * `pg_restore -c -d abaad <نسخة ما قبل النشر>`. من اتّبعها في عجلةٍ محا كلَّ
 * طلبٍ ودفعةٍ وقيدٍ وحركةِ مخزونٍ بعد النسخة، وأعاد عدّادات الفواتير فتكرّرت
 * أرقامُها، وبقي مالُ Paymob المحصَّل بلا طلب. وكانت الذاكرةُ في سطرٍ واحد
 * (`config:cache route:cache view:cache`) يُرفض، ولا بناءَ للواجهة.
 *
 * ═══ ما صار ═══
 *
 *   - `scripts/rollback-code.sh <commit>`: يُرجع الكود ويبني الواجهة جانبًا
 *     والذاكرةَ أمرًا أمرًا ويعيد تحميل php-fpm — ولا يمسّ القاعدة. ويرفض
 *     حين تكون بين الحاليّ والهدف هجرة، أو في الشجرة تعديلٌ غير مودَع.
 *     و`DRY_RUN=1` يفحص ويقول ما سيفعل.
 *   - `deploy.sh` و`ROLLBACK.txt` يدلّان عليه وحده.
 *
 * والفحصُ هنا على السكربت نفسه في مستودعٍ مؤقّت — بلا خادمٍ ولا sudo.
 */
class ARollbackReturnsTheCodeAndNeverTheDatabaseTest extends TestCase
{
    private const SCRIPTS = ['scripts/deploy.sh', 'scripts/rollback-code.sh'];

    private string $repo;

    protected function tearDown(): void
    {
        if (isset($this->repo) && is_dir($this->repo)) {
            exec('rm -rf '.escapeshellarg($this->repo));
        }

        parent::tearDown();
    }

    /** ما يُنفَّذ أو يُطبع — بلا أسطر التعليق */
    private function code(string $path): string
    {
        $lines = file(base_path($path), FILE_IGNORE_NEW_LINES);

        return implode("\n", array_filter($lines, fn ($l) => ! str_starts_with(ltrim($l), '#')));
    }

    public function test_no_script_restores_or_rolls_back_the_live_database(): void
    {
        foreach (self::SCRIPTS as $script) {
            $code = $this->code($script);
            foreach (['pg_restore', 'migrate:rollback', 'migrate:fresh', 'migrate:reset', 'db:wipe'] as $forbidden) {
                $this->assertStringNotContainsString($forbidden, $code, "$script يأمر بـ$forbidden");
            }
        }
    }

    public function test_both_scripts_parse(): void
    {
        foreach (self::SCRIPTS as $script) {
            exec('bash -n '.escapeshellarg(base_path($script)).' 2>&1', $out, $rc);
            $this->assertSame(0, $rc, "$script: ".implode("\n", $out));
        }
    }

    public function test_a_failed_deploy_and_its_rollback_note_point_to_the_code_rollback(): void
    {
        $deploy = $this->code('scripts/deploy.sh');

        // رسالةُ فشل الموقع، وROLLBACK.txt، وحالُ الخادم بعد أيّ سقوط (`recovery_block`) — ثلاثتُها
        $this->assertSame(3, substr_count($deploy, 'scripts/rollback-code.sh'), 'رسالةُ فشل الموقع وROLLBACK.txt وحالُ الخادم بعد السقوط');
        $this->assertStringContainsString('3. وإلّا أرجِع الكودَ وحده: bash %s/scripts/rollback-code.sh', $deploy, 'حالُ الخادم بعد السقوط لا تدلّ على الرجوع بالكود');
        $this->assertStringContainsString('Revert', $deploy);
    }

    /* ═══════════ السكربت نفسُه في مستودعٍ مؤقّت ═══════════ */

    /** @return array{0: int, 1: string} */
    private function rollback(string ...$args): array
    {
        return $this->rollbackWith([], ...$args);
    }

    /** @param  array<string, string>  $env */
    private function rollbackWith(array $env, string ...$args): array
    {
        $proc = proc_open(
            array_merge(['bash', base_path('scripts/rollback-code.sh')], $args),
            [1 => ['pipe', 'w'], 2 => ['pipe', 'w']],
            $pipes,
            $this->repo,
            $env + ['DRY_RUN' => '1', 'APP_DIR' => $this->repo, 'TMPDIR' => $this->repo, 'PATH' => getenv('PATH'), 'HOME' => $this->repo],
        );
        $out = stream_get_contents($pipes[1]).stream_get_contents($pipes[2]);
        fclose($pipes[1]);
        fclose($pipes[2]);

        return [proc_close($proc), $out];
    }

    private function git(string $command): string
    {
        return trim((string) shell_exec('cd '.escapeshellarg($this->repo).' && git -c user.name=t -c user.email=t@t '.$command.' 2>&1'));
    }

    /** @return array{a: string, b: string, c: string} */
    private function history(): array
    {
        $this->repo = sys_get_temp_dir().'/abaad-rollback-test-'.bin2hex(random_bytes(4));
        mkdir($this->repo.'/database/migrations', 0777, true);
        $this->git('init -q');

        file_put_contents($this->repo.'/app.txt', "v1\n");
        file_put_contents($this->repo.'/database/migrations/2026_01_01_000000_a.php', "<?php\n");
        $this->git('add -A && git -c user.name=t -c user.email=t@t commit -qm a');
        $a = $this->git('rev-parse --short HEAD');

        file_put_contents($this->repo.'/app.txt', "v2\n");
        $this->git('commit -qam b');
        $b = $this->git('rev-parse --short HEAD');

        file_put_contents($this->repo.'/database/migrations/2026_02_01_000000_c.php', "<?php\n");
        $this->git('add -A && git -c user.name=t -c user.email=t@t commit -qm c');
        $c = $this->git('rev-parse --short HEAD');

        return compact('a', 'b', 'c');
    }

    public function test_without_a_migration_between_them_it_returns_the_code_only(): void
    {
        $h = $this->history();
        $this->git('checkout -q '.$h['b']);

        [$rc, $out] = $this->rollback($h['a']);

        $this->assertSame(0, $rc, $out);
        $this->assertStringContainsString('لا هجرةَ بين', $out);
        $this->assertStringContainsString('git reset --hard '.$h['a'], $out);
        $this->assertStringContainsString('تجربةٌ جافّة', $out);
        $this->assertSame($h['b'], $this->git('rev-parse --short HEAD'), 'التجربةُ الجافّة غيّرت الكود');
    }

    public function test_a_migration_between_them_stops_it(): void
    {
        $h = $this->history();

        [$rc, $out] = $this->rollback($h['b']);

        $this->assertSame(1, $rc, $out);
        $this->assertStringContainsString('هجرات', $out);
        $this->assertStringContainsString('2026_02_01_000000_c.php', $out);
        $this->assertSame($h['c'], $this->git('rev-parse --short HEAD'));
    }

    /**
     * هجرةٌ إضافيّةٌ درسها صاحبُها فسمّاها — يُرجَع الكودُ وتبقى جداولُها.
     *
     * وتسميةُ غيرِها لا تفتح الباب: كلُّ هجرةٍ تُعبَر تُسمّى باسمها.
     */
    public function test_a_named_additive_migration_lets_the_code_go_back_and_keeps_its_tables(): void
    {
        $h = $this->history();

        [$rc, $out] = $this->rollbackWith(['ALLOW_MIGRATIONS' => '2026_02_01_000000_c.php'], $h['b']);
        $this->assertSame(0, $rc, $out);
        $this->assertStringContainsString('سمّاها ALLOW_MIGRATIONS', $out);
        $this->assertStringContainsString('git reset --hard '.$h['b'], $out);
        $this->assertSame($h['c'], $this->git('rev-parse --short HEAD'), 'التجربةُ الجافّة غيّرت الكود');

        [$rc, $out] = $this->rollbackWith(['ALLOW_MIGRATIONS' => '2026_01_01_000000_a.php'], $h['b']);
        $this->assertSame(1, $rc, $out);
        $this->assertStringContainsString('2026_02_01_000000_c.php', $out);
    }

    public function test_it_will_not_erase_an_uncommitted_change_or_guess_a_commit(): void
    {
        $h = $this->history();
        $this->git('checkout -q '.$h['b']);

        file_put_contents($this->repo.'/app.txt', "edited on the server\n");
        [$rc, $out] = $this->rollback($h['a']);
        $this->assertSame(1, $rc);
        $this->assertStringContainsString('تعديلٌ غير مودَع', $out);
        $this->assertSame("edited on the server\n", file_get_contents($this->repo.'/app.txt'));
        $this->git('checkout -q -- app.txt');

        $this->assertSame(1, $this->rollback('deadbeef')[0], 'إيداعٌ غير معروف');
        $this->assertSame(1, $this->rollback($h['b'])[0], 'الكودُ عليه أصلًا');
        $this->assertSame(1, $this->rollback()[0], 'بلا إيداع');
    }

    /**
     * وحمايةٌ لا يُرجَع عنها بالكود وحده — ولو سُمّيت هجرتُها في ALLOW_MIGRATIONS.
     *
     * هجرةُ مفتاح التحصيل إضافيّة: يتجاهلها الكودُ القديم، فتسميتُها تُرجع الكودَ وتبقى
     * أعمدتُها — وتعود معه ثغرةُ التحصيل المكرّر. فهي في deploy/rollback-barriers.txt،
     * ويُردّ الرجوعُ ما لم تُسمَّ في ALLOW_SECURITY_ROLLBACK أيضًا (الجولة 16).
     */
    public function test_a_protection_is_not_crossed_by_a_code_rollback_even_with_its_migration_named(): void
    {
        $h = $this->history();
        mkdir($this->repo.'/deploy');
        file_put_contents($this->repo.'/deploy/rollback-barriers.txt', "# حماياتٌ\n2026_02_01_000000_c يحرس التحصيل مرة واحدة\n");
        $this->git('add -A && git -c user.name=t -c user.email=t@t commit -qm barrier');
        $head = $this->git('rev-parse --short HEAD');

        [$rc, $out] = $this->rollbackWith(['ALLOW_MIGRATIONS' => '2026_02_01_000000_c.php'], $h['b']);
        $this->assertSame(1, $rc, $out);
        $this->assertStringContainsString('حمايةً لا يُرجَع عنها بالكود وحده', $out);
        $this->assertStringContainsString('2026_02_01_000000_c — يحرس التحصيل مرة واحدة', $out);
        $this->assertStringContainsString('ALLOW_SECURITY_ROLLBACK', $out);
        $this->assertStringNotContainsString('git reset --hard', $out);

        // وتسميةُ حمايةٍ أخرى لا تفتح هذه: كلٌّ باسمها
        [$rc, $out] = $this->rollbackWith(['ALLOW_MIGRATIONS' => '2026_02_01_000000_c.php', 'ALLOW_SECURITY_ROLLBACK' => '2026_02_01_000000_other'], $h['b']);
        $this->assertSame(1, $rc, $out);
        $this->assertStringContainsString('حمايةً لا يُرجَع عنها', $out);

        // والتسميةُ وحدَها لا تكفي: تُسمّى الهجرةُ أيضًا
        [$rc, $out] = $this->rollbackWith(['ALLOW_SECURITY_ROLLBACK' => '2026_02_01_000000_c'], $h['b']);
        $this->assertSame(1, $rc, $out);
        $this->assertStringContainsString('2026_02_01_000000_c.php', $out);

        // وبقرارٍ صريحٍ بالاسمين يمضي (التجربةُ الجافّة) — ولا يمسّ الكود
        [$rc, $out] = $this->rollbackWith(['ALLOW_MIGRATIONS' => '2026_02_01_000000_c.php', 'ALLOW_SECURITY_ROLLBACK' => '2026_02_01_000000_c'], $h['b']);
        $this->assertSame(0, $rc, $out);
        $this->assertStringContainsString('git reset --hard '.$h['b'], $out);
        $this->assertSame($head, $this->git('rev-parse --short HEAD'));

        // ورجوعٌ لا يعبرها لا يُسأل عنها
        file_put_contents($this->repo.'/app.txt', "v4\n");
        $this->git('commit -qam d');
        [$rc, $out] = $this->rollback($head);
        $this->assertSame(0, $rc, $out);
    }

    /**
     * وكلُّ حمايةٍ في القائمة الحقيقيّة — لا مثالٌ مزروع — يردّ السكربتُ عبورَها باسمها.
     *
     * تُزرع كلُّ هجرةٍ مسمّاةٍ في القائمة بين نسختين في مستودعٍ مؤقّت: تسميتُها في
     * ALLOW_MIGRATIONS وحدها تُردّ، وتسميةُ غيرها في ALLOW_SECURITY_ROLLBACK تُردّ، وبالاسمين يمضي.
     * فحمايةٌ تُضاف غدًا (مستحقُّ فواتير البوتيكات، وتعليقُ أوراقها) تُختبر بلا سطرٍ جديد هنا.
     */
    public function test_every_listed_protection_is_refused_by_its_own_name(): void
    {
        $names = [];
        foreach (explode("\n", (string) file_get_contents(base_path('deploy/rollback-barriers.txt'))) as $line) {
            if ($line !== '' && ! str_starts_with($line, '#')) {
                $names[] = (string) strtok($line, ' ');
            }
        }
        $this->assertContains('2026_12_21_090000_a_customer_invoice_line_owes_its_boutique', $names);
        $this->assertContains('2026_12_21_110000_a_sheet_with_invoice_money_is_paid_only_by_code_that_read_its_holds', $names);
        $this->assertContains('2026_12_22_090000_a_boutique_line_is_rounded_once', $names);
        $this->assertContains('2026_12_23_090000_a_customer_invoice_owes_the_pieces_inside_its_bundles', $names);
        $this->assertContains('2026_12_24_090000_a_boutique_share_follows_the_agreed_price_and_waits_for_its_collection', $names);

        foreach ($names as $name) {
            $h = $this->history();
            mkdir($this->repo.'/deploy');
            copy(base_path('deploy/rollback-barriers.txt'), $this->repo.'/deploy/rollback-barriers.txt');
            file_put_contents($this->repo.'/database/migrations/'.$name.'.php', "<?php\n");
            $this->git('add -A && git -c user.name=t -c user.email=t@t commit -qm '.escapeshellarg('protection '.$name));

            [$rc, $out] = $this->rollbackWith(['ALLOW_MIGRATIONS' => '2026_02_01_000000_c.php '.$name.'.php'], $h['b']);
            $this->assertSame(1, $rc, $name.': '.$out);
            $this->assertStringContainsString($name, $out);
            $this->assertStringContainsString('ALLOW_SECURITY_ROLLBACK', $out);
            $this->assertStringNotContainsString('git reset --hard', $out);

            [$rc, $out] = $this->rollbackWith(['ALLOW_MIGRATIONS' => '2026_02_01_000000_c.php '.$name.'.php', 'ALLOW_SECURITY_ROLLBACK' => '2026_02_01_000000_other'], $h['b']);
            $this->assertSame(1, $rc, $name.' عُبرت بتسمية غيرها: '.$out);

            [$rc, $out] = $this->rollbackWith(['ALLOW_MIGRATIONS' => '2026_02_01_000000_c.php '.$name.'.php', 'ALLOW_SECURITY_ROLLBACK' => implode(' ', $names)], $h['b']);
            $this->assertSame(0, $rc, $name.' لم تمضِ بالاسمين: '.$out);
            $this->assertStringContainsString('git reset --hard '.$h['b'], $out);

            exec('rm -rf '.escapeshellarg($this->repo));
        }
    }

    /** والقائمةُ تحمل هجرةَ مفتاح التحصيل — وهي هجرةٌ قائمة */
    public function test_the_collection_key_is_listed_as_a_protection_no_code_rollback_crosses(): void
    {
        $file = (string) file_get_contents(base_path('deploy/rollback-barriers.txt'));
        $this->assertMatchesRegularExpression('/^2026_12_07_090000_a_collection_is_written_once \S/m', $file);
        $this->assertFileExists(base_path('database/migrations/2026_12_07_090000_a_collection_is_written_once.php'));
        foreach (explode("\n", $file) as $line) {
            if ($line === '' || str_starts_with($line, '#')) {
                continue;
            }
            $this->assertFileExists(base_path('database/migrations/'.strtok($line, ' ').'.php'), "حمايةٌ لهجرةٍ لا وجودَ لها: $line");
        }
        $this->assertStringContainsString('deploy/rollback-barriers.txt', $this->code('scripts/rollback-code.sh'));
    }

    /**
     * ‏وسجلُّ البند المُزال من البيعة حمايةٌ كذلك — بسطره الحقيقيّ في الملفّ الحقيقيّ.
     *
     * الكودُ القديم يحذف البندَ المصحَّح إلى صفر وإضافتَه والصنفَ المستبدَل بلا سجلّ:
     * فرجوعٌ يعبر الهجرة يُعيد محوَ ما يُمحى معه وتفريغَ ربط مستحقّه وسطرِ فاتورته
     * لكلّ تصحيحٍ بعده. فيُردّ الرجوعُ بتسمية الهجرة وحدها، ويمضي بالاسمين معًا.
     */
    public function test_the_removed_line_record_is_a_protection_no_code_rollback_crosses_without_naming_it(): void
    {
        $name = '2026_12_27_090000_a_removed_sale_line_keeps_its_record';
        $file = (string) file_get_contents(base_path('deploy/rollback-barriers.txt'));
        $this->assertMatchesRegularExpression('/^'.$name.' \S/m', $file);
        $this->assertFileExists(base_path('database/migrations/'.$name.'.php'));

        $this->repo = sys_get_temp_dir().'/abaad-rollback-zero-'.bin2hex(random_bytes(4));
        mkdir($this->repo.'/database/migrations', 0777, true);
        mkdir($this->repo.'/deploy');
        $this->git('init -q');
        file_put_contents($this->repo.'/app.txt', "before\n");
        file_put_contents($this->repo.'/database/migrations/2026_01_01_000000_a.php', "<?php\n");
        $this->git('add -A && git -c user.name=t -c user.email=t@t commit -qm before');
        $before = $this->git('rev-parse --short HEAD');
        file_put_contents($this->repo.'/app.txt', "after\n");
        file_put_contents($this->repo.'/database/migrations/'.$name.'.php', "<?php\n");
        copy(base_path('deploy/rollback-barriers.txt'), $this->repo.'/deploy/rollback-barriers.txt');
        $this->git('add -A && git -c user.name=t -c user.email=t@t commit -qm after');
        $head = $this->git('rev-parse --short HEAD');

        [$rc, $out] = $this->rollbackWith(['ALLOW_MIGRATIONS' => $name.'.php'], $before);
        $this->assertSame(1, $rc, $out);
        $this->assertStringContainsString('حمايةً لا يُرجَع عنها بالكود وحده', $out);
        $this->assertStringContainsString($name.' — سجلّ البند المُزال من البيعة', $out);
        $this->assertStringNotContainsString('git reset --hard', $out);

        [$rc, $out] = $this->rollbackWith(['ALLOW_MIGRATIONS' => $name.'.php', 'ALLOW_SECURITY_ROLLBACK' => $name], $before);
        $this->assertSame(0, $rc, $out);
        $this->assertStringContainsString('git reset --hard '.$before, $out);
        $this->assertSame($head, $this->git('rev-parse --short HEAD'));
    }

    /**
     * وصلاحيّةُ الأرقام الماليّة في اللوحة (#298) حمايةٌ كذلك.
     *
     * الكودُ القديم لا يقرأ `users.dashboard_money`: فرجوعٌ يعبرها يعيد المالَ
     * لمن سحبه صاحبُ النشاط، ويُري الموظّفَ الجديد ما لم يُمنح.
     */
    public function test_the_dashboard_money_switch_is_listed_as_a_protection_no_code_rollback_crosses(): void
    {
        $file = (string) file_get_contents(base_path('deploy/rollback-barriers.txt'));
        $this->assertMatchesRegularExpression('/^2026_12_10_090000_an_employee_sees_the_dashboard_money_only_when_granted \S/m', $file);
        $this->assertFileExists(base_path('database/migrations/2026_12_10_090000_an_employee_sees_the_dashboard_money_only_when_granted.php'));
    }

    /**
     * ‏وبيعةُ الطابور باسم من باعها (#311) حمايةٌ كذلك — بسطرها الحقيقيّ في الملفّ الحقيقيّ.
     *
     * الكودُ القديم لا يقرأ تذكرةَ الصندوق: فرجوعٌ يعبرها يكتب بيعةَ الانقطاع باسم من
     * أرسلها، ويُري الموظّفَ الآخر تفاصيلَ بيعات غيره. فيُردّ الرجوعُ بتسمية الهجرة
     * وحدها، ويُردّ بتسمية حمايةٍ غيرها، ويمضي بالاسمين معًا (بقرار المالك).
     */
    public function test_the_queued_sale_cashier_is_a_protection_no_code_rollback_crosses_without_naming_it(): void
    {
        $name = '2026_12_10_100000_a_queued_sale_remembers_who_rang_it';
        $file = (string) file_get_contents(base_path('deploy/rollback-barriers.txt'));
        $this->assertMatchesRegularExpression('/^'.$name.' \S/m', $file);
        $this->assertFileExists(base_path('database/migrations/'.$name.'.php'));

        // ‏تاريخٌ صغير: الكودُ قبلها، ثمّ هجرتُها بملفّ الحمايات الحقيقيّ كما في main بعدها
        $this->repo = sys_get_temp_dir().'/abaad-rollback-311-'.bin2hex(random_bytes(4));
        mkdir($this->repo.'/database/migrations', 0777, true);
        mkdir($this->repo.'/deploy');
        $this->git('init -q');
        file_put_contents($this->repo.'/app.txt', "before\n");
        file_put_contents($this->repo.'/database/migrations/2026_01_01_000000_a.php', "<?php\n");
        $this->git('add -A && git -c user.name=t -c user.email=t@t commit -qm before');
        $before = $this->git('rev-parse --short HEAD');
        file_put_contents($this->repo.'/app.txt', "after\n");
        file_put_contents($this->repo.'/database/migrations/'.$name.'.php', "<?php\n");
        copy(base_path('deploy/rollback-barriers.txt'), $this->repo.'/deploy/rollback-barriers.txt');
        $this->git('add -A && git -c user.name=t -c user.email=t@t commit -qm after');
        $head = $this->git('rev-parse --short HEAD');

        // ‏تسميةُ الهجرة وحدها: يُردّ، ويقول ما تحرسه
        [$rc, $out] = $this->rollbackWith(['ALLOW_MIGRATIONS' => $name.'.php'], $before);
        $this->assertSame(1, $rc, $out);
        $this->assertStringContainsString('حمايةً لا يُرجَع عنها بالكود وحده', $out);
        $this->assertStringContainsString($name.' — بيعة الطابور باسم من باعها', $out);
        $this->assertStringNotContainsString('git reset --hard', $out);

        // ‏وتسميةُ حمايةٍ أخرى لا تفتحها
        [$rc, $out] = $this->rollbackWith(['ALLOW_MIGRATIONS' => $name.'.php', 'ALLOW_SECURITY_ROLLBACK' => '2026_12_07_090000_a_collection_is_written_once'], $before);
        $this->assertSame(1, $rc, $out);

        // ‏وبالاسمين معًا يمضي (التجربةُ الجافّة) — ولا يمسّ الكود
        [$rc, $out] = $this->rollbackWith(['ALLOW_MIGRATIONS' => $name.'.php', 'ALLOW_SECURITY_ROLLBACK' => $name], $before);
        $this->assertSame(0, $rc, $out);
        $this->assertStringContainsString('git reset --hard '.$before, $out);
        $this->assertSame($head, $this->git('rev-parse --short HEAD'));
    }

    /**
     * والاعتمادُ الثنائيّ (#196) حمايةٌ كذلك: يحرس الإشعارَ الدائنَ اليدويّ وإلغاءَ الفاتورة —
     * وهما في main بلا سياسة — فرجوعٌ يعبره يعيدهما بيدٍ واحدة في متجرٍ أشعله صاحبُه.
     */
    public function test_dual_approval_is_listed_as_a_protection_no_code_rollback_crosses(): void
    {
        $file = (string) file_get_contents(base_path('deploy/rollback-barriers.txt'));
        $this->assertMatchesRegularExpression('/^2026_12_14_090000_a_financial_correction_waits_for_a_second_person \S/m', $file);
        $this->assertFileExists(base_path('database/migrations/2026_12_14_090000_a_financial_correction_waits_for_a_second_person.php'));

        // وما يحرسه في main اليوم بلا سياسة — فالحاجزُ ليس لتصحيح الفاتورة وحده
        $code = $this->code('app/Support/CustomerInvoices.php');
        $this->assertStringContainsString('FinancialCorrections::guard($invoice, FinancialCorrection::CREDIT_NOTE)', $code);
        $this->assertStringContainsString('FinancialCorrections::guard($invoice, FinancialCorrection::INVOICE_CANCEL)', $code);
    }

    /**
     * ‏ومرآةُ الرواتب في المصاريف الشهريّة (#383) حمايةٌ كذلك — بسطرها الحقيقيّ في الملفّ الحقيقيّ.
     *
     * الكودُ القديم لا يعرف أعمدةَ `payroll_*`: فرجوعٌ يعبرها يقرأ صفوفَ الرواتب مصروفاتٍ عاديّةً
     * غيرَ مدفوعة — تُعدّ مرّتين مع المسيرة، وتظهر لمن لا يقرأ الرواتب، وتُسدَّد أو تُحذف من شاشة
     * المصاريف. فيُردّ الرجوعُ بتسمية الهجرة وحدها، ولا يُمسّ بشيءٍ في القاعدة، ويمضي بالاسمين.
     */
    public function test_the_payroll_mirror_is_a_protection_no_code_rollback_crosses_without_naming_it(): void
    {
        $name = '2026_12_20_090000_an_expense_can_mirror_a_payroll_accrual';
        $file = (string) file_get_contents(base_path('deploy/rollback-barriers.txt'));
        $this->assertMatchesRegularExpression('/^'.$name.' \S/m', $file);
        $this->assertFileExists(base_path('database/migrations/'.$name.'.php'));

        $this->repo = sys_get_temp_dir().'/abaad-rollback-383-'.bin2hex(random_bytes(4));
        mkdir($this->repo.'/database/migrations', 0777, true);
        mkdir($this->repo.'/deploy');
        $this->git('init -q');
        file_put_contents($this->repo.'/app.txt', "before\n");
        file_put_contents($this->repo.'/database/migrations/2026_01_01_000000_a.php', "<?php\n");
        $this->git('add -A && git -c user.name=t -c user.email=t@t commit -qm before');
        $before = $this->git('rev-parse --short HEAD');
        file_put_contents($this->repo.'/app.txt', "after\n");
        file_put_contents($this->repo.'/database/migrations/'.$name.'.php', "<?php\n");
        copy(base_path('deploy/rollback-barriers.txt'), $this->repo.'/deploy/rollback-barriers.txt');
        $this->git('add -A && git -c user.name=t -c user.email=t@t commit -qm after');
        $head = $this->git('rev-parse --short HEAD');

        [$rc, $out] = $this->rollbackWith(['ALLOW_MIGRATIONS' => $name.'.php'], $before);
        $this->assertSame(1, $rc, $out);
        $this->assertStringContainsString('حمايةً لا يُرجَع عنها بالكود وحده', $out);
        $this->assertStringContainsString($name.' — مرآة الرواتب في المصاريف الشهرية', $out);
        $this->assertStringNotContainsString('git reset --hard', $out);
        // ولا يلمس القاعدة: الرجوعُ بالكود وحده، فلا هجرةَ تُرجَع ولا صفَّ يُحذف
        $this->assertStringNotContainsString('migrate:rollback', $out);
        $this->assertSame($head, $this->git('rev-parse --short HEAD'));

        [$rc, $out] = $this->rollbackWith(['ALLOW_MIGRATIONS' => $name.'.php', 'ALLOW_SECURITY_ROLLBACK' => '2026_12_07_090000_a_collection_is_written_once'], $before);
        $this->assertSame(1, $rc, $out);

        [$rc, $out] = $this->rollbackWith(['ALLOW_MIGRATIONS' => $name.'.php', 'ALLOW_SECURITY_ROLLBACK' => $name], $before);
        $this->assertSame(0, $rc, $out);
        $this->assertStringContainsString('git reset --hard '.$before, $out);
        $this->assertStringNotContainsString('migrate:rollback', $out);
        $this->assertSame($head, $this->git('rev-parse --short HEAD'));
    }
}
