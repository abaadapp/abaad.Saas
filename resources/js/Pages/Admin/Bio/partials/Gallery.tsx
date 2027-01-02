import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/Components/ui/button';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import Device from './Device';
import type { Choices, Doc } from './document';

export interface Template { html: string; empty: string[]; draft: Doc }
export const BLANK = 'blank';
/** أسماءٌ قصيرةٌ للتصفية، غيرُ أسماء أزرار النوع */
const CHIP: Record<string, string> = { shop: 'متاجر', food: 'مطاعم ومقاهٍ', salon: 'صالونات', services: 'خدمات' };
export const KIND_NAMES: Record<string, string> = { shop: 'متجر', food: 'مطعم أو مقهى', salon: 'صالون أو عيادة', services: 'شركة خدمات' };

/** لا يُرسم في الخادم أكثرُ من ثلاثةِ تصاميمَ معًا: هو معالجٌ واحدٌ وعليه البيع */
const MOST = 3;
let running = 0;
const queue: (() => void)[] = [];
const made = new Map<string, Promise<Template>>();
export function template(query: string): Promise<Template> {
    const held = made.get(query);
    if (held) return held;
    const job = new Promise<Template>((done, fail) => {
        const run = () => {
            running++;
            fetch(`${route('admin.bio.template')}?${query}`, { credentials: 'same-origin', headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' } })
                .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
                .then(done, (e) => { made.delete(query); fail(e); })
                .finally(() => { running--; queue.shift()?.(); });
        };
        if (running < MOST) run();
        else queue.push(run);
    });
    made.set(query, job);

    return job;
}
/** لمن يدخل الشاشةَ من جديد: بياناتُ المتجر قد تبدّلت */
export const forgetTemplates = () => made.clear();

export function useTemplate(query: string | null) {
    const [data, setData] = useState<Template | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (!query) return;
        let live = true;
        setFailed(false);
        template(query).then((t) => live && setData(t), () => live && setFailed(true));

        return () => { live = false; };
    }, [query]);

    return { data, failed };
}

/** لا يُركَّب الإطارُ إلّا وبطاقتُه على الشاشة أو قربَها */
function useSeen<T extends Element>(): [React.RefObject<T | null>, boolean] {
    const ref = useRef<T>(null);
    const [seen, setSeen] = useState(typeof IntersectionObserver === 'undefined');

    useEffect(() => {
        if (typeof IntersectionObserver === 'undefined' || !ref.current) return;
        const watch = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: '200px' });
        watch.observe(ref.current);

        return () => watch.disconnect();
    }, []);

    return [ref, seen];
}

export function Frame({ html, width, height, title, scroll }: { html: string; width: number; height: number; title: string; scroll?: boolean }) {
    const scale = width / 390;

    return (
        <div className="relative overflow-hidden" style={{ width, height, direction: 'ltr' }}>
            <iframe title={title} srcDoc={html} sandbox="allow-same-origin" tabIndex={scroll ? 0 : -1} onLoad={(e) => e.currentTarget.contentDocument?.addEventListener('click', (x) => x.preventDefault())} className={cn('absolute left-0 top-0 border-0', !scroll && 'pointer-events-none')} style={{ width: 390, height: height / scale, transform: `scale(${scale})`, transformOrigin: 'top left' }} />
        </div>
    );
}

export function Card({ design, name, query, on, onOpen, width = 150, height = 260, note }: { design: string; name: string; query: string; on: boolean; onOpen: () => void; width?: number; height?: number; note?: string }) {
    const t = useTranslate();
    const [ref, seen] = useSeen<HTMLButtonElement>();
    const { data, failed } = useTemplate(seen ? query : null);

    return (
        <button ref={ref} type="button" data-design={design} aria-pressed={on} onClick={onOpen} className={cn('flex min-w-0 shrink-0 flex-col items-center gap-2 rounded-[16px] border-[1.5px] bg-white p-2 font-semibold text-[#111]', width < 150 ? 'text-[13px]' : 'text-[14px]', on ? 'border-[#111]' : 'border-[#e8e8e8] hover:border-[#bdbdb8]')}>
            <span aria-hidden className="block overflow-hidden rounded-[10px] bg-[#f2f2f0]">
                {seen && data ? <Frame html={data.html} width={width} height={height} title={t(name)} /> : <span className="grid place-items-center" style={{ width, height }}>{failed ? <span className="px-2 text-[12px] text-[#62666d]">{t('تعذّر عرض المعاينة. حدّث الصفحة.')}</span> : <Loader2 className="size-4 animate-spin text-[#85888d]" />}</span>}
            </span>
            <span className="max-w-full truncate" style={{ maxWidth: width }}>{t(name)}</span>
            {note && <span className="-mt-1.5 text-[12px] font-normal text-[#62666d]">{t(note)}</span>}
        </button>
    );
}
/** كلُّ التصاميم، وما يناسب النشاطَ أوّلًا: يُقترح ولا يُحدّ */
export const arranged = (choices: Choices, kind: string) => [...choices.designs.filter((d) => d.kinds.includes(kind)), ...choices.designs.filter((d) => !d.kinds.includes(kind))];

