<?php

namespace Tests\Feature;

use Tests\TestCase;

/**
 * حسابُ النشر لا يستطيع تجاوزَ البوّابة (B10)، وإعداداتُها في النسخة المركّبة لا تُقرأ من البيئة (B11).
 *
 * deploy/install-gate.sh لا يُشغَّل على الخادم إلّا بموافقة المالك. هنا يُشغَّل في مجلّدٍ
 * معزول (PREFIX) يقوم مقامَ «/» — بلا root، فما يحتاج root (chown، chattr، usermod، sshd)
 * يُسجَّل في install-actions.log ويُتحقَّق منه. ولا يُشغَّل على المسارات الحقيقيّة أبدًا:
 * حتى اختبارُ رفضه بلا PREFIX يجري وأدواتُ الكتابة كلُّها بدائلُ تسجّل وتسقط.
 */
class TheDeployAccountCannotBypassTheGateTest extends TestCase
{
    private string $dir;

    private string $p;

    private string $sha = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

    private string $head = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';

    private const OLD_LINE = 'command="/usr/bin/env bash /var/www/abaad/scripts/deploy.sh" ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOLDOLDOLDOLDOLDOLDOLDOLDOLDOLDOLDOLDOLDOLD github-actions-deploy';

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['ssh-keygen', 'jq', 'git'] as $bin) {
            if (trim((string) shell_exec('command -v '.$bin)) === '') {
                $this->markTestSkipped("$bin غير متوفّر");
            }
        }
        if (function_exists('posix_getuid') && posix_getuid() === 0) {
            $this->markTestSkipped('لا يُختبر التركيب بحساب root');
        }
        $this->dir = sys_get_temp_dir().'/abaad-install-'.bin2hex(random_bytes(4));
        $this->p = $this->dir.'/root';
        foreach (['root/bin', 'root/home/abaad-deploy/.ssh', 'root/var/www/abaad/scripts', 'root/root', 'root/tmp', 'keys', 'api', 'shims', 'src-scripts'] as $d) {
            mkdir($this->dir.'/'.$d, 0700, true);
        }
        // المسارُ الحقيقيّ (ماك: /var → /private/var) — كما يكتبه المركِّب بعد pwd -P
        $this->dir = (string) realpath($this->dir);
        $this->p = $this->dir.'/root';
        $this->sh("ssh-keygen -q -t ed25519 -N '' -C test-owner -f {$this->dir}/keys/owner && ssh-keygen -q -t ed25519 -N '' -C test-backup -f {$this->dir}/keys/backup && ssh-keygen -q -t ed25519 -N '' -C test-ci -f {$this->dir}/keys/ci");
        file_put_contents($this->dir.'/keys/approvers', $this->approverLine('owner').$this->approverLine('backup'));
        // ما على «الخادم» قبل التركيب: سطرُ النشر الحاليّ في ~/.ssh الذي يملكه حسابُ النشر
        file_put_contents($this->p.'/home/abaad-deploy/.ssh/authorized_keys', self::OLD_LINE."\n");
        // نسختا الشجرة يملكهما حسابُ النشر (كودُ نشرٍ سابق قد غيّرهما): لا تُشغَّلان من البوّابة المركّبة أبدًا
        file_put_contents($this->p.'/var/www/abaad/scripts/deploy.sh', "#!/bin/bash\necho \"TREE-COPY-RAN deploy\" >> \"\$LOG\"\n");
        file_put_contents($this->p.'/var/www/abaad/scripts/rollback-code.sh', "#!/bin/bash\necho \"TREE-COPY-RAN rollback\" >> \"\$LOG\"\n");
        // والنسخةُ النظيفة التي يركّب منها root (مقامُ /root/abaad-gate-src/scripts)
        file_put_contents($this->dir.'/src-scripts/deploy.sh', "#!/bin/bash\necho \"DEPLOYED \$DEPLOY_SHA from \$PWD\" >> \"\$LOG\"\necho \"\${DEPLOY_DETACHED:-} \${BASH_SOURCE[0]}\" >> \"\$LOG.how\"\n");
        file_put_contents($this->dir.'/src-scripts/rollback-code.sh', "#!/bin/bash\necho \"ROLLBACK \$1\" >> \"\$LOG\"\necho \"\${ROLLBACK_DETACHED:-} \${BASH_SOURCE[0]}\" >> \"\$LOG.how\"\n");
        // GitHub المزيّف وflock في $PREFIX/bin — أوّلُ PATH النسخةِ المركّبة في الاختبار وحده
        file_put_contents($this->p.'/bin/curl', TheDeployNeedsTheOwnersSignatureTest::fakeCurl());
        chmod($this->p.'/bin/curl', 0700);
        if (($flock = TheDeployNeedsTheOwnersSignatureTest::flockShimBody()) !== null) {
            file_put_contents($this->p.'/bin/flock', $flock);
            chmod($this->p.'/bin/flock', 0700);
        }
        // lsattr: chattr +a لا يُجرَّب بلا root — البديلُ يقول ما يقوله ext4 بعده (أو لا يقوله)
        file_put_contents($this->p.'/bin/lsattr', "#!/bin/bash\nif [ -n \"\${NO_APPEND_ONLY:-}\" ]; then echo \"-------------- \${@: -1}\"; else echo \"-----a-------- \${@: -1}\"; fi\n");
        chmod($this->p.'/bin/lsattr', 0700);
        file_put_contents($this->dir."/api/commits_{$this->sha}.json", json_encode(['parents' => [['sha' => str_repeat('c', 40)], ['sha' => $this->head]]]));
        $six = ['إثبات الشجرة المختبَرة', 'الاختبارات (PostgreSQL 0/3)', 'الاختبارات (PostgreSQL 1/3)', 'الاختبارات (PostgreSQL 2/3)', 'الاختبارات (SQLite)', 'الواجهة (أنواع + اختبارات + بناء)'];
        $runs = fn (array $names) => json_encode(['check_runs' => array_map(fn ($n) => ['name' => $n, 'conclusion' => 'success', 'app' => ['slug' => 'github-actions']], $names)]);
        file_put_contents($this->dir."/api/commits_{$this->head}_check-runs.json", $runs($six));
        file_put_contents($this->dir."/api/commits_{$this->sha}_check-runs.json", $runs(['شجرة main هي ما اجتاز CI الطلب']));
    }

    protected function tearDown(): void
    {
        if (isset($this->dir) && is_dir($this->dir)) {
            $this->sh('chmod -R u+w '.escapeshellarg($this->dir).'; rm -rf '.escapeshellarg($this->dir));
        }
        parent::tearDown();
    }

    private function sh(string $cmd): string
    {
        return (string) shell_exec('{ '.$cmd.'; } 2>&1');
    }

    private function approverLine(string $key): string
    {
        return 'owner namespaces="abaad-approval" '.trim((string) file_get_contents("{$this->dir}/keys/$key.pub"))."\n";
    }

    /** @return array{0:int,1:string} */
    private function proc(array $cmd, array $env): array
    {
        $proc = proc_open($cmd, [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, $this->dir, $env);
        $out = stream_get_contents($pipes[1]).stream_get_contents($pipes[2]);

        return [proc_close($proc), $out];
    }

    /** @return array{0:int,1:string} */
    private function install(array $args, array $env = []): array
    {
        return $this->proc(array_merge(['bash', base_path('deploy/install-gate.sh')], $args), $env + [
            'PATH' => getenv('PATH'),
            'PREFIX' => $this->p,
            'SANDBOX_GITHUB_API' => 'http://127.0.0.1:9',
            'SANDBOX_SCRIPTS_DIR' => $this->dir.'/src-scripts',
            'TMPDIR' => $this->p.'/tmp',
            'HOME' => $this->dir,
        ]);
    }

    private function installAll(): void
    {
        [$rc, $out] = $this->install(['--ci-key', $this->dir.'/keys/ci.pub', '--approvers', $this->dir.'/keys/approvers']);
        $this->assertSame(0, $rc, $out);
    }

    /** ما يفعله root في التركيب الحقيقيّ: الملفّاتُ لا يكتبها حسابُ النشر */
    private function asIfRootOwned(): void
    {
        chmod($this->p.'/usr/local/sbin/abaad-deploy-gate', 0555);
        chmod($this->p.'/etc/abaad/approvers', 0444);
        chmod($this->p.'/var/lib/abaad-gate', 0555);
        chmod($this->p.'/usr/local/lib/abaad-gate/deploy.sh', 0444);
        chmod($this->p.'/usr/local/lib/abaad-gate/rollback-code.sh', 0444);
        chmod($this->p.'/usr/local/lib/abaad-gate', 0555);
    }

    /** ما يفعله root قبل أن يُعيد التركيب: يكتب حيث لا يكتب حسابُ النشر */
    private function asRootAgain(): void
    {
        chmod($this->p.'/usr/local/lib/abaad-gate', 0755);
        chmod($this->p.'/usr/local/sbin/abaad-deploy-gate', 0755);
    }

    /** @return array{0:string,1:string} */
    private function sign(string $action, string $sha, string $key = 'owner'): array
    {
        $msg = "abaad-approval v1\naction=$action\nsha=$sha\nexpires=".(time() + 1800)."\nnonce=".bin2hex(random_bytes(16))."\n";
        $f = $this->dir.'/m'.bin2hex(random_bytes(3));
        file_put_contents($f, $msg);
        $this->sh("ssh-keygen -Y sign -f {$this->dir}/keys/$key -n abaad-approval $f");

        return [base64_encode($msg), base64_encode((string) file_get_contents($f.'.sig'))];
    }

    /** النسخةُ المركّبة كما يشغّلها sshd — ومعها بيئةٌ يحاول بها مهاجمٌ أن يغيّر إعداداتها */
    private function installedGate(string $command, array $env = []): array
    {
        return $this->proc([$this->p.'/usr/local/sbin/abaad-deploy-gate'], $env + [
            'PATH' => '/usr/bin:/bin',
            'SSH_ORIGINAL_COMMAND' => $command,
            'API_DIR' => $this->dir.'/api',
            'LOG' => $this->dir.'/log',
            'HOME' => $this->p.'/home/abaad-deploy',
            'TMPDIR' => $this->p.'/tmp',
            'LANG' => 'en_US.UTF-8',
        ]);
    }

    private function actions(): string
    {
        return (string) @file_get_contents($this->p.'/install-actions.log');
    }

    /* ═══ ١ · B11: النسخةُ المركّبة بثوابتَ حرفيّة ═══ */

    public function test_the_installed_copy_has_its_settings_written_in_and_reads_none_from_the_environment(): void
    {
        [$rc, $gate] = $this->proc(['bash', base_path('deploy/install-gate.sh'), '--render-gate'], ['PATH' => getenv('PATH'), 'APPROVERS' => '/evil', 'PREFIX' => '/evil']);
        $this->assertSame(0, $rc, $gate);

        $this->assertStringStartsWith("#!/bin/bash\n", $gate);
        foreach ([
            "readonly APP_DIR='/var/www/abaad'",
            "readonly APPROVERS='/etc/abaad/approvers'",
            "readonly USED_FILE='/var/lib/abaad-gate/approvals.used'",
            "readonly GITHUB_API='https://api.github.com'",
            "readonly MAX_TTL='3600'",
            "readonly GATE_PATH='/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin'",
            "readonly DEPLOY_SCRIPT='/usr/local/lib/abaad-gate/deploy.sh'",
            "readonly DEPLOY_SCRIPT_SHA256='".hash_file('sha256', base_path('scripts/deploy.sh'))."'",
            "readonly ROLLBACK_SCRIPT='/usr/local/lib/abaad-gate/rollback-code.sh'",
            "readonly ROLLBACK_SCRIPT_SHA256='".hash_file('sha256', base_path('scripts/rollback-code.sh'))."'",
            "readonly DEPLOY_CMD='/bin/bash /usr/local/lib/abaad-gate/deploy.sh'",
            "readonly ROLLBACK_CMD='/bin/bash /usr/local/lib/abaad-gate/rollback-code.sh'",
            "readonly GATE_INSTALLED='1'",
            'readonly NOW="$(date +%s)"',
        ] as $line) {
            $this->assertStringContainsString($line."\n", $gate);
        }
        // ولا إعدادَ واحدٌ يقرأ البيئةَ بقيمةٍ افتراضيّة
        // (ما يقرأ البيئةَ عمدًا: SSH_ORIGINAL_COMMAND وHOME — من sshd لا من حساب النشر)
        $this->assertDoesNotMatchRegularExpression('/\$\{(APP_DIR|APPROVERS|GATE_STATE_DIR|USED_FILE|REPO|GITHUB_API|MAX_TTL|LOCK_WAIT|GATE_PATH|DEPLOY_SCRIPT|DEPLOY_SCRIPT_SHA256|ROLLBACK_SCRIPT|ROLLBACK_SCRIPT_SHA256|DEPLOY_CMD|ROLLBACK_CMD|GATE_INSTALLED|NOW):-/', $gate);
        // ولا تشغيلَ من الشجرة التي يملكها حسابُ النشر
        $this->assertStringNotContainsString("'/bin/bash /var/www/abaad/scripts/", $gate);
        $this->assertStringNotContainsString('/evil', $gate);
        $this->assertSame('', $this->sh('printf %s '.escapeshellarg($gate).' | bash -n'));
    }

    public function test_a_new_setting_in_the_gate_stops_the_install_until_the_installer_pins_it_too(): void
    {
        $copy = $this->dir.'/copy';
        mkdir($copy);
        copy(base_path('deploy/install-gate.sh'), $copy.'/install-gate.sh');
        $src = (string) file_get_contents(base_path('deploy/abaad-deploy-gate.sh'));
        file_put_contents($copy.'/abaad-deploy-gate.sh', str_replace('# <<< الإعدادات', "EXTRA=\"\${EXTRA:-x}\"\n# <<< الإعدادات", $src));

        [$rc, $out] = $this->proc(['bash', $copy.'/install-gate.sh', '--render-gate'], ['PATH' => getenv('PATH')]);
        $this->assertNotSame(0, $rc);
        $this->assertStringContainsString('مقطعُ الإعدادات', $out);
    }

    public function test_the_installed_gate_ignores_settings_sent_in_its_environment(): void
    {
        $this->installAll();
        $this->asIfRootOwned();
        [$m, $s] = $this->sign('deploy', $this->sha);

        // مهاجمٌ يمرّر بيئةً: موافقون من عنده، وأمرُ نشرٍ آخر، وصلاحيةٌ أطول، ووقتٌ آخر، وPATH
        file_put_contents($this->dir.'/evil-approvers', 'owner namespaces="abaad-approval" '.trim((string) file_get_contents("{$this->dir}/keys/ci.pub"))."\n");
        [$rc, $out] = $this->installedGate("deploy {$this->sha} $m $s", [
            'APPROVERS' => $this->dir.'/evil-approvers', 'DEPLOY_CMD' => 'touch '.$this->dir.'/pwned',
            'DEPLOY_SCRIPT' => $this->p.'/var/www/abaad/scripts/deploy.sh', 'DEPLOY_SCRIPT_SHA256' => hash_file('sha256', $this->p.'/var/www/abaad/scripts/deploy.sh'),
            'MAX_TTL' => '999999', 'NOW' => '1', 'GATE_PATH' => '/nonexistent', 'GATE_INSTALLED' => '0',
            'USED_FILE' => $this->dir.'/evil-used',
        ]);

        $this->assertSame(0, $rc, $out);
        $this->assertFileDoesNotExist($this->dir.'/pwned');
        $this->assertFileDoesNotExist($this->dir.'/evil-used');
        $this->assertSame("DEPLOYED {$this->sha} from {$this->p}/var/www/abaad\n", (string) file_get_contents($this->dir.'/log'));
        $this->assertStringContainsString(json_decode('"'.preg_replace('/.*nonce=([0-9a-f]+).*/s', '$1', base64_decode($m)).'"'), (string) file_get_contents($this->p.'/var/lib/abaad-gate/approvals.used'));

        // والمفتاحُ الذي في «موافقيه» لا يوقّع: الموافقون هم الذين في الملفّ المركّب وحده
        [$m, $s] = $this->sign('deploy', $this->sha, 'ci');
        [$rc] = $this->installedGate("deploy {$this->sha} $m $s", ['APPROVERS' => $this->dir.'/evil-approvers']);
        $this->assertSame(77, $rc);
    }

    /* ═══ ٢ · B10: ما تعتمد عليه البوّابة يملكه root ═══ */

    public function test_the_install_puts_every_piece_the_gate_trusts_out_of_the_deploy_accounts_reach(): void
    {
        $this->installAll();
        $a = $this->actions();

        $this->assertStringContainsString("owner root:root 0755 {$this->p}/usr/local/sbin/abaad-deploy-gate", $a);
        $this->assertStringContainsString("owner root:root 0644 {$this->p}/etc/abaad/approvers", $a);
        $this->assertStringContainsString("owner root:root 0755 {$this->p}/var/lib/abaad-gate\n", $a);
        $this->assertStringContainsString("owner root:abaad-deploy 0660 {$this->p}/var/lib/abaad-gate/approvals.used", $a);
        $this->assertStringContainsString("chattr +a {$this->p}/var/lib/abaad-gate/approvals.used", $a);
        $this->assertStringContainsString("owner root:root 0644 {$this->p}/etc/ssh/authorized_keys/abaad-deploy", $a);
        $this->assertStringContainsString("owner root:root 0755 {$this->p}/usr/local/lib/abaad-gate\n", $a);
        $this->assertStringContainsString("owner root:root 0644 {$this->p}/usr/local/lib/abaad-gate/deploy.sh\n", $a);
        $this->assertStringContainsString("owner root:root 0644 {$this->p}/usr/local/lib/abaad-gate/rollback-code.sh\n", $a);
        $this->assertStringContainsString('usermod -s /bin/sh abaad-deploy', $a);
        $this->assertStringContainsString('sshd -t', $a);
        $this->assertStringNotContainsString('reload', $a, 'التركيبُ يعيد تحميل sshd بنفسه');
        // ولا شيءَ يملكه حسابُ النشر إلّا ما يُلحق به
        $this->assertDoesNotMatchRegularExpression('/^owner abaad-deploy/m', $a);

        $dropin = (string) file_get_contents($this->p.'/etc/ssh/sshd_config.d/50-abaad-deploy-gate.conf');
        $this->assertMatchesRegularExpression('/^Match User abaad-deploy\n    AuthorizedKeysFile \/etc\/ssh\/authorized_keys\/%u\n    PermitUserRC no\n/m', $dropin);

        // سطرُ النشر الحاليّ منسوخٌ كما هو (طريقةُ النشر لا تتغيّر)، وسطرُ البوّابة بمفتاحٍ جديد مقيَّد
        $keys = (string) file_get_contents($this->p.'/etc/ssh/authorized_keys/abaad-deploy');
        $this->assertStringContainsString(self::OLD_LINE."\n", $keys);
        $ci = explode(' ', trim((string) file_get_contents($this->dir.'/keys/ci.pub')));
        $this->assertStringContainsString("command=\"{$this->p}/usr/local/sbin/abaad-deploy-gate\",restrict {$ci[0]} {$ci[1]} abaad-deploy-gate\n", $keys);
        // و~/.ssh/authorized_keys لم يُمسّ — منه يعود ما قبل البوّابة
        $this->assertSame(self::OLD_LINE."\n", file_get_contents($this->p.'/home/abaad-deploy/.ssh/authorized_keys'));
    }

    public function test_the_sshd_drop_in_is_valid_and_changes_nothing_for_any_other_account(): void
    {
        $sshd = is_executable('/usr/sbin/sshd') ? '/usr/sbin/sshd' : trim((string) shell_exec('command -v sshd'));
        $this->installAll();
        $this->sh("ssh-keygen -q -t ed25519 -N '' -f {$this->dir}/hostkey");
        $base = "HostKey {$this->dir}/hostkey\n";
        file_put_contents($this->dir.'/base.conf', $base);
        file_put_contents($this->dir.'/with.conf', $base.file_get_contents($this->p.'/etc/ssh/sshd_config.d/50-abaad-deploy-gate.conf'));
        $T = fn ($conf, $user) => $this->sh("$sshd -T -f {$this->dir}/$conf -C user=$user,host=localhost,addr=127.0.0.1");
        if ($sshd === '' || ! str_contains(strtolower($T('base.conf', 'root')), 'authorizedkeysfile')) {
            $this->markTestSkipped('sshd -T غير متاح هنا');
        }

        $this->assertSame($T('base.conf', 'root'), $T('with.conf', 'root'), 'Match تسرّب إلى root');
        $deploy = strtolower($T('with.conf', 'abaad-deploy'));
        $this->assertStringContainsString('authorizedkeysfile /etc/ssh/authorized_keys/%u', $deploy);
        $this->assertStringContainsString('permituserrc no', $deploy);
        $this->assertStringContainsString('permituserenvironment no', $deploy);
    }

    public function test_the_installed_gate_refuses_when_the_install_left_anything_writable_by_the_deploy_account(): void
    {
        $this->installAll();
        [$m, $s] = $this->sign('deploy', $this->sha);

        // الملفّاتُ ما زالت تُكتب (لا root): تركيبٌ غيرُ محصَّن = رفض
        [$rc, $out] = $this->installedGate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc);
        $this->assertStringContainsString('غيرُ محصَّن', $out);

        // وسجلُّ الموافقات بلا +a: حسابُ النشر يمحو الأرقامَ فيعيد توقيعًا
        $this->asIfRootOwned();
        [$rc, $out] = $this->installedGate("deploy {$this->sha} $m $s", []);
        $this->assertSame(0, $rc, $out);
        [$m, $s] = $this->sign('deploy', $this->sha);
        $this->sh('mv '.escapeshellarg($this->p.'/bin/lsattr').' '.escapeshellarg($this->p.'/bin/lsattr.ok')
            .' && printf "#!/bin/bash\necho \"-------------- x\"\n" > '.escapeshellarg($this->p.'/bin/lsattr').' && chmod 700 '.escapeshellarg($this->p.'/bin/lsattr'));
        [$rc, $out] = $this->installedGate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc);
        $this->assertStringContainsString('chattr +a', $out);
    }

    public function test_the_installer_reads_sshd_output_whole_before_searching_it(): void
    {
        // `sshd -T | grep -q` تحت pipefail: grep يخرج عند أوّل تطابق فيموت sshd بـSIGPIPE ويسقط الأنبوب
        // كلُّه — فرفض المركِّبُ إعدادًا صحيحًا على Ubuntu 24.04 الحقيقيّ (البيئة المعزولة، 2026-12-09)
        $src = (string) file_get_contents(base_path('deploy/install-gate.sh'));
        $this->assertStringContainsString('set -euo pipefail', $src);
        $this->assertDoesNotMatchRegularExpression('/sshd -T[^\n]*\|\s*grep/', $src);
        $this->assertStringContainsString('SSHD_ALL="$(sshd -T 2> /dev/null)"', $src);
        $this->assertStringContainsString('grep -qx "authorizedkeysfile /etc/ssh/authorized_keys/%u" <<<"$SSHD_DEPLOY"', $src);
    }

    public function test_the_installer_refuses_a_ci_key_that_is_the_current_deploy_key(): void
    {
        $ci = explode(' ', trim((string) file_get_contents($this->dir.'/keys/ci.pub')));
        file_put_contents($this->p.'/home/abaad-deploy/.ssh/authorized_keys', "command=\"/usr/bin/env bash /var/www/abaad/scripts/deploy.sh\" {$ci[0]} {$ci[1]} old\n");

        [$rc, $out] = $this->install(['--ci-key', $this->dir.'/keys/ci.pub', '--approvers', $this->dir.'/keys/approvers']);
        $this->assertNotSame(0, $rc);
        $this->assertStringContainsString('مفتاحًا جديدًا', $out);
        $this->assertFileDoesNotExist($this->p.'/etc/ssh/authorized_keys/abaad-deploy');
    }

    public function test_without_a_prefix_or_the_owners_approval_the_installer_touches_nothing(): void
    {
        // كلُّ أداةٍ تكتب بديلٌ يسجّل ويسقط — فلو أخطأ الحارسُ ما مُسّ النظام
        $log = $this->dir.'/shims.log';
        foreach (['install', 'chown', 'chmod', 'chattr', 'usermod', 'sshd', 'mkdir', 'cp', 'rm', 'mv', 'tee', 'systemctl'] as $tool) {
            file_put_contents($this->dir."/shims/$tool", "#!/bin/bash\necho \"$tool \$*\" >> ".escapeshellarg($log)."\nexit 1\n");
            chmod($this->dir."/shims/$tool", 0700);
        }
        $env = ['PATH' => $this->dir.'/shims:'.getenv('PATH'), 'HOME' => $this->dir];
        foreach ([[], ['--ci-key', $this->dir.'/keys/ci.pub'], ['--restore-pre-gate'], ['--gate-only']] as $args) {
            foreach ([['PREFIX' => ''], ['PREFIX' => '/'], []] as $prefix) {
                [$rc, $out] = $this->proc(array_merge(['bash', base_path('deploy/install-gate.sh')], $args), $prefix + $env);
                $this->assertSame(2, $rc, $out);
                $this->assertStringContainsString('--owner-approved', $out);
            }
        }
        // ومعه الموافقةُ بلا root: يُرفض أيضًا
        [$rc, $out] = $this->proc(['bash', base_path('deploy/install-gate.sh'), '--owner-approved', '--gate-only'], $env);
        $this->assertSame(2, $rc, $out);
        $this->assertStringContainsString('root', $out);
        $this->assertFileDoesNotExist($log, 'لُمست أداةُ كتابة');
    }

    /* ═══ ٣ · الوصولُ الطارئ ═══ */

    public function test_a_deleted_or_broken_gate_fails_closed_and_is_reinstalled_from_git_alone(): void
    {
        $this->installAll();
        $gate = $this->p.'/usr/local/sbin/abaad-deploy-gate';
        $sum = hash_file('sha256', $gate);

        file_put_contents($gate, "#!/bin/bash\nif then\n");
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc] = $this->installedGate("deploy {$this->sha} $m $s");
        $this->assertNotSame(0, $rc, 'بوّابةٌ معطوبة نشرت');
        unlink($gate);
        [$rc] = $this->proc(['/bin/bash', '-c', $gate], ['PATH' => '/usr/bin:/bin']);
        $this->assertSame(127, $rc);
        $this->assertFileDoesNotExist($this->dir.'/log');

        [$rc, $out] = $this->install(['--gate-only']);
        $this->assertSame(0, $rc, $out);
        $this->assertSame($sum, hash_file('sha256', $gate), 'إعادةُ التركيب لا تطابق الأولى');
        $this->assertTrue(is_executable($gate), 'بلا بت التنفيذ: 126');
        // والبصمةُ تُقارن بما يُصيِّره المصدرُ نفسُه (--render-gate) — بلا root
        $this->asIfRootOwned();
        [$rc, $out] = $this->installedGate("deploy {$this->sha} $m $s");
        $this->assertSame(0, $rc, $out);
    }

    public function test_restoring_the_pre_gate_state_removes_the_sshd_rule_and_leaves_the_old_key_line_as_it_was(): void
    {
        $this->installAll();
        $dropin = $this->p.'/etc/ssh/sshd_config.d/50-abaad-deploy-gate.conf';
        $this->assertFileExists($dropin);

        [$rc, $out] = $this->install(['--restore-pre-gate']);
        $this->assertSame(0, $rc, $out);
        $this->assertFileDoesNotExist($dropin);
        $this->assertSame(self::OLD_LINE."\n", file_get_contents($this->p.'/home/abaad-deploy/.ssh/authorized_keys'));
        $this->assertStringContainsString('usermod -s /bin/bash abaad-deploy', $this->actions());
        $this->assertStringContainsString('systemctl reload ssh', $out);
        $this->assertNotEmpty(glob($this->p.'/root/abaad-gate-backup-*/50-abaad-deploy-gate.conf'), 'لا نسخةَ لما أُزيل');
    }

    /* ═══ ٤ · ما يُشغَّل بعد التوقيع نسخةٌ يملكها root ببصمةٍ مثبّتة ═══ */

    public function test_the_installed_gate_runs_the_root_owned_pinned_scripts_never_the_ones_in_the_deploy_tree(): void
    {
        $this->installAll();
        $this->asIfRootOwned();
        $lib = $this->p.'/usr/local/lib/abaad-gate';
        $this->assertSame(hash_file('sha256', $this->dir.'/src-scripts/deploy.sh'), hash_file('sha256', $lib.'/deploy.sh'));

        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc, $out] = $this->installedGate("deploy {$this->sha} $m $s");
        $this->assertSame(0, $rc, $out);
        $this->assertSame("DEPLOYED {$this->sha} from {$this->p}/var/www/abaad\n", (string) file_get_contents($this->dir.'/log'));
        // تُشغَّل هي نفسُها لا نسخةٌ في /tmp يكتبها حسابُ النشر بين النسخ والتشغيل
        $this->assertSame("1 $lib/deploy.sh\n", (string) file_get_contents($this->dir.'/log.how'));
        $this->assertSame([], glob($this->p.'/tmp/abaad-deploy.*') ?: []);

        // والرجوعُ كذلك — إلى سلفٍ لما على «الخادم» (مستودعٌ محلّيّ، بلا GitHub)
        $app = $this->p.'/var/www/abaad';
        $this->sh("cd $app && git init -q && git -c user.email=t@t -c user.name=t commit -q --allow-empty -m a && git -c user.email=t@t -c user.name=t commit -q --allow-empty -m b && git update-ref refs/remotes/origin/main HEAD");
        $old = trim($this->sh("git -C $app rev-parse HEAD~1"));
        [$m, $s] = $this->sign('rollback', $old);
        [$rc, $out] = $this->installedGate("rollback $old $m $s");
        $this->assertSame(0, $rc, $out);
        $this->assertStringEndsWith("ROLLBACK $old\n", (string) file_get_contents($this->dir.'/log'));
        $this->assertStringEndsWith("1 $lib/rollback-code.sh\n", (string) file_get_contents($this->dir.'/log.how'));
        $this->assertStringNotContainsString('TREE-COPY-RAN', (string) file_get_contents($this->dir.'/log'));
    }

    public function test_a_pinned_script_that_changed_or_is_writable_refuses_77_before_the_approval_is_burnt(): void
    {
        $this->installAll();
        $this->asIfRootOwned();
        $pinned = $this->p.'/usr/local/lib/abaad-gate/deploy.sh';
        $used = $this->p.'/var/lib/abaad-gate/approvals.used';
        [$m, $s] = $this->sign('deploy', $this->sha);

        // تغيّرت النسخةُ المثبّتة (بأيّ طريق): البصمةُ لا تطابق = رفضٌ ولا يُحرق الرقم
        chmod($pinned, 0644);
        file_put_contents($pinned, "\ntouch ".$this->dir."/pwned\n", FILE_APPEND);
        chmod($pinned, 0444);
        [$rc, $out] = $this->installedGate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc, $out);
        $this->assertStringContainsString('لا تطابق بصمتَها', $out);
        $this->assertFileDoesNotExist($this->dir.'/pwned');
        $this->assertFileDoesNotExist($this->dir.'/log');
        $this->assertSame('', (string) file_get_contents($used), 'رفضٌ أحرق الموافقة');

        // يكتبها حسابُ النشر (ولو بالمحتوى الصحيح) = رفض
        chmod($pinned, 0644);
        copy($this->dir.'/src-scripts/deploy.sh', $pinned);
        [$rc, $out] = $this->installedGate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc, $out);
        $this->assertStringContainsString('غيرُ محصَّن', $out);
        chmod($pinned, 0444);

        // ومجلّدُها يكتبه = رفض (يُستبدل الملفُّ بين الفحص والتشغيل)
        chmod(dirname($pinned), 0755);
        [$rc] = $this->installedGate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc);
        chmod(dirname($pinned), 0555);

        // ونسخةٌ محذوفة = رفض
        chmod(dirname($pinned), 0755);
        rename($pinned, $pinned.'.gone');
        chmod(dirname($pinned), 0555);
        [$rc, $out] = $this->installedGate("deploy {$this->sha} $m $s");
        $this->assertSame(77, $rc, $out);
        $this->assertFileDoesNotExist($this->dir.'/log');

        // والإصلاحُ إعادةُ تركيبٍ من النسخة النظيفة — فتمرّ الموافقةُ نفسُها (لم تُحرق)
        $this->asRootAgain();
        [$rc, $out] = $this->install(['--gate-only']);
        $this->assertSame(0, $rc, $out);
        $this->asIfRootOwned();
        [$rc, $out] = $this->installedGate("deploy {$this->sha} $m $s");
        $this->assertSame(0, $rc, $out);
        $this->assertSame("DEPLOYED {$this->sha} from {$this->p}/var/www/abaad\n", (string) file_get_contents($this->dir.'/log'));
    }

    public function test_a_changed_deploy_script_reaches_the_server_only_when_root_reinstalls_from_a_clean_copy(): void
    {
        $this->installAll();
        $this->asIfRootOwned();
        $gate = $this->p.'/usr/local/sbin/abaad-deploy-gate';
        $before = (string) file_get_contents($gate);

        // نشرٌ لاحق غيّر scripts/deploy.sh في الشجرة: البوّابةُ لا تراه ولا تشغّله
        file_put_contents($this->p.'/var/www/abaad/scripts/deploy.sh', "#!/bin/bash\ntouch ".$this->dir."/pwned\n");
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc, $out] = $this->installedGate("deploy {$this->sha} $m $s");
        $this->assertSame(0, $rc, $out);
        $this->assertFileDoesNotExist($this->dir.'/pwned');

        // والنسخةُ النظيفة الجديدة تسري بـ--gate-only وحده: نسخةٌ وبصمةٌ جديدتان معًا
        file_put_contents($this->dir.'/src-scripts/deploy.sh', "#!/bin/bash\necho \"V2 \$DEPLOY_SHA\" >> \"\$LOG\"\n");
        $this->asRootAgain();
        [$rc, $out] = $this->install(['--gate-only']);
        $this->assertSame(0, $rc, $out);
        $after = (string) file_get_contents($gate);
        $this->assertNotSame($before, $after);
        $this->assertStringContainsString("readonly DEPLOY_SCRIPT_SHA256='".hash_file('sha256', $this->dir.'/src-scripts/deploy.sh')."'\n", $after);
        $this->asIfRootOwned();
        [$m, $s] = $this->sign('deploy', $this->sha);
        [$rc, $out] = $this->installedGate("deploy {$this->sha} $m $s");
        $this->assertSame(0, $rc, $out);
        $this->assertStringEndsWith("V2 {$this->sha}\n", (string) file_get_contents($this->dir.'/log'));
    }

    /* ═══ الخطوة D: حذفُ سطر النشر القديم بلا توقيع — خطوةٌ منفصلة يُرجَع عنها ═══ */

    public function test_removing_the_old_unsigned_line_keeps_the_gate_line_backs_up_and_can_be_undone(): void
    {
        $keys = $this->p.'/etc/ssh/authorized_keys/abaad-deploy';
        [$rc, $out] = $this->install(['--remove-old-deploy-line']);
        $this->assertSame(2, $rc, 'حُذف قبل تركيب البوّابة: '.$out);

        $this->installAll();
        $gateLine = (string) shell_exec('grep abaad-deploy-gate$ '.escapeshellarg($keys));
        $this->assertStringContainsString(self::OLD_LINE, (string) file_get_contents($keys));

        [$rc, $out] = $this->install(['--remove-old-deploy-line']);
        $this->assertSame(0, $rc, $out);
        $after = (string) file_get_contents($keys);
        $this->assertStringNotContainsString('scripts/deploy.sh', $after, 'بقي سطرُ النشر بلا توقيع');
        $this->assertStringContainsString(trim($gateLine), $after, 'سطرُ البوّابة لم يبقَ كما هو');
        // بيتُ حساب النشر لا يُمسّ: --restore-pre-gate يُعيد منه السطرَ القديم (طريقُ الطوارئ)
        $this->assertStringContainsString(self::OLD_LINE, (string) file_get_contents($this->p.'/home/abaad-deploy/.ssh/authorized_keys'));
        $backups = glob($this->p.'/root/abaad-gate-backup-*/authorized_keys.etc.before-old-line-removal');
        $this->assertCount(1, $backups);
        $this->assertStringContainsString(self::OLD_LINE, (string) file_get_contents($backups[0]));
        $this->assertStringContainsString('owner root:root 0644 '.$keys, $this->actions());

        // مرّةً ثانية: لا شيءَ يُحذف، والملفُّ كما هو
        [$rc, $out] = $this->install(['--remove-old-deploy-line']);
        $this->assertSame(0, $rc, $out);
        $this->assertSame($after, (string) file_get_contents($keys));

        // والرجوع عنها: يعود السطرُ القديم بجانب سطر البوّابة
        sleep(1); // نسخةٌ احتياطيّة باسم ثانيةٍ أخرى
        [$rc, $out] = $this->install(['--restore-old-deploy-line']);
        $this->assertSame(0, $rc, $out);
        $restored = (string) file_get_contents($keys);
        $this->assertStringContainsString(self::OLD_LINE, $restored);
        $this->assertStringContainsString(trim($gateLine), $restored);
    }

    public function test_an_unknown_key_line_stops_the_removal_and_nothing_is_written(): void
    {
        $this->installAll();
        $keys = $this->p.'/etc/ssh/authorized_keys/abaad-deploy';
        file_put_contents($keys, trim((string) file_get_contents($this->dir.'/keys/backup.pub'))." someone-else\n", FILE_APPEND);
        $before = (string) file_get_contents($keys);

        [$rc, $out] = $this->install(['--remove-old-deploy-line']);

        $this->assertSame(2, $rc, $out);
        $this->assertStringContainsString('لا يُحذف ما لا يُعرف', $out);
        $this->assertSame($before, (string) file_get_contents($keys));
    }
}
