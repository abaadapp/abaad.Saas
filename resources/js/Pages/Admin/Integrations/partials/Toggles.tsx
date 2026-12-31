import { cn } from '@/lib/utils';

/** اختيارُ أكثر من واحد بأزرار */
export default function Toggles<V extends string | number>({ options, value, onChange, testId }: { options: { value: V; label: string }[]; value: V[]; onChange: (next: V[]) => void; testId: string }) {
    return (
        <div className="flex flex-wrap gap-1.5" data-testid={testId}>
            {options.map((o) => {
                const on = value.includes(o.value);

                return (
                    <button key={o.value} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
                        className={cn('rounded-full border px-3 py-1.5 text-[12px] font-medium touch:py-2.5', on ? 'border-[#111] bg-[#111] text-white' : 'border-[var(--ui-border,#e8e8e8)] text-[#111] hover:bg-[#fafafa]')}>
                        {o.label}
                    </button>
                );
            })}
        </div>
    );
}
