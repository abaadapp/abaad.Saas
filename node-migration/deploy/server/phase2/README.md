# المرحلتان 2 و3 على الخادم: ما يُشغَّل، ومتى، وكيف يُرجع عنه

**لا سطرَ هنا يُشغَّل بلا موافقة المالك على جزئه.** الشروطُ في `docs/CUTOVER-AND-RETURN-PLAN.md` ولا يُخفَّف منها شيء. كلُّ أمرٍ في نافذة DigitalOcean إلّا النقلَ فمن الماك.

| الجزء | ما يفعل | من يراه | الرجوع |
|---|---|---|---|
| أ | الحزمةُ الجديدة مكان القديمة، في الظلّ، والمقارنة | لا أحد | `mv` إلى القديمة |
| ب | Node يكتب، ومتصفّحُ المالك وحده يصله | المالك | `switch.sh laravel` ثمّ `phase.sh shadow` |
| ج | الجميعُ على Node | الجميع | `switch.sh laravel`: ثوانٍ |

## قبل أ
كلُّ الطلبات في `main` ومنشورة، والحزمةُ من ذلك الكود بعينه (`SOURCE_COMMIT`)، والتشغيلُ الشامل ناجح. ومن أوّل ب: **لا دمجَ في `main`** إلّا إصلاحًا عاجلًا يُنقل إلى النظامين.

## أ. الحزمةُ الجديدة في الظلّ
**على الخادم الآن (28 ديسمبر، 17:32 UTC):** المصحّحةُ `8590d2d4e`، ظلًّا يقرأ فقط (`progress/PHASE1-RESULTS.md` §12). وقبلها `e4ad47e04` محفوظةً في `/opt/abaad-node.e4ad`، وفيها خطأٌ واحدٌ معروف: رابطُ الشعار في `/admin/website` (`progress/PHASE1-RESULTS.md` §11).

**المصحّحةُ وأوامرُ تركيبها:** من `8590d2d4e`. sha256 للـ`.tgz` ‏`c2cdcd06a893640e9510f6a7206124a8fac0d6c7bc8d0b25ed3f70b0e420dbfd`، وللـ`.tar` إن فكّها Safari ‏`5ca77655a0f67a6acf6702b4ea97f49febc2d4c1d1efc862089c26009b4c051f`. تُنقل إلى `/root/abaad-node-8590.tgz` (أو `.tar`). الأسماءُ جديدةٌ لأنّ `/opt/abaad-node.old` (حزمةُ المرحلة 1) و`/opt/new` موجودان.
```bash
cd /root && sha256sum abaad-node-8590.t* | grep -E '^(c2cdcd06a893640e9510f6a7206124a8fac0d6c7bc8d0b25ed3f70b0e420dbfd|5ca77655a0f67a6acf6702b4ea97f49febc2d4c1d1efc862089c26009b4c051f) ' && echo SHA-OK && [ ! -e /opt/new8590 ] && mkdir /opt/new8590 && nice -n 19 ionice -c3 tar xf /root/abaad-node-8590.t* -C /opt/new8590 && cd /opt/new8590/abaad-node && nice -n 19 sha256sum -c --quiet SHA256SUMS && cat SOURCE_COMMIT && echo FILES-OK || echo STOP; free -m; df -h / | tail -1
```
```bash
cd /root && [ -d /opt/new8590/abaad-node ] && [ ! -e /opt/abaad-node.e4ad ] && cp -p /etc/systemd/system/abaad-node.service /root/abaad-node.service.e4ad && systemctl stop abaad-node && sleep 3 && { [ "$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)" -ge 350 ] || { echo "LOW MEMORY: nothing moved, the old one started again"; systemctl start abaad-node; false; }; } && mv /opt/abaad-node /opt/abaad-node.e4ad && mv /opt/new8590/abaad-node /opt/abaad-node && bash /opt/abaad-node/install.sh install && systemctl start abaad-node && { for i in $(seq 12); do curl -sf -o /dev/null -m 5 http://127.0.0.1:3333/login && break; sleep 5; done; } && curl -s -o /dev/null -w 'node %{http_code}\n' http://127.0.0.1:3333/login && cat /opt/abaad-node/SOURCE_COMMIT && echo INSTALLED-OK || echo STOP; systemctl is-active abaad-node; free -m
```
جُرّبت معزولةً من الملفّ نفسه، ولكلّ متجرٍ شعارٌ مرفوع: 16 جولةً × 26 شاشة بلا فرق، و12 قتلًا أثناء البيع (933 بيعة، 600 رسالة) بلا مفقودٍ ولا مكرّر. وأمرا التبديل والرجوع جُرّبا بالملفّين على مجلّداتٍ معزولة؛ systemd فيهما مقلَّد.

ثمّ المقارنة، بمدير التجريبيّ ثمّ الكاشير ثمّ متجر سعود. المطلوبُ 0 فرق في كلٍّ. **وللكاشير بلا `--pdf`**: لا يملك تلك التقارير، فيردّها النظامان بالردّ نفسه وتعدّها الأداةُ فرقًا:
```bash
cd /opt/abaad-node && runtime/node tools/shadow.mjs --laravel https://app.abaadapp.om --node http://127.0.0.1:3333 --readonly --pdf
```
**الرجوع إلى `e4ad47e04`:**
```bash
[ -d /opt/abaad-node.e4ad ] && systemctl stop abaad-node && mv /opt/abaad-node /opt/abaad-node.bad && mv /opt/abaad-node.e4ad /opt/abaad-node && cp -p /root/abaad-node.service.e4ad /etc/systemd/system/abaad-node.service && systemctl daemon-reload && systemctl start abaad-node && { for i in $(seq 12); do curl -sf -o /dev/null -m 5 http://127.0.0.1:3333/login && break; sleep 5; done; } && curl -s -o /dev/null -w 'node %{http_code}\n' http://127.0.0.1:3333/login || echo STOP
```

