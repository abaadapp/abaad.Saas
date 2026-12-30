import * as React from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { useTranslate } from '@/lib/i18n';
import { useAsciiDigits } from '@/lib/numerals';
import { cn } from '@/lib/utils';

/**
 * قوائمُ أبعاد وتقويمُه وألوانُه بدل نوافذ الجهاز (طلبُ المالك 2026-12-30: لا عجلةَ آيفون).
 *
 * والحقلُ الأصليُّ باقٍ تحتها بقيمته واسمه وتسميته وحدوده: ما يُختار يُكتب فيه ويُعلَن كما لو كتبه المستخدم، فلا
 * يتغيّر حفظٌ ولا تحقّقٌ ولا نموذج. وعلى الحاسوب يُكتب فيه التاريخُ بلوحة المفاتيح كما كان. وعلى اللمس لا يُلمس هو
 * (`inert`) كي لا يفتح الجهازُ نافذتَه، ويُلمس ما فوقه.
 */

type Native = HTMLInputElement | HTMLSelectElement;

/** ‏‏يكتب القيمةَ ويُعلنها — فيسمعها `onChange` في React كما يسمع يدَ المستخدم */
export function announce(el: Native, value: string): void {
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
}

const coarse = () => (typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)') : null);

/** ‏‏أجهازُ لمس؟ — كما يقوله `touch:` في التنسيق */
function useTouch(): boolean {
    return React.useSyncExternalStore(
        (tell) => {
            const m = coarse();
            m?.addEventListener?.('change', tell);

            return () => m?.removeEventListener?.('change', tell);
        },
        () => coarse()?.matches === true,
        () => false,
    );
}

/** ‏‏ما يخصّ موضعَ الحقل في الصفحة ينتقل إلى غلافه، وما يخصّ شكلَه يبقى عليه */
const PLACE = /^(?:[a-z0-9-]+:)*-?(?:m[trblsexy]?|w|min-w|max-w|flex|grow|shrink|basis|self|justify-self|col|row|order|size)(?:-|$)|^(?:[a-z0-9-]+:)*(?:block|inline-block|absolute|hidden)$/;

export function split(className = ''): { place: string; look: string } {
    const all = className.split(/\s+/).filter(Boolean);

    return { place: all.filter((c) => PLACE.test(c)).join(' '), look: all.filter((c) => ! PLACE.test(c)).join(' ') };
}

const locale = () => `${document.documentElement.lang || 'ar'}-u-nu-latn-ca-gregory`;
const pageDir = () => (document.documentElement.dir === 'ltr' ? 'ltr' : 'rtl');

/** ‏‏زرٌّ فوق الحقل يفتح نافذتَنا. على الحاسوب خفيٌّ عن القارئ الآليّ: الحقلُ نفسُه يُركَّز ويُفتح بالمفاتيح */
const Cover = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { touch: boolean }>(({ touch, className, ...props }, ref) => (
    <button ref={ref} type="button" tabIndex={touch ? undefined : -1} aria-hidden={touch ? undefined : true}
        className={cn('absolute cursor-pointer rounded-[10px] focus-visible:outline-2 focus-visible:outline-[rgba(17,17,17,0.35)] disabled:cursor-not-allowed', className)} {...props} />
));
Cover.displayName = 'Cover';

function Sheet({ children, className, onLeave, label }: { children: React.ReactNode; className?: string; onLeave: () => void; label?: string }) {
    return (
        <Popover.Portal>
            <Popover.Content sideOffset={6} collisionPadding={8} align="start" dir={pageDir()} aria-label={label} data-testid="device-free"
                onCloseAutoFocus={(e) => { e.preventDefault(); onLeave(); }}
                className={cn('z-[60] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto overscroll-contain rounded-[12px] border border-[var(--ui-border,#e8e8e8)] bg-white text-[#111] shadow-[0_8px_30px_rgba(0,0,0,0.10)] focus:outline-none', className)}>
                {children}
            </Popover.Content>
        </Popover.Portal>
    );
}

/** ‏‏تسميتُه بلا ما في الحقل نفسِه — فالحقلُ كثيرًا ما يكون داخل تسميته */
function labelOf(el: Native): string | undefined {
    const text = Array.from(el.labels?.[0]?.childNodes ?? []).filter((n) => ! n.contains(el)).map((n) => n.textContent ?? '').join(' ').trim();

    return text === '' ? undefined : text;
}

