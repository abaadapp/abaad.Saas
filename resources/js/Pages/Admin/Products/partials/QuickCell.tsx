import { useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import { toast } from 'sonner';
import { useAsciiDigits } from '@/lib/numerals';
import { cn } from '@/lib/utils';

interface Props {
    id: number;
    field: 'price' | 'quantity';
    value: number;
    /** ما يُعرض حين لا يكون الحقل قيد التحرير */
    display: string;
    className?: string;
    /** يُقال للصفحة إنّ خليّةً مفتوحة — فلا تُحدّث صفوفَها تحت يد من يكتب */
    onEditing?: (open: boolean) => void;
}

/**
 * خليةٌ تُحرَّر في مكانها.
 *
 * جردُ عشرين صنفًا كان أربعين نقرة: فتحُ صفحة الصنف، تعديل، حفظ، رجوع —
 * لكلٍّ منها. والرقم هنا يُنقر فيصير حقلًا، ويُحفظ بـEnter أو بمغادرته.
 *
 * ولا يُرسَل شيء إن لم تتغيّر القيمة: نقرةٌ بالخطأ ثم خروجٌ لا تكتب سطرًا في
 * سجلّ النشاط ولا تُحدّث الصفحة.
 */
export default function QuickCell({ id, field, value, display, className, onEditing }: Props) {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(String(value));
    const input = useRef<HTMLInputElement>(null);
    // الأرقام تُكتب إنجليزيّة هنا كما في بقيّة الحقول — والحارس من مصدره الواحد
    const attach = useAsciiDigits<HTMLInputElement>(input);

    /*
     * والحفظُ مرّةً واحدة مهما تعدّدت أبوابُه.
     *
     * الخليّة تحفظ بـEnter وبمغادرة الحقل. وصارت Enter على الأجهزة اللمسية
     * تُنهي التركيز أيضًا لتُغلق لوحةَ المفاتيح (انظر `lib/enter-key`) —
     * فتمرّ الضغطةُ الواحدة بالبابين: `onKeyDown` ثمّ `onBlur`. وقِيس ذلك
     * فخرج **طلبان** على مسار الحفظ السريع: سطران في سجلّ النشاط عن تعديلٍ
     * واحد، وتسابقٌ على الكميّة نفسها.
     *
     * ومنعُ الافتراضيّ في `onKeyDown` كان يحلّها ويُبقي اللوحةَ مفتوحة — وهو
     * ما جئنا نُصلحه. فالقفلُ على الحفظ نفسه: جلسةُ تحريرٍ واحدة، إرسالٌ
     * واحد، ويُفتح القفل حين تُفتح الخليّة من جديد.
     */
    const sent = useRef(false);

    /*
     * والمقارنةُ بما فُتحت عليه الخليّة لا بما صار إليه الرقم.
     *
     * فُتحت على 5 وبيعت واحدةٌ فصار 4 والحقلُ مفتوح: من خرج بلا أن يكتب شيئًا
     * كان «5 ≠ 4» يحفظ الخمسة — تسويةٌ تمحو البيعة من الرفّ ولم يطلبها أحد.
     */
    const opened = useRef(value);

    const open = () => {
        opened.current = value;
        setDraft(String(value));
        setEditing(true);
    };

    // تُقال للصفحة بابًا واحدًا: خليّةٌ تختفي وهي مفتوحة (تنقّلٌ، حذفُ الصنف) كخليّةٍ أُغلقت
    useEffect(() => {
        if (!editing) return;
        onEditing?.(true);

        return () => onEditing?.(false);
    }, [editing, onEditing]);

    useEffect(() => {
        if (editing) {
            sent.current = false;
            input.current?.focus();
            input.current?.select();
        }
    }, [editing]);

    // القيمة قد تتغيّر من الخادم (تغذية المخزون الحيّة) بينما الحقل مغلق
    useEffect(() => {
        if (!editing) setDraft(String(value));
    }, [value, editing]);

    const commit = () => {
        if (sent.current) {
            return;
        }

        sent.current = true;
        setEditing(false);
        const next = Number(draft);

        if (!Number.isFinite(next) || next < 0 || next === opened.current) {
            setDraft(String(value));

            return;
        }

        router.patch(route('admin.products.quick', id), { [field]: next }, {
            preserveScroll: true,
            preserveState: true,
            onError: (errors) => {
                setDraft(String(value));
                // رقمٌ يعود كما كان بلا كلمةٍ يُقرأ «حُفظ»
                toast.error(Object.values(errors)[0]);
            },
        });
    };

    if (!editing) {
        return (
            <button
                type="button"
                onClick={open}
                className={cn(
                    'rounded-[6px] px-1.5 py-0.5 tabular-nums transition-colors hover:bg-[#f2f2f0]',
                    className,
                )}
            >
                {display}
            </button>
        );
    }

    /*
     * حقلُ السعر نصٌّ بلوحةٍ عشريّة كما في `Input`: حقلُ الأرقام يرفض «4.»
     * فيُفرغ نفسه، فلا سبيل إلى وضع نقطةٍ مكان الفاصلة العربية. والكميّةُ
     * تبقى حقلَ أرقام — لا كسورَ فيها.
     */
    return (
        <input
            ref={attach}
            type={field === 'price' ? 'text' : 'number'}
            inputMode={field === 'price' ? 'decimal' : undefined}
            dir="ltr"
            step={field === 'price' ? '0.001' : '1'}
            min="0"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
                if (e.key === 'Enter') commit();
                if (e.key === 'Escape') {
                    setDraft(String(value));
                    setEditing(false);
                }
            }}
            className="w-24 rounded-[6px] border border-[#111] px-1.5 py-0.5 text-end tabular-nums outline-none"
        />
    );
}
