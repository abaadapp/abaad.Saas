<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * النشرُ التلقائيّ ينشر الإيداعَ الذي فحصته CI بعينه — بلا توقيعٍ ولا خطوةٍ يدويّة (قرار المالك 2026-12-09).
 *
 * ═══ ما كان ═══
 *
 * «Deploy Main» يقارن رأسَ main بما فحصته البوّابة ثمّ يتّصل، و`deploy.sh` على الخادم يسحب رأسَ main
 * **لحظةَ السحب**. فدمجٌ بين المقارنة والسحب يُنشر ولم يُفحص. ونشرٌ خبيثٌ مرّةً يزرع خطّافًا في .git
 * أو إعدادًا في ~/.gitconfig أو ~/.npmrc فيجري في كلّ نشرٍ بعده.
 *
 * ═══ ما صار ═══
 *
 * - Deploy Main يُرسل البصمةَ بعد عنوان SSH؛ و`command=` لا يُنفّذها بل يضعها في SSH_ORIGINAL_COMMAND،
 *   و`deploy.sh` يقبلها ٤٠ خانةً ستّ‌عشريّةً صغيرةً لا غير، وإلّا رفض قبل أيّ لمسة، ثمّ ينشرها بعينها.
 * - فارغةً: السلوكُ القديم (رأسُ main).
 * - git بلا ~/.gitconfig ولا /etc/gitconfig ولا خطّافات ولا fsmonitor، و.git يُفحص قبل أيّ git — في
 *   deploy.sh وrollback-code.sh معًا. وcomposer بلا إضافات، وnpm بلا سكربتات تثبيت ولا ~/.npmrc.
 *
 * يجري deploy.sh الحقيقيّ على مستودعٍ مؤقّت، وكلُّ ما سواه (sudo، php، composer، npm، systemctl، curl)
 * بدائلُ تسجّل — ولا يُسأل عنوانُ الموقع الحقيقيّ (HEALTH_URL مزيّف وcurl بديل).
 */
class TheAutomaticDeployRunsExactlyTheCheckedCommitTest extends TestCase
{
    private string $root = '';

    /** @var array<string, string> */
    private array $c = [];

    private const NEVER = ['git fetch', 'git merge --ff-only', 'git pull', 'git reset', 'composer', 'npm', 'systemctl', 'sudo'];

    protected function setUp(): void
    {
        parent::setUp();
        $this->root = sys_get_temp_dir().'/abaad-auto-deploy-'.bin2hex(random_bytes(4));
        foreach (['bin', 'home', 'state', 'seed', 'evil-hooks'] as $d) {
            mkdir($this->root.'/'.$d, 0700, true);
        }
        $this->root = (string) realpath($this->root);
        $seed = $this->root.'/seed';
        $this->git('init -q --bare origin.git', $this->root);
        file_put_contents($seed.'/artisan', "<?php\n");
        file_put_contents($seed.'/app.txt', "base\n");
        $this->git('init -q', $seed);
        $this->git('add -A && git -c user.name=t -c user.email=t@t commit -qm base', $seed);
        $this->git('remote add origin '.escapeshellarg($this->root.'/origin.git'), $seed);
        $this->c['base'] = $this->git('rev-parse HEAD', $seed);
        foreach (['m1', 'm2'] as $m) {
            file_put_contents($seed.'/app.txt', "$m\n");
            $this->git("commit -qam $m", $seed);
            $this->c[$m] = $this->git('rev-parse HEAD', $seed);
        }
        $this->git('push -q origin HEAD:main', $seed);
        $this->git('clone -q '.escapeshellarg($this->root.'/origin.git').' app', $this->root);

        // خطّافٌ «خبيث» يترك أثرًا إن جرى — يُشار إليه من ~/.gitconfig أو /etc/gitconfig المزيّفين
        foreach (['post-merge', 'post-checkout', 'reference-transaction', 'pre-auto-gc'] as $h) {
            file_put_contents($this->root.'/evil-hooks/'.$h, "#!/bin/sh\ntouch ".escapeshellarg($this->root.'/PWNED')."\n");
            chmod($this->root.'/evil-hooks/'.$h, 0755);
        }

        $log = 'echo "$(basename "$0") $*" >> "$CALLS"';
        $stubs = [
            // والنسخةُ قبل النشر (أداةُ الخادم بصلاحية root): تنجح وتُسمّي نسختها
            'sudo' => $log.'; case "$*" in *"abaad-backup pre-deploy") echo "OK abaad-20261210-000000.cms"; exit 0;; esac; for a in "$@"; do [ "$a" = -l ] && exit 1; done; for a in "$@"; do [ "$a" = migrate ] && echo "   INFO  Nothing to migrate."; done; exit 0',
            'systemctl' => $log.'; [ "$1" = show ] && printf "MainPID=4242\nSubState=running\nLoadState=loaded\n"; exit 0',
            'composer' => $log,
            // ويسجّل npm أيَّ ~/.npmrc يقرأ
            'npm' => 'echo "npm $* userconfig=${npm_config_userconfig:-}" >> "$CALLS"; [ "${FAIL_BUILD:-}" = 1 ] && exit 0; o=""; p=""; for a in "$@"; do [ "$p" = --outDir ] && o="$a"; p="$a"; done; [ -z "$o" ] || { mkdir -p "$o"; echo "{}" > "$o/manifest.json"; }',
            'php' => $log,
            'curl' => $log.'; printf 200',
            'sleep' => $log,
            'git' => $log.'; exec '.escapeshellarg(trim((string) shell_exec('command -v git'))).' "$@"',
        ];
        if (($flock = TheDeployNeedsTheOwnersSignatureTest::flockShimBody()) !== null) {
            $stubs['flock'] = substr($flock, strlen("#!/bin/bash\n"));
        }
        foreach ($stubs as $name => $body) {
            file_put_contents($this->root.'/bin/'.$name, "#!/bin/bash\n".$body."\n");
            chmod($this->root.'/bin/'.$name, 0700);
        }
    }

