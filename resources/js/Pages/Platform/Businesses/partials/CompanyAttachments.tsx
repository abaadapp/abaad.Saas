import { useRef, useState } from "react";
import { router } from "@inertiajs/react";
import { Paperclip, Trash2 } from "lucide-react";
import { useConfirm } from "@/Components/ConfirmDialog";
import { Button } from "@/Components/ui/button";
import { Input } from "@/Components/ui/input";
import { useTranslate } from "@/lib/i18n";

export interface CompanyAttachment {
    id: number;
    name: string;
    size: number | null;
    mime: string | null;
    note: string | null;
    by: string | null;
    at: string | null;
    url: string;
}

const MAX = 10 * 1024 * 1024;
const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx";

function size(bytes: number | null) {
    if (!bytes) return "—";
    return bytes >= 1048576
        ? `${(bytes / 1048576).toFixed(1)} MB`
        : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default function CompanyAttachments({
    businessId,
    items,
}: {
    businessId: number;
    items: CompanyAttachment[];
}) {
    const t = useTranslate();
    const input = useRef<HTMLInputElement>(null);
    const [file, setFile] = useState<File | null>(null);
    const [note, setNote] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [ask, dialog] = useConfirm();

    const pick = (f: File | null) => {
        setError(null);
        if (f && f.size > MAX) {
            setError(t("الحجم الأقصى 10 ميغابايت."));
            setFile(null);
            if (input.current) input.current.value = "";
            return;
        }
        setFile(f);
    };

    const upload = () => {
        if (!file) return;
        setBusy(true);
        router.post(
            route("super-admin.businesses.attachments.store", businessId),
            { file, note },
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => {
                    setFile(null);
                    setNote("");
                    if (input.current) input.current.value = "";
                },
                onError: (e) => setError(Object.values(e)[0] as string),
                onFinish: () => setBusy(false),
            },
        );
    };

    return (
        <div className="space-y-5 p-5">
            {items.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#9ca3af]">
                    {t("لا مرفقات لهذه الشركة بعد")}
                </p>
            ) : (
                <ul className="divide-y divide-[var(--ui-border,#e8e8e8)] rounded-[12px] border border-[var(--ui-border,#e8e8e8)]">
                    {items.map((a) => (
                        <li
                            key={a.id}
                            className="flex flex-wrap items-center justify-between gap-3 p-3"
                        >
                            <div className="min-w-0">
                                <a
                                    href={a.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-2 text-sm font-medium text-[#111] underline"
                                >
                                    <Paperclip className="size-4 shrink-0" />
                                    <span className="truncate">{a.name}</span>
                                </a>
                                {a.note && (
                                    <p className="mt-0.5 text-[13px] text-[#4b4b4b]">
                                        {a.note}
                                    </p>
                                )}
                                <p className="mt-0.5 text-[12px] text-[#9ca3af]">
                                    <span dir="ltr">{size(a.size)}</span> ·{" "}
                                    {a.by ?? "—"} ·{" "}
                                    <span dir="ltr">{a.at ?? ""}</span>
                                </p>
                            </div>
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t("حذف")}
                                onClick={async () => {
                                    if (
                                        !(await ask({
                                            message:
                                                "سيُحذف هذا المرفق نهائيًا. هل تريد المتابعة؟",
                                            action: "حذف",
                                            danger: true,
                                        }))
                                    )
                                        return;
                                    router.delete(
                                        route(
                                            "super-admin.platform-attachments.destroy",
                                            a.id,
                                        ),
                                        {
                                            preserveScroll: true,
                                        },
                                    );
                                }}
                            >
                                <Trash2 className="text-[#b91c1c]" />
                            </Button>
                        </li>
                    ))}
                </ul>
            )}

            <div className="rounded-[12px] border border-[var(--ui-border,#e8e8e8)] p-4">
                <h3 className="mb-3 font-bold text-[#111]">{t("رفع مرفق")}</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                    <input
                        ref={input}
                        type="file"
                        accept={ACCEPT}
                        aria-label={t("الملف")}
                        onChange={(e) => pick(e.target.files?.[0] ?? null)}
                        className="text-sm"
                    />
                    <Input
                        type="text"
                        value={note}
                        maxLength={255}
                        placeholder={t("ملاحظة (اختياري)")}
                        onChange={(e) => setNote(e.target.value)}
                        className="h-10 rounded-[10px] border border-[#e8e8e8] bg-white px-3 text-sm outline-none focus:border-[#111]"
                    />
                </div>
                <p className="mt-2 text-[12px] text-[#9ca3af]">
                    {t(
                        "الأنواع المقبولة: PDF وصور وWord وExcel — حتى 10 ميغابايت.",
                    )}
                </p>
                {error && (
                    <p className="mt-2 text-[12px] text-[#b91c1c]">{error}</p>
                )}
                <Button
                    className="mt-3"
                    disabled={!file || busy}
                    onClick={upload}
                >
                    {t("رفع")}
                </Button>
            </div>

            {dialog}
        </div>
    );
}
