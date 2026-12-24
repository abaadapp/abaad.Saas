# نسخةُ Node.js لخادم اختبارٍ مستقلّ

نسخةٌ تعمل وحدها: **بلا PHP وبلا Laravel**. بياناتُها اصطناعيّةٌ كلُّها (5 متاجر و19 مستخدمًا على نطاق `poc.test`). **للاختبار، لا للإنتاج:** الجولةُ 9 من المقارنة الشاملة لم تكتمل. البصمةُ في `SOURCE_COMMIT`.

## ما يلزم على الخادم

| | |
|---|---|
| النظام | Linux x86-64، ‏glibc ‏2.31 فما فوق (Ubuntu 22.04 أو 24.04) |
| الذاكرة | 2GB فما فوق (الخادمُ ≈ 220MB، ويزيد Chromium عند رسم PDF) |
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
sudo cp abaad-node-test.service /etc/systemd/system/ && sudo systemctl enable --now abaad-node-test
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
| المهامُّ المجدولة والطابور | لا مُدخلَ لهما في Node، والمجدولُ متوقّفٌ بقرار المالك. ما يُدرَج في `jobs` يبقى فيه |
| أربعُ رسائل واتساب (ردُّ المبيعات والدعم، عرضُ التسجيل، فاتورةُ المنصّة) | لم تُنقل: 501 |
| الأرشيفُ وبعضُ مستندات المنصّة خارج الطلب | ما زالت تُرسم بـPHP |
| «تذكّرني» في الصندوق `/pos` بعد انتهاء الجلسة | يُحال إلى Laravel؛ ادخل من جديد |

## الإيقافُ والإزالة

```bash
sudo systemctl disable --now abaad-node-test
```

الإزالةُ: حذفُ القاعدة والدور `abaad_node_test`، ثمّ `/opt/abaad-node-test`.

## بناءُ الحزمة (للمطوّر)

`bash build.sh <شجرةُ node-migration بعد setup.sh> <مجلّدُ الثوابت والبذرة> <الخرج>` — بـNode ‏24. المجلّدُ الثاني من الشجرة نفسها: `t*/data/constants.json` و`t4/data/ziggy.json` تحت `data/`، و`pg_dump --no-owner --no-privileges` لقاعدةٍ جديدة في `seed.sql`، و`robots.txt`. ويسقط البناءُ إن نقص اسمُ مسارٍ من `ziggy.json`.
