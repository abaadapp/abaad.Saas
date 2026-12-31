/** وضعُ عدّة صورٍ دفعةً: لكلٍّ مكانٌ مقترحٌ من قياساتها، يُبدَّل بضغطة */
import { type Doc, newId } from './document';
import { type Facts, type Focus, placement, shapeOf, stored, suggest } from './pictures';

export type Place = 'logo' | 'cover' | 'gallery' | 'background' | 'none';
export const PLACE_NAMES: Record<Place, string> = { logo: 'الشعار', cover: 'صورة الغلاف', gallery: 'معرض صور', background: 'خلفية الصفحة', none: 'لا تضعها' };
export interface Placed { path: string; facts: Facts | null; place: Place }

/** شعارٌ واحدٌ وغلافٌ واحد؛ وما زاد إلى المعرض */
export function arrange(facts: (Facts | null)[]): Place[] {
    let logo = false, cover = false;

    return facts.map((f) => {
        const want = f ? suggest(f) : 'photo';
        if (want === 'logo' && !logo) { logo = true; return 'logo'; }
        if (want === 'cover' && !cover) { cover = true; return 'cover'; }

        return 'gallery';
    });
}

const focusFor = (f: Facts | null, place: Place): Focus =>
    f ? stored(placement(f, place === 'logo' ? 'logo' : 'photo')) : { x: 50, y: 50, fit: place === 'logo' ? 'contain' : 'cover' };

/** الوثيقةُ وفيها الصورُ في أماكنها. تُبنى من الأصل كلَّ مرّة، فتبديلُ المكان لا يترك أثرًا في السابق */
export function apply(base: Doc, pictures: Placed[], galleryId = newId()): Doc {
    let doc = base;
    const gallery: { image: string; alt: string; url: string; focus: Focus }[] = [];

    for (const p of pictures) {
        const focus = focusFor(p.facts, p.place);
        // الشعارُ العريضُ لا يُقصّ في دائرة
        if (p.place === 'logo') doc = { ...doc, header: { ...doc.header, logo: p.path, logo_focus: focus, ...(p.facts && shapeOf(p.facts.w, p.facts.h) !== 'square' ? { avatar: 'free' } : {}) } };
        if (p.place === 'cover') doc = { ...doc, header: { ...doc.header, cover: p.path, cover_focus: focus, shape: 'cover' } };
        if (p.place === 'background') doc = { ...doc, look: { ...doc.look, image: p.path } };
        if (p.place === 'gallery') gallery.push({ image: p.path, alt: '', url: '', focus });
    }
    if (gallery.length) doc = { ...doc, blocks: [...doc.blocks, { id: galleryId, type: 'gallery', hidden: false, data: { title: '', images: gallery.slice(0, 8) } }] };

    return doc;
}

/** صورٌ اختيرت قبل أن تُنشأ الصفحة: يأخذها المحرّرُ حين يُفتح، مرّةً واحدة */
let held: File[] = [];
export const waiting = (files: File[]) => { held = files; };
export const taken = (): File[] => { const out = held; held = []; return out; };
