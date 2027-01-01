import { createContext, type PointerEvent, useContext, useRef, useState } from 'react';
import { ImagePlus, Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/Components/ui/button';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { type Focus, inspect, placement, type Purpose, stored, upload, type Usage, weight } from './pictures';

/** أين تُقرأ صورُ الصفحة، وكم بقي من حصّتها */
export const Pictures = createContext<{ storage: string; usage: Usage | null; setUsage: (u: Usage) => void }>({ storage: '/storage/', usage: null, setUsage: () => {} });

export function UsageLine({ usage }: { usage: Usage | null }) {
    const t = useTranslate();
    if (!usage) return null;

    return <p className="text-[12px] text-[#62666d]">{t('الصور: :count من :most، :used من :all', { count: usage.count, most: usage.most, used: weight(usage.bytes, t), all: weight(usage.mostBytes, t) })}</p>;
}

/** منطقةُ الإفلات: سحبٌ أو اختيار. `many` تقبل عدّةَ صورٍ دفعةً */
export function Drop({ label, many, busy, onFiles }: { label: string; many?: boolean; busy?: boolean; onFiles: (files: File[]) => void }) {
    const t = useTranslate();
    const input = useRef<HTMLInputElement>(null);
    const [over, setOver] = useState(false);
    const take = (list: FileList | null) => list?.length && onFiles(many ? [...list] : [list[0]]);

    return (
        <div
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}
            className={cn('rounded-[12px] border border-dashed', over ? 'border-[#111] bg-[#f7f8f9]' : 'border-[#c9c9c5]')}
        >
            <button type="button" disabled={busy} onClick={() => input.current?.click()} className="flex min-h-[92px] w-full flex-col items-center justify-center gap-1 rounded-[12px] px-3 py-3 text-center">
                {busy ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <ImagePlus aria-hidden className="size-5" />}
                <span className="text-[13px] font-semibold text-[#111]">{t(busy ? 'نرفع صورتك…' : label)}</span>
                <span className="text-[12px] text-[#62666d]">{t('JPG أو PNG أو WebP. تُخفَّف وحدها قبل الرفع.')}</span>
            </button>
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple={many} className="sr-only" aria-label={t(label)} onChange={(e) => { take(e.target.files); e.target.value = ''; }} />
        </div>
    );
}

/** صورةُ مكانٍ واحد: ترفع وتُبدَّل وتُزال، وتُسحب نقطتُها المهمّة */
export default function ImageField({ label, purpose, path, focus, onChange }: { label: string; purpose: Purpose; path: string; focus?: Focus | null; onChange: (path: string, focus: Focus | null) => void }) {
    const t = useTranslate();
    const { storage, usage, setUsage } = useContext(Pictures);
    const [busy, setBusy] = useState(false);
    const [said, setSaid] = useState<{ text: string; wrong?: boolean } | null>(null);
    const frame = useRef<HTMLDivElement>(null);
    const fit = focus?.fit ?? (purpose === 'logo' ? 'contain' : 'cover');
    const put = async (files: File[]) => {
        setBusy(true);
        setSaid(null);
        try {
            const up = await upload(files[0], purpose);
            setUsage(up.usage);
            onChange(up.path, stored(up.focus));
            setSaid({ text: t('من :before إلى :after', { before: weight(up.before, t), after: weight(up.after, t) }) });
        } catch (e) {
            setSaid({ text: t((e as Error).message), wrong: true });
        }
        setBusy(false);
    };
    const drag = (e: PointerEvent) => {
        const box = frame.current?.getBoundingClientRect();
        if (!box || !box.width || !e.buttons) return;
        const percent = (v: number) => Math.max(0, Math.min(100, Math.round(v * 100)));
        onChange(path, stored({ x: percent((e.clientX - box.left) / box.width), y: percent((e.clientY - box.top) / box.height), fit, back: focus?.back }));
    };
    const automatic = async () => {
        const blob = await fetch(storage + path).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
        const facts = blob && (await inspect(blob));
        onChange(path, facts ? stored(placement(facts, purpose)) : null);
    };

    return (
        <div role="group" aria-label={t(label)} className="space-y-2">
            <p className="text-[13px] font-medium text-[#4b4b4b]">{t(label)}</p>
            {path && (
                <>
                    <div
                        ref={frame}
                        onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); drag(e); }}
                        onPointerMove={drag}
                        className={cn('relative mx-auto w-full cursor-crosshair touch-none overflow-hidden rounded-[12px] border border-[#e8e8e8] bg-[#f2f2f0]', purpose === 'cover' ? 'aspect-[16/9]' : 'aspect-square max-w-[180px]')}
                    >
                        <img src={storage + path} alt="" draggable={false} className={cn('pointer-events-none size-full', fit === 'contain' ? 'object-contain' : 'object-cover', focus?.back === 'dark' && 'bg-[#141516]', focus?.back === 'light' && 'bg-white')} style={{ objectPosition: `${focus?.x ?? 50}% ${focus?.y ?? 50}%` }} />
                        {fit === 'cover' && <span aria-hidden className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_#111]" style={{ left: `${focus?.x ?? 50}%`, top: `${focus?.y ?? 50}%` }} />}
                    </div>
                    <p className="text-[12px] text-[#62666d]">{t(fit === 'cover' ? 'اسحب على الصورة لتختار ما يبقى ظاهرًا منها.' : 'تُرى الصورة كاملة.')}</p>
                    <div className="flex flex-wrap gap-1.5">
                        {([['cover', 'تملأ المكان'], ['contain', 'تُرى كاملة']] as const).map(([k, name]) => (
                            <button key={k} type="button" aria-pressed={fit === k} onClick={() => onChange(path, stored({ x: focus?.x ?? 50, y: focus?.y ?? 50, fit: k, back: focus?.back }))} className={cn('h-9 rounded-[10px] border px-3 text-[13px] font-semibold touch:h-11', fit === k ? 'border-[#111] bg-[#111] text-white' : 'border-[#e0e0de] bg-white text-[#111]')}>{t(name)}</button>
                        ))}
                        <Button type="button" variant="ghost" size="sm" onClick={() => void automatic()}><RotateCcw />{t('تلقائي')}</Button>
                        <Button type="button" variant="ghost" size="sm" onClick={() => { setSaid(null); onChange('', null); }}><Trash2 />{t('أزل الصورة')}</Button>
                    </div>
                </>
            )}
            <Drop label={path ? 'بدّل الصورة' : 'ضع صورتك هنا'} busy={busy} onFiles={(f) => void put(f)} />
            {said && <p role={said.wrong ? 'alert' : 'status'} className={cn('text-[12px]', said.wrong ? 'text-[#b91c1c]' : 'text-[#047857]')}>{said.text}</p>}
            <UsageLine usage={usage} />
        </div>
    );
}
