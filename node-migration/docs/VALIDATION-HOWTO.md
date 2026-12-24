# التحقّق من المدخلات في Node كما في Laravel (C1)

محرّك `Illuminate\Validation` (‏Laravel 13.20) في `server/app/core/validation/`. القواعد تُنسخ من المتحكّم كما هي؛ والأخطاء وترتيبها ونصوصها باللغتين والبيانات المصادَق عليها هي نفسها.

## في المتحكّم

```ts
import { handle, Rule, trans } from '../core/validation/index.js'

async store(ctx: HttpContext) {
  // بعد الحارس: user, session, sid, locale
  return handle(ctx, { locale, db, base: laravelBase, session: { sid, data: session } }, async (request) => {
    const data = await request.validate({
      name: ['required', 'string', 'max:120', Rule.unique('job_titles', 'name').where((q) => q.where('business_id', bid)).ignore(id)],
      branch_id: ['nullable', 'integer', Rule.exists('branches', 'id').where('business_id', bid).whereNull('deleted_at')],
      'items.*.quantity': 'required|numeric|gt:0',
    }, { 'name.required': trans(locale, 'اكتب الاسم.') }, { name: trans(locale, 'الاسم') })
    // data: المفاتيح التي لها قواعد وحدها، كائنًا عاديًّا
    return ctx.response.redirect()…
  })
}
```

- **الفشل يُردّ وحده:** ‏422 ‎`{message, errors}`‎ لعميل JSON؛ وإلّا تحويلٌ إلى الصفحة السابقة (302، و303 لـInertia مع PUT/PATCH/DELETE)، وفي صفّ الجلسة `errors` و`_old_input` (بلا كلمات السرّ والملفّات).
- **رفضٌ من منطق المتحكّم** (`ValidationException::withMessages`): ‏`throw ValidationException.withMessages({ amount: '…' }, locale)` داخل `handle`.
- **المدخل** `request.all` / `input(key)` / `filled` / `boolean` / `file(key)` هو ما بعد وسائط Laravel كلّها: أقواس PHP، TrimStrings، الفارغ ⇒ null، الأرقام العربيّة وفواصل الآلاف. لا تقرأ `ctx.request.all()` معه.
- **مكتبةٌ لا طلب:** ‏`new Validator(data, rules, messages, attributes, { locale, db }).validate()` (نظير `Validator::make`)؛ ومعه `.after((v) => v.addFailure(…))` و`v.messages.add(key, msg)`.
- **الملفّات:** أضف نمط المسار إلى `multipart.processManually` في `config/bodyparser.ts` (الجسم يقرؤه المحرّك ليفسّر الأقواس وأخطاء الرفع كما في PHP). الحدّ من `T5_PHP_UPLOAD_MAX_FILESIZE`. `UploadedFile`: ‏`bytes()`، `name`، `size()`، `mimeType()`.
- **`Rule`:** ‏`exists unique in notIn when requiredIf`. **`Password.min(8).letters().numbers()`**. أصناف أبعاد: `SafeLink` `PrinterAddress` `PlatformEmailDomain` `RealAttachment` (المرفقُ من محتواه لا من اسمه؛ والإعلاناتُ المولَّدة السبعة تحمله فلا يُزاد عليها، و`detect()` لنوع الملفّ عند التقديم)، والإغلاقات المشتركة `customerPhone(bid, id)` `refuseNewLink(bid, kept)` `archivedBoutique(bid, keep)`.
- **إغلاقٌ خاصّ:** ‏`(attribute, value, fail, validator) => { if (…) fail(trans(validator.locale, '…')) }` — يجوز أن يكون async و`validator.opt.db` اتّصاله.
- `trans(locale, 'النصّ', { name })` هي ‎`__()`‎.
- `current_password`: مرّر `currentPassword: (plain) => …` في الخيارات.

## أسرع: إعلانٌ مولَّد لكلّ موضع

`generated/<متحكّم>.ts` فيه دالّةٌ لكلّ موضع تحقّقٍ من الـ384 برسائله باللغتين:

```ts
import { store } from '../core/validation/generated/admin_customer_controller.js'
const data = await request.validateSet(store({ bid: user.business_id }))
```

المعاملات: `bid` المتجر، `id` الصفّ المعدَّل، `userId`، `today` ‏(Y-m-d بتوقيت مسقط)، و`context` حيث تتبدّل القواعد بالمدخل أو الإعداد؛ وما يأتي من جدولٍ أو صفٍّ أو إعدادٍ معاملٌ باسمه (`customOccasions`، `expenseTypes`، `currentBoutiqueId`، `maxKb`…). معنى كلّ معاملٍ وسياقٍ ومصدرُه في `c1/contexts.php` و`c1/reads.php`، والمعاملُ الذي لا يخصّ السياق المختار لا يُقرأ.
التوليد يفشل إن بقي في قاعدةٍ معرّفٌ من بيانات الاختبار، أو قرأت القواعد جدولًا أو مدخلًا أو حقلَ مستخدمٍ أو إعدادًا لم يُراجَع. ما لا يراه: ثوابتُ PHP نفسها (`ini_get`) وما يُضاف إلى القواعد بعد `validate()` — اقرأ سطر «في المصدر» فوق الدالّة قبل استعمالها.
قواعد طلب المتجر الإلكترونيّ (`WebCheckout`) أكثرُها إعدادات، فهي دالّةٌ مكتوبة يدًا: `core/validation/checkout_rules.ts`.
إعادة التوليد بعد مزامنة Laravel: `bash node-migration/c1/run.sh --regen`.

## الإثبات

`bash node-migration/c1/run.sh` ‏(≈ 3 دقائق): الأوّليّات، ‏multipart أمام محلّل PHP، المواضع كلّها، المجموعات المكتوبة، الإعلانات المولَّدة، أنواع الملفّات، وطبقة HTTP أمام Laravel حيّ. و`node c1/mutate.mjs` للطفرات.
قاعدةٌ جديدة: أضفها في `RULES` (وبديل رسالتها في `REPLACERS`) في `validator.ts`، ومعاملاتها في `c1/lib/sets.mjs`، ثمّ شغّل `c1/run.sh`.