/** ‏‏الحقلُ وغلافُه: المرجعُ، والفتحُ بالمفاتيح، والتسميةُ على اللمس */
function useNative<T extends Native>(ref: React.ForwardedRef<T>, touch: boolean) {
    const own = React.useRef<T | null>(null);
    const [open, setOpen] = React.useState(false);
    const [name, setName] = React.useState<string>();
    const attach = React.useCallback((el: T | null) => {
        own.current = el;
        if (typeof ref === 'function') {
            ref(el);
        } else if (ref) {
            ref.current = el;
        }
    }, [ref]);

    React.useEffect(() => {
        const el = own.current;
        setName(touch && el ? (el.getAttribute('aria-label') ?? labelOf(el)) : undefined);
    }, [touch]);

    const leave = () => {
        const el = own.current;
        // ‏‏من ينتظر الخروجَ من الحقل ليحفظ يسمعه
        el?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        if (! touch) {
            el?.focus();
        }
    };

    const keys = (e: React.KeyboardEvent, more: string[]) => {
        if (! e.defaultPrevented && (more.includes(e.key) || e.key === 'F4' || (e.altKey && e.key === 'ArrowDown'))) {
            e.preventDefault();
            setOpen(true);
        }
    };

    return { own, attach, open, setOpen, name, leave, keys };
}

/* ───────────────────────────── القائمة ───────────────────────────── */

interface Row { value: string; label: string; disabled: boolean; group: string | null }

const rows = (el: HTMLSelectElement | null): Row[] => Array.from(el?.options ?? []).filter((o) => ! o.hidden).map((o) => ({
    value: o.value, label: o.label || o.text, disabled: o.disabled || (o.parentElement instanceof HTMLOptGroupElement && o.parentElement.disabled),
    group: o.parentElement instanceof HTMLOptGroupElement ? o.parentElement.label : null,
}));

/** ‏‏بديلُ `<select>` بخياراته ومزاياه نفسِها — يُكتب مكانه كما هو */
export const SelectBox = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, style, disabled, onKeyDown, children, ...props }, ref) => {
    const touch = useTouch();
    const { own, attach, open, setOpen, name, leave, keys } = useNative(ref, touch);
    const { place, look } = split(className);
    const list = React.useRef<HTMLDivElement>(null);
    const typed = React.useRef({ text: '', at: 0 });

    const move = (e: React.KeyboardEvent) => {
        const all = Array.from(list.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
        const at = all.indexOf(document.activeElement as HTMLButtonElement);
        const go = (i: number) => { e.preventDefault(); all[Math.max(0, Math.min(all.length - 1, i))]?.focus(); };

        if (e.key === 'ArrowDown') {
            go(at + 1);
        } else if (e.key === 'ArrowUp') {
            go(at - 1);
        } else if (e.key === 'Home') {
            go(0);
        } else if (e.key === 'End') {
            go(all.length - 1);
        } else if (e.key.length === 1 && e.key !== ' ' && ! e.ctrlKey && ! e.metaKey) {
            typed.current = { text: (e.timeStamp - typed.current.at < 800 ? typed.current.text : '') + e.key.toLowerCase(), at: e.timeStamp };
            const hit = all.findIndex((b) => (b.textContent ?? '').trim().toLowerCase().startsWith(typed.current.text));
            if (hit >= 0) {
                go(hit);
            }
        }
    };

    return (
        <Popover.Root open={open} onOpenChange={setOpen} modal>
            <Popover.Anchor asChild>
                <span className={cn('relative inline-block align-middle', place)} style={style}>
                    <select ref={attach} disabled={disabled} inert={touch} className={cn(look, 'w-full max-w-full appearance-none truncate pe-8')}
                        onKeyDown={(e) => { onKeyDown?.(e); keys(e, [' ', 'Enter']); }} {...props}>
                        {children}
                    </select>
                    <ChevronDown className="pointer-events-none absolute end-2.5 top-1/2 size-4 -translate-y-1/2 text-[#6b7280]" aria-hidden />
                    <Popover.Trigger asChild>
                        <Cover touch={touch} disabled={disabled} aria-label={name} className="inset-0 size-full" />
                    </Popover.Trigger>
                </span>
            </Popover.Anchor>
            {open && (
                <Sheet onLeave={leave} label={name} className="min-w-[max(var(--radix-popover-trigger-width),9rem)] max-w-[calc(100vw-1rem)] p-1.5">
                    <div ref={list} role="listbox" onKeyDown={move}>
                        {rows(own.current).map((r, i, all) => {
                            const on = r.value === own.current?.value;

                            return (
                                <React.Fragment key={`${i}-${r.value}`}>
                                    {r.group && r.group !== all[i - 1]?.group && <p className="px-3 pb-1 pt-2 text-[11px] font-semibold text-[#6b7280]">{r.group}</p>}
                                    <button type="button" role="option" aria-selected={on} disabled={r.disabled} autoFocus={on}
                                        onClick={() => { setOpen(false); if (own.current && ! on) { announce(own.current, r.value); } }}
                                        className={cn('flex w-full items-start gap-2 rounded-[8px] px-3 py-2 text-start text-sm leading-snug outline-none hover:bg-[#f2f2f0] focus:bg-[#f2f2f0] disabled:opacity-50 touch:py-3', on && 'font-semibold')}>
                                        <span className="min-w-0 flex-1 break-words">{r.label || '—'}</span>
                                        {on && <Check className="mt-0.5 size-4 shrink-0" />}
                                    </button>
                                </React.Fragment>
                            );
                        })}
                    </div>
                </Sheet>
            )}
        </Popover.Root>
    );
});
SelectBox.displayName = 'SelectBox';

