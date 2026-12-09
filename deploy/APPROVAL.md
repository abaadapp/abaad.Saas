# النشر بموافقة المالك الموقَّعة — البوّابة على الخادم

> **الحالُ الآن (بعد دمج PR-B):** الدمجُ إلى main **لا ينشر**. «Deploy Main» يُشغَّل يدويًّا بثلاثة مدخلات
> (`sha` و`message_b64` و`signature_b64` من `scripts/sign-approval.sh deploy <sha>`) وبالسرّ الجديد
> `DEPLOY_GATE_SSH_KEY`، والبوّابةُ على الخادم تقرّر. والوسمُ بتوقيعٍ منفصل (`action=tag`) عبر «Tag Release».
> ولا يُدمج PR-B قبل الخطوات ٠–٥ أدناه: بلا بوّابةٍ مركّبة وسرٍّ جديد يتوقّف النشرُ كلُّه.

## الأجزاء

| الملفّ | أين يعمل | دوره |
|---|---|---|
| `scripts/sign-approval.sh` | جهازُ المالك (Secure Enclave/FIDO) | يوقّع «action + sha + انتهاء ≤ ساعة + nonce»، ويقول ما سيوقّعه **قبل** لمسة البصمة |
| `scripts/approve-deploy.sh` | جهازُ المالك | أمرٌ واحد: ملخّصُ الإيداع والطلب وكلِّ الفحوص ← «نعم» ← التوقيع ← تشغيلُ «Deploy Main» من main |
| `deploy/abaad-deploy-gate.sh` | الخادم `/usr/local/sbin/abaad-deploy-gate` | يتحقّق من التوقيع والإيداع والفحوص، ثمّ يشغّل deploy.sh (أو rollback-code.sh) على الإيداع الموقَّع وحده |
| `deploy/install-gate.sh` | الخادم، بحساب root، **بموافقة المالك وحدها** | يركّب البوّابةَ بثوابتَ حرفيّة، ويضع كلَّ ما تعتمد عليه بملكيّة root (B10/B11) |
| `deploy/approvers.example` | — | صيغةُ ملفّ الموافقين `/etc/abaad/approvers` |
| `scripts/deploy.sh` | الخادم | بـ`DEPLOY_SHA`: ينشر الإيداعَ الموقَّع بعينه وإلى الأمام وحده. وبلاه: كما اليوم تمامًا |

## سياسةُ الفحوص — إعادةُ الفحص ليست نجاحًا

للنشر تقرأ البوّابةُ **كلَّ** تشغيلات الفحوص (`check-runs?filter=all`) لا آخرَها:

- على رأس الطلب المدموج: الفحوصُ الستة (`إثبات الشجرة المختبَرة`، `الاختبارات (PostgreSQL 0/3، 1/3، 2/3)`،
  `الاختبارات (SQLite)`، `الواجهة (أنواع + اختبارات + بناء)`).
