import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, GripVertical, type LucideIcon, Plus, SeparatorHorizontal, Trash2, TriangleAlert, UserRound } from 'lucide-react';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { type Block, timing } from './document';
import { BLOCK, PART_NAME } from './meta';

export type Tool = 'add' | 'divider' | 'up' | 'down' | 'copy' | 'hide' | 'remove';
export const TOOLS: [Tool, string, LucideIcon][] = [
    ['add', 'أضف عنصرًا بعده', Plus],
    ['divider', 'أضف فاصلًا بعده', SeparatorHorizontal],
    ['up', 'ارفع للأعلى', ArrowUp],
    ['down', 'أنزل للأسفل', ArrowDown],
    ['copy', 'كرّر', Copy],
    ['hide', 'أخفِ', EyeOff],
    ['remove', 'احذف', Trash2],
];
interface Props {
    blocks: Block[];
    selected: string | null;
    empty: string[];
    faulty: string[];
    full: boolean;
    /** يقرأ ولا يرتّب: الاختيارُ له، والمقابضُ والأدواتُ لا */
    readOnly?: boolean;
    onSelect: (id: string) => void;
    /** أجزاءُ الترويسة، تُفتح تحتها وهي المختارة */
    part?: string | null;
    onPart?: (part: string) => void;
    onTool: (tool: Tool, id: string) => void;
    onMove: (id: string, to: number) => void;
}
/** قربَ حافّة القائمة تتحرّك هي: على الجوال لا يظهر منها إلّا بعضُها */
const EDGE = 44;
const scroller = (el: HTMLElement | null): HTMLElement | null => (!el ? null : /(auto|scroll)/.test(getComputedStyle(el).overflowY) ? el : scroller(el.parentElement));

