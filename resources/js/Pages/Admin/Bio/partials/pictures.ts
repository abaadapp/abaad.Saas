/**
 * صور «صفحتي» في المتصفّح: تخفَّف قبل أن تُرسل، ويُعرف ما هي من قياساتٍ بسيطة لا من خدمةٍ خارجيّة (شكلُها، وشفافيّتُها، وحوافُّها
 * الفارغة)، فتقف في مكانها دون ضبط. والخادمُ يفحص ويصغّر من جديدٍ ولا يصدّق شيئًا من هنا.
 */
import { csrfHeaders } from '@/lib/csrf';

export type Focus = { x: number; y: number; fit: 'cover' | 'contain'; back?: '' | 'light' | 'dark' };
export type Purpose = 'logo' | 'cover' | 'photo';
export const SIDES: Record<Purpose, number> = { logo: 512, cover: 1280, photo: 960 };
const LIMIT = 4 * 1024 * 1024;

export interface Facts {
    w: number;
    h: number;
    /** شيءٌ منها شفّاف */
    transparent: boolean;
    /** حولها إطارٌ بلونٍ واحدٍ أو شفّاف */
    plain: boolean;
    /** ما يبقى بعد قصّ الإطار الفارغ */
    crop: { x: number; y: number; w: number; h: number };
    focus: { x: number; y: number };
    /** متوسّطُ إضاءة ما ليس خلفيّة، من 0 إلى 1 */
    light: number;
    colour: string | null;
}

const lum = (r: number, g: number, b: number) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
const hex = (n: number) => Math.round(n).toString(16).padStart(2, '0');

/** يقيس نسخةً صغيرةً من الصورة (RGBA متتالية). دالّةٌ خالصة، فتُختبر بلا متصفّح */
export function measure(data: Uint8ClampedArray, w: number, h: number): Omit<Facts, 'w' | 'h'> {
    const at = (x: number, y: number) => (y * w + x) * 4;
    let transparent = false;
    for (let i = 3; i < data.length; i += 4) if (data[i] < 250) { transparent = true; break; }
    // لونُ الإطار من الزاوية: فارغٌ إن وافقه محيطُ الصورة كلُّه
    const c = [data[0], data[1], data[2], data[3]];
    const blank = (x: number, y: number) => {
        const i = at(x, y);
        return data[i + 3] < 12 || (c[3] > 12 && Math.abs(data[i] - c[0]) + Math.abs(data[i + 1] - c[1]) + Math.abs(data[i + 2] - c[2]) < 24);
    };
    let edge = 0, around = 0;
    for (let x = 0; x < w; x++) for (const y of [0, h - 1]) { around++; if (blank(x, y)) edge++; }
    for (let y = 0; y < h; y++) for (const x of [0, w - 1]) { around++; if (blank(x, y)) edge++; }
    const plain = edge / around > 0.96;

    let left = 0, right = w - 1, top = 0, bottom = h - 1;
    if (plain) {
        const row = (y: number) => Array.from({ length: w }, (_, x) => x).every((x) => blank(x, y));
        const col = (x: number) => Array.from({ length: h }, (_, y) => y).every((y) => blank(x, y));
        while (top < bottom && row(top)) top++;
        while (bottom > top && row(bottom)) bottom--;
        while (left < right && col(left)) left++;
        while (right > left && col(right)) right--;
    }

    let sx = 0, sy = 0, weight = 0, bright = 0, seen = 0;
    const colours = new Map<string, { n: number; r: number; g: number; b: number }>();
    for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
        const i = at(x, y), r = data[i], g = data[i + 1], b = data[i + 2];
        if (data[i + 3] < 128) continue;
        if (!(plain && blank(x, y))) { bright += lum(r, g, b); seen++; }
        // أكثرُ المواضع تفاصيلَ: فرقُ الإضاءة عن الجارين
        if (x < right && y < bottom) {
            const e = Math.abs(lum(r, g, b) - lum(data[i + 4], data[i + 5], data[i + 6])) + Math.abs(lum(r, g, b) - lum(data[i + w * 4], data[i + w * 4 + 1], data[i + w * 4 + 2]));
            const k = e * e;
            sx += x * k; sy += y * k; weight += k;
        }
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        if (max - min > 40 && max > 40 && min < 215) {
            const key = `${r >> 5}.${g >> 5}.${b >> 5}`, v = colours.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
            v.n++; v.r += r; v.g += g; v.b += b; colours.set(key, v);
        }
    }
    const best = [...colours.values()].sort((a, b) => b.n - a.n)[0];
    const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

    return {
        transparent,
        plain,
        crop: { x: left / w, y: top / h, w: (right - left + 1) / w, h: (bottom - top + 1) / h },
        focus: weight ? { x: clamp((sx / weight / w) * 100), y: clamp((sy / weight / h) * 100) } : { x: 50, y: h > w * 1.2 ? 35 : 50 },
        light: seen ? bright / seen : 1,
        colour: best && best.n > (w * h) / 200 ? `#${hex(best.r / best.n)}${hex(best.g / best.n)}${hex(best.b / best.n)}` : null,
    };
}

export type Shape = 'square' | 'wide' | 'tall';
export const shapeOf = (w: number, h: number): Shape => (w > h * 1.25 ? 'wide' : h > w * 1.25 ? 'tall' : 'square');
/** أين تصلح هذه الصورة: شعارٌ إن كانت مربّعةً بخلفيّةٍ فارغة أو شفّافة، وغلافٌ إن كانت عريضة، وإلّا من صور المعرض */
export const suggest = (f: Facts): Purpose => ((f.transparent || f.plain) && shapeOf(f.w, f.h) !== 'wide' ? 'logo' : shapeOf(f.w, f.h) === 'wide' && !f.transparent ? 'cover' : 'photo');

