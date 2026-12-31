import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { served } from './served-by-node';

/**
 * سكربتاتُ المتجر التي يخدمها Node هي المكتوبةُ في `resources/js/store` بالحرف.
 *
 * اختباراتُ السلوك تشغّل الأصل، وNode يخدم نسخةً مضمَّنةً منه في `resources.ts`.
 * فلو عُدِّل الأصلُ ولم تُولَّد النسخةُ لنجحت الاختباراتُ وبقي الزبونُ على القديم.
 */
const EMBEDDED = [...served('app/website/front/generated/resources.ts').matchAll(/^\s*"(js\/store\/[^"]+)": ("(?:[^"\\]|\\.)*")/gm)];

describe('ما يخدمه Node من سكربتات المتجر', () => {
    it('كلُّها مضمَّنة', () => {
        expect(EMBEDDED.length).toBeGreaterThanOrEqual(12);
    });

    it.each(EMBEDDED.map((m) => [m[1], m[2]]))('%s كما هو في الأصل', (path, text) => {
        expect(JSON.parse(text)).toBe(readFileSync(resolve(process.cwd(), 'resources', path), 'utf8'));
    });
});
