/**
 * قاعدةُ البحث الواحدة في الواجهة — ونظيرتُها في الخادم `App\Support\Search`.
 *
 * لغةُ الواجهة لا شأن لها بالبحث: الصنفُ يُوجَد باسمه العربيّ وباسمه
 * الإنجليزيّ وبرمزه وبباركوده، أيًّا كانت لغةُ الشاشة. وما يُكتب يُحفظ كما
 * كُتب — والتطبيعُ هنا للمطابقة وحدها، لا يُكتب في شيء.
 *
 * ═══ التطبيع (`fold`) ═══
 *
 * - الأحرفُ الإنجليزيّة بلا حالة: «ROSE» = «rose».
 * - الأرقامُ العربيّة والفارسيّة إنجليزيّة: «٢» = «2».
 * - التشكيلُ والتطويلُ والألفُ الخنجريّة تسقط: «وَرْدَة» = «وردة»، «ورـــد» = «ورد».
 * - الاختلافاتُ الشائعة واحدة: أ إ آ ٱ ← ا، ى ← ي، ة ← ه، ؤ ← و، ئ ← ي.
 * - والمسافاتُ المتتالية واحدة.
 *
 * والقاعدةُ نفسُها حرفًا بحرف في `Search::fold` بالخادم — ويحرسهما ملفُّ أمثلةٍ
 * واحد يقرؤه اختبارُ PHP واختبارُ vitest (`tests/fixtures/search-fold.json`):
 * إن افترقتا سقط أحدُهما.
 *
 * ═══ المطابقة (`matches`) ═══
 *
 * المكتوبُ كلماتٌ، وكلُّ كلمةٍ يجب أن توجد في أحد الحقول، بأيّ ترتيب:
 * «ورد Large» تجد «باقة ورد Large» و«Large باقة ورد» — ولا تجد «باقة Large»
 * وحدها. وجزءُ الكلمة يكفي: «bou» تجد «Flower Bouquet»، و«بوك» تجد «بوكيه».
 */

const DIGITS: Record<string, string> = {
    '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
    '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
    '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
    '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

const LETTERS: Record<string, string> = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ى': 'ي', 'ة': 'ه', 'ؤ': 'و', 'ئ': 'ي' };

export function fold(text: string | null | undefined): string {
    return (text ?? '')
        .toLowerCase()
        .replace(/[٠-٩۰-۹]/g, (d) => DIGITS[d] ?? d)
        .replace(/[ً-ٰٟـ]/g, '')
        .replace(/[أإآٱىةؤئ]/g, (l) => LETTERS[l] ?? l)
        .replace(/\s+/g, ' ')
        .trim();
}

/** كلماتُ المكتوب بعد التطبيع — فارغةٌ إن لم يُكتب شيء */
export function words(query: string | null | undefined): string[] {
    const folded = fold(query);

    return folded === '' ? [] : folded.split(' ');
}

/**
 * نصُّ البحث لصفٍّ واحد، يُحسب مرّةً ويُعاد استعمالُه مع كلّ حرف.
 *
 * الحقولُ يفصلها سطرٌ جديد لا مسافة: الكلمةُ لا تحوي مسافةً، فلا تقع
 * مطابقةٌ تبدأ في آخر الاسم وتنتهي في أوّل الرمز.
 */
export function haystack(...fields: (string | null | undefined)[]): string {
    return fields.map((f) => fold(f)).join('\n');
}

/** هل في النصّ المحسوب كلُّ الكلمات؟ — بلا كلماتٍ: نعم */
export function hasWords(hay: string, ws: string[]): boolean {
    return ws.every((w) => hay.includes(w));
}

/** هل يطابق الصفُّ ما كُتب؟ — كلُّ كلمةٍ في أحد الحقول */
export function matches(query: string | null | undefined, ...fields: (string | null | undefined)[]): boolean {
    return hasWords(haystack(...fields), words(query));
}

/**
 * درجةُ المطابقة للترتيب — الأصغرُ أوّلًا.
 *
 *   0  الرمزُ أو الباركودُ كما كُتب تمامًا (قارئُ الباركود يكتبه ثمّ Enter)
 *   1  الاسمُ كما كُتب تمامًا
 *   2  الاسمُ يبدأ بالمكتوب
 *   3  ما سوى ذلك ممّا طابق
 *
 * والرمزُ يُقارَن بلا حالةٍ وبأرقامٍ إنجليزيّة — لا يُسقط منه حرفٌ آخر.
 */
export function rank(query: string | null | undefined, codes: (string | null | undefined)[], names: (string | null | undefined)[]): number {
    const q = fold(query);
    if (q === '') return 3;
    if (codes.some((c) => c != null && c !== '' && fold(c) === q)) return 0;
    const folded = names.map((n) => fold(n)).filter((n) => n !== '');
    if (folded.some((n) => n === q)) return 1;
    if (folded.some((n) => n.startsWith(q))) return 2;

    return 3;
}

/**
 * ما طابق، مرتّبًا بدرجته — والترتيبُ الأصليّ يبقى بين المتساويين.
 *
 * @param fields  حقولُ البحث لكلّ صفّ (الاسمان والرمز والباركود …)
 * @param codes   ما يُطابَق تامًّا أوّلًا (الرمز والباركود)
 * @param names   ما يُرتَّب به بعده (الاسمان)
 */
export function search<T>(
    rows: readonly T[],
    query: string | null | undefined,
    fields: (row: T) => (string | null | undefined)[],
    codes: (row: T) => (string | null | undefined)[] = () => [],
    names: (row: T) => (string | null | undefined)[] = () => [],
): T[] {
    const ws = words(query);
    if (ws.length === 0) return [...rows];

    return rows
        .map((row, i) => ({ row, i }))
        .filter(({ row }) => hasWords(haystack(...fields(row)), ws))
        .map(({ row, i }) => ({ row, i, r: rank(query, codes(row), names(row)) }))
        .sort((a, b) => a.r - b.r || a.i - b.i)
        .map(({ row }) => row);
}

/**
 * ما كتبه الباحثُ أرقامًا — أو `null` إن لم يكن رقمَ هاتف.
 *
 * قاعدةُ `Customers::phoneNeedle` في الخادم نفسُها: نصٌّ فيه حرفٌ ليس هاتفًا
 * ليس رقمًا، و«00» تسقط، وأقلُّ من ثلاث خانات لا يُبحث به. وكانت في نافذة
 * الفاتورة وحدها؛ صارت هنا ليقرأها الصندوقُ أيضًا.
 */
export function phoneNeedle(q: string): string | null {
    const western = fold(q);
    if (!/^[\d\s+().\/-]+$/.test(western)) return null;

    let digits = western.replace(/\D+/g, '');
    if (digits.startsWith('00')) digits = digits.slice(2);

    return digits.length >= 3 ? digits : null;
}

/**
 * أرقامُ الهاتف المخزَّن وحدها — كما كُتب: «+968 9123 4567» و«٩١٢٣-٤٥٦٧».
 *
 * فـ«91234567» تجد الأوّل، و«9123» تجد الثاني. ولا يُكتب منه شيء: الهاتفُ
 * يُعرض كما حُفظ.
 */
export function phoneDigits(phone: string | null | undefined): string {
    return fold(phone).replace(/\D+/g, '');
}
