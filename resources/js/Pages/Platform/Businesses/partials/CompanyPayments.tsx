import { Badge } from "@/Components/ui/badge";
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

export interface CompanyPayment {
    date: string | null;
    amount: number;
    method: string | null;
    reference: string | null;
    for: string | null;
    overpaid: number | null;
    settlement: "refund_due" | "refunded" | null;
}

export default function CompanyPayments({
    payments,
    currency,
}: {
    payments: CompanyPayment[];
    currency: Currency;
}) {
    const t = useTranslate();

    return (
        <Table>
            <TableHeader>
                <TableRow className="hover:bg-transparent">
                    {[
                        "التاريخ",
                        "المبلغ",
                        "الطريقة",
                        "المرجع",
                        "عن",
                        "الزيادة / التسوية",
                    ].map((h) => (
                        <TableHead key={h}>{t(h)}</TableHead>
                    ))}
                </TableRow>
            </TableHeader>
            <TableBody>
                {payments.length === 0 ? (
                    <TableEmpty colSpan={6}>
                        {t("لا توجد مدفوعات مسجّلة لهذه الشركة")}
                    </TableEmpty>
                ) : (
                    payments.map((p, i) => (
                        <TableRow key={i}>
                            <TableCell dir="ltr" className="text-[#6b7280]">
                                {p.date ?? "—"}
                            </TableCell>
                            <TableCell className="font-semibold tabular-nums">
                                {money(p.amount, currency)}
                            </TableCell>
                            <TableCell className="text-[#4b4b4b]">
                                {p.method ?? "—"}
                            </TableCell>
                            <TableCell dir="ltr" className="text-[#6b7280]">
                                {p.reference ?? "—"}
                            </TableCell>
                            <TableCell className="text-[#4b4b4b]">
                                {p.for ?? "—"}
                            </TableCell>
                            <TableCell>
                                {p.overpaid && p.overpaid > 0 ? (
                                    <span className="flex flex-wrap items-center gap-1.5">
                                        <span className="tabular-nums">
                                            {money(p.overpaid, currency)}
                                        </span>
                                        {p.settlement && (
                                            <Badge
                                                variant={
                                                    p.settlement === "refunded"
                                                        ? "success"
                                                        : "warning"
                                                }
                                            >
                                                {t(
                                                    p.settlement === "refunded"
                                                        ? "رُدّ"
                                                        : "زائد مستحقّ الردّ",
                                                )}
                                            </Badge>
                                        )}
                                    </span>
                                ) : (
                                    "—"
                                )}
                            </TableCell>
                        </TableRow>
                    ))
                )}
            </TableBody>
        </Table>
    );
}
