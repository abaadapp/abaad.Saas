# حزمةُ الإنتاج

**لا تُركَّب ولا تُشغَّل إلّا بإذنٍ مكتوبٍ من المالك لكلّ مرحلة.** خطّتُها: `docs/CUTOVER-AND-RETURN-PLAN.md`.

| الأمر | |
|---|---|
| `sha256sum -c --quiet SHA256SUMS` | الحزمةُ كما خرجت |
| `bash install.sh check` | يقرأ ويقول «READY» أو ما ينقص. لا يكتب |
| `bash install.sh install` | يجهّز الخدمةَ متوقّفة |
| `systemctl start abaad-node` / `stop` | الظلّ، ورجوعُه |
| `runtime/node tools/shadow.mjs --laravel https://app.abaadapp.om --node http://127.0.0.1:3333` | الشاشاتُ جنبًا إلى جنب؛ لا يطبع قيمة |
| `bash nginx/switch.sh prepare` ثمّ `try` ثمّ `node`، و`laravel` للرجوع | المرحلتان 2 و3 |
| `bash install.sh remove` | يزيل ما ركّبه وحده |

**أقفالٌ باقية:** العاملُ والمجدولُ لا يعملان من هذه الحزمة بلا `ABAAD_NODE_PRODUCTION` وقرارِ المرحلة 4. وفي الظلّ تمنع الخدمةُ نفسُها كلَّ اتّصالٍ بالخارج والكتابةَ في ملفّات المتاجر؛ ويُفتح ذلك في المرحلة 2 بملفّ `abaad-node.service.d/phase2.conf`.