- على إيداع الدمج نفسه: `شجرة main هي ما اجتاز CI الطلب`.
- **كلُّ** تشغيلٍ بهذا الاسم `success`. فشلٌ أو إلغاءٌ أو `timed_out` أو `skipped` أو تشغيلٌ لم ينتهِ = رفض،
  **ولو تلته إعادةٌ خضراء**. (بلا `filter=all` كان GitHub يُعيد أحدثَ تشغيلٍ وحده فمرّ الدمج #372.)
- قائمةٌ مقطوعة (`total_count` أكبرُ ممّا قُرئ) = رفض. ولا يُنشر إلّا دمجُ طلبٍ (أصلان).

وما يُرفض يُرفض بالرمز **77** قبل أن يُلمس الكود، ولا يُحرق رقمُ الموافقة. وأيُّ سقوطٍ غيرِ متوقَّع قبل
التشغيل (ردٌّ ليس JSON، سجلٌّ لا يُكتب…) يصير 77 أيضًا.

## لماذا لا يتجاوزها حسابُ النشر (B10)

حسابُ النشر يشغّل composer وnpm وكودَ كلّ إيداعٍ يُنشر. فلو ملك شيئًا تعتمد عليه البوّابة لأزالها
كودٌ خبيثٌ في اعتماديّةٍ مرّةً واحدة. لذا يضع `install-gate.sh`:

| ما يُتجاوز به | كيف سُدّ |
|---|---|
| `~/.ssh/authorized_keys` يملكه حسابُ النشر فيزيل `command=` | `Match User abaad-deploy` + `AuthorizedKeysFile /etc/ssh/authorized_keys/%u` (root، 0644) |
| ملفُّ الأرقام المستعملة يُمحى فيُعاد توقيعٌ | `/var/lib/abaad-gate/approvals.used`: مجلّدٌ لـroot (0755)، والملفُّ root:abaad-deploy 0660 و`chattr +a` (إلحاقٌ فقط) |
| البوّابةُ أو approvers يُعدَّلان | `/usr/local/sbin` و`/etc/abaad` لـroot. والبوّابةُ المركّبة **ترفض** إن وجدت أيًّا منها يكتبه حسابُ النشر، أو السجلَّ بلا `+a` |
| `~/.bashrc`: bash على Ubuntu يقرؤه حين يشغّله sshd — قبل الأمر المقيّد | صدفةُ حساب النشر `/bin/sh` (`usermod -s /bin/sh`) |
| `~/.ssh/rc` و`~/.ssh/environment` | `restrict` على السطر + `PermitUserRC no`، و`PermitUserEnvironment no` عامّةً (يتحقّق منها المركِّب) |
| `~/.curlrc` و`~/.jq` و`~/.gitconfig` توجّه قراءةَ الفحوص | البوّابةُ تعمل بـ`HOME=/nonexistent` و`curl -q` حتى تُسلِّم إلى السكربت |
| `scripts/deploy.sh` في الشجرة يغيّره كودُ نشرٍ سابق فيجري بعد التوقيع | نسختان يملكهما root في `/usr/local/lib/abaad-gate/` ببصمةٍ مثبّتة، تُفحص قبل الحرق |
| إعداداتٌ من البيئة (`APPROVERS=…`، `MAX_TTL=…`، `DEPLOY_CMD=…`) (B11) | النسخةُ المركّبة ثوابتُ `readonly` وPATH ثابت و`#!/bin/bash`. والمركِّب يرفض إن ظهر في المصدر إعدادٌ لا يعرفه |
| تشغيلٌ متوازٍ للتوقيع نفسه (B2) | `flock` على سجلّ الأرقام من الفحص حتى الحرق |
| `.git/hooks` و`.git/config` و`~/.gitconfig` يزرع فيها كودُ نشرٍ سابق ما يجري في git التالي | البوّابةُ ترفض (77، قبل الحرق) `.git` رابطًا أو gitfile، أو فيه خطّافٌ غيرُ `.sample`، أو `info/attributes`، أو `commondir`/`config.worktree` (يُحيلان git إلى إعدادٍ خارجه)، أو روابطَ مكانَ hooks/info/config، أو مفتاحُ إعدادٍ خارج القائمة (نسخةٌ عاديّة: core.* الستّة، remote.origin.url/fetch، branch.main.*). وdeploy.sh وrollback-code.sh يشغّلان git بـ`GIT_CONFIG_GLOBAL=/dev/null` و`core.hooksPath=/dev/null` و`core.fsmonitor=false` |
| سكربتاتُ تثبيت npm و`~/.npmrc` (`node-options`) وإضافاتُ composer (ومنها العامّةُ في `~/.config/composer`) | `npm ci --ignore-scripts` (و`.npmrc` المشروع فيه `ignore-scripts=true` من قبل) و`npm_config_userconfig=/dev/null`، و`composer install --no-scripts --no-plugins` (لا إضافاتِ composer في الإنتاج) |

**ما يبقى (يُعرف ولا يُخفى):**
1. سطرُ النشر الحاليّ (`command=deploy.sh` بلا توقيع) يُنسخ كما هو إلى ملفّ root — عمدًا، كي لا تتغيّر
   طريقةُ النشر. فهو طريقٌ بلا توقيعٍ حتى يحذفه PR-B بعد أوّل نشرٍ موقَّعٍ ناجح.
2. ~~بعد توقيعٍ صحيح يجري `scripts/deploy.sh` من الشجرة~~ **سُدّ:** البوّابةُ المركّبة تشغّل
   `/usr/local/lib/abaad-gate/deploy.sh` و`rollback-code.sh` — نسختين يملكهما root من النسخة النظيفة،
   وبصمتاهما sha256 ثوابتُ في البوّابة. وترفض (77، قبل حرق الرقم) إن اختلفت البصمة، أو كتب حسابُ النشر
   النسخةَ أو مجلّدَها، أو غابت. وتُشغّلها هي نفسَها (`DEPLOY_DETACHED=1`) لا نسخةً في /tmp.
   **الثمن:** تعديلُ `deploy.sh` أو `rollback-code.sh` في طلبٍ لاحق لا يسري على الخادم حتى يُعيد root
   `install-gate.sh --owner-approved --gate-only` من نسخةٍ نظيفة مطابَقة (الخطوة 1).
   **وضُيِّق ما يبقى** (الجدول أعلاه): لا خطّافاتِ git ولا إعدادَها الخارجَ عن القائمة، ولا سكربتاتِ تثبيت.
   **وما يبقى فعلًا:** `npm run build` (vite وإضافاتُه من node_modules) وartisan يُجريان كودَ الإيداع الموقَّع
   واعتماديّاتِه — هذا هو ما وافق عليه المالك. وvendor/ وnode_modules/ والشجرةُ كلُّها يملكها حسابُ النشر:
   من أجرى كودًا بحسابه مرّةً يملك التطبيقَ نفسه (يكتب ملفّاتِ PHP الحيّة) بلا حاجةٍ إلى البوّابة. فالبوّابةُ
   تمنع **نشرًا لم يوقّعه المالك**، لا عواقبَ اعتماديّةٍ خبيثةٍ في نشرٍ وقّعه. ومراجعةُ الاعتماديّات قبل
   التوقيع (`composer.lock`/`package-lock.json` في الطلب) هي الحاجز هنا.
   **وجهازُ المالك نفسه:** ما يجري بحساب المالك (جلسةٌ آليّة بتوكنه) لا يوقّع بلا عبارة المرور — لكنّه يستطيع
   أن يغيّر `approve-deploy.sh`/`sign-approval.sh` أو يضع `ssh-keygen` مزيّفًا على PATH فيُري إيداعًا ويوقّع
   آخرَ أو يلتقط العبارة. فيُشغَّل التوقيعُ من نسخةٍ مخصّصة على `origin/main` نظيفة (`git status --porcelain`
   فارغ)، ويُطابَق سطرُ «موافقة صالحة: deploy <sha>» في سجلّ Deploy Main مع صفحة الطلب بعد كلّ نشر.
   والعلاجُ التامّ: التوقيعُ على جهازٍ منفصل أو مفتاح FIDO/Secure Enclave يعرض ما يوقّعه.
3. ثغراتُ الجهاز (من #345): مفتاحُ root على الجهاز بلا عبارة مرور، ومفتاحا root الآخران، وتوكن `gh` الإداريّ.
   تُسدّ بخطّةٍ منفصلةٍ بموافقة المالك.

## التركيب على الخادم — كلُّ خطوةٍ بموافقة المالك، بالترتيب

لا شيء من هذا يُنفَّذ بدمج هذا الطلب. وجلسةُ root مفتوحةٌ طوال الخطوات 3–5 لا تُغلق حتى تنجح الأخيرة.

0. **المفاتيح (على جهاز المالك):** مفتاحُ موافقةٍ بعبارة مرور (`ssh-keygen -t ed25519 -a 100 -f
   ~/.ssh/abaad-deploy-sign` — الافتراضيُّ في sign-approval.sh، **لا يُحمَّل في ssh-agent ولا Keychain**:
   الأداةُ لا تمرّ بالوكيل لملفٍّ خاصّ، فالعبارةُ في كلّ توقيع)، أو Secure Enclave (Secretive) أو FIDO
   (`ssh-keygen -t ed25519-sk -O verify-required`)، **ومفتاحٌ احتياطيٌّ خارج الجهاز**. يُسلَّم
   المفتاحان العامّان فقط، كلٌّ سطرٌ في ملفّ:
   `owner namespaces="abaad-approval" sk-ssh-ed25519@openssh.com AAAA… owner-primary`.
   ومفتاحُ SSH **جديد** للبوّابة (`ssh-keygen -t ed25519 -C abaad-deploy-gate -f gate-ci`): نصفُه العامّ للخادم.
1. **نسخةٌ نظيفة يملكها root** — لا الشجرةُ التي يملكها حسابُ النشر — على الإيداع المدموج، وتُطابَق مع GitHub:
   ```bash
   sudo git clone --quiet https://github.com/abaadapp/abaad.Saas /root/abaad-gate-src
   cd /root/abaad-gate-src && sudo git checkout --quiet <sha-الدمج>
   for f in deploy/abaad-deploy-gate.sh deploy/install-gate.sh scripts/deploy.sh scripts/rollback-code.sh; do
     sha256sum "$f"; curl -fsSL "https://raw.githubusercontent.com/abaadapp/abaad.Saas/<sha-الدمج>/$f" | sha256sum
   done   # كلُّ زوجٍ متطابق، وإلّا توقّف
   ```
2. **نسخٌ احتياطيّة نصّيّة:** يأخذها المركِّب نفسُه إلى `/root/abaad-gate-backup-<وقت>/`
   (ملفُّ المفاتيح القديم، والصدفة، وإعدادُ sshd الفعّال لـroot قبل وبعد).
3. **التركيب** (لا يعيد تحميل sshd):
   ```bash
   sudo bash /root/abaad-gate-src/deploy/install-gate.sh --owner-approved \
        --ci-key /root/gate-ci.pub --approvers /root/approvers.new
   ```
   يتوقّف وحده إن: لم يثبت `chattr +a`، أو رفض `sshd -t`، أو تغيّر إعدادُ sshd الفعّال لـroot (Match تسرّب)،
   أو لم يسرِ `AuthorizedKeysFile` على حساب النشر، أو كان `PermitUserEnvironment` غيرَ `no`، أو كان مفتاحُ
   البوّابة هو مفتاحَ النشر القديم.
4. **إعادةُ تحميل sshd** والجلسةُ مفتوحة: `sudo systemctl reload ssh`، ثمّ من طرفٍ ثانٍ:
   ```bash
   sudo sshd -T -C user=abaad-deploy,host=x,addr=127.0.0.1 | grep -i authorizedkeysfile   # /etc/ssh/authorized_keys/%u
   sudo ssh-keygen -lf /etc/ssh/authorized_keys/abaad-deploy                              # المفتاحان: القديم والبوّابة
   ```
   (لا يُجرَّب المفتاحُ القديم بـssh: يشغّل نشرًا. الدمجُ التالي يثبته عبر Deploy Main كما اليوم.)
5. **تجربةُ البوّابة:** من جهاز المالك بمفتاح البوّابة:
   - بلا توقيع: `ssh -i gate-ci abaad-deploy@165.227.145.219 deploy x` → `مرفوض` والرمز 77.
   - بتوقيعٍ على الإيداع المنشور الآن (`scripts/sign-approval.sh deploy <sha-المنشور>`): يُقبل، و«لا جديد»
     (هذا نشرٌ كامل للكود نفسه — بموافقة المالك).
6. **التحويل (PR-B، بقرارٍ صريحٍ منفصل):**
   - سرٌّ جديد `DEPLOY_GATE_SSH_KEY` = المفتاحُ الخاصّ لـ`gate-ci` (لا يُمسّ `DEPLOY_SSH_KEY`).
   - `deploy/approvers` على main بالمفاتيح العامّة المعتمَدة — يقرؤه «Tag Release»؛ غيابُه = لا وسم.
   - دمجُ PR-B: «Deploy Main» يدويٌّ بالتوقيع، و«Tag Release» يدويٌّ بتوقيعٍ `action=tag` يُكتب رقمُه
     (`approval-nonce=…`) في رسالة الوسم فلا يُعاد، وصلاحيتُه ساعةٌ على الأكثر، والإيداعُ على main.
   - أوّلُ نشرٍ موقَّع عبر «Deploy Main» يُقرأ نجاحُه، ثمّ — بموافقةٍ منفصلة (الخطوة D) — يُحذف السطرُ القديم:
     ```bash
     sudo bash /root/abaad-gate-src/deploy/install-gate.sh --owner-approved --remove-old-deploy-line
     # الرجوع: … --owner-approved --restore-old-deploy-line   (من النسخة في /root/abaad-gate-backup-<وقت>/)
     ```
     يرفض إن لم يجد سطرَ البوّابة، أو وجد سطرًا لا يعرفه (لا يحذف ما لا يُعرف)، ولا يمسّ `~/.ssh` في بيت
     حساب النشر (طريقُ `--restore-pre-gate`). ثمّ يُحذف السرّ `DEPLOY_SSH_KEY`.

## الوصولُ الطارئ — مجرَّبٌ في بيئةٍ معزولة (results-v2)

### أ) مفتاحُ التوقيع مفقود
- **الاحتياطيُّ المسجَّل يوقّع** بلا أيّ تغييرٍ على الخادم:
  `ABAAD_APPROVAL_KEY=<المفتاح الاحتياطيّ> scripts/sign-approval.sh deploy <sha>`.
- **سحبُ المفقود** (root):
  ```bash
  sudo cp -a /etc/abaad/approvers /root/approvers.before-revoke
  sudo grep -vF '<blob المفتاح المفقود>' /root/approvers.before-revoke | sudo tee /root/approvers.new > /dev/null
  sudo ssh-keygen -lf /root/approvers.new        # ما بقي يُقرأ، ومفتاحٌ واحدٌ على الأقلّ
  sudo install -m 0644 -o root -g root /root/approvers.new /etc/abaad/approvers
  ```
  وإضافةُ مفتاحٍ بديل: سطرٌ جديد في الملفّ نفسه بالخطوات نفسها. توقيعُ المفتاح المسحوب يُرفض بعدها (77).
- وإن ضاع المفتاحان: root (مفتاحُ المالك على الخادم) يكتب في approvers مفتاحًا جديدًا. root هو مرساةُ الثقة.

### ب) البوّابةُ معطوبة أو محذوفة
- **تفشل مغلقة:** محذوفة = 127، بلا بت التنفيذ = 126، معطوبة = خطأ — لا نشرَ في أيٍّ منها.
- **إعادةُ التركيب من git** (root): الخطوة 1 أعلاه (نسخةٌ نظيفة مطابَقة مع GitHub)، ثمّ
  ```bash
  sudo bash /root/abaad-gate-src/deploy/install-gate.sh --owner-approved --gate-only   # 0755 root:root
  bash /root/abaad-gate-src/deploy/install-gate.sh --render-gate | sha256sum
  sha256sum /usr/local/sbin/abaad-deploy-gate                                          # متطابقان
  ```
- **نشرٌ يدويٌّ والبوّابةُ معطّلة** (root؛ `deploy.sh` يرفض root فيجري بحساب النشر، و`env` لأنّ sudo يُسقط البيئة):
  ```bash
  sudo -H -u abaad-deploy env DEPLOY_SHA=<sha40> bash /usr/local/lib/abaad-gate/deploy.sh   # النسخةُ المثبّتة لا نسخةُ الشجرة
  ```
  ينشر الإيداعَ المذكور بعينه، ويرفض الأقدمَ ممّا على الخادم وما ليس على main.

### ج) رجوعٌ بلا GitHub
- **بالتوقيع:** `scripts/sign-approval.sh rollback <sha>` ثمّ
  `ssh -i gate-ci abaad-deploy@165.227.145.219 "rollback <sha> <MESSAGE_B64> <SIGNATURE_B64>"`.
  البوّابةُ لا تسأل GitHub للرجوع: تتحقّق محلّيًّا أنّ الإيداع سلفٌ لـ`origin/main` ولما على الخادم الآن،
  ثمّ `rollback-code.sh` (يرفض وحده إن عبر هجرةً أو حمايةً في `rollback-barriers.txt`).
- **بحساب root بلا بوّابة:** `sudo -H -u abaad-deploy bash /usr/local/lib/abaad-gate/rollback-code.sh <sha>`
  (الإيداعُ في `/var/log/abaad-deploy/ROLLBACK.txt`).

### د) العودةُ إلى ما قبل البوّابة (سطرُ authorized_keys القديم)
التركيبُ **لا يمسّ** `/home/abaad-deploy/.ssh/authorized_keys` — فيه السطرُ القديم كما كان. والعودة:
```bash
sudo bash /root/abaad-gate-src/deploy/install-gate.sh --owner-approved --restore-pre-gate
sudo sshd -t && sudo systemctl reload ssh
```
يُزال ملفُّ sshd (ونسختُه في `/root/abaad-gate-backup-<وقت>/`)، وتعود الصدفةُ كما كانت، فيقرأ sshd
`~/.ssh/authorized_keys` من جديد. وبلا السكربت: `sudo mv /etc/ssh/sshd_config.d/50-abaad-deploy-gate.conf /root/`
ثمّ الأمران نفسهما. **تنبيه:** بعدها يعود حسابُ النشر يملك مفاتيحَه (B10 مفتوح). وإن كان PR-B قد دُمج فالعودةُ
تحتاج **معها** Revert لـPR-B — وحدَها لا تُعيد النشرَ التلقائيّ (السطرُ القديم ينشر رأسَ main بلا توقيع).

## الرجوعُ عن هذا الطلب
Revert عاديّ. لا شيءَ منه يعمل على الخادم قبل التركيب، و`deploy.sh` بلا `DEPLOY_SHA` كما كان.
وRevert لـPR-B وحده يُعيد `workflow_run` والمفتاحَ القديم — ولا يعمل إلّا ما دام سطرُه القديم في ملفّ المفاتيح.
