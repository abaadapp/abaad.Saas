import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { type Tool, TOOLS } from './BlockList';

export const DEVICES: [string, string, number][] = [['phone', 'جوال', 390], ['tablet', 'آيباد', 820], ['desktop', 'كمبيوتر', 1280]];
/** ما يُقرأ من الصفحة الجديدة: لغتُها وأنماطُها ومتنُها. والوثيقةُ نفسُها تبقى، فلا يومض الإطارُ ولا يرجع إلى أوّله */
function paint(doc: Document, html: string) {
    const next = new DOMParser().parseFromString(html, 'text/html');
    doc.documentElement.lang = next.documentElement.lang;
    doc.documentElement.dir = next.documentElement.dir;
    const style = doc.querySelector('style');
    if (style) style.textContent = next.querySelector('style')?.textContent ?? '';
    doc.body.className = next.body.className;
    doc.body.innerHTML = next.body.innerHTML;
}
/** الدوامُ والخريطةُ مكتوبان مرّتين، وواحدةٌ منهما ظاهرة */
const visible = (doc: Document, id: string) => [...doc.querySelectorAll<HTMLElement>('[data-block]')].filter((e) => e.dataset.block === id).find((e) => e.getClientRects().length > 0) ?? null;

interface Props {
    html: string | null;
    device: string;
    selected: string | null;
    order: string[];
    onPick: (id: string) => void;
    onTool?: (tool: Tool, id: string) => void;
    /** عددُ الضغطات على كلّ عنصر: يُكتب فوقه */
    presses?: Record<string, number>;
}
/** معاينةُ المسودة: صفحةُ الخادم نفسُها في إطار. الضغطُ فيها اختيارٌ لا انتقال */
export default function Preview({ html, device, selected, order, onPick, onTool, presses }: Props) {
    const t = useTranslate();
    const { dir } = usePage<{ dir: 'rtl' | 'ltr' }>().props;
    const box = useRef<HTMLDivElement>(null);
    const frame = useRef<HTMLIFrameElement>(null);
    const [size, setSize] = useState({ w: 0, h: 0 });
    const [ready, setReady] = useState(0);
    const [bar, setBar] = useState<{ top: number; start: number } | null>(null);
    const real = DEVICES.find(([k]) => k === device)?.[2] ?? 390;
    const scale = size.w ? Math.min(1, size.w / real) : 1;
    const pick = useRef(onPick);
    pick.current = onPick;

    useLayoutEffect(() => {
        const el = box.current;

        if (!el) return;
        const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
        measure();
        if (typeof ResizeObserver === 'undefined') return;
        const watch = new ResizeObserver(measure);
        watch.observe(el);

        return () => watch.disconnect();
    }, []);

    const place = useCallback(() => {
        const doc = frame.current?.contentDocument;
        const el = selected && selected !== 'head' && doc ? visible(doc, selected) : null;

        if (!el) return setBar(null);
        const r = el.getBoundingClientRect();
        setBar({ top: Math.max(4, Math.min(size.h - 48, r.top * scale - 22)), start: 8 });
    }, [selected, scale, size.h]);

    const loaded = () => {
        const doc = frame.current?.contentDocument;

        if (!doc?.body) return;
        // الروابطُ بلا وجهةٍ من الخادم؛ وهذا لما قد يُضغط بالزرّ الأوسط أو يُسحب
        for (const kind of ['click', 'auxclick', 'dragstart', 'submit']) {
            doc.addEventListener(kind, (e) => {
                e.preventDefault();
                const id = (e.target as Element | null)?.closest?.('[data-block]')?.getAttribute('data-block');
                if (kind === 'click' && id) pick.current(id);
            });
        }
        setReady((n) => n + 1);
    };
    // أوّلُ فتحٍ يعرض المحفوظ، وكلُّ حفظٍ بعده يُرسم فوقه
    useEffect(() => {
        const doc = frame.current?.contentDocument;
        if (ready && html !== null && doc?.body) paint(doc, html);
    }, [html, ready]);
    useEffect(() => {
        const doc = frame.current?.contentDocument;

        if (!ready || !doc) return;
        doc.querySelectorAll('[data-selected]').forEach((e) => e.removeAttribute('data-selected'));
        if (selected) doc.querySelectorAll<HTMLElement>('[data-block]').forEach((e) => e.dataset.block === selected && e.setAttribute('data-selected', ''));
        place();
        const view = doc.defaultView;
        view?.addEventListener('scroll', place, { passive: true });

        return () => view?.removeEventListener('scroll', place);
    }, [html, ready, selected, place, order]);
    // ما اختير من القائمة يُجلب إلى الشاشة إن كان خارجها
    useEffect(() => {
        const doc = frame.current?.contentDocument;
        const view = doc?.defaultView;
        const el = ready && selected && doc ? visible(doc, selected) : null;

        if (!el || !view) return;
        const r = el.getBoundingClientRect();
        if (r.top < 0 || r.bottom > view.innerHeight) view.scrollTo?.({ top: view.scrollY + r.top - Math.max(40, (view.innerHeight - r.height) / 2), behavior: 'smooth' });
    }, [selected, ready]);

    useEffect(() => {
        const doc = frame.current?.contentDocument;

        if (!ready || !doc) return;
        doc.querySelectorAll('[data-presses]').forEach((e) => e.remove());
        Object.entries(presses ?? {}).forEach(([id, n]) => {
            const el = visible(doc, id);

            if (!el) return;
            const tag = el.appendChild(doc.createElement('span'));
            tag.dataset.presses = '';
            // بلغة اللوحة لا بلغة الصفحة
            tag.dir = dir;
            tag.textContent = t(':n ضغطة', { n });
            tag.style.cssText = 'position:absolute;top:-8px;inset-inline-start:8px;padding:0 9px;border-radius:999px;background:#111;color:#fff;font-size:12px;font-weight:600;line-height:20px';
            el.style.position = 'relative';
        });
    }, [presses, html, ready, t, dir]);

    const i = selected ? order.indexOf(selected) : -1;

    return (
        <div ref={box} className="relative mx-auto h-full w-full overflow-hidden rounded-[20px] bg-white shadow-[0_0_0_1px_#e0e0de,0_8px_24px_rgba(0,0,0,0.05)]" style={{ maxWidth: real }}>
            <iframe
                ref={frame}
                title={t('معاينة الصفحة')}
                src={route('admin.bio.preview')}
                onLoad={loaded}
                className="absolute top-0 border-0"
                style={{ insetInlineStart: 0, width: real, height: size.h ? size.h / scale : '100%', transform: `scale(${scale})`, transformOrigin: dir === 'ltr' ? 'top left' : 'top right' }}
            />
            {bar && onTool && i >= 0 && (
                <div role="group" aria-label={t('أدوات العنصر في المعاينة')} className="absolute flex gap-px rounded-[12px] bg-white p-0.5 shadow-[0_0_0_1px_#dcdcdc,0_6px_18px_rgba(0,0,0,0.14)]" style={{ top: bar.top, insetInlineEnd: bar.start }}>
                    {TOOLS.filter(([k]) => !['add', 'divider'].includes(k)).map(([k, label, Icon]) => (
                        <button key={k} type="button" aria-label={t(label)} title={t(label)} disabled={(k === 'up' && i === 0) || (k === 'down' && i === order.length - 1)} onClick={() => onTool(k, selected!)} className={cn('grid size-9 place-items-center rounded-[9px] text-[#111] hover:bg-[#f2f2f0] disabled:opacity-30 touch:size-11')}>
                            <Icon aria-hidden className="size-[18px]" />
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

const SCREENS: [string, number, number, number][] = [['كمبيوتر', 1280, 0.4, 340], ['آيباد', 820, 0.36, 430], ['جوال كبير', 430, 0.5, 460], ['جوال صغير', 320, 0.58, 380]];
/** «جرّب الشاشات»: أربعُ شاشاتٍ معًا بآخر مسودةٍ محفوظة، تُمرَّر كلٌّ وحدَها */
export function Screens({ revision, onClose }: { revision: number; onClose: () => void }) {
    const t = useTranslate();
    const { dir } = usePage<{ dir: 'rtl' | 'ltr' }>().props;
    const box = useRef<HTMLDivElement>(null);
    const [fit, setFit] = useState(1);

    // الأربعُ في صفٍّ واحد ما وسعها التصغير، وعلى الجوال تحت بعضها
    useLayoutEffect(() => {
        const measure = () => {
            const room = box.current?.clientWidth ?? 0;
            const all = SCREENS.reduce((sum, [, w, z]) => sum + w * z, 0);
            // حوافُّ الأجهزة (16 لكلٍّ) والفراغاتُ لا تُصغَّر
            setFit(room < 800 ? 1 : Math.min(1, (room - 48 - 24 * 3 - 16 * SCREENS.length - 4) / all));
        };
        measure();
        window.addEventListener('resize', measure);

        return () => window.removeEventListener('resize', measure);
    }, []);
    const loaded = (doc: Document | null) => {
        doc?.addEventListener('click', (e) => e.preventDefault());
        // من مرّر داخل الشاشة صار مفتاحُه فيها لا في النافذة
        doc?.addEventListener('keydown', (e) => e.key === 'Escape' && onClose());
    };

    return (
        <div className="min-h-0 flex-1 overflow-auto">
            <div ref={box} className="flex min-h-full flex-wrap items-end justify-center gap-x-6 gap-y-8 p-6">
                {SCREENS.map(([name, w, zoom, tall]) => [name, w, zoom * fit, tall * fit] as const).map(([name, w, z, h]) => (
                    <figure key={w} className="m-0 max-w-full text-center">
                        <div className="max-w-full overflow-hidden rounded-[22px] border-[8px] border-[#111] bg-white" style={{ width: Math.floor(w * z) + 16, height: h + 16, direction: 'ltr' }}>
                            <iframe title={`${t(name)} ${w}`} src={`${route('admin.bio.preview')}?r=${revision}`} onLoad={(e) => loaded(e.currentTarget.contentDocument)} style={{ width: w, height: h / z, transform: `scale(${z})`, transformOrigin: 'top left', border: 0 }} />
                        </div>
                        <figcaption className="mt-2 text-[14px] font-semibold text-[#111]" dir={dir}>{t(name)}<span className="block text-[13px] font-normal text-[#62666d]">{t(':w بكسل', { w })}</span></figcaption>
                    </figure>
                ))}
            </div>
        </div>
    );
}
