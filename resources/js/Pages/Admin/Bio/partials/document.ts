/** صفحة الروابط — الوثيقةُ في المتصفّح، وما يُفعل بها. أنواعُ العناصر وقيمُها الأولى تأتي من الخادم (`choices`)، فلا قائمةَ ثانيةً هنا */
export type Data = Record<string, any>;
export interface Block {
    id: string;
    type: string;
    hidden: boolean;
    data: Data;
    /** موعدُ ظهوره بتوقيت مسقط: «2027-01-05T09:00» */
    from?: string;
    until?: string;
}
export interface Doc {
    header: Data;
    look: Data;
    page: Data;
    blocks: Block[];
}
export interface SavedPage {
    id: number;
    handle: string;
    url: string;
    draft: Doc;
    revision: number;
    published_at: string | null;
    paused: boolean;
    /** في المسودة ما ليس في المنشور */
    changed: boolean;
    /** ساعةُ الخادم حين أجاب: بين جوابين يُؤخذ الأحدث */
    stamp: number;
}
export interface Choices {
    defaults: Record<string, Data>;
    looks: { key: string; ground: string; card: string; accent: string; ink: string }[];
    designs: { key: string; name: string; kinds: string[]; look: Data; header: Data }[];
    parts: string[];
    icons: string[];
    states: string[];
    languages: string[];
    storage: string;
    fonts: { ar: Record<string, string>; en: Record<string, string>; at: string };
    networks: string[];
    days: string[];
    limits: { blocks: number; products: number; areas: number; accounts: number; images: number; items: number };
    today: string;
    address: string;
}

const LETTERS = 'abcdefghijklmnopqrstuvwxyz0123456789';
/** عشوائيٌّ لا متسلسل: اثنان يضيفان في الوقت نفسِه لا يلتقيان على رقم */
export const newId = () => 'b' + Array.from(crypto.getRandomValues(new Uint8Array(9)), (n) => LETTERS[n % LETTERS.length]).join('');
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export const at = (d: Doc, id: string) => d.blocks.findIndex((b) => b.id === id);
export function moveTo(d: Doc, id: string, to: number): Doc {
    const from = at(d, id);
    const end = Math.max(0, Math.min(d.blocks.length - 1, to));

    if (from < 0 || from === end) return d;
    const blocks = [...d.blocks];
    const [it] = blocks.splice(from, 1);
    blocks.splice(end, 0, it);

    return { ...d, blocks };
}
export function insert(d: Doc, block: Block, after: string | null): Doc {
    const i = after === null ? d.blocks.length : at(d, after) + 1;

    return { ...d, blocks: [...d.blocks.slice(0, i), block, ...d.blocks.slice(i)] };
}
export const without = (d: Doc, id: string): Doc => ({ ...d, blocks: d.blocks.filter((b) => b.id !== id) });
export const change = (d: Doc, id: string, to: Partial<Block>): Doc => ({ ...d, blocks: d.blocks.map((b) => (b.id === id ? { ...b, ...to } : b)) });
export const changeData = (d: Doc, id: string, data: Data): Doc => ({ ...d, blocks: d.blocks.map((b) => (b.id === id ? { ...b, data: { ...b.data, ...data } } : b)) });

/**
 * حفظ غيري قبلي: تعديلي فوق ما حفظه هو، حقلًا حقلًا. ما بدّلتُه وحدي يبقى، وما بدّله وحدَه يبقى، وما بدّلناه معًا يبقى فيه ما حفظه هو
 * ويعود اسمُه في `kept` ليُقال لي. ولا يُحذف عنصرٌ كتب فيه أحدُنا بعد أن حذفه الآخر.
 *   was   ما كان عندي عند آخر حفظ     base  ما كان في الخادم حينها     theirs  ما فيه الآن
 */
export function merge(was: Doc, base: Doc, mine: Doc, theirs: Doc): { doc: Doc; kept: string[] } {
    const kept = new Set<string>();
    const fields = (w: Data, b: Data, m: Data, t: Data, name: string): Data => {
        const out = { ...t };

        for (const k of Object.keys(m)) {
            if (same(m[k], w[k])) continue;
            if (!same(t[k], b[k]) && !same(t[k], m[k])) kept.add(name);
            else out[k] = m[k];
        }

        return out;
    };
    const find = (d: Doc, id: string) => d.blocks.find((x) => x.id === id);
    const order = (d: Doc) => d.blocks.map((b) => b.id);
    const blocks: Block[] = [];

    for (const t of theirs.blocks) {
        const w = find(was, t.id);
        const b = find(base, t.id);
        const m = find(mine, t.id);

        if (!w || !b) blocks.push(t);
        else if (m) {
            const times = (x: Block) => ({ from: x.from, until: x.until });
            blocks.push({ ...t, hidden: m.hidden === w.hidden ? t.hidden : m.hidden, ...(same(times(m), times(w)) ? {} : times(m)), data: fields(w.data, b.data, m.data, t.data, t.id) });
        }
        else if (!same(t, b)) blocks.push(t);
    }
    // ما أضفتُه، وما حذفه هو وقد كتبتُ فيه: بعد جاره عندي
    mine.blocks.forEach((m, i) => {
        if (find(theirs, m.id)) return;
        const w = find(was, m.id);

        if (w && same(w, m)) return;
        const before = mine.blocks.slice(0, i).reverse().find((p) => blocks.some((b) => b.id === p.id));
        blocks.splice(before ? blocks.findIndex((b) => b.id === before.id) + 1 : 0, 0, m);
    });
    // رتّبتُ أنا ولم يرتّب هو: ترتيبي. وإلّا فترتيبُه
    const common = (d: Doc) => order(d).filter((id) => find(was, id) && find(mine, id) && find(theirs, id));

    const iMoved = !same(common(mine), common(was));
    const heMoved = !same(common(theirs), common(base));

    if (iMoved && heMoved && !same(common(mine), common(theirs))) kept.add('order');
    if (iMoved && !heMoved) {
        const want = order(mine);
        const place = (b: Block) => (want.includes(b.id) ? want.indexOf(b.id) : want.length);
        blocks.sort((x, y) => place(x) - place(y));
    }

    return {
        doc: {
            header: fields(was.header, base.header, mine.header, theirs.header, 'header'),
            look: fields(was.look, base.look, mine.look, theirs.look, 'look'),
            page: fields(was.page, base.page, mine.page, theirs.page, 'page'),
            blocks,
        },
        kept: [...kept],
    };
}

/** ساعةُ مسقط الآن كما تُكتب في الموعد (لا توقيتَ صيفيًّا) */
export const muscatNow = () => new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 16);
export const timing = (b: Block, now = muscatNow()): '' | 'waiting' | 'ended' => (b.from && b.from > now ? 'waiting' : b.until && b.until <= now ? 'ended' : '');
