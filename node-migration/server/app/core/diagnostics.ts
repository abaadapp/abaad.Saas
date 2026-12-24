/**
 * C13 — أبوابُ اختبار T4 (ترويسةُ سبب الجلسة، و‎/__t4/*‎ التي تعيد مستخدمي القاعدة وصلاحيّاتهم، والمرورُ من ملفّ): مغلقةٌ ما لم يفتحها الاختبارُ صراحةً.
 * لا تُفتح في الإنتاج أبدًا ولو ضُبط المتغيّر.
 */
export const DIAGNOSTICS = process.env.ABAAD_TEST_DIAGNOSTICS === '1' && process.env.NODE_ENV !== 'production'