interface Props {
    choices: Choices;
    kind: string;
    handle: string;
    /** ما يُعرض من تصاميم: أنشاطُ المتجر أم الكلّ */
    filter: string;
    onFilter: (kind: string) => void;
    /** زرّا الاختيار تحت التصميم المفتوح */
    actions: (design: string, template: Template | null) => React.ReactNode;
    /** تصميمُ الصفحة الآن */
    now?: string;
}
/** معرضُ التصاميم: يُتصفَّح مرسومًا ببيانات المتجر، ويُفتح الواحدُ كبيرًا على جوال، ويُرجع إلى غيره */
export default function Gallery({ choices, kind, handle, filter, onFilter, actions, now }: Props) {
    const t = useTranslate();
    const [open, setOpen] = useState<string | null>(null);
    const designs = arranged(choices, kind).filter((d) => filter === '' || d.kinds.includes(filter));
    const query = (design: string) => new URLSearchParams({ kind, design, handle }).toString();
    const current = open === BLANK ? { key: BLANK, name: 'صفحة فارغة' } : choices.designs.find((d) => d.key === open);
    const big = useTemplate(open ? query(open) : null);

    if (open && current) {
        return (
            <div className="flex flex-col items-center gap-4">
                <div className="flex w-full items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setOpen(null)}><ArrowRight className="ltr:rotate-180" />{t('كل التصاميم')}</Button>
                    <h3 className="text-[16px] font-bold text-[#111]">{t(current.name)}</h3>
                </div>
                <Device kind="phone" width={280} height={520} tilt>
                    {big.data ? <Frame key={open} html={big.data.html} width={280} height={520} title={t('معاينة الصفحة')} scroll /> : <span className="grid h-full place-items-center text-[13px] text-[#62666d]">{t(big.failed ? 'تعذّر عرض المعاينة. حدّث الصفحة.' : 'نجهّز المعاينة…')}</span>}
                </Device>
                {actions(open, big.data)}
            </div>
        );
    }

    return (
        <div className="space-y-3">
            <div role="group" aria-label={t('التصاميم حسب النشاط')} className="flex flex-wrap gap-1.5">
                {['', ...Object.keys(KIND_NAMES)].map((k) => (
                    <button key={k} type="button" aria-pressed={k === filter} onClick={() => onFilter(k)} className={cn('h-10 rounded-full border px-4 text-[13px] font-semibold touch:h-11', k === filter ? 'border-[#111] bg-[#111] text-white' : 'border-[#e0e0de] bg-white text-[#111]')}>{t(k ? CHIP[k] : 'الكل')}</button>
                ))}
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-3">
                <button type="button" data-design={BLANK} onClick={() => setOpen(BLANK)} className="flex flex-col items-center gap-2 rounded-[16px] border-[1.5px] border-dashed border-[#a9a9a5] bg-white p-2 text-[14px] font-semibold text-[#111]">
                    <span aria-hidden className="flex h-[260px] w-[150px] flex-col items-center gap-2 rounded-[10px] bg-[#f7f8f9] p-4"><i className="size-10 rounded-full bg-[#e4e4e1]" /><i className="h-2 w-16 rounded bg-[#e4e4e1]" /><i className="mt-3 h-7 w-full rounded-lg border border-dashed border-[#bdbdb8]" /><i className="h-7 w-full rounded-lg border border-dashed border-[#bdbdb8]" /></span>
                    {t('ابدأ بصفحة فارغة')}
                </button>
                {designs.map((d) => <Card key={d.key} design={d.key} name={d.name} query={query(d.key)} on={d.key === now} note={d.key === now ? 'تصميمك الآن' : undefined} onOpen={() => setOpen(d.key)} />)}
            </div>
        </div>
    );
}