/* ───────────────────────────── التاريخ والوقت ───────────────────────────── */

export type WhenType = 'date' | 'datetime-local' | 'time' | 'month';
export const isWhen = (type?: string): type is WhenType => type === 'date' || type === 'datetime-local' || type === 'time' || type === 'month';

const two = (n: number) => String(n).padStart(2, '0');
const ymd = (y: number, m: number, d: number) => `${String(y).padStart(4, '0')}-${two(m + 1)}-${two(d)}`;
const noon = (y: number, m: number, d = 1) => new Date(y, m, d, 12);
const say = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString(locale(), o);

/** ‏‏القيمةُ كما تُقرأ — «30 ديسمبر 2026» لا `2026-12-30` */
export function sayWhen(type: WhenType, value: string): string {
    if (value === '') {
        return '';
    }

    const d = new Date(type === 'time' ? `2026-01-01T${value}` : type === 'month' ? `${value}-01T12:00` : type === 'date' ? `${value}T12:00` : value);

    if (Number.isNaN(d.getTime())) {
        return value;
    }

    const time = () => d.toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' });

    return type === 'time' ? time()
        : type === 'month' ? say(d, { month: 'long', year: 'numeric' })
        : `${say(d, { day: 'numeric', month: 'long', year: 'numeric' })}${type === 'date' ? '' : ` · ${time()}`}`;
}

/** ‏‏خاناتُ الشهر: ما قبل أوّله من فراغ (الأسبوعُ من الأحد) ثمّ أيّامُه */
export const monthCells = (y: number, m: number): (number | null)[] => [
    ...Array.from({ length: noon(y, m).getDay() }, () => null),
    ...Array.from({ length: noon(y, m + 1, 0).getDate() }, (_, i) => i + 1),
];

const cell = (on: boolean, now = false) => cn(
    'flex h-9 items-center justify-center rounded-[8px] text-[13px] tabular-nums outline-none hover:bg-[#f2f2f0] focus-visible:bg-[#f2f2f0] disabled:pointer-events-none disabled:opacity-30 touch:h-11',
    now && ! on && 'font-bold ring-1 ring-inset ring-[#d1d5db]', on && 'bg-[#111] font-semibold text-white hover:bg-[#111] focus-visible:bg-[#111]',
);

