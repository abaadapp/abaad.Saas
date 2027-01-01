import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * ما يخدمه Node — يقرؤه الحارسُ نصًّا بدل قالب Blade أو صنف PHP.
 *
 * قوالبُ الموقع تُولَّد إلى `generated/views/*.ts`: النصُّ الثابتُ داخل
 * `env.w("…")` والتوجيهاتُ (`@if` و`{{ }}`) شيفرة.
 */
const SERVER = resolve(__dirname, '../../node-migration/server');

export const served = (path: string) => readFileSync(resolve(SERVER, path), 'utf8');

/** قالبٌ من قوالب الموقع المولَّدة كما هو على القرص */
export const view = (name: string) => served(`app/website/front/generated/views/${name}.ts`);

/**
 * يفكّ هروبَ كلّ `env.w("…")` إلى نصّه، وتبقى أسطرُ الشيفرة كما هي.
 *
 * وبلا الفكّ يكون `type="file"` مكتوبًا `type=\"file\"` — فيمرّ كلُّ
 * `not.toContain` فارغًا إلى الأبد.
 */
export const decoded = (source: string) => source.replace(/env\.w\(("(?:[^"\\\n]|\\.)*")\);/g, (_, literal: string) => JSON.parse(literal) as string);

/** قالبٌ مولَّد بنصوصه مفكوكةً */
export const markup = (name: string) => decoded(view(name));

/**
 * فرعٌ من قالبٍ مولَّد: من سطر شرطه إلى أوّل `} else {` في أوّل السطر.
 *
 * يُقصّ من الشيفرة قبل الفكّ: في JavaScript الصفحة `else` من عندها، وبعد الفكّ
 * لا تتميّز عن تفرّع القالب.
 */
export const branch = (source: string, opening: string) => {
    const start = source.indexOf(opening);
    const end = source.indexOf('\n} else {', start);

    if (start < 0 || end < 0) {
        throw new Error(`لا فرعَ يبدأ بـ ${opening}`);
    }

    return decoded(source.slice(start, end));
};

/** سطرُ القالب الذي يُدرج مكتبةً من `resources/js/store` في الصفحة */
export const library = (file: string) => `env.w(R.s(F.file_get_contents(F.resource_path("js/store/${file}"))));`;
