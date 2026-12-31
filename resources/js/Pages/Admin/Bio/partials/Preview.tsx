import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { type Tool, TOOLS } from './BlockList';
import Device, { BEZEL, type Kind } from './Device';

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
    onPick: (id: string, part?: string) => void;
    onTool?: (tool: Tool, id: string) => void;
    /** اسمُ المختار، على وسمٍ صغيرٍ بإطاره */
    name?: string;
    /** في العرض الكامل وحدَه يميل الجهاز؛ وفي التعديل يقف مستقيمًا */
    tilt?: boolean;
    /** عددُ الضغطات على كلّ عنصر: يُكتب فوقه */
    presses?: Record<string, number>;
    /** جزءُ الترويسة المختار */
    part?: string | null;
}
/** معاينةُ المسودة: صفحةُ الخادم نفسُها في إطار. الضغطُ فيها اختيارٌ لا انتقال */
export default function Preview({ html, device, selected, order, onPick, onTool, name, part, tilt, presses }: Props) {
    const t = useTranslate();
    const { dir } = usePage<{ dir: 'rtl' | 'ltr' }>().props;
    const box = useRef<HTMLDivElement>(null);
    const frame = useRef<HTMLIFrameElement>(null);
    const [size, setSize] = useState({ w: 0, h: 0 });
    const [ready, setReady] = useState(0);
    const [bar, setBar] = useState<{ top: number; start: number } | null>(null);
    const real = DEVICES.find(([k]) => k === device)?.[2] ?? 390;
    const kind: Kind = device === 'desktop' ? 'laptop' : (device as Kind);
    // الجهازُ كلُّه داخل ما عندنا: شاشتُه تُصغَّر إلى ما يبقى بعد حوافّه
    const [bezelW, bezelH] = BEZEL[kind];
    const roomW = Math.max(0, size.w - bezelW - (kind === 'laptop' ? 56 : 0) - 8), roomH = Math.max(0, size.h - bezelH - 12);
    const wide = !size.w ? real : kind === 'phone' ? Math.min(real, roomW, Math.max(240, roomH * 0.52)) : Math.min(real, roomW, kind === 'laptop' ? roomH * 1.55 : roomH * 0.75);
    const scale = size.w ? wide / real : 1;
    const tall = !size.w ? 600 : kind === 'laptop' ? Math.min(roomH, wide * 0.63) : kind === 'tablet' ? Math.min(roomH, wide * 1.38) : roomH;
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
        const r = el.getBoundingClientRect(), screen = frame.current!.getBoundingClientRect(), mine = box.current!.getBoundingClientRect();
        setBar({ top: Math.max(4, Math.min(size.h - 48, screen.top - mine.top + r.top * scale - 46)), start: 8 });
    }, [selected, scale, size.h]);

    const loaded = () => {
        const doc = frame.current?.contentDocument;

        if (!doc?.body) return;
        // الروابطُ بلا وجهةٍ من الخادم؛ وهذا لما قد يُضغط بالزرّ الأوسط أو يُسحب
        for (const kind of ['click', 'auxclick', 'dragstart', 'submit']) {
            doc.addEventListener(kind, (e) => {
                e.preventDefault();
                const target = e.target as Element | null, id = target?.closest?.('[data-block]')?.getAttribute('data-block');
                if (kind === 'click' && id) pick.current(id, target?.closest('[data-part]')?.getAttribute('data-part') ?? undefined);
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
        doc.querySelectorAll('[data-selected]').forEach((e) => { e.removeAttribute('data-selected'); e.removeAttribute('data-name'); });
        if (selected === 'head' && part) doc.querySelector(`[data-part="${part}"]`)?.setAttribute('data-selected', '');
        else if (selected) doc.querySelectorAll<HTMLElement>('[data-block]').forEach((e) => { if (e.dataset.block === selected) { e.setAttribute('data-selected', ''); if (name) e.setAttribute('data-name', name); } });
        place();
        const view = doc.defaultView;
        view?.addEventListener('scroll', place, { passive: true });

        return () => view?.removeEventListener('scroll', place);
    }, [html, ready, selected, place, order, name, part]);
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
        <div ref={box} className="relative mx-auto flex h-full w-full items-center justify-center overflow-hidden">
            <Device kind={kind} width={Math.round(wide)} height={Math.round(tall)} tilt={tilt}>
                <iframe
                    ref={frame}
                    title={t('معاينة الصفحة')}
                    src={route('admin.bio.preview')}
                    onLoad={loaded}
                    className="absolute left-0 top-0 border-0"
                    style={{ width: real, height: tall / scale, transform: `scale(${scale})`, transformOrigin: 'top left' }}
                />
            </Device>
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