function Days({ type, value, min, max, onPick }: { type: WhenType; value: string; min: string; max: string; onPick: (date: string) => void }) {
    const t = useTranslate();
    const today = new Date();
    const from = value !== '' ? value : min !== '' && min > ymd(today.getFullYear(), today.getMonth(), today.getDate()) ? min : '';
    const [y0, m0] = from !== '' ? from.split('-').map(Number) : [today.getFullYear(), today.getMonth() + 1];
    const [[y, m], turn] = React.useState<[number, number]>([y0, m0 - 1]);
    const [view, setView] = React.useState<'days' | 'months' | 'years'>(type === 'month' ? 'months' : 'days');
    const floor = Math.floor(y / 12) * 12;
    const out = (a: string, b: string) => (min !== '' && b < min) || (max !== '' && a > max);
    const step = (n: number) => {
        const d = noon(view === 'days' ? y : y + n * (view === 'years' ? 12 : 1), view === 'days' ? m + n : m);
        turn([d.getFullYear(), d.getMonth()]);
    };
    const nav = 'flex size-9 items-center justify-center rounded-[8px] text-[#6b7280] hover:bg-[#f2f2f0] hover:text-[#111] touch:size-11';

    return (
        <div>
            <div className="mb-1 flex items-center justify-between">
                <button type="button" className={nav} onClick={() => step(-1)} aria-label={t('السابق')}><ChevronLeft className="size-4 rtl:rotate-180" /></button>
                <button type="button" onClick={() => setView(view === 'days' ? 'months' : view === 'months' ? 'years' : type === 'month' ? 'months' : 'days')} data-testid="when-title"
                    className="rounded-[8px] px-3 py-1.5 text-[14px] font-semibold hover:bg-[#f2f2f0] touch:py-3">
                    {view === 'days' ? say(noon(y, m), { month: 'long', year: 'numeric' }) : view === 'months' ? y : `${floor} – ${floor + 11}`}
                </button>
                <button type="button" className={nav} onClick={() => step(1)} aria-label={t('التالي')}><ChevronRight className="size-4 rtl:rotate-180" /></button>
            </div>
            {view === 'days' && (
                <div className="grid grid-cols-7 gap-0.5" data-testid="when-days">
                    {Array.from({ length: 7 }, (_, i) => <span key={i} className="py-1 text-center text-[11px] text-[#9ca3af]">{say(noon(2026, 1, 1 + i), { weekday: 'short' }).replace(/^ال/u, '')}</span>)}
                    {monthCells(y, m).map((d, i) => {
                        if (d === null) {
                            return <span key={`b${i}`} />;
                        }

                        const at = ymd(y, m, d);

                        return (
                            <button key={at} type="button" disabled={out(at, at)} aria-pressed={at === value} aria-label={say(noon(y, m, d), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                                data-day={at} onClick={() => onPick(at)} className={cell(at === value, at === ymd(today.getFullYear(), today.getMonth(), today.getDate()))}>
                                {d}
                            </button>
                        );
                    })}
                </div>
            )}
            {view === 'months' && (
                <div className="grid grid-cols-3 gap-1">
                    {Array.from({ length: 12 }, (_, i) => (
                        <button key={i} type="button" disabled={out(ymd(y, i, 1).slice(0, type === 'month' ? 7 : 10), ymd(y, i, 31).slice(0, type === 'month' ? 7 : 10))}
                            className={cell(value.slice(0, 7) === ymd(y, i, 1).slice(0, 7))}
                            onClick={() => { if (type === 'month') { onPick(ymd(y, i, 1).slice(0, 7)); } else { turn([y, i]); setView('days'); } }}>
                            {say(noon(y, i), { month: 'long' })}
                        </button>
                    ))}
                </div>
            )}
            {view === 'years' && (
                <div className="grid grid-cols-3 gap-1">
                    {Array.from({ length: 12 }, (_, i) => floor + i).map((n) => (
                        <button key={n} type="button" className={cell(n === Number(value.slice(0, 4)))} disabled={out(`${n}-01-01`, `${n}-12-31`)} onClick={() => { turn([n, m]); setView('months'); }}>{n}</button>
                    ))}
                </div>
            )}
        </div>
    );
}

function Clocks({ value, onPick }: { value: string; onPick: (time: string) => void }) {
    const t = useTranslate();
    const [h, m] = value !== '' ? value.split(':').map(Number) : [-1, -1];
    const set = (hour: number, minute: number) => onPick(`${two(hour)}:${two(minute)}`);
    const pm = h >= 12;

    return (
        <div className="space-y-2" data-testid="when-time" dir="ltr">
            <div className="grid grid-cols-6 gap-1" role="group" aria-label={t('الساعة')}>
                {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => (
                    <button key={n} type="button" aria-pressed={h >= 0 && h % 12 === n % 12} className={cell(h >= 0 && h % 12 === n % 12)} onClick={() => set((n % 12) + (pm ? 12 : 0), Math.max(m, 0))}>{n}</button>
                ))}
            </div>
            <div className="grid grid-cols-6 gap-1 border-t border-[#f0f0f0] pt-2" role="group" aria-label={t('الدقائق')}>
                {Array.from({ length: 12 }, (_, i) => i * 5).map((n) => (
                    <button key={n} type="button" aria-pressed={m === n} className={cell(m === n)} onClick={() => set(Math.max(h, 0), n)}>:{two(n)}</button>
                ))}
            </div>
            <div className="grid grid-cols-2 gap-1 border-t border-[#f0f0f0] pt-2">
                {[false, true].map((late) => (
                    <button key={String(late)} type="button" aria-pressed={h >= 0 && pm === late} className={cell(h >= 0 && pm === late)} onClick={() => set((Math.max(h, 0) % 12) + (late ? 12 : 0), Math.max(m, 0))}>{t(late ? 'مساءً' : 'صباحًا')}</button>
                ))}
            </div>
        </div>
    );
}

const clock = () => { const n = new Date(); return `${two(n.getHours())}:${two(n.getMinutes())}`; };
const thisDay = () => { const n = new Date(); return ymd(n.getFullYear(), n.getMonth(), n.getDate()); };

/** ‏‏حقلُ تاريخٍ أو وقت — يرسمه `Input` وحده حين يكون نوعُه كذلك، فلا يُنادى من شاشة */
export const WhenInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { type: WhenType }>(
    ({ type, className, style, dir, disabled, readOnly, required, onKeyDown, onInput, ...props }, ref) => {
        const t = useTranslate();
        const touch = useTouch();
        const { own, attach, open, setOpen, name, leave, keys } = useNative(ref, touch);
        const { place, look } = split(className);
        // ‏‏واليومُ والساعةُ معًا أطولُ من شاشة الهاتف — فاليومُ أوّلًا ثمّ تُفتح الساعة
        const [part, setPart] = React.useState<'day' | 'time'>('day');
        const [typed, setTyped] = React.useState(String(props.defaultValue ?? ''));
        const value = props.value === undefined ? typed : String(props.value ?? '');
        const min = String(props.min ?? '');
        const max = String(props.max ?? '');
        const off = disabled || readOnly;
        const Icon = type === 'time' ? Clock : Calendar;

        const write = (next: string, done = false) => {
            if (own.current) {
                announce(own.current, next !== '' && min !== '' && next < min ? min : next !== '' && max !== '' && next > max ? max : next);
            }
            if (done) {
                setOpen(false);
            }
        };
        const [date, time] = type === 'datetime-local' ? [value.slice(0, 10), value.slice(11, 16)] : type === 'time' ? ['', value.slice(0, 5)] : [value, ''];
        const now = type === 'time' ? clock() : type === 'month' ? thisDay().slice(0, 7) : type === 'date' ? thisDay() : `${thisDay()}T${clock()}`;
        const nowFits = (min === '' || now >= min) && (max === '' || now <= max);

        return (
            <Popover.Root open={open} onOpenChange={(o) => { setPart('day'); setOpen(o); }} modal>
                <Popover.Anchor asChild>
                    <span className={cn('relative block w-full min-w-0', place)} style={style} dir="ltr">
                        <input ref={attach} type={type} dir={dir ?? 'ltr'} disabled={disabled} readOnly={readOnly} inert={touch}
                            // ‏‏حقلٌ لا يُلمس لا يستطيع المتصفّحُ أن يقف عنده ليطلبه، فيسكت الزرُّ بلا سبب — والخادمُ يطلبه بكلمته
                            required={required && ! touch}
                            onInput={(e) => { setTyped(e.currentTarget.value); onInput?.(e); }}
                            onKeyDown={(e) => { onKeyDown?.(e); if (! off) { keys(e, [' ']); } }}
                            className={cn(look, 'w-full min-w-0 [&::-webkit-calendar-picker-indicator]:hidden', ! off && ! touch && 'pe-9', touch && 'text-transparent [&::-webkit-date-and-time-value]:text-transparent [&::-webkit-datetime-edit]:text-transparent')}
                            {...props} />
                        {! (off && ! touch) && (
                            <Popover.Trigger asChild>
                                <Cover touch={touch} disabled={off} aria-label={touch ? [name, sayWhen(type, value)].filter(Boolean).join(': ') : undefined} dir={touch ? pageDir() : undefined}
                                    className={touch ? 'inset-0 flex size-full items-center justify-between gap-2 px-3 text-start text-sm' : 'inset-y-0 end-0 flex w-9 items-center justify-center text-[#6b7280] hover:text-[#111]'}>
                                    {touch && <span className={cn('min-w-0 truncate', value === '' && 'text-[#9ca3af]')}>{sayWhen(type, value) || t(type === 'time' ? 'اختر الوقت' : 'اختر التاريخ')}</span>}
                                    <Icon className="size-4 shrink-0" />
                                </Cover>
                            </Popover.Trigger>
                        )}
                    </span>
                </Popover.Anchor>
                {open && (
                    <Sheet onLeave={leave} label={name} className="w-[min(20rem,calc(100vw-1rem))] p-3">
                        {type === 'datetime-local' && (
                            <div className="mb-2 grid grid-cols-2 gap-1 rounded-[10px] bg-[#f5f5f5] p-1" role="tablist">
                                {(['day', 'time'] as const).map((k) => (
                                    <button key={k} type="button" role="tab" aria-selected={part === k} onClick={() => setPart(k)} data-testid={`when-part-${k}`}
                                        className={cn('truncate rounded-[8px] px-2 py-1.5 text-[13px] font-semibold touch:py-3', part === k ? 'bg-white shadow-sm' : 'text-[#6b7280]')}>
                                        {k === 'day' ? sayWhen('date', date) || t('التاريخ') : sayWhen('time', time) || t('الوقت')}
                                    </button>
                                ))}
                            </div>
                        )}
                        {type !== 'time' && (type !== 'datetime-local' || part === 'day') && <Days type={type} value={date} min={min.slice(0, type === 'month' ? 7 : 10)} max={max.slice(0, type === 'month' ? 7 : 10)} onPick={(d) => { if (type === 'datetime-local') { write(`${d}T${time || clock()}`); setPart('time'); } else { write(d, true); } }} />}
                        {(type === 'time' || (type === 'datetime-local' && part === 'time')) && <Clocks value={time} onPick={(c) => write(type === 'time' ? c : `${date || thisDay()}T${c}`)} />}
                        <div className="mt-2 flex items-center justify-between border-t border-[#f0f0f0] pt-2 text-[13px] font-semibold">
                            <span className="flex gap-1">
                                {nowFits && <button type="button" className="rounded-[8px] px-2.5 py-1.5 hover:bg-[#f2f2f0] touch:py-3" onClick={() => write(now, type !== 'datetime-local')} data-testid="when-now">{t(type === 'date' ? 'هذا اليوم' : type === 'month' ? 'هذا الشهر' : 'الوقت الآن')}</button>}
                                {! required && value !== '' && <button type="button" className="rounded-[8px] px-2.5 py-1.5 text-[#6b7280] hover:bg-[#f2f2f0] touch:py-3" onClick={() => write('', true)} data-testid="when-clear">{t('مسح')}</button>}
                            </span>
                            <button type="button" className="rounded-[8px] bg-[#111] px-3 py-1.5 text-white touch:py-3" onClick={() => setOpen(false)}>{t('تم')}</button>
                        </div>
                    </Sheet>
                )}
            </Popover.Root>
        );
    },
);
WhenInput.displayName = 'WhenInput';

/* ───────────────────────────── اللون ───────────────────────────── */

const SWATCHES = ['#111111', '#4b5563', '#9ca3af', '#ffffff', '#7f1d1d', '#dc2626', '#ea580c', '#f59e0b', '#facc15', '#65a30d', '#059669', '#0d9488', '#0891b2', '#2563eb', '#1e3a8a', '#7c3aed', '#c026d3', '#db2777', '#d9a5b3', '#92400e', '#d6b98c'];

export function toHsl(hex: string): [number, number, number] {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    const l = max - d / 2;
    const h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;

    return [Math.round((h * 60 + 360) % 360), d === 0 ? 0 : Math.round((d / (1 - Math.abs(2 * l - 1))) * 100), Math.round(l * 100)];
}

export function toHex(h: number, s: number, l: number): string {
    const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
    const f = (n: number) => {
        const k = (n + h / 30) % 12;

        return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
    };

    return `#${f(0)}${f(8)}${f(4)}`;
}

/** ‏‏مؤشّرٌ يُسحب — ولكلّ حقلٍ حارسُ أرقامه، كسائر حقول النظام */
function Slide({ max, value, label, background, onChange }: { max: number; value: number; label: string; background: string; onChange: (n: number) => void }) {
    const attach = useAsciiDigits<HTMLInputElement>();

    return (
        <input ref={attach} type="range" min={0} max={max} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} style={{ background }}
            className="block h-3 w-full cursor-pointer appearance-none rounded-full touch:h-5 [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#111] [&::-webkit-slider-thumb]:bg-white" />
    );
}

