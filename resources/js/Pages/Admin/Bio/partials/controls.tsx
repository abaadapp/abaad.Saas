import { type ReactNode, useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import Field from '@/Components/Field';
import { ColorBox } from '@/Components/ui/device-free';
import { Input, Textarea } from '@/Components/ui/input';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** يتبدّل ترتيبُ الشاشة لا عرضُها وحده، فلا تكفيه أصنافُ Tailwind */
export function useWide(query: string): boolean {
    const ask = () => typeof window.matchMedia !== 'function' || window.matchMedia(query).matches;
    const [wide, setWide] = useState(ask);

    useEffect(() => {
        if (typeof window.matchMedia !== 'function') return;
        const m = window.matchMedia(query);
        const on = () => setWide(m.matches);
        on();
        m.addEventListener('change', on);

        return () => m.removeEventListener('change', on);
    }, [query]);

    return wide;
}

export function Text({ label, value, onChange, error, hint, area, ltr, max, id, onBlur, placeholder }: { label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string; area?: boolean; ltr?: boolean; max: number; id: string; onBlur?: () => void; placeholder?: string }) {
    const Box = area ? Textarea : Input;

    return (
        <Field label={label} htmlFor={id} error={error} hint={hint}>
            <Box id={id} value={value} maxLength={max} dir={ltr ? 'ltr' : undefined} placeholder={placeholder} aria-invalid={!!error} onBlur={onBlur} onChange={(e: { target: { value: string } }) => onChange(e.target.value)} />
        </Field>
    );
}

export function Choice({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
    const t = useTranslate();

    return (
        <div role="group" aria-label={t(label)} className="space-y-1.5">
            <p className="text-[13px] font-medium text-[#4b4b4b]">{t(label)}</p>
            <div className="flex gap-1.5">
                {options.map(([key, name]) => (
                    <button key={key} type="button" aria-pressed={key === value} onClick={() => onChange(key)} className={cn('h-10 min-w-0 flex-1 rounded-[10px] border px-1 text-[13px] font-semibold touch:h-11', key === value ? 'border-[#111] bg-[#111] text-white' : 'border-[#e0e0de] bg-white text-[#111] hover:bg-[#fafafa]')}>
                        {t(name)}
                    </button>
                ))}
            </div>
        </div>
    );
}

export function Colors({ label, value, own, options, onChange }: { label: string; value: string | null; own: string; options: [string, string][]; onChange: (v: string | null) => void }) {
    const t = useTranslate();
    const custom = value !== null && !options.some(([c]) => c === value);
    const dot = (on: boolean) => cn('grid size-8 place-items-center rounded-full border border-black/15 touch:size-11', on && 'outline-2 outline-offset-2 outline-[#111]');

    return (
        <div role="group" aria-label={t(label)} className="space-y-1.5">
            <p className="text-[13px] font-medium text-[#4b4b4b]">{t(label)}</p>
            <div className="flex flex-wrap items-center gap-2">
                <button type="button" aria-label={t('لون المظهر')} title={t('لون المظهر')} aria-pressed={value === null} onClick={() => onChange(null)} className={dot(value === null)} style={{ background: `linear-gradient(135deg, ${own} 50%, #dcdcdc 50%)` }} />
                {options.map(([c, name]) => (
                    <button key={c} type="button" aria-label={t(name)} title={t(name)} aria-pressed={c === value} onClick={() => onChange(c)} className={dot(c === value)} style={{ background: c }} />
                ))}
                <span className={cn('overflow-hidden rounded-[10px]', custom && 'outline-2 outline-offset-2 outline-[#111]')}>
                    <ColorBox aria-label={t('لون آخر')} value={value ?? own} onChange={(e) => onChange(e.target.value)} className="h-8 w-12 cursor-pointer rounded-[10px] border border-[#e0e0de] bg-white p-1 touch:h-11" />
                </span>
            </div>
        </div>
    );
}

export function Note({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className="rounded-[10px] bg-[#f7f8f9] px-3.5 py-2.5">
            <p className="text-[14px] font-semibold text-[#111]">{title}</p>
            <p className="text-[13px] text-[#62666d]">{children}</p>
        </div>
    );
}

export const Tick = ({ on }: { on: boolean }) => (
    <span aria-hidden className={cn('grid size-[18px] shrink-0 place-items-center rounded-[5px] border-[1.5px]', on ? 'border-[#111] bg-[#111] text-white' : 'border-[#b9bbbf] bg-white')}>{on && <Check className="size-3" strokeWidth={3} />}</span>
);