/** كيف تقف في مكانها: الشعارُ ذو الخلفيّة الفارغة يُرى كلُّه، والصورةُ تملأ مكانَها ونقطتُها المهمّةُ في وسطه */
export function placement(f: Facts, purpose: Purpose): Focus {
    if (purpose === 'logo') {
        const whole = f.transparent || f.plain || shapeOf(f.w, f.h) !== 'square';
        return { x: 50, y: 50, fit: whole ? 'contain' : 'cover', back: f.transparent && f.light < 0.22 ? 'light' : f.transparent && f.light > 0.82 ? 'dark' : '' };
    }
    return { x: f.focus.x, y: f.h > f.w * 1.2 ? Math.min(f.focus.y, 45) : f.focus.y, fit: 'cover' };
}

export interface Prepared { file: Blob; name: string; facts: Facts | null; before: number; after: number }

async function open(file: Blob): Promise<ImageBitmap | null> {
    if (typeof createImageBitmap !== 'function') return null;
    // ‎from-image‎: تُدار كما صوّرها الهاتف
    return createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
}
const canvas = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });

/** يقرأ الصورةَ ويقيسها ولا يبدّلها */
export async function inspect(file: Blob): Promise<Facts | null> {
    const bitmap = await open(file);
    if (!bitmap) return null;
    const k = Math.min(1, 96 / Math.max(bitmap.width, bitmap.height)), c = canvas(bitmap.width * k, bitmap.height * k), g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return null;
    g.drawImage(bitmap, 0, 0, c.width, c.height);
    const facts = { w: bitmap.width, h: bitmap.height, ...measure(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height) };
    bitmap.close?.();

    return facts;
}

/** خفيفةٌ قبل الإرسال: معدولةٌ، مقصوصةُ الحوافّ الفارغة إن كانت شعارًا، مصغّرةٌ لمكانها، ‎WebP‎. وما لا يقدر عليه المتصفّحُ يُرسل كما هو */
export async function prepare(file: File, purpose: Purpose): Promise<Prepared> {
    const asIs = { file, name: file.name, facts: null, before: file.size, after: file.size };
    const facts = await inspect(file);
    const bitmap = facts && (await open(file));
    if (!facts || !bitmap) return asIs;
    const trim = purpose === 'logo' && facts.plain ? facts.crop : { x: 0, y: 0, w: 1, h: 1 };
    const sw = bitmap.width * trim.w, sh = bitmap.height * trim.h;
    // هامشٌ متساوٍ حول الشعار المقصوص، ليتنفّس داخل إطاره
    const pad = purpose === 'logo' && facts.plain ? Math.max(sw, sh) * 0.06 : 0;
    const k = Math.min(1, SIDES[purpose] / (Math.max(sw, sh) + pad * 2));
    const c = canvas((sw + pad * 2) * k, (sh + pad * 2) * k), g = c.getContext('2d');
    if (!g) return asIs;
    if (pad && !facts.transparent) {
        g.drawImage(bitmap, 0, 0, 1, 1, 0, 0, c.width, c.height);
    }
    g.drawImage(bitmap, bitmap.width * trim.x, bitmap.height * trim.y, sw, sh, pad * k, pad * k, sw * k, sh * k);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((done) => c.toBlob(done, 'image/webp', 0.82));
    // متصفّحٌ لا يكتب WebP يعطي PNG: إن لم يكن أخفَّ أُرسل الأصل
    if (!blob || (blob.size >= file.size && file.size <= LIMIT && !/hei[cf]$/i.test(file.type))) return { ...asIs, facts };
    const after = { ...facts, w: c.width, h: c.height };

    return { file: blob, name: blob.type === 'image/webp' ? 'picture.webp' : 'picture.png', facts: after, before: file.size, after: blob.size };
}

export interface Usage { count: number; bytes: number; most: number; mostBytes: number }
export interface Uploaded { path: string; url: string; w: number; h: number; bytes: number; usage: Usage; focus: Focus; facts: Facts | null; before: number; after: number }

export async function upload(file: File, purpose: Purpose): Promise<Uploaded> {
    const made = await prepare(file, purpose);
    if (made.file.size > LIMIT) throw new Error('الصورة أكبر من 4 م.ب ولا يستطيع هذا المتصفّح تصغيرها. صغّرها ثم ارفعها.');
    const body = new FormData();
    body.append('image', made.file, made.name);
    body.append('purpose', purpose);
    const r = await fetch(route('admin.bio.image'), { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', ...csrfHeaders() }, body }).catch(() => null);
    if (!r) throw new Error('لا اتصال بالخادم. أعد المحاولة.');
    const json = await r.json().catch(() => ({}));
    if (r.status === 413) throw new Error('الصورة أكبر مما يقبله الخادم. صغّرها ثم ارفعها.');
    if (!r.ok) throw new Error(String([json.errors?.image].flat()[0] ?? 'تعذّر رفع الصورة. أعد المحاولة.'));
    const focus = made.facts ? placement(made.facts, purpose) : { x: 50, y: 50, fit: purpose === 'logo' ? ('contain' as const) : ('cover' as const) };

    return { ...json, focus, facts: made.facts, before: made.before, after: json.bytes };
}

/** «6.2 م.ب» أو «140 ك.ب» */
export const weight = (bytes: number, t: (s: string) => string) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} ${t('م.ب')}` : `${Math.max(1, Math.round(bytes / 1024))} ${t('ك.ب')}`);
/** ما يُحفظ مع الصورة: بلا خلفيّةٍ فارغة */
export const stored = (f: Focus) => ({ x: f.x, y: f.y, fit: f.fit, ...(f.back ? { back: f.back } : {}) });
