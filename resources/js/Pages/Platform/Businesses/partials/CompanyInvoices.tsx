import { useEffect, useState } from "react";
import { Eye, Printer } from "lucide-react";
import CopyButton from "@/Components/CopyButton";
import DocumentPanel from "@/Components/DocumentPanel";
import SignupDocuments, {
    type SignupRequest,
} from "@/Components/SignupDocuments";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableEmpty,
    TableHead,
    TableHeader,
    TableRow,
} from "@/Components/ui/table";
import { money } from "@/lib/format";
import { useTranslate } from "@/lib/i18n";
import type { Currency } from "@/types";

export interface CompanyInvoice {
    id: number;
    number: string;
    amount: number;
    status: string;
    kind: string | null;
    note: string | null;
    date: string | null;
    paid_at: string | null;
    cycle: string | null;
    period: string | null;
    free: boolean;
    document: { id: number; number: string; revision: number } | null;
    pdf: string;
}

/** الدورةُ باسمها لا برمزها */
const CYCLES: Record<string, string> = {
    monthly: "شهري",
    semiannual: "نصف سنوي",
    yearly: "سنوي",
};

export default function CompanyInvoices({
    request,
    invoices,
    currency,
    onChanged,
}: {
    request: SignupRequest | null;
    invoices: CompanyInvoice[];
    currency: Currency;
    onChanged?: () => void;
}) {
    const t = useTranslate();
    const abs = (u: string) =>
        u.startsWith("http") ? u : `${window.location.origin}${u}`;

    /*
     * ومعاينةُ الفاتورة في الصفحة — الورقةُ نفسُها التي يُطبع منها الملفّ.
     *
     * تُطلب عند الضغط لا مع الصفحة: ملفُّ شركةٍ بعشرين فاتورةً لا يرسم عشرين ورقة ليقرأ مديرٌ واحدةً منها.
     * وفاتورةٌ قديمةٌ بلا تصميمٍ مجمَّد لا ورقةَ لها (404) فيُقال ذلك ويبقى ملفُّها القديم.
     */
    const [open, setOpen] = useState<CompanyInvoice | null>(null);
    const [paper, setPaper] = useState<{ html: string; size: string } | "none" | null>(null);

    useEffect(() => {
        if (!open) {
            setPaper(null);
            return;
        }
        let live = true;
        setPaper(null);
        fetch(route("super-admin.invoices.paper", open.number), {
            headers: { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" },
            credentials: "same-origin",
        })
            .then(async (r) => (r.ok ? await r.json() : "none"))
            .then((b) => live && setPaper(b))
            .catch(() => live && setPaper("none"));

        return () => {
            live = false;
        };
    }, [open]);

    return (
        <div className="space-y-6 p-5">
            {request && (
                <section>
                    <h3 className="mb-3 font-bold text-[#111]">
                        {t("الوثيقة المبدئية")}
                    </h3>
                    <SignupDocuments
                        requests={[request]}
                        mode="json"
                        onChanged={onChanged}
                    />
                </section>
            )}

            <section>
                <h3 className="mb-3 font-bold text-[#111]">
                    {t("الفواتير الرسمية")}
                </h3>
                <div className="overflow-hidden rounded-[12px] border border-[var(--ui-border,#e8e8e8)]">
                    <Table>
                        <TableHeader>
                            <TableRow className="hover:bg-transparent">
                                {[
                                    "رقم الفاتورة",
                                    "التاريخ",
                                    "النوع",
                                    "ملاحظة",
                                    "الدورة / الفترة",
                                    "المبلغ",
                                    "الحالة",
                                    "الوثيقة المبدئية",
                                    "إجراءات",
                                ].map((h) => (
                                    <TableHead key={h}>{t(h)}</TableHead>
                                ))}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {invoices.length === 0 ? (
                                <TableEmpty colSpan={9}>
                                    {t("لا توجد فواتير رسمية لهذه الشركة بعد")}
                                </TableEmpty>
                            ) : (
                                invoices.map((i) => (
                                    <TableRow key={i.id}>
                                        <TableCell
                                            className="font-mono font-medium text-[#111]"
                                            dir="ltr"
                                        >
                                            {i.number}
                                        </TableCell>
                                        <TableCell
                                            dir="ltr"
                                            className="text-[#6b7280]"
                                        >
                                            {i.date ?? "—"}
                                        </TableCell>
                                        <TableCell className="text-[#4b4b4b]">
                                            {i.kind ?? "—"}
                                        </TableCell>
                                        <TableCell className="text-[#4b4b4b]">
                                            {i.note ?? "—"}
                                        </TableCell>
                                        <TableCell className="text-[#4b4b4b]">
                                            {[
                                                i.cycle
                                                    ? t(
                                                          CYCLES[i.cycle] ??
                                                              i.cycle,
                                                      )
                                                    : null,
                                                i.period,
                                            ]
                                                .filter(Boolean)
                                                .join(" · ") || "—"}
                                        </TableCell>
                                        <TableCell className="font-semibold tabular-nums">
                                            {money(i.amount, currency)}
                                        </TableCell>
                                        <TableCell>
                                            <span className="flex flex-wrap items-center gap-1">
                                                <Badge status={i.status} />
                                                {i.free && (
                                                    <Badge variant="info">
                                                        {t("بلا مقابل")}
                                                    </Badge>
                                                )}
                                            </span>
                                        </TableCell>
                                        <TableCell
                                            dir="ltr"
                                            className="font-mono text-[#6b7280]"
                                        >
                                            {i.document
                                                ? `${i.document.number}${i.document.revision > 1 ? ` · r${i.document.revision}` : ""}`
                                                : "—"}
                                        </TableCell>
                                        <TableCell>
                                            <span className="flex items-center gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    aria-label={t("عرض")}
                                                    aria-pressed={open?.id === i.id}
                                                    onClick={() =>
                                                        setOpen(open?.id === i.id ? null : i)
                                                    }
                                                >
                                                    <Eye />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    asChild
                                                    aria-label={t("طباعة")}
                                                >
                                                    <a
                                                        href={i.pdf}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                    >
                                                        <Printer />
                                                    </a>
                                                </Button>
                                                <a
                                                    href={i.pdf}
                                                    download
                                                    className="text-[12px] font-medium text-[#111] underline"
                                                >
                                                    {t("تحميل")}
                                                </a>
                                                <CopyButton
                                                    text={abs(i.pdf)}
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    name="نسخ الرابط"
                                                />
                                            </span>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>

                {open && paper === "none" && (
                    <p className="mt-3 rounded-[10px] border border-dashed border-[var(--ui-border,#e8e8e8)] p-3 text-[13px] text-[#6b7280]">
                        {t("لا معاينة بالتصميم الجديد لهذه الفاتورة (ليست فاتورة طلب تسجيل بلقطة مجمَّدة) — ملفّها يُفتح بالطباعة أو التحميل.")}
                    </p>
                )}
                {open && paper && paper !== "none" && (
                    <DocumentPanel
                        className="mt-3"
                        html={paper.html}
                        size={paper.size}
                        url={open.pdf}
                        filename={`${open.number}.pdf`}
                        label={`${t("فاتورة اشتراك")} ${open.number}`}
                    />
                )}
            </section>
        </div>
    );
}