## ب. متصفّحُ المالك وحده، والكتابةُ لمتجرٍ تجريبيٍّ واحد
**وافق المالك («أوافق على بدء المرحلة الثانية الآن»، 28 ديسمبر) بشرط أن يحصر الخادمُ الكتابةَ في متجر العرض ويكون متجرُ سعود للمشاهدة.** الحزمةُ `8590d2d4e` لا تحصر، فلا تُفتح بها هذه المرحلة. `update.sh` (في `abaad-phase2.txz`) ينقلها إلى `238d8f985`: 13 ملفًّا، والباقي كما هو، والظلُّ يبقى ظلًّا.

ما يفرضه الخادم (`server/app/t4/one_shop.ts`): PostgreSQL ترفض كلَّ كتابةٍ افتراضًا؛ وتُفتح لطلبِ مستخدم المتجر المسموح وحده؛ وقبل كلّ commit يُسأل عن كلّ صفٍّ كُتب لمن هو، فصفٌّ لغيره يردّ المعاملة؛ ومن عداه يرى ولا يكتب ولا يتّصل بخارج. و`switch.sh node` مرفوضٌ ما دام الحصرُ قائمًا، و`try` مرفوضٌ بلا حصر. **ودخولُ غيره من صفحة Node يُردّ:** يدخل من Laravel (`/try-off`) ثمّ يفتح الرابط. **وما لا يراه الفحصُ الأخير:** صفٌّ مُحي؛ تحكمه حدودُ المتجر المجرَّبة.

```bash
bash /opt/abaad-node/phase.sh serve 11 && bash /opt/abaad-node/nginx/switch.sh prepare && bash /opt/abaad-node/nginx/switch.sh try; bash /opt/abaad-node/phase.sh show; free -m
```
يُطبع رابطٌ سرّيٌّ يُفتح مرّةً في متصفّح المالك **ولا يُرسل في محادثة**. ثمّ قائمةُ §4ب في الخطّة. ثمّ المطابقة:
```bash
sudo -u postgres psql -d abaad -v days=1 -f /opt/abaad-node/tools/reconcile.sql
```
**الرجوع:** `bash /opt/abaad-node/nginx/switch.sh laravel && bash /opt/abaad-node/phase.sh shadow`

**المرحلةُ 3 بعدها:** `phase.sh shadow` ثمّ `phase.sh serve all`، بموافقةٍ أخرى.

## ج. الجميع
بين 7:30 و9:30 صباحًا، وبعد نسخة 3:00 ناجحة، وفي يومٍ بعد يوم ب. العاملُ والمجدولُ يبقيان عند Laravel.
```bash
cat /var/log/abaad-backup.status; free -m; bash /opt/abaad-node/phase.sh show
```
```bash
bash /opt/abaad-node/nginx/switch.sh node; bash /opt/abaad-node/nginx/switch.sh show
```
ثمّ فحصُ الدقائق العشر (الخطّة §4). **الرجوعُ في أيّ لحظة:**
```bash
bash /opt/abaad-node/nginx/switch.sh laravel
```

## الرجوعُ بلا يد
إن توقّف Node وهو يخدم الجميع، بسقوطٍ أو بالحارس (المتاحُ دون 60MB قراءتين)، أعاد systemd الجميعَ إلى Laravel (`nginx/return.sh`)، ولا يعودون إلى Node إلّا بيد المالك. وكذلك `systemctl restart abaad-node`.

جُرّب معزولًا على الحزمة نفسِها (28 ديسمبر): قُتل Node بـ`-9` تحت الطلبات فسقط 10 من 389 في 0.18 ثانية ثمّ خدم Laravel؛ وبقراءةِ ذاكرةٍ كاذبةٍ 50MB سقط 8 من 680 في 0.11 ثانية. **والبيعُ والرسائل** (`deploy/drill/killed.mjs`): قُتل Node 12 مرّةً والنظامُ يعمل؛ 870 بيعةً = 870 طلبًا ورقمًا وقطعةً من المخزون، بلا بيعةٍ بلا قيدٍ ولا قيدٍ مرّتين، و539 رسالةً وصلت = 539 محفوظة؛ والعودةُ في 0.12 إلى 0.22 ثانية. ودفعةُ Paymob وسطَ القتل: `c6/paymob_twice.mjs`. **ويبقى كما في Laravel:** رسالةٌ خرجت إلى Meta وقُتلت العمليّةُ قبل أن يُكتب جوابُها.

**وحدةُ systemd نفسُها قُلّدت ولم تُجرَّب:** أوّلُ مرّةٍ تعمل فيها على الخادم هي ب، ويُتحقَّق منها بـ`systemctl cat abaad-node | grep ExecStopPost`.

## ما يُرصد بعد ج
`journalctl -u abaad-node --since today | grep -E 'GUARD|RETURN'`، و`free -m` كلَّ ساعةٍ في أوّل يوم، والمطابقةُ مساءً. وعلاماتُ الرجوع في الخطّة §5.
