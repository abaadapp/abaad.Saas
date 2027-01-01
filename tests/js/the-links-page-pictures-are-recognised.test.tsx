import { describe, expect, it } from 'vitest';
import { apply, arrange } from '@/Pages/Admin/Bio/partials/placing';
import { type Facts, measure, placement, shapeOf, suggest } from '@/Pages/Admin/Bio/partials/pictures';

/** صورةٌ مصنوعةٌ بايتًا بايتًا: `paint` تعطي لونَ كلّ نقطة (RGBA) */
const picture = (w: number, h: number, paint: (x: number, y: number) => number[]): Facts => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(paint(x, y), (y * w + x) * 4);

    return { w, h, ...measure(data, w, h) };
};
const box = (x: number, y: number, x0: number, y0: number, x1: number, y1: number) => x >= x0 && x < x1 && y >= y0 && y < y1;
const transparentLogo = () => picture(40, 40, (x, y) => (box(x, y, 10, 10, 30, 30) ? [122, 90, 46, 255] : [0, 0, 0, 0]));
const whiteLogo = () => picture(40, 40, (x, y) => (box(x, y, 8, 14, 32, 26) ? [20, 40, 120, 255] : [255, 255, 255, 255]));
const banner = () => picture(96, 40, (x, y) => [(x * 3) % 255, (y * 5) % 255, 120, 255]);
const tall = () => picture(40, 90, (x, y) => (box(x, y, 10, 10, 30, 30) ? [(x * 40) % 255, (y * 50) % 255, 30, 255] : [200, 190, 170 + (y % 3), 255]));

describe('ما الصورة', () => {
    it('شعارٌ شفّاف: يُقصّ فراغُه، ويُرى كاملًا، ولونُه يُقرأ', () => {
        const f = transparentLogo();
        expect([f.transparent, f.plain, suggest(f)]).toEqual([true, true, 'logo']);
        expect(f.crop).toEqual({ x: 0.25, y: 0.25, w: 0.5, h: 0.5 });
        expect(f.colour).toBe('#7a5a2e');
        expect(placement(f, 'logo')).toMatchObject({ fit: 'contain', x: 50, y: 50, back: '' });
    });
    it('شعارٌ على أبيض: خلفيّتُه فارغةٌ فيُقصّ ولا تُقطع أطرافُه', () => {
        const f = whiteLogo();
        expect([f.transparent, f.plain, suggest(f), placement(f, 'logo').fit]).toEqual([false, true, 'logo', 'contain']);
        expect(f.crop.w).toBeCloseTo(0.6); expect(f.crop.h).toBeCloseTo(0.3);
    });
    it('لافتةٌ عريضةٌ غلاف، وصورةُ هاتفٍ طويلةٌ تملأ ونقطتُها المهمّةُ في أعلاها', () => {
        expect([shapeOf(96, 40), suggest(banner())]).toEqual(['wide', 'cover']);
        const p = placement(tall(), 'photo');
        expect(p.fit).toBe('cover'); expect(p.y).toBeLessThanOrEqual(45); expect(p.x).toBeGreaterThan(30); expect(p.x).toBeLessThan(70);
    });
    it('شعارٌ أسودُ أو أبيضُ شفّافٌ يأخذ خلفيّةً تُظهره', () => {
        const dark = picture(20, 20, (x, y) => (box(x, y, 5, 5, 15, 15) ? [10, 10, 10, 255] : [0, 0, 0, 0]));
        const light = picture(20, 20, (x, y) => (box(x, y, 5, 5, 15, 15) ? [250, 250, 250, 255] : [0, 0, 0, 0]));
        expect([placement(dark, 'logo').back, placement(light, 'logo').back]).toEqual(['light', 'dark']);
    });
    it('صغيرةٌ جدًّا لا تُسقط القياس', () => {
        const f = picture(1, 1, () => [3, 3, 3, 255]);
        expect(f.focus).toEqual({ x: 50, y: 50 });
        expect(placement(f, 'photo').fit).toBe('cover');
    });
});

describe('أين توضع معًا', () => {
    const doc = { header: { avatar: 'circle', shape: 'center' }, look: {}, page: {}, blocks: [] };
    it('شعارٌ واحدٌ وغلافٌ واحد، والباقي معرض؛ وتبديلُ المكان لا يترك أثرًا', () => {
        const facts = [transparentLogo(), banner(), tall(), whiteLogo(), null];
        expect(arrange(facts)).toEqual(['logo', 'cover', 'gallery', 'gallery', 'gallery']);
        const pictures = facts.slice(0, 3).map((f, i) => ({ path: `bio/1/${i}.webp`, facts: f, place: arrange(facts)[i] }));
        const made = apply(doc, pictures, 'g1');
        expect(made.header).toMatchObject({ logo: 'bio/1/0.webp', cover: 'bio/1/1.webp', shape: 'cover' });
        expect(made.blocks).toHaveLength(1);
        const moved = apply(doc, pictures.map((p, i) => (i === 1 ? { ...p, place: 'gallery' as const } : p)), 'g1');
        expect(moved.header.cover).toBeUndefined();
        expect((moved.blocks[0].data.images as unknown[]).length).toBe(2);
    });
});