/** عناصرُ الصفحة بترتيبها: تُسحب من مقبضها بالإصبع والفأرة، وتُرفع وتُنزل بسهمي الأدوات، وبسهمي لوحة المفاتيح على المقبض */
export default function BlockList({ blocks, selected, empty, faulty, full, readOnly, onSelect, part, onPart, onTool, onMove }: Props) {
    const t = useTranslate();
    const list = useRef<HTMLUListElement>(null);
    const [drag, setDrag] = useState<{ id: string; to: number } | null>(null);
    const [said, setSaid] = useState('');
    /** المقبضُ يبقى تحت يد من يرتّب بلوحة المفاتيح بعد أن ينتقل صفُّه */
    const refocus = useRef<string | null>(null);

    useEffect(() => {
        if (refocus.current) list.current?.querySelector<HTMLElement>(`[data-row="${refocus.current}"] [data-grip]`)?.focus();
        refocus.current = null;
    }, [blocks]);
    useEffect(() => {
        if (!drag) return;
        const esc = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setDrag(null);
        window.addEventListener('keydown', esc);

        return () => window.removeEventListener('keydown', esc);
    }, [drag]);

    const from = drag ? blocks.findIndex((b) => b.id === drag.id) : -1;
    /** أثناء السحب تتبدّل المواضعُ المرئيّةُ وحدَها (`order`): نقلُ الصفّ في الصفحة يُفلت الإصبعَ الممسك به */
    const spot = (i: number) => (!drag || from < 0 ? i : i === from ? drag.to : i > from && i <= drag.to ? i - 1 : i < from && i >= drag.to ? i + 1 : i);

    const name = (b: Block) => t(BLOCK[b.type]?.name ?? b.type);
    const announce = (b: Block, to: number) => setSaid(t(':name في الموضع :place من :all', { name: name(b), place: to + 1, all: blocks.length }));
    const follow = (e: PointerEvent) => {
        if (!drag || !list.current) return;
        const box = scroller(list.current);

        if (box) {
            const r = box.getBoundingClientRect();
            if (e.clientY > r.bottom - EDGE) box.scrollBy(0, 10);
            else if (e.clientY < r.top + EDGE) box.scrollBy(0, -10);
        }
        // كم صفًّا سواه منتصفُه فوق الإصبع
        const to = [...list.current.children].filter((row) => (row as HTMLElement).dataset.row !== drag.id).filter((row) => { const r = row.getBoundingClientRect(); return e.clientY > r.top + r.height / 2; }).length;

        if (to !== drag.to) setDrag({ ...drag, to });
    };
    const drop = () => {
        if (!drag) return;
        if (drag.to !== from) {
            onMove(drag.id, drag.to);
            announce(blocks[from], drag.to);
        }
        setDrag(null);
    };
    const keys = (e: KeyboardEvent, b: Block, i: number) => {
        const step = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;

        if (!step) return;
        e.preventDefault();
        if (i + step < 0 || i + step >= blocks.length) return;
        refocus.current = b.id;
        onMove(b.id, i + step);
        announce(b, i + step);
    };

    return (
        <div className="p-3.5">
            <p className="px-2.5 pb-1 text-[13px] text-[#62666d]">{t('الترويسة')}</p>
            <button type="button" aria-pressed={selected === 'head'} onClick={() => onSelect('head')} className={cn('flex min-h-11 w-full items-center gap-2.5 rounded-[10px] border px-3 text-start text-[14px] font-semibold text-[#111]', selected === 'head' ? 'border-[#111] bg-[#f7f8f9]' : 'border-transparent hover:bg-[#fafafa]')}>
                <UserRound aria-hidden className="size-[18px]" />
                {t('الملف التعريفي')}
            </button>
            {selected === 'head' && onPart && (
                <div role="group" aria-label={t('أجزاء الترويسة')} className="ms-5 mt-1 flex flex-col border-s border-[#e8e8e8] ps-2">
                    {Object.entries(PART_NAME).map(([k, name]) => <button key={k} type="button" aria-pressed={part === k} onClick={() => onPart(k)} className={cn('min-h-10 rounded-[8px] px-2.5 text-start text-[13px] text-[#111] touch:min-h-11', part === k ? 'bg-[#f2f2f0] font-semibold' : 'hover:bg-[#fafafa]')}>{t(name)}</button>)}
                </div>
            )}
            <p className="px-2.5 pb-1 pt-3 text-[13px] text-[#62666d]">{t('المحتوى')}</p>
            <ul ref={list} aria-label={t('عناصر الصفحة')} className="flex flex-col gap-[3px]">
                {blocks.map((b, i) => {
                    const Icon = BLOCK[b.type]?.icon ?? Plus;
                    const on = b.id === selected;
                    const held = drag?.id === b.id;
                    const hollow = !b.hidden && empty.includes(b.id) && !timing(b);
                    const wrong = faulty.includes(b.id);
                    const says = b.type === 'products' ? String(b.data.ids?.length || '') : (b.data.text || b.data.title || b.data.name || '');
                    const when = timing(b);

                    return (
                        <li key={b.id} data-row={b.id} style={drag ? { order: spot(i) } : undefined} className={cn('rounded-[10px] border bg-white', on || held ? 'border-[#111] bg-[#f7f8f9]' : 'border-transparent', held && 'relative z-10 shadow-[0_6px_18px_rgba(0,0,0,0.14)]')}>
                            <div className="flex items-center">
                                <button
                                    type="button"
                                    data-grip
                                    disabled={readOnly}
                                    aria-label={t('رتّب :name: اسحبه، أو استخدم السهمين للأعلى والأسفل', { name: name(b) })}
                                    title={t('اسحب لتغيير الترتيب')}
                                    onPointerDown={(e) => {
                                        if (e.button !== 0) return;
                                        e.preventDefault();
                                        e.currentTarget.focus();
                                        e.currentTarget.setPointerCapture?.(e.pointerId);
                                        setDrag({ id: b.id, to: i });
                                    }}
                                    onPointerMove={follow}
                                    onPointerUp={drop}
                                    onPointerCancel={() => setDrag(null)}
                                    onKeyDown={(e) => keys(e, b, i)}
                                    className="grid h-11 w-8 shrink-0 cursor-grab touch-none place-items-center rounded-[8px] text-[#85888d] focus-visible:outline-2 focus-visible:outline-[#111] touch:w-11"
                                >
                                    <GripVertical aria-hidden className="size-4" />
                                </button>
                                <button type="button" aria-pressed={on} onClick={() => onSelect(b.id)} className={cn('flex min-h-11 min-w-0 flex-1 items-center gap-2.5 pe-2.5 text-start text-[14px] font-semibold', b.hidden ? 'text-[#7a7d82]' : 'text-[#111]')}>
                                    <Icon aria-hidden className="size-[18px] shrink-0" />
                                    <span className={hollow || wrong ? 'min-w-0 truncate' : 'shrink-0'}>{name(b)}</span>
                                    <span dir="auto" className="min-w-0 flex-1 truncate text-[13px] font-normal text-[#62666d]">{b.hidden ? t('مخفي') : hollow || wrong || when ? '' : says}</span>
                                    {when && !b.hidden && <span className="shrink-0 rounded-full bg-[#eef2ff] px-2 py-0.5 text-[12px] font-medium text-[#3730a3]">{t(when === 'waiting' ? 'ينتظر موعده' : 'انتهى وقته')}</span>}
                                    {(hollow || wrong) && (
                                        <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium', wrong ? 'bg-[#fef2f2] text-[#b91c1c]' : 'bg-[#fffbeb] text-[#92400e]')}>
                                            <TriangleAlert aria-hidden className="size-3" />
                                            {t(wrong ? 'يحتاج تصحيحًا' : 'فارغ، لا يظهر')}
                                        </span>
                                    )}
                                </button>
                            </div>
                            {on && !drag && !readOnly && (
                                <div role="group" aria-label={t('أدوات العنصر')} className="flex justify-between border-t border-[#e8e8e8] px-1">
                                    {TOOLS.map(([key, label, Mark]) => {
                                        const Shown = key === 'hide' && b.hidden ? Eye : Mark;
                                        const say = t(key === 'hide' && b.hidden ? 'أظهر' : label);

                                        return (
                                            <button key={key} type="button" aria-label={say} title={say} disabled={(key === 'up' && i === 0) || (key === 'down' && i === blocks.length - 1) || (full && ['add', 'divider', 'copy'].includes(key))} onClick={() => onTool(key, b.id)} className="grid h-10 flex-1 place-items-center rounded-[8px] text-[#4b4b4b] hover:bg-[#ececea] disabled:opacity-30 touch:h-11">
                                                <Shown aria-hidden className="size-[18px]" />
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
            <p aria-live="polite" className="sr-only">{said}</p>
        </div>
    );
}
