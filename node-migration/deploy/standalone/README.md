# نسخةُ Node.js لخادم اختبارٍ مستقلّ

نسخةٌ تعمل وحدها: **بلا PHP وبلا Laravel**. بياناتُها اصطناعيّةٌ كلُّها (5 متاجر و19 مستخدمًا على نطاق `poc.test`). **للاختبار، لا للإنتاج:** ما ثبت من التطابق وما بقي في `progress/READINESS-REPORT.md` (الجولة 13). البصمةُ في `SOURCE_COMMIT`.

## ما يلزم على الخادم

| | |
|---|---|
| النظام | Linux x86-64، ‏glibc ‏2.31 فما فوق (Ubuntu 22.04 أو 24.04) |
| الذاكرة | تعمل كاملةً مع PostgreSQL في 751MB ومعالجٍ واحد (`docs/PRODUCTION-FIT.md`): ‏332MB ساكنة، ونحو 580 إلى 656MB وتقاريرُ PDF تتوالى، ولم يُقتل شيء. ورقةٌ واحدةٌ في المرّة (`ABAAD_PDF_PARALLEL=1`، ودفعةٌ من 200 صفّ) |
| القرص | 3GB |
| PostgreSQL | 16، على الجهاز نفسه |
| Chromium | لملفّات PDF: `chromium` أو `google-chrome` |
| Node | داخل الحزمة (24)، لا يُثبَّت |

## التشغيل

```bash
sudo useradd --system --create-home abaadtest
sudo tar xzf abaad-node-test.tgz -C /opt
sudo chown -R abaadtest: /opt/abaad-node-test
```

```bash
cd /opt/abaad-node-test && sudo PSQL_ADMIN="sudo -u postgres psql" bash setup.sh https://node-test.example.com && sudo chown -R abaadtest: .
```

ينشئ `setup.sh` قاعدةً ودورًا جديدين باسم `abaad_node_test`، ويولّد المفاتيحَ وكلمةَ المرور على الخادم. يرفض أن يكتب فوق قاعدةٍ موجودة، ويرفض قاعدةً فيها بريدٌ حقيقيّ.

```bash
sudo cp abaad-node-test*.service /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable --now abaad-node-test
```

المجدولُ وعاملُ الطابور وحدتان منفصلتان، لا تعملان حتّى تُفعَّلا:

```bash
sudo systemctl enable --now abaad-node-test-background   # عمليّةٌ واحدة؛ أو abaad-node-test-scheduler وabaad-node-test-worker كلٌّ وحده
```

يرفضان البدءَ إن كانت البيئةُ `production`، أو القاعدةُ `abaad`، أو كان البريدُ أو Meta يصلان إلى خارج الجهاز. وما يفعلانه في `journalctl -u abaad-node-test-scheduler -u abaad-node-test-worker`. وأمرٌ واحد باليد:

```bash
sudo -u abaadtest bash start.sh run payment-links:expire
```

```bash
sudo -u abaadtest bash start.sh check
```

كلمةُ المرور في `config/test-password.txt`، ومنها يدخل `super@poc.test` (المنصّة) و`admin_a@poc.test` (صاحبُ متجر) و`cashier_a@poc.test`. ومثالُ nginx في `nginx.conf`: ضع النطاقَ والشهادةَ وكلمةَ مرور الباب.

## الأمان

- لا يخرج اتّصالٌ من الجهاز: `IPAddressDeny=any` في وحدة systemd. فلا رسائلَ ولا دفعَ ولا بريد. **شغّله بالوحدة لا باليد** إن كان على الشبكة.
- لا مفتاحَ لأيّ تكاملٍ في الإعداد، ولا سرَّ في الحزمة. والسياساتُ المحاسبيّةُ المعطّلة باقيةٌ معطّلة.
- لا تضع فيه نسخةً من بيانات التجّار: كلُّ من يعرف كلمةَ الاختبار يدخل.

## ما لا يعمل فيه

| | السبب |
|---|---|
| `purge:check` ومهمّةُ `PurgeBusiness` (الحذفُ النهائيُّ لمتجر) | مطفأٌ بقرار المالك، ولم يُنقل. المهمّةُ تبقى في الطابور |
| القرصُ البعيد (S3) للأرشيف والنسخ | لا عميلَ له في Node: الأرشيفُ يُقال إنّه فشل، والنسخةُ المحلّيّة تُكتب |
| جردُ الصور ونقلُ مراجعها (`images:optimize` بلا `--apply` أو `--backlog`) | أداةٌ بيدٍ، تبقى في Laravel |
| «تذكّرني» في الصندوق `/pos` بعد انتهاء الجلسة | يُحال إلى Laravel؛ ادخل من جديد |

## الإيقافُ والإزالة

```bash
sudo systemctl disable --now abaad-node-test
```

الإزالةُ: حذفُ القاعدة والدور `abaad_node_test`، ثمّ `/opt/abaad-node-test`.

## بناءُ الحزمة (للمطوّر)

`bash build.sh <شجرةُ node-migration بعد setup.sh> <مجلّدُ الثوابت والبذرة> <الخرج>` — بـNode ‏24. المجلّدُ الثاني من الشجرة نفسها: `t*/data/constants.json` و`t4/data/ziggy.json` تحت `data/`، و`pg_dump --no-owner --no-privileges` لقاعدةٍ جديدة في `seed.sql`، و`robots.txt`. ويسقط البناءُ إن نقص اسمُ مسارٍ من `ziggy.json`.
