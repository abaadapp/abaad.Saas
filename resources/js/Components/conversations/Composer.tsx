import { type ReactNode, useRef } from 'react';
import { Paperclip, Send, X } from 'lucide-react';
import { Button } from '@/Components/ui/button';
import { useTranslate } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/**
 * المُحرِّر: [ مرفق ] [ نصّ ] [ إرسال ].
 *
 * عرضٌ لا بيانات: النصُّ والملفّاتُ والإرسالُ كلُّها بيد الصفحة. فالدعمُ
 * يرسل بـ`internal` ونافذةِ واتساب، والمبيعاتُ بـ`ai_model` و`ai_edited` —
 * ولا يعرف المُحرِّر أيًّا منهما. وما يُقال فوق الحقل (وضعُ الإرسال، حالُ
 * النافذة، سببُ الحجب) يمرّ في `above`.
 *
 * والإرسالُ بـ⌘/Ctrl+Enter لا بـEnter وحدها: من يكتب سطرين لا يريد أن
 * يخرج أوّلُهما قبل الثاني.
 */
export function MessageComposer({
    value,
    onChange,
    onSend,
    files,
    onAddFiles,
    onRemoveFile,
    accept,
    maxFiles,
    maxKb,
    processing,
    placeholder,
    tone = 'default',
    errors,
    above,
    trailing,
    disabled = false,
    allowFilesOnly = false,
    textOnly = false,
    testIds,
}: {
    value: string;
    onChange: (v: string) => void;
    onSend: () => void;
    files: File[];
    onAddFiles: (files: File[]) => void;
    onRemoveFile: (index: number) => void;
    accept: string;
    maxFiles: number;
    maxKb: number;
    processing: boolean;
    placeholder: string;
    tone?: 'default' | 'internal';
    errors?: { body?: string; files?: string };
    above?: ReactNode;
    trailing?: ReactNode;
    /** ما يمنع الإرسالَ قيل في `above` — فيُقفل الحقلُ والمرفقُ والزرّ معه */
    disabled?: boolean;
    /** ملفٌّ بلا نصّ ردٌّ يخرج — لصفحةٍ يقبل خادمُها ذلك */
    allowFilesOnly?: boolean;
    /** نصٌّ وإرسالٌ فقط — لا زرَّ مرفق، لمن لا يقبل خادمُه منه ملفًّا */
    textOnly?: boolean;
    testIds?: { body?: string; send?: string; files?: string };
}) {
    const t = useTranslate();
    const picker = useRef<HTMLInputElement>(null);
    const canSend = !disabled && !processing && (value.trim() !== '' || (allowFilesOnly && files.length > 0));

    return (
        <div className="shrink-0 bg-[var(--cv-bar,#f0f2f5)] px-3 py-2.5">
            {above}

            {files.length > 0 && (
                <ul className="mb-2 flex flex-wrap gap-1.5">
                    {files.map((f, i) => (
                        <li
                            key={`${f.name}-${i}`}
                            className="flex max-w-full items-center gap-1.5 rounded-[8px] bg-[var(--cv-field,#fff)] ps-2.5 pe-1 py-1 text-[12.5px] text-[var(--cv-ink,#111b21)] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]"
                        >
                            <Paperclip className="size-3.5 shrink-0 text-[var(--cv-icon,#54656f)]" />
                            <span className="min-w-0 truncate" dir="auto">
                                {f.name}
                            </span>
                            <button
                                type="button"
                                aria-label={t('إزالة')}
                                onClick={() => onRemoveFile(i)}
                                className="rounded-full p-0.5 text-[var(--cv-faint,#667781)] hover:bg-[#fee2e2] hover:text-[#b91c1c]"
                            >
                                <X className="size-3.5" />
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            <div className="flex items-end gap-2">
            <div
                className={cn(
                    'flex min-w-0 flex-1 items-end gap-1 rounded-[8px] px-1.5 py-[3px]',
                    tone === 'internal'
                        ? 'border border-[var(--cv-note-border,#f59e0b)] bg-[var(--cv-note,#fffbeb)] text-[var(--cv-note-ink,#111b21)]'
                        : 'bg-[var(--cv-field,#fff)] text-[var(--cv-ink,#111b21)]',
                )}
            >
                {!textOnly && (
                    <>
                    <input
                        ref={picker}
                        type="file"
                        multiple
                        className="hidden"
                        accept={accept}
                        data-testid={testIds?.files}
                        onChange={(e) => {
                            onAddFiles(Array.from(e.target.files ?? []));
                            e.target.value = '';
                        }}
                    />
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => picker.current?.click()}
                        disabled={disabled || files.length >= maxFiles}
                        aria-label={t('إرفاق ملف')}
                        className="text-[var(--cv-icon,#54656f)] hover:bg-transparent hover:text-[var(--cv-ink,#111b21)]"
                        title={t('حتى :n ملفات، :kb ميغابايت للملف', { n: maxFiles, kb: Math.round(maxKb / 1024) })}
                    >
                        <Paperclip />
                    </Button>
                    </>
                )}

                <textarea
                    rows={1}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && canSend) {
                            e.preventDefault();
                            onSend();
                        }
                    }}
                    placeholder={placeholder}
                    aria-label={placeholder}
                    disabled={disabled}
                    data-testid={testIds?.body}
                    dir="auto"
                    className="max-h-[min(10rem,calc((100dvh-var(--kb,0px))*0.28))] min-h-[40px] flex-1 resize-none self-center bg-transparent px-1.5 py-[9px] text-[15px] leading-[1.45] text-inherit outline-none placeholder:text-[var(--cv-faint,#667781)] field-sizing-content"
                />

                {trailing}
            </div>

                <Button
                    type="button"
                    size="icon"
                    onClick={onSend}
                    /* والضغطتان أمرٌ واحد: `processing` يُقفل الزرّ حتّى يعود الردّ */
                    disabled={!canSend}
                    data-testid={testIds?.send}
                    aria-label={t('إرسال')}
                    title={t('إرسال')}
                    className={cn(
                        'size-[46px] shrink-0 rounded-full disabled:opacity-60',
                        tone === 'internal'
                            ? 'bg-[#b45309] hover:bg-[#92400e]'
                            : 'bg-[var(--cv-accent,#00a884)] text-[var(--cv-accent-ink,#fff)] hover:bg-[var(--cv-accent-hover,#008f6f)]',
                    )}
                >
                    <Send className="size-5 rtl:-scale-x-100" />
                </Button>
            </div>

            {errors?.body && <p className="mt-1 text-[12px] text-[#b91c1c]">{errors.body}</p>}
            {errors?.files && <p className="mt-1 text-[12px] text-[#b91c1c]">{errors.files}</p>}
        </div>
    );
}
