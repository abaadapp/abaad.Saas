# توافق الطابور: إدراج مهمّةٍ من Node يعالجها عامل Laravel

> `server/app/console/laravel_queue.ts` · البراهين: `c3/queue-vectors.mjs` و`c3/scenarios/04-queue.mjs` · التشغيل: `bash c3/run.sh`

عاملُ Laravel (`queue:work`) يبقى المالك طوال التحويل. هذه المكتبة تجعل مسارًا منقولًا إلى Node يُدرج في جدول `jobs` الصفَّ نفسَه الذي كان Laravel سيُدرجه.

## الاستعمال

```ts
import { push, buildBusinessArchive, newOrderMail } from '../console/laravel_queue.js'

await client.query('commit')                                   // أوّلًا: ثبّت معاملةَ الطلب
await push(client, buildBusinessArchive(archiveId))            // يعيد معرّفَ الصفّ، أو null إن كانت مثلُها تنتظر
await push(client, newOrderMail(business.email, orderId, { locale: 'ar' }))
```

`push(q, job, { delay?, uuid? })` يقبل أيَّ اتّصال `pg`. الوقتُ وقتُ الساعة (`clock.ts`).

| المُنشئ | ما يقابله في Laravel | ملاحظات |
|---|---|---|
| `buildBusinessArchive(id, {queue, delay})` | `BuildBusinessArchive::dispatch($id)` | فريدة: قفلٌ في `cache_locks` ‏65 دقيقة · بعد التثبيت |
| `purgeBusiness(id, …)` | `PurgeBusiness::dispatch($id)` | فريدة · بعد التثبيت · لا تُستعمل قبل قرار المالك |
| `newOrderMail(to, orderId, {relations, locale})` | `Mail::to($to)->send(new NewOrderMail($order))` | `relations` = العلاقاتُ المحمَّلة على الطلب ساعةَ الإرسال |
| `websiteLeadMail(to, leadId, inquiry, {locale})` | `Mail::to($to)->queue(new WebsiteLeadMail(…))` | حمولتُها مشفَّرة بـ`APP_KEY` · بعد التثبيت |

مهامّ واتساب وإنستقرام لمسار L-T11. لها أن تبني على `push` بكائن `Job`:

```ts
const job: Job = { name: 'App\\Jobs\\X', tries: 3, backoff: [60, 300], timeout: null, queue: 'whatsapp',
  command: new PhpObject('App\\Jobs\\X', [['messageId', 5], ['queue', 'whatsapp'], ['afterCommit', true]]) }
```

ترتيبُ `command`: خصائصُ الصنف بترتيبها، ثمّ من `Queueable` ما خالف افتراضَه وحدَه بهذا الترتيب: `queue`، `delay`، `afterCommit`. خذ الشكلَ من Laravel (`c3/queue-push.php`) ولا تخمّنه، وأضف حالةً إلى `queue-vectors.mjs`.

## قواعد

1. **بعد `commit` لا قبله.** كلُّ ما هنا `afterCommit` عند Laravel إلّا `NewOrderMail`. صفٌّ يُدرج داخل المعاملة وتسقط المعاملةُ يذهب معها، وصفٌّ يُدرج على اتّصالٍ آخر قبل التثبيت قد يعالجه العاملُ قبل أن يرى ما يصفه.
2. **`null` من `push` ليس خطأ:** المهمّةُ الفريدة تنتظر سلفًا، وLaravel يسكت كذلك.
3. **القيمُ العشريّة** في الحمولة: `new PhpFloat(5)` إن كانت PHP تحملها `5.0`.
4. عند مزامنة Laravel من `main` أعد `c3/queue-vectors.mjs`: خاصّيّةٌ تُضاف إلى صنف مهمّةٍ تغيّر الحمولة، ويكشفها.

## ما ثبت

- **الحمولةُ بايتًا ببايت** (بالـ`uuid` نفسه) مع ما يُدرجه Laravel للإرسال نفسه، ومعها `queue` و`available_at` و`created_at` و`attempts` والقفلُ الفريد ومدّتُه. الحمولةُ المشفَّرة تُقارَن بعد الفكّ (متّجهُ التهيئة عشوائيّ)، وLaravel يفكّ ما شفّره Node.
- **عاملُ Laravel المرجعيّ** يعالج صفَّ Node إلى حال القاعدة نفسه الذي يصل إليه بصفّ Laravel: نجاح، ونموذجٌ حُذف، وإرجاعٌ بتراجع 60 ث، وبناءُ أرشيفٍ كامل.
- **Node يقرأ صفَّ Laravel** (`parsePayload`) ويعيد كتابته كما هو. و`serialize`/`unserialize` طوبقتا مع PHP على 4000 قيمةٍ متداخلة، والمشوَّهُ يُرفض.

## العامل (معرَّفٌ لا يعمل)

`queue_worker.ts` يحمل دلالاتِ `queue:work --once`: الأخذُ بـ`FOR UPDATE SKIP LOCKED`، واستردادُ المأخوذ بعد `retry_after`، والتراجعُ المحسوب، و`failed_jobs`، وتحريرُ القفل. لا يأخذ إلّا مهمّةً لها معالجٌ في `job_handlers.ts`، ولا يناديه شيء. والمعالجاتُ غيرُ مكتملة: بناءُ الأرشيف ومحوُ الشركة لم يُنقلا (انظر `job_handlers.ts`).
