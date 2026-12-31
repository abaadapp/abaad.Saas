import { useCallback, useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import { csrfHeaders } from '@/lib/csrf';
import { type Doc, merge, same, type SavedPage } from './document';

export type Saving = 'saved' | 'saving' | 'waiting' | 'invalid' | 'offline' | 'conflict' | 'ended';
const TYPED = 700;
const SOON = 80;
const AGAIN = 5000;
/** حروفٌ متتاليةٌ في حقلٍ واحد خطوةٌ واحدة في التراجع */
const SAME_STEP = 1500;
const STEPS = 60;

/** طلبُ كتابةٍ في هذه الشاشة */
export function send(method: 'POST' | 'PUT', name: string, body: unknown, keepalive = false) {
    const text = JSON.stringify(body);

    return fetch(route(name), {
        method,
        // المتصفّحُ يرفض ما زاد على 64 كيلوبايت لطلبٍ يبقى بعد إغلاق الصفحة
        keepalive: keepalive && new Blob([text]).size < 60_000,
        credentials: 'same-origin',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', ...csrfHeaders() },
        body: text,
    });
}

/** آخرُ ما عُرف من الخادم في هذا اللسان. زرُّ الرجوع في المتصفّح يعيد الشاشةَ بما فُتحت به أوّلًا، لا بما حُفظ بعدها */
let known: { page: SavedPage; empty: string[] } | null = null;
/** حفظٌ لمن غادر الشاشةَ ولم يُعرف جوابُه بعد. من يرجع قبله ينتظره، وإلّا رأى القديمَ وقيل له «حفظ غيرك» عن حفظه هو */
let parting: Promise<void> | null = null;
export const latest = (page: SavedPage, empty: string[]) => (known && known.page.id === page.id && known.page.stamp > page.stamp ? known : { page, empty });

/**
 * المسودةُ وحفظُها التلقائيّ والتراجع.
 *
 * طلبٌ واحدٌ في الوقت: ما يُكتب أثناءه يُحفظ بعده، فلا يصل قديمٌ بعد جديد. وما رفضه الخادمُ يبقى على الشاشة بموضع عيبه. وإن حفظ غيرُه
 * قبله وقف الحفظُ ولم يُكتب فوق أحد حتى يختار.
 */
export function useDraft(page: SavedPage, firstEmpty: string[], leaving: string) {
    const [doc, setDoc] = useState<Doc>(page.draft);
    const [saving, show] = useState<Saving>('saved');
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [html, setHtml] = useState<string | null>(null);
    const [empty, setEmpty] = useState<string[]>(firstEmpty);
    const [revision, setRevision] = useState(page.revision);
    const [theirs, setTheirs] = useState<SavedPage | null>(null);
    const [steps, setSteps] = useState(0);
    /** حالُ الصفحة كما قالها الخادمُ آخرَ مرّة: رابطُها، ومتى نُشرت، وأموقوفةٌ هي، وهل في المسودة جديد */
    const [meta, setMeta] = useState<SavedPage>(page);
    const state = useRef<Saving>('saved');

    const now = useRef(doc);
    /** ما كان عندي عند آخر حفظ، وما ردّه الخادم حينها، ورقمُه */
    const synced = useRef({ mine: page.draft, server: page.draft, revision: page.revision });
    const past = useRef<Doc[]>([]);
    const last = useRef({ key: '', at: 0 });
    const busy = useRef<Promise<void> | null>(null);
    const timer = useRef(0);
    const stopped = useRef(false);
    const invalid = useRef(false);
    /** لغةُ المعاينة حين تكون الصفحةُ بلغتين */
    const tongue = useRef<string | undefined>(undefined);
    /** أُرسل ولم يُعرف أوصل أم لا: يُعاد هو بعينه قبل ما كُتب بعده، وإلّا بدا حفظُه هو حفظَ غيره */
    const lost = useRef<Doc | null>(null);
    const lastEmpty = useRef(firstEmpty);

    const setSaving = useCallback((s: Saving) => {
        state.current = s;
        show(s);
    }, []);
    const learn = useCallback((p: SavedPage) => {
        setMeta(p);
        known = { page: p, empty: lastEmpty.current };
    }, []);
    const clash = useCallback((p: SavedPage) => {
        window.clearTimeout(timer.current);
        stopped.current = true;
        setTheirs(p);
        setSaving('conflict');
    }, [setSaving]);
    const save = useCallback(async (keep = false): Promise<void> => {
        window.clearTimeout(timer.current);
        while (busy.current) await busy.current;
        if (stopped.current) return;
        if (!lost.current && same(now.current, synced.current.mine)) {
            // رجع إلى المحفوظ: لا شيءَ يُحفظ ولا عيبَ يُصحَّح
            invalid.current = false;
            setErrors({});
            setSaving('saved');

            return;
        }
        const going = lost.current ?? now.current;
        const run = (async () => {
            setSaving('saving');
            let r: Response;

            try {
                r = await send('PUT', 'admin.bio.draft', { draft: going, revision: synced.current.revision, ...(tongue.current ? { lang: tongue.current } : {}) }, keep);
            } catch {
                lost.current = going;
                setSaving('offline');
                timer.current = window.setTimeout(() => void save(), AGAIN);

                return;
            }
            const json = await r.json().catch(() => ({}));

            if (r.ok) {
                lost.current = null;
                invalid.current = false;
                known = { page: json.page, empty: json.empty };
                synced.current = { mine: going, server: json.page.draft, revision: json.page.revision };
                setRevision(json.page.revision);
                setMeta(json.page);
                setHtml(json.html);
                setEmpty(json.empty);
                lastEmpty.current = json.empty;
                setErrors({});
                if (same(now.current, going)) setSaving('saved');
                else {
                    setSaving('waiting');
                    window.clearTimeout(timer.current);
                    timer.current = window.setTimeout(() => void save(), SOON);
                }
            } else if (r.status === 409 && json.page) {
                clash(json.page);
            } else if (r.status === 422) {
                // «blocks.3.data.url» برقم العنصر لا بموضعه: قد يتحرّك قبل أن يُقرأ
                lost.current = null;
                invalid.current = true;
                setErrors(Object.fromEntries(Object.entries(json.errors ?? {}).map(([k, v]) => [k.replace(/^blocks\.(\d+)/, (_, i) => `blocks.${going.blocks[Number(i)]?.id}`), String([v].flat()[0])])));
                setSaving('invalid');
            } else if ([401, 403, 404, 409, 419].includes(r.status)) {
                stopped.current = true;
                setSaving('ended');
            } else {
                lost.current = going;
                setSaving('offline');
                timer.current = window.setTimeout(() => void save(), AGAIN);
            }
        })();
        busy.current = run;
        await run;
        busy.current = null;
    }, []);

    const put = useCallback(
        (next: Doc, wait: number) => {
            now.current = next;
            setDoc(next);
            if (stopped.current) return;
            setSaving('waiting');
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => void save(), wait);
        },
        [save],
    );
    /** `key` لما يُكتب حرفًا حرفًا: الحقلُ نفسُه خطوةٌ واحدة ما دام يُكتب */
    const commit = useCallback(
        (make: (d: Doc) => Doc, key = '') => {
            const next = make(now.current);

            if (same(next, now.current)) return;
            const typing = key !== '' && key === last.current.key && Date.now() - last.current.at < SAME_STEP;

            if (!typing) past.current = [...past.current, now.current].slice(-STEPS);
            last.current = { key, at: Date.now() };
            setSteps(past.current.length);
            put(next, key === '' ? SOON : TYPED);
        },
        [put],
    );
    const undo = useCallback(() => {
        const back = past.current.pop();

        if (!back) return;
        last.current = { key: '', at: 0 };
        setSteps(past.current.length);
        put(back, SOON);
    }, [put]);
    /** بعد التعارض: تعديلي فوق ما حفظه غيري. والتراجعُ يبدأ من جديد، وإلّا أعاد وثيقةً ليس فيها عملُه */
    const rejoin = useCallback((): string[] => {
        if (!theirs) return [];
        const { doc: joined, kept } = merge(synced.current.mine, synced.current.server, now.current, theirs.draft);
        synced.current = { mine: theirs.draft, server: theirs.draft, revision: theirs.revision };
        past.current = [];
        setSteps(0);
        setMeta(theirs);
        setTheirs(null);
        lost.current = null;
        setErrors({});
        stopped.current = false;
        // ولو لم يبقَ لي تعديل: تُحفظ مرّةً فيُرسم ما حفظه هو
        synced.current.mine = { ...theirs.draft, blocks: [...theirs.draft.blocks], look: { ...theirs.draft.look, key: '' } };
        put(joined, 0);

        return kept;
    }, [theirs, put]);

    useEffect(() => {
        const unsaved = () => !!lost.current || !same(now.current, synced.current.mine);
        /** ما لا يُحفظ وحدَه إن غادر: وقف الحفظ، أو في حقلٍ عيبٌ يردّه الخادم */
        const stuck = () => unsaved() && (stopped.current || invalid.current);
        /** من يغلق اللسانَ أو يبدّل التطبيقَ قبل المهلة لا يفقد آخرَ ما كتب */
        const hide = () => document.visibilityState === 'hidden' && void save(true);
        const leave = (e: BeforeUnloadEvent) => {
            if (unsaved()) e.preventDefault();
        };
        const online = () => unsaved() && void save();
        const off = router.on('before', (e) => {
            const { method, url } = e.detail.visit;

            if (method === 'get' && url.pathname !== window.location.pathname && stuck()) return window.confirm(leaving);
        });
        document.addEventListener('visibilitychange', hide);
        window.addEventListener('beforeunload', leave);
        window.addEventListener('online', online);

        return () => {
            off?.();
            document.removeEventListener('visibilitychange', hide);
            window.removeEventListener('beforeunload', leave);
            window.removeEventListener('online', online);
            window.clearTimeout(timer.current);
            // انتقل إلى شاشةٍ أخرى: يُرسل ما بقي بعد الجاري
            if (!busy.current && (!unsaved() || stopped.current)) return;
            const mine: Promise<void> = (busy.current ?? Promise.resolve())
                .then(async () => {
                    window.clearTimeout(timer.current);
                    if (!unsaved() || stopped.current) return;
                    const r = await send('PUT', 'admin.bio.draft', { draft: now.current, revision: synced.current.revision }, true);
                    if (r.ok) known = await r.json();
                })
                .catch(() => {})
                .finally(() => {
                    if (parting === mine) parting = null;
                });
            parting = mine;
        };
    }, [save, leaving]);

    /** يحفظ كلَّ ما كُتب، ويقول أين انتهى. لمن سينشر: ما على الشاشة هو ما في الخادم أو لا نشر */
    const settle = useCallback(async (): Promise<Saving> => {
        for (let i = 0; i < 4; i++) {
            await save();
            if (stopped.current || invalid.current || state.current === 'offline') break;
            if (!lost.current && same(now.current, synced.current.mine)) return 'saved';
        }

        return state.current;
    }, [save]);
    const at = useCallback(() => synced.current.revision, []);
    const current = useCallback(() => now.current, []);

    /** تبدّل شيءٌ خارج المسودة (اسمُ الرابط) ويظهر في الرسم */
    const redraw = useCallback(async () => {
        const r = await fetch(route('admin.bio.preview') + (tongue.current ? `?lang=${tongue.current}` : ''), { credentials: 'same-origin' }).catch(() => null);
        if (r?.ok) setHtml(await r.text());
    }, []);

    // رجع وحفظُه السابق في الطريق: لا يُحفظ شيءٌ قبله، ثمّ تُعرض المسودةُ كما صارت وفوقها ما كُتب أثناء الانتظار
    useEffect(() => {
        if (!parting) return;
        const wait = parting.then(() => {
            busy.current = null;
            const p = known?.page;
            if (!p || p.id !== page.id || p.revision <= synced.current.revision) return;
            const next = merge(synced.current.mine, synced.current.server, now.current, p.draft).doc;
            synced.current = { mine: p.draft, server: p.draft, revision: p.revision };
            now.current = next;
            past.current = [];
            setSteps(0);
            setDoc(next);
            setRevision(p.revision);
            setMeta(p);
            lastEmpty.current = known!.empty;
            setEmpty(known!.empty);
            void redraw();
        });
        busy.current = wait;
    }, []);

    const speak = useCallback(async (lang: string | undefined) => {
        tongue.current = lang;
        await save();
        await redraw();
    }, [save, redraw]);

    return { speak, current, doc, commit, undo, canUndo: steps > 0, save, saving, errors, html, empty, revision, theirs, rejoin, redraw, meta, learn, settle, clash, at };
}