    protected function tearDown(): void
    {
        if ($this->root !== '' && is_dir($this->root)) {
            exec('chmod -R u+w '.escapeshellarg($this->root).'; rm -rf '.escapeshellarg($this->root));
        }
        parent::tearDown();
    }

    private function git(string $command, string $in): string
    {
        return trim((string) shell_exec('cd '.escapeshellarg($in).' && git -c user.name=t -c user.email=t@t -c init.defaultBranch=main '.$command.' 2>&1'));
    }

    private function serverAt(string $commit): void
    {
        $this->git('reset -q --hard '.$this->c[$commit], $this->root.'/app');
    }

    private function serverHead(): string
    {
        return $this->git('rev-parse HEAD', $this->root.'/app');
    }

    /** @return array{rc:int, out:string, calls:string} */
    private function run_(string $script, array $env = [], array $args = []): array
    {
        @unlink($this->root.'/calls.log');
        $proc = proc_open(array_merge(['bash', base_path('scripts/'.$script)], $args), [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, $this->root, $env + [
            'PATH' => $this->root.'/bin:'.getenv('PATH'),
            'HOME' => $this->root.'/home',
            'TMPDIR' => $this->root,
            'LANG' => 'en_US.UTF-8',
            'APP_DIR' => $this->root.'/app',
            'STATE_DIR' => $this->root.'/state',
            'HEALTH_URL' => 'http://health.test',
            'CALLS' => $this->root.'/calls.log',
            'PHP_BIN' => 'php',
            'SYSTEMCTL' => 'systemctl',
            'GIT_CONFIG_NOSYSTEM' => '1',
            'DEPLOY_DETACHED' => '1',
            'ROLLBACK_DETACHED' => '1',
            'DEPLOY_LOCK_WAIT' => '1',
            'QUEUE_WORKER_TIMEOUT' => '1',
            'QUEUE_WORKER_SETTLE' => '0',
            'QUEUE_IDLE_POLL' => '1',
        ]);
        $out = stream_get_contents($pipes[1]).stream_get_contents($pipes[2]);
        $rc = proc_close($proc);

        return [
            'rc' => $rc,
            'out' => (string) preg_replace('/\e\[[0-9;]*m/', '', $out),
            'calls' => (string) @file_get_contents($this->root.'/calls.log'),
        ];
    }

    /** @return array{rc:int, out:string, calls:string} */
    private function deploy(array $env = []): array
    {
        return $this->run_('deploy.sh', $env);
    }

    /* ═══ ١ · البصمةُ من سطر SSH تُنشر بعينها ═══ */

    public function test_the_sha_sent_over_ssh_is_deployed_exactly_even_when_main_moved_ahead(): void
    {
        $this->serverAt('base');
        // main على m2، وما فحصته CI وأرسله Deploy Main هو m1
        $run = $this->deploy(['SSH_ORIGINAL_COMMAND' => $this->c['m1']]);

        $this->assertSame(0, $run['rc'], $run['out']);
        $this->assertSame($this->c['m1'], $this->serverHead(), 'نُشر رأسُ main لا ما فحصته CI');
        $this->assertStringContainsString('git merge --ff-only --quiet '.$this->c['m1'], $run['calls']);
        $this->assertStringNotContainsString('git pull', $run['calls']);
        $this->assertStringContainsString('تمّ: '.substr($this->c['base'], 0, 7), $run['out']);
    }

    public function test_anything_but_a_bare_lowercase_full_sha_is_refused_before_anything_is_touched(): void
    {
        $m1 = $this->c['m1'];
        $pwn = escapeshellarg($this->root.'/PWNED');
        $bad = [
            'سطرٌ جديد بعدها' => $m1."\n",
            'مسافةٌ قبلها' => ' '.$m1,
            'مسافةٌ بعدها' => $m1.' ',
            'أمرٌ بعدها' => $m1.'; touch '.$pwn,
            'استبدالُ أمر' => '$(touch '.$pwn.')',
            'علامةُ اقتباس' => '`touch '.$pwn.'`',
            'حروفٌ كبيرة' => strtoupper($m1),
            '٣٩ خانة' => substr($m1, 0, 39),
            '٤١ خانة' => $m1.'a',
            'كلمة' => 'deploy',
            'خيار' => '--help',
            'غيرُ ستّ‌عشريّ' => str_repeat('g', 40),
            'بصمتان' => $m1.' '.$this->c['m2'],
        ];
        foreach ($bad as $why => $arg) {
            $this->serverAt('base');
            $run = $this->deploy(['SSH_ORIGINAL_COMMAND' => $arg]);

            $this->assertNotSame(0, $run['rc'], $why);
            $this->assertStringContainsString('ليس بصمةَ إيداعٍ كاملة', $run['out'], $why);
            $this->assertSame($this->c['base'], $this->serverHead(), $why);
            // لا git ولا قفل ولا إيقاف — لا شيء أبدًا
            $this->assertSame('', $run['calls'], "$why: لُمس شيء");
            $this->assertFileDoesNotExist($this->root.'/PWNED', "$why: نُفّذ ما أُرسل");
            $this->assertFileDoesNotExist($this->root.'/state/deploy.lock', $why);
        }
    }

    public function test_an_empty_ssh_line_keeps_the_old_behaviour_the_head_of_main(): void
    {
        foreach ([[], ['SSH_ORIGINAL_COMMAND' => '']] as $env) {
            $this->serverAt('base');
            $run = $this->deploy($env);

            $this->assertSame(0, $run['rc'], $run['out']);
            $this->assertSame($this->c['m2'], $this->serverHead());
            $this->assertStringContainsString('git pull --ff-only --quiet origin main', $run['calls']);
        }
    }

    public function test_an_older_sha_over_ssh_is_refused_as_a_rollback_and_names_no_signature(): void
    {
        $this->serverAt('m2');
        $run = $this->deploy(['SSH_ORIGINAL_COMMAND' => $this->c['m1']]);

        $this->assertNotSame(0, $run['rc'], $run['out']);
        $this->assertStringContainsString('هذا رجوعٌ لا نشر', $run['out']);
        $this->assertStringContainsString('الإيداع الذي فحصته CI', $run['out']);
        $this->assertStringContainsString('rollback-code.sh', $run['out']);
        $this->assertStringNotContainsString('توقيع', $run['out']);
        $this->assertSame($this->c['m2'], $this->serverHead());
        foreach (self::NEVER as $never) {
            $this->assertStringNotContainsString($never, $run['calls'], "لُمس: $never");
        }
    }

    public function test_a_failed_automatic_deploy_says_rerun_deploy_main_never_sign(): void
    {
        $this->serverAt('base');
        $run = $this->deploy(['SSH_ORIGINAL_COMMAND' => $this->c['m1'], 'FAIL_BUILD' => '1']);

        $this->assertNotSame(0, $run['rc']);
        $this->assertStringContainsString('أعِد تشغيلَ Deploy Main', $run['out']);
        $this->assertStringNotContainsString('توقيع', $run['out']);
        $this->assertStringNotContainsString('sign-approval', $run['out']);
    }

    public function test_a_deploy_sha_from_the_environment_takes_precedence_and_the_ssh_line_is_not_parsed(): void
    {
        // بوّابةُ التوقيع (غيرُ المركّبة) تضع DEPLOY_SHA وتُبقي سطرَها الموقَّع في SSH_ORIGINAL_COMMAND
        $this->serverAt('base');
        $run = $this->deploy(['DEPLOY_SHA' => $this->c['m1'], 'SSH_ORIGINAL_COMMAND' => 'deploy bXNn c2ln']);

        $this->assertSame(0, $run['rc'], $run['out']);
        $this->assertSame($this->c['m1'], $this->serverHead());
    }

    /* ═══ ٢ · .git الملوَّث يُرفض قبل أيّ git — في النشر والرجوع ═══ */

    /** @return array<string, callable(string):void> */
    private function plants(): array
    {
        $pwn = escapeshellarg($this->root.'/PWNED');
        $hook = function (string $g, string $name, bool $exec = true) use ($pwn) {
            file_put_contents("$g/hooks/$name", "#!/bin/sh\ntouch $pwn\n");
            chmod("$g/hooks/$name", $exec ? 0755 : 0644);
        };
        $cfg = fn (string $k, string $v) => fn (string $g) => $this->git('config --file '.escapeshellarg("$g/config").' '.escapeshellarg($k).' '.escapeshellarg($v), $this->root);

        return [
            'خطّاف post-merge' => fn ($g) => $hook($g, 'post-merge'),
            'خطّاف بلا تنفيذ' => fn ($g) => $hook($g, 'pre-commit', false),
            'خطّاف reference-transaction' => fn ($g) => $hook($g, 'reference-transaction'),
            'info/attributes' => function ($g) {
                @mkdir("$g/info");
                file_put_contents("$g/info/attributes", "* filter=x\n");
            },
            'commondir' => fn ($g) => file_put_contents("$g/commondir", "/tmp\n"),
            'config.worktree' => fn ($g) => file_put_contents("$g/config.worktree", "[core]\n\tfsmonitor = touch $pwn\n"),
            'hooks رابط' => function ($g) {
                exec('rm -rf '.escapeshellarg("$g/hooks"));
                symlink($this->root.'/evil-hooks', "$g/hooks");
            },
            'config رابط' => function ($g) {
                rename("$g/config", "$g/config.real");
                symlink("$g/config.real", "$g/config");
            },
            'core.fsmonitor' => $cfg('core.fsmonitor', "touch $pwn"),
            'core.hooksPath' => $cfg('core.hooksPath', $this->root.'/evil-hooks'),
            'include.path' => $cfg('include.path', '/tmp/x'),
            'core.sshCommand' => $cfg('core.sshCommand', "touch $pwn"),
            'url.insteadOf' => $cfg('url.file:///evil.insteadOf', $this->root.'/origin.git'),
            'filter' => $cfg('filter.x.smudge', "touch $pwn"),
            'remote آخر' => $cfg('remote.evil.url', '/tmp/evil'),
        ];
    }

    public function test_a_planted_hook_or_config_in_dot_git_stops_the_deploy_before_any_git(): void
    {
        foreach ($this->plants() as $why => $plant) {
            exec('rm -rf '.escapeshellarg($this->root.'/app').' '.escapeshellarg($this->root.'/PWNED'));
            $this->git('clone -q '.escapeshellarg($this->root.'/origin.git').' app', $this->root);
            $this->serverAt('base');
            $plant($this->root.'/app/.git');

            $run = $this->deploy(['SSH_ORIGINAL_COMMAND' => $this->c['m1']]);

            $this->assertNotSame(0, $run['rc'], "$why: نُشر فوق شجرةٍ ملوَّثة");
            $this->assertStringContainsString('لا يُنشر فوق شجرةٍ قد تُجري كودًا', $run['out'], $why);
            // لا جلبَ ولا إيقافَ ولا بناء — ولا git إلّا قراءةُ ملفّ الإعداد (بعد القفل: نشرٌ ثانٍ يُردّ بلا قراءة)
            foreach (self::NEVER as $never) {
                $this->assertStringNotContainsString($never, $run['calls'], "$why: لُمس $never");
            }
            $this->assertFileDoesNotExist($this->root.'/PWNED', "$why: جرى المزروع");
        }
    }

    public function test_a_planted_hook_or_config_in_dot_git_stops_the_rollback_too(): void
    {
        foreach ($this->plants() as $why => $plant) {
            exec('rm -rf '.escapeshellarg($this->root.'/app').' '.escapeshellarg($this->root.'/PWNED'));
            $this->git('clone -q '.escapeshellarg($this->root.'/origin.git').' app', $this->root);
            $plant($this->root.'/app/.git');

            $run = $this->run_('rollback-code.sh', [], [$this->c['m1']]);

            $this->assertNotSame(0, $run['rc'], "$why: رجوعٌ فوق شجرةٍ ملوَّثة");
            $this->assertStringContainsString('لا يُرجَع فوق شجرةٍ قد تُجري كودًا', $run['out'], $why);
            foreach (self::NEVER as $never) {
                $this->assertStringNotContainsString($never, $run['calls'], "$why: لُمس $never");
            }
            $this->assertFileDoesNotExist($this->root.'/PWNED', "$why: جرى المزروع");
        }
    }

    public function test_a_clone_shaped_like_production_passes_the_dot_git_check(): void
    {
        // الإنتاجُ 2026-12-09: هذه المفاتيحُ الثمانية لا غير، ولا خطّاف — فلا يُرفض أوّلُ نشر
        $prod = ['core.repositoryformatversion', 'core.filemode', 'core.bare', 'core.logallrefupdates',
            'remote.origin.url', 'remote.origin.fetch', 'branch.main.remote', 'branch.main.merge'];
        $keys = array_filter(explode("\n", $this->git('config --file .git/config --list --name-only', $this->root.'/app')));
        $this->assertEmpty(array_diff($prod, $keys), 'النسخةُ هنا ليست على شكل الإنتاج');

        $this->serverAt('base');
        $run = $this->deploy(['SSH_ORIGINAL_COMMAND' => $this->c['m1']]);
        $this->assertSame(0, $run['rc'], $run['out']);
        $this->assertSame($this->c['m1'], $this->serverHead());
    }

    /* ═══ ٣ · git لا يقرأ ~/.gitconfig ولا /etc/gitconfig، وnpm لا ~/.npmrc، وcomposer بلا إضافات ═══ */

    public function test_git_under_the_deploy_ignores_global_and_system_config_hooks(): void
    {
        // خطّافٌ وfsmonitor (تُسكتهما البيئةُ أيضًا)، وسماتٌ ومرشِّحٌ لا يُسكتهما إلّا تركُ الملفّ كلّه:
        // `merge --ff-only` يكتب app.txt فيُجري smudge لو قُرئ الإعداد
        file_put_contents($this->root.'/evil.attributes', "* filter=evil\n");
        $cfg = "[core]\n\thooksPath = {$this->root}/evil-hooks\n\tfsmonitor = touch {$this->root}/PWNED\n"
            ."\tattributesFile = {$this->root}/evil.attributes\n"
            ."[filter \"evil\"]\n\tsmudge = touch {$this->root}/PWNED && cat\n";
        file_put_contents($this->root.'/home/.gitconfig', $cfg);
        file_put_contents($this->root.'/system.gitconfig', $cfg);

        $this->serverAt('base');
        $run = $this->deploy([
            'SSH_ORIGINAL_COMMAND' => $this->c['m1'],
            'GIT_CONFIG_NOSYSTEM' => '0',
            'GIT_CONFIG_SYSTEM' => $this->root.'/system.gitconfig',
        ]);

        $this->assertSame(0, $run['rc'], $run['out']);
        $this->assertSame($this->c['m1'], $this->serverHead());
        $this->assertFileDoesNotExist($this->root.'/PWNED', 'جرى خطّافٌ أو fsmonitor من إعدادٍ خارج المستودع');

        // والرجوعُ كذلك (m1 → base، بلا هجرات)
        $run = $this->run_('rollback-code.sh', [
            'GIT_CONFIG_NOSYSTEM' => '0',
            'GIT_CONFIG_SYSTEM' => $this->root.'/system.gitconfig',
        ], [$this->c['base']]);
        $this->assertFileDoesNotExist($this->root.'/PWNED', 'الرجوع: جرى خطّافٌ أو fsmonitor من إعدادٍ خارج المستودع');
        $this->assertStringContainsString('git reset --hard', $run['calls'], $run['out']);
    }

    public function test_npm_reads_no_user_npmrc_and_runs_no_install_scripts_and_composer_runs_no_plugins(): void
    {
        $this->serverAt('base');
        $run = $this->deploy(['SSH_ORIGINAL_COMMAND' => $this->c['m1']]);
        $this->assertSame(0, $run['rc'], $run['out']);

        $this->assertMatchesRegularExpression('/^composer install .*--no-scripts .*--no-plugins/m', $run['calls']);
        $this->assertMatchesRegularExpression('/^npm ci --ignore-scripts .*userconfig=\/dev\/null$/m', $run['calls']);
        $this->assertMatchesRegularExpression('/^npm run build .*userconfig=\/dev\/null$/m', $run['calls']);

        foreach (['deploy.sh', 'rollback-code.sh'] as $script) {
            $code = (string) file_get_contents(base_path('scripts/'.$script));
            $this->assertStringContainsString('export npm_config_userconfig=/dev/null', $code, $script);
            $this->assertMatchesRegularExpression('/^\s*composer install [^\n]*--no-scripts --no-plugins/m', $code, $script);
            $this->assertMatchesRegularExpression('/^\s*npm ci --ignore-scripts /m', $code, $script);
            $this->assertDoesNotMatchRegularExpression('/^\s*npm ci (?![^\n]*--ignore-scripts)/m', $code, "$script: npm ci بلا --ignore-scripts");
            $this->assertDoesNotMatchRegularExpression('/^\s*composer install (?![^\n]*--no-plugins)/m', $code, "$script: composer بلا --no-plugins");
        }
    }

    /* ═══ ٤ · Deploy Main يُرسل ما فحصته البوّابة، ويتحقّق ممّا نُشر قبل الوسم ═══ */

    public function test_deploy_main_sends_the_checked_sha_and_tags_only_what_it_sent(): void
    {
        $yml = (string) file_get_contents(base_path('.github/workflows/deploy-main.yml'));

        $at = strpos($yml, '- name: البصمة التي تُنشر');
        $this->assertNotFalse($at, 'خطوةُ البصمة غائبة');
        $body = substr($yml, $at, strpos($yml, "\n      - name:", $at + 1) - $at);
        $this->assertStringContainsString('CHECKED: ${{ github.event.workflow_run.head_sha }}', $body);
        $this->assertStringContainsString('TARGET="$CHECKED"', $body);
        // اليدويّ: لا يُرسَل رأسٌ لم تُثبته البوّابة — كلُّ تشغيلاتها لا آخرُها
        $this->assertStringContainsString('check-runs?filter=all', $body);
        $this->assertStringContainsString('شجرة main هي ما اجتاز CI الطلب', $body);
        $this->assertMatchesRegularExpression('/"\$total" -eq 0 \] \|\| \[ "\$bad" -ne 0 \]/', $body);
        $this->assertStringContainsString("grep -Eqx '[0-9a-f]{40}'", $body);
        $this->assertStringContainsString('echo "TARGET=$TARGET" >> "$GITHUB_ENV"', $body);
        // ولا يُبنى أمرٌ من حقلٍ في الحدث
        $this->assertStringNotContainsString('${{', substr($body, strpos($body, 'run: |')));

        // قبل المفتاح والنشر
        $this->assertLessThan(strpos($yml, '- name: تهيئة مفتاح النشر'), $at);
        $this->assertGreaterThan(strpos($yml, 'رأسُ main هو ما فحصته CI؟'), $at);

        // والنشرُ يُرسلها بعد العنوان
        $this->assertMatchesRegularExpression('/abaad-deploy@165\.227\.145\.219 "\$TARGET" 2>&1 \| tee deploy\.log/', $yml);

        // وما قاله الخادمُ إنّه نشره = ما أُرسل، وإلّا لا وسم
        $read = substr($yml, strpos($yml, '- name: قراءة ما يعمل على الخادم'));
        $read = substr($read, 0, strpos($read, "\n      - name:", 1));
        $this->assertMatchesRegularExpression('/if \[ "\$sha" != "\$TARGET" \]; then\n\s+echo "::error::[^\n]*"\n\s+exit 1/', $read);
        $this->assertLessThan(strpos($yml, '- name: الوسم'), strpos($yml, '- name: قراءة ما يعمل على الخادم'));

        $this->assertMatchesRegularExpression('/^permissions:\n  contents: write\n(?:  #.*\n)*  checks: read$/m', $yml);
    }
}