function Sliders({ value, onPick }: { value: string; onPick: (hex: string) => void }) {
    const t = useTranslate();
    // ‏‏الرماديُّ لا درجةَ له: لو قُرئت من اللون بعد كلّ حركةٍ لعاد المؤشّرُ إلى الصفر
    const [hsl, setHsl] = React.useState(() => toHsl(value));
    const [text, setText] = React.useState(value);
    // ‏‏رمزُ اللون يُكتب بلوحةٍ عربيّة كذلك: «#٧c٣aed»
    const attach = useAsciiDigits<HTMLInputElement>();
    const change = (i: number, n: number) => {
        const next = hsl.map((x, j) => (j === i ? n : x)) as [number, number, number];
        setHsl(next);
        setText(toHex(...next));
        onPick(toHex(...next));
    };
    const [h, s, l] = hsl;

    return (
        <div className="space-y-3" dir="ltr">
            {([['اللون', 360, 'linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)'], ['التشبّع', 100, `linear-gradient(to right,${toHex(h, 0, l)},${toHex(h, 100, l)})`], ['الإضاءة', 100, `linear-gradient(to right,#000,${toHex(h, s, 50)},#fff)`]] as const).map(([label, max, background], i) => (
                <Slide key={label} max={max} value={hsl[i]} label={t(label)} background={background} onChange={(n) => change(i, n)} />
            ))}
            <div className="grid grid-cols-7 gap-1.5">
                {SWATCHES.map((c) => (
                    <button key={c} type="button" aria-label={c} aria-pressed={c === value} onClick={() => { setHsl(toHsl(c)); setText(c); onPick(c); }} style={{ background: c }}
                        className={cn('aspect-square rounded-[8px] border border-[#e5e7eb]', c === value && 'ring-2 ring-[#111] ring-offset-1')} />
                ))}
            </div>
            <input ref={attach} value={text} aria-label={t('رمز اللون')} maxLength={7} className="h-9 w-full rounded-[8px] border border-[#e8e8e8] px-2 font-mono text-[13px] focus:outline-none touch:h-11 touch:text-base"
                onChange={(e) => { setText(e.target.value); if (/^#[0-9a-f]{6}$/i.test(e.target.value)) { setHsl(toHsl(e.target.value)); onPick(e.target.value.toLowerCase()); } }} />
        </div>
    );
}

/** ‏‏بديلُ `<input type="color">` */
export const ColorBox = React.forwardRef<HTMLInputElement, Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value'> & { value: string }>(({ className, disabled, value, ...props }, ref) => {
    const touch = useTouch();
    const { own, attach, open, setOpen, name, leave, keys } = useNative(ref, touch);
    const { place, look } = split(className);

    return (
        <Popover.Root open={open} onOpenChange={setOpen} modal>
            <Popover.Anchor asChild>
                <span className={cn('relative inline-block align-middle', place)}>
                    <input ref={attach} type="color" value={value} disabled={disabled} inert={touch} className={cn('block h-full w-full', look)} onKeyDown={(e) => keys(e, [' ', 'Enter'])} {...props} />
                    <Popover.Trigger asChild><Cover touch={touch} disabled={disabled} aria-label={name} className="inset-0 size-full" /></Popover.Trigger>
                </span>
            </Popover.Anchor>
            {open && <Sheet onLeave={leave} label={name} className="w-[min(17rem,calc(100vw-1rem))] p-3"><Sliders value={value} onPick={(c) => own.current && announce(own.current, c)} /></Sheet>}
        </Popover.Root>
    );
});
ColorBox.displayName = 'ColorBox';
