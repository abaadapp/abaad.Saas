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
تُنقل باسم `/root/abaad-node-new.tgz` (أو `.tar` إن فكّها Safari: `adb24a34742f67e913e9272c2157bd5e7a842bf4b6ec0e8f8d4cadd69cddcf62`). ومجلّدُ القديمة ووحدتُها يبقيان كما هما، بإعدادها. جُرّبت الأوامرُ الثلاثة (الفكّ والتبديل والرجوع) معزولةً على الحزمتين نفسيهما، و`systemctl` مقلَّد.
```bash
[ ! -e /opt/new ] && mkdir /opt/new && nice -n 19 ionice -c3 tar xf /root/abaad-node-new.t* -C /opt/new && cd /opt/new/abaad-node && nice -n 19 sha256sum -c --quiet SHA256SUMS && cat SOURCE_COMMIT && echo FILES-OK || echo STOP
```
```bash
[ -d /opt/new/abaad-node ] && [ ! -e /opt/abaad-node.old ] && cp -p /etc/systemd/system/abaad-node.service /root/abaad-node.service.old && systemctl stop abaad-node && mv /opt/abaad-node /opt/abaad-node.old && mv /opt/new/abaad-node /opt/abaad-node && bash /opt/abaad-node/install.sh install && systemctl start abaad-node && sleep 10 && curl -s -o /dev/null -w 'node %{http_code}\n' http://127.0.0.1:3333/login && cat /opt/abaad-node/SOURCE_COMMIT && echo INSTALLED-OK || echo STOP
```
الحزمة: من `e4ad47e04` (28 ديسمبر، و`main` عند `5ed8820d6` ‏v6.785)، sha256 `d28f98c543ded248cbfb1b10209fec1c9d365b6c2fd02ec8ecdfec36062e46d5`. وتبطل بها حزمةُ `0d4f0cf0b`: فيها خطأ 500 نادرٌ في الظلّ. جُرّبت معزولةً من الملفّ نفسه: 16 جولةً من 26 شاشة بالمدير والكاشير بالتناوب بلا فرق، و12 قتلًا أثناء البيع بلا مفقودٍ ولا مكرّر.

**والرجوعُ بكود Laravel إلى ما قبل v6.784** يعيد أبوابَ كلمة المرور القديمة، و`scripts/rollback-code.sh` لا يعبر هجرةً إلّا بتسميتها. والرجوعُ من Node إلى Laravel لا يمسّ ذلك.

ثمّ المقارنة، بمدير التجريبيّ ثمّ الكاشير ثمّ متجر سعود. المطلوبُ 0 فرق في كلٍّ. **وللكاشير بلا `--pdf`**: لا يملك تلك التقارير، فيردّها النظامان بالردّ نفسه وتعدّها الأداةُ فرقًا:
```bash
cd /opt/abaad-node && runtime/node tools/shadow.mjs --laravel https://app.abaadapp.om --node http://127.0.0.1:3333 --readonly --pdf
```
**الرجوع:** `systemctl stop abaad-node; mv /opt/abaad-node /opt/abaad-node.new && mv /opt/abaad-node.old /opt/abaad-node && cp -p /root/abaad-node.service.old /etc/systemd/system/abaad-node.service && systemctl daemon-reload && systemctl start abaad-node`

## ب. متصفّحُ المالك وحده
```bash
bash /opt/abaad-node/phase.sh serve && bash /opt/abaad-node/nginx/switch.sh prepare && bash /opt/abaad-node/nginx/switch.sh try; free -m
```
يُطبع رابطٌ سرّيٌّ يُفتح مرّةً في متصفّح المالك **ولا يُرسل في محادثة**. ثمّ قائمةُ §4ب في الخطّة، ومنها ما لم يُجرَّب قطّ على Node: **الطباعة، وPaymob بوضع التجربة، وواتساب**. ثمّ المطابقة:
```bash
sudo -u postgres psql -d abaad -v days=1 -f /opt/abaad-node/tools/reconcile.sql
```
**الرجوع:** `bash /opt/abaad-node/nginx/switch.sh laravel && bash /opt/abaad-node/phase.sh shadow`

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
