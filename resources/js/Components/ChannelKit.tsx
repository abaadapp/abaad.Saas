import { ArrowRight, ChevronDown, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/**
 * قطعُ شاشات القناة — واتساب وإنستقرام بشكلٍ واحد: لوحٌ برأسٍ رماديّ، ومُنشئٌ بنصفين (الخطواتُ ثمّ هاتفٌ
 * يعرض ما يصل)، وجملةٌ يُضغط ما تحته خطٌّ فيها فتُفتح خياراتُها.
 */

export function Panel({ title, icon: Icon, action, className, children, testId }: {
    title: string;
    icon?: LucideIcon;
    action?: ReactNode;
    className?: string;
    children: ReactNode;
    testId?: string;
}) {
    const t = useTranslate();

    return (
        <section className={cn('flex min-w-0 flex-col rounded-[16px] border border-[var(--ui-border,#e8e8e8)] bg-[#f7f7f7]', className)} data-testid={testId}>
            <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 px-4 py-2">
                <h2 className="flex items-center gap-2 text-[14px] font-semibold text-[#111]">
                    {Icon && <Icon className="size-4 text-[#6b7280]" />}
                    {t(title)}
                </h2>
                {action}
            </div>
            <div className="min-w-0 flex-1 rounded-[15px] bg-white p-4 sm:p-6">{children}</div>
        </section>
    );
}

/** خطواتٌ مرقّمة — «طريقة العمل» وما ستطلبه Meta */
export function NumberedSteps({ steps, testId }: { steps: [title: string, line?: string][]; testId?: string }) {
    const t = useTranslate();

    return (
        <ol className="space-y-4" data-testid={testId}>
            {steps.map(([title, line], i) => (
                <li key={title} className="flex gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] border border-[var(--ui-border,#e8e8e8)] text-[12px] font-semibold tabular-nums text-[#111]">{i + 1}</span>
                    <div className="min-w-0 pt-0.5">
                        <p className={line ? 'text-[14px] font-semibold text-[#111]' : 'text-[13px] leading-relaxed text-[#374151]'}>{t(title)}</p>
                        {line && <p className="mt-0.5 text-[13px] leading-relaxed text-[#6b7280]">{t(line)}</p>}
                    </div>
                </li>
            ))}
        </ol>
    );
}

/** هاتفٌ يعرض ما يصل — والتبويباتُ تحته إن كان لما يُعرض أكثرُ من موضع */
export function PhoneFrame({ title, tabs, active, onTab, note, children, testId, label }: {
    title: ReactNode;
    tabs?: { key: string; label: string; icon: LucideIcon }[];
    active?: string;
    onTab?: (key: string) => void;
    note?: string;
    children: ReactNode;
    testId?: string;
    label: string;
}) {
    const t = useTranslate();

    return (
        <aside className="mx-auto w-full max-w-[330px]" data-testid={testId} aria-label={t(label)}>
            <div className="rounded-[44px] border border-[#e0e0e0] bg-white p-2 shadow-[0_1px_4px_rgba(0,0,0,0.06)]">
                <div className="flex h-[560px] flex-col overflow-hidden rounded-[36px] bg-[#fafafa]">
                    <div className="flex shrink-0 items-center justify-between bg-white px-6 pt-3" dir="ltr" aria-hidden>
                        <span className="text-[13px] font-semibold tabular-nums text-[#111]">9:41</span>
                        <span className="h-5 w-20 rounded-full bg-[#111]" />
                        <span className="h-2.5 w-5 rounded-[3px] border border-[#111] p-px"><span className="block h-full w-3/4 rounded-[1px] bg-[#111]" /></span>
                    </div>
                    <div className="shrink-0 border-b border-[#eee] bg-white px-4 py-3 text-[13px] font-semibold text-[#111]">{title}</div>
                    <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
                    <span className="mx-auto my-2 h-1 w-28 shrink-0 rounded-full bg-[#111]" aria-hidden />
                </div>
            </div>
            {tabs && (
                <div className="mt-4 flex rounded-[12px] border border-[var(--ui-border,#e8e8e8)] bg-[#f5f5f5] p-1" role="tablist">
                    {tabs.map(({ key, label: name, icon: Icon }) => (
                        <button key={key} type="button" role="tab" aria-selected={active === key} onClick={() => onTab?.(key)} data-testid={`preview-tab-${key}`}
                            className={cn('flex flex-1 items-center justify-center gap-1.5 rounded-[9px] px-2 py-1.5 text-[12px] font-medium touch:py-3', active === key ? 'bg-white text-[#111] shadow-sm' : 'text-[#6b7280] hover:text-[#111]')}>
                            <Icon className="size-3.5" />
                            {t(name)}
                        </button>
                    ))}
                </div>
            )}
            {note && <p className="mt-3 text-center text-[12px] leading-relaxed text-[#6b7280]">{t(note)}</p>}
        </aside>
    );
}

/** حرفُ الاسم في دائرة — لصورةٍ لا نعرفها */
export const Initial = ({ name, className }: { name: string; className?: string }) => (
    <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full bg-[#111] text-[12px] font-semibold text-white', className)} aria-hidden>{([...name.trim()][0] ?? '•').toUpperCase()}</span>
);

/** فقاعةُ محادثة — سوداءُ لمن كتب، ورماديّةٌ لما يصله */
export function Bubble({ from, children, testId }: { from: 'customer' | 'store'; children: ReactNode; testId?: string }) {
    return (
        <div data-testid={testId}
            className={cn('w-fit max-w-[88%] whitespace-pre-line break-words rounded-[14px] px-3 py-2 text-[13px] leading-relaxed', from === 'customer' ? 'rounded-es-[4px] bg-[#111] text-white' : 'ms-auto rounded-ee-[4px] bg-[#ececec] text-[#111]')}>
            {/* ‏‏والاتجاهُ للنصّ لا للفقاعة: ردٌّ عربيٌّ في واجهةٍ إنجليزيّة يُقرأ من يمينه */}
            <div dir="auto">{children}</div>
        </div>
    );
}

/** المُنشئ — رأسٌ فيه الرجوعُ والاسم، ثمّ الخطواتُ وقدمُها، وبجانبها ما يصل */
export function BuilderShell({ title, onBack, children, footer, preview, testId }: {
    title: string;
    onBack: () => void;
    children: ReactNode;
    footer: ReactNode;
    preview?: ReactNode;
    testId?: string;
}) {
    const t = useTranslate();

    // ‏‏يُفتح مكانَ الصفحة ويُغلق إليها — فيُبدأ من أعلاها في الحالين، ولا يُحفظ شيءٌ ولا يُرى
    useEffect(() => {
        window.scrollTo?.(0, 0);

        return () => window.scrollTo?.(0, 0);
    }, []);

    return (
        <div className="rounded-[16px] border border-[var(--ui-border,#e8e8e8)] bg-white" data-testid={testId}>
            <div className="flex items-center gap-2 border-b border-[var(--ui-border,#e8e8e8)] px-3 py-2.5">
                <button type="button" onClick={onBack} aria-label={t('رجوع')} data-testid="builder-back" className="flex size-9 items-center justify-center rounded-[10px] text-[#6b7280] hover:bg-[#f5f5f5] hover:text-[#111] touch:size-11">
                    <ArrowRight className="size-4 ltr:rotate-180" />
                </button>
                <h1 className="text-[15px] font-bold text-[#111]">{t(title)}</h1>
            </div>
            <div className={cn('grid', preview && 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]')}>
                <div className="flex min-w-0 flex-col">
                    <div className="flex-1 space-y-6 p-4 sm:p-6">{children}</div>
                    <div className="border-t border-[var(--ui-border,#e8e8e8)] px-4 py-3 sm:px-6">{footer}</div>
                </div>
                {preview && (
                    <div className="rounded-b-[16px] border-t border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] p-4 sm:p-6 lg:rounded-se-none lg:border-s lg:border-t-0">
                        <div className="lg:sticky lg:top-20">{preview}</div>
                    </div>
                )}
            </div>
        </div>
    );
}

/**
 * جملةٌ تُقرأ وتُغيَّر — «عندما [يعلّق أحد]» يُضغط ما تحته خطٌّ فتُفتح خياراتُها، وتُغلق حين يُختار واحد.
 */
export function SentencePicker<K extends string>({ lead, value, options, onChange, testId, optionTestId }: {
    lead: string;
    value: K;
    options: { value: K; label: string; hint?: string; icon?: LucideIcon }[];
    onChange: (next: K) => void;
    testId: string;
    optionTestId: (value: K) => string;
}) {
    const t = useTranslate();
    const [open, setOpen] = useState(false);
    const current = options.find((o) => o.value === value);

    return (
        <div>
            <button type="button" onClick={() => setOpen(! open)} aria-expanded={open} data-testid={testId} data-value={value}
                className="flex w-full items-center justify-between gap-3 py-1 text-start text-[17px] font-semibold text-[#111]">
                <span>{t(lead)} <span className="border-b border-dotted border-[#111]">{t(current?.label ?? '')}</span></span>
                <ChevronDown className={cn('size-4 shrink-0 text-[#6b7280]', open && 'rotate-180')} />
            </button>
            {open && (
                <div className="mt-2 divide-y divide-[#f0f0f0] overflow-hidden rounded-[14px] border border-[var(--ui-border,#e8e8e8)]" role="radiogroup" aria-label={t(lead)}>
                    {options.map(({ value: v, label, hint, icon: Icon }) => (
                        <button key={v} type="button" role="radio" aria-checked={v === value} data-testid={optionTestId(v)} onClick={() => { onChange(v); setOpen(false); }}
                            className={cn('flex w-full items-center gap-3 px-4 py-3 text-start hover:bg-[#fafafa]', v === value && 'bg-[#f7f7f7]')}>
                            {Icon && <Icon className="size-4 shrink-0 text-[#6b7280]" />}
                            <span className="min-w-0">
                                <span className="block text-[13px] font-semibold text-[#111]">{t(label)}</span>
                                {hint && <span className="mt-0.5 block text-[12px] leading-relaxed text-[#6b7280]">{t(hint)}</span>}
                            </span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

/** صفٌّ يُختار — مربّعٌ وعنوان، وما يخصّه تحته حين يُختار */
export function ChoiceRow({ on, label, hint, onClick, disabled, testId, children }: {
    on: boolean;
    label: string;
    hint?: string;
    onClick: () => void;
    disabled?: boolean;
    testId?: string;
    children?: ReactNode;
}) {
    const t = useTranslate();

    return (
        <div>
            <button type="button" role="radio" aria-checked={on} disabled={disabled} onClick={onClick} data-testid={testId}
                className="flex w-full items-start gap-3 px-4 py-3.5 text-start hover:bg-[#fafafa] disabled:opacity-50">
                <span className={cn('mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full border', on ? 'border-[#111]' : 'border-[#d1d5db]')}>
                    {on && <span className="size-2.5 rounded-full bg-[#111]" />}
                </span>
                <span className="min-w-0">
                    <span className="block text-[14px] font-medium text-[#111]">{t(label)}</span>
                    {hint && <span className="mt-0.5 block text-[12px] leading-relaxed text-[#6b7280]">{t(hint)}</span>}
                </span>
            </button>
            {on && children && <div className="px-4 pb-4">{children}</div>}
        </div>
    );
}

export const CHOICE_BOX = 'divide-y divide-[#f0f0f0] overflow-hidden rounded-[14px] border border-[var(--ui-border,#e8e8e8)]';
