import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type ReactNode,
} from "react";
import { Settings2 } from "lucide-react";
import InvoiceDesignDialog, {
    type DesignToggle,
    type DesignValues,
} from "@/Components/InvoiceDesignDialog";
import PaperFrame from "@/Components/PaperFrame";
import { Button } from "@/Components/ui/button";
import { money } from "@/lib/format";
import { useTranslate } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { Currency } from "@/types";

/**
 * مكتبُ فاتورة أبعاد — البياناتُ في جهةٍ والورقةُ كما ستُطبع في الجهة الأخرى.
 *
 * ═══ ولمَ هو شكلُ شاشة فاتورة العميل ═══
 *
 * الورقةُ التي تخرج لعميل أبعاد هي ورقةُ التاجر نفسُها (`PlatformPaper`)، ومن يحرّر بياناتها يجب أن يرى أثرَ
 * كلّ حقلٍ قبل الإصدار لا بعده. فالمعاينةُ تُرسم **في الخادم** بالقالب الذي سيُطبع (`signup-requests.preview-paper`)،
 * ولا يُقرأ منها حرفٌ هنا: قراءتُها هنا تعني ورقتين تفترقان يومًا.
 *
 * ═══ والرسمُ ═══
 *
 * بعد 400 مللي ثانية من آخر تعديل — كتابةُ اسمٍ لا ترسل طلبًا لكلّ حرف. والردُّ المتأخّر يُسقَط إن سبقه طلبٌ
 * أحدث (`ticket`)، فلا تُستبدل ورقةٌ جديدةٌ بقديمةٍ وصلت بعدها. وانقطاعُ الشبكة يُبقي آخرَ ورقةٍ رُسمت.
 *
 * ═══ والجوّال ═══
 *
 * لا يتّسع لعمودين: تبديلٌ بين «البيانات» و«المعاينة». وعلى الشاشة العريضة الاثنان معًا.
 */

type Pane = "data" | "preview";

/** مقابضُ الورقة: السجلُّ التجاريّ إلزاميٌّ دائمًا، والرقمُ الضريبيّ إلزاميٌّ متى ضُبطت نسبةٌ (ويقرّر الخادمُ ذلك) */
const TOGGLES: DesignToggle[] = [
    { key: "show_logo", label: "إظهار الشعار" },
    {
        key: "show_cr",
        label: "السجل التجاري",
        locked: true,
        hint: "يُطبع دائمًا — لا يُخفى",
    },
    {
        key: "show_vat_no",
        label: "إظهار الرقم الضريبي",
        hint: "يُطبع دائمًا متى ضُبطت نسبة الضريبة",
    },
    { key: "show_notes", label: "إظهار الملاحظات" },
    { key: "show_bank", label: "إظهار الحساب البنكي" },
];

export default function PlatformInvoiceWorkbench({
    payload,
    currency,
    children,
    requestId,
}: {
    /** حمولةُ المعالج نفسُها التي تقبلها `SignupQuote::build` */
    payload: Record<string, unknown>;
    currency: Currency;
    /** جانبُ البيانات — يضعه المستدعي */
    children: ReactNode;
    /** الطلبُ المحفوظ إن وُجد — فتحمل المعاينةُ مرجعَه ورقمَ ما سيصدر */
    requestId?: number | null;
}) {
    const t = useTranslate();
    const [pane, setPane] = useState<Pane>("data");
    const [html, setHtml] = useState("");
    const [size, setSize] = useState("A4");
    const [total, setTotal] = useState<number | null>(null);
    const [drawing, setDrawing] = useState(false);
    const [problem, setProblem] = useState<string | null>(null);
    const [version, setVersion] = useState(0);
    const [designOpen, setDesignOpen] = useState(false);
    const [design, setDesign] = useState<DesignValues | null>(null);
    const ticket = useRef(0);

    const draw = useCallback(async () => {
        const mine = ++ticket.current;
        setDrawing(true);

        try {
            const res = await fetch(
                route("super-admin.signup-requests.preview-paper"),
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Accept: "application/json",
                        "X-Requested-With": "XMLHttpRequest",
                    },
                    credentials: "same-origin",
                    body: JSON.stringify({
                        payload,
                        request_id: requestId ?? null,
                    }),
                },
            );
            const body = await res.json();

            if (mine === ticket.current) {
                if (res.ok && typeof body.html === "string") {
                    setHtml(body.html);
                    setSize(body.size ?? "A4");
                    setTotal(body.totals?.total ?? null);
                    setProblem(null);
                } else {
                    // مسوّدةٌ ناقصة: تبقى آخرُ ورقةٍ ويُقال السبب — لا تُمحى أمام صاحبها
                    setProblem(
                        typeof body.message === "string" ? body.message : null,
                    );
                }
            }
        } catch {
            /* شبكةٌ انقطعت: تبقى آخرُ ورقةٍ رُسمت */
        } finally {
            if (mine === ticket.current) {
                setDrawing(false);
            }
        }
    }, [payload, requestId]);

    useEffect(() => {
        const id = window.setTimeout(draw, 400);

        return () => window.clearTimeout(id);
    }, [draw, version]);

    // التصميمُ يُقرأ حين يُطلب لا مع الصفحة: أكثرُ من يفتح المكتب لا يخصّص شيئًا
    const openDesign = async () => {
        try {
            const res = await fetch(
                route("super-admin.platform-invoice-design.show"),
                {
                    headers: {
                        Accept: "application/json",
                        "X-Requested-With": "XMLHttpRequest",
                    },
                    credentials: "same-origin",
                },
            );
            const body = await res.json();
            setDesign(body.design as DesignValues);
            setDesignOpen(true);
        } catch {
            /* لا نافذةَ بلا قيمٍ تُعرض فيها */
        }
    };

    const tab = (key: Pane, label: string) => (
        <button
            type="button"
            role="tab"
            aria-selected={pane === key}
            onClick={() => setPane(key)}
            className={cn(
                "h-9 flex-1 text-[13px] font-medium",
                pane === key
                    ? "bg-[#111] text-white"
                    : "bg-white text-[#4b4b4b] hover:bg-[#fafafa]",
            )}
        >
            {t(label)}
        </button>
    );

    return (
        <div className="space-y-3">
            {/* وعلى الجوّال: بيانات أو معاينة — لا كلاهما */}
            <div
                role="tablist"
                className="flex overflow-hidden rounded-[10px] border border-[var(--ui-border,#e8e8e8)] lg:hidden"
            >
                {tab("data", "البيانات")}
                {tab("preview", "المعاينة")}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
                <div
                    data-testid="workbench-data"
                    className={cn(
                        pane === "data" ? "block" : "hidden",
                        "lg:block",
                    )}
                >
                    {children}
                </div>

                <div
                    data-testid="workbench-preview"
                    className={cn(
                        "space-y-2",
                        pane === "preview" ? "block" : "hidden",
                        "lg:block",
                    )}
                >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p
                            className="text-[13px] text-[#6b7280]"
                            aria-live="polite"
                        >
                            {drawing
                                ? t("تُرسم الورقة…")
                                : total !== null
                                  ? `${t("الإجمالي")}: ${money(total, currency)}`
                                  : ""}
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={openDesign}
                        >
                            <Settings2 />
                            {t("تخصيص التصميم")}
                        </Button>
                    </div>

                    {problem && (
                        <p
                            role="alert"
                            className="rounded-[10px] border border-[#fecaca] bg-[#fef2f2] p-2 text-[12px] text-[#b91c1c]"
                        >
                            {problem}
                        </p>
                    )}

                    <div className="overflow-hidden rounded-[16px] border border-[var(--ui-border,#e8e8e8)] bg-white">
                        <PaperFrame
                            html={html}
                            paper={size}
                            title={t("معاينة فاتورة أبعاد")}
                        />
                    </div>
                </div>
            </div>

            {design && (
                <InvoiceDesignDialog
                    open={designOpen}
                    onOpenChange={setDesignOpen}
                    design={design}
                    saveRoute={route(
                        "super-admin.platform-invoice-design.save",
                    )}
                    previewRoute={route(
                        "super-admin.platform-invoice-design.preview",
                    )}
                    fields={[
                        "display_name",
                        "language",
                        "header",
                        "footer",
                        "font",
                        "colors",
                        "toggles",
                        "payment_instructions",
                    ]}
                    fontField="font_scale"
                    toggles={TOGGLES}
                    preserveState
                    platform
                    // بعد الحفظ تُعاد الورقةُ بالتصميم الجديد — ولا تمسّ ما صدر
                    onSaved={() => setVersion((v) => v + 1)}
                    note={
                        <p className="rounded-[10px] border border-dashed border-[var(--ui-border,#e8e8e8)] bg-[#fafafa] p-3 text-[12px] leading-relaxed text-[#6b7280]">
                            {t(
                                "الشعار وبيانات المُصدِر والحساب البنكي تُدار من إعدادات الفوترة. والسجل التجاري والرقم الضريبي لا يُخفيان.",
                            )}
                        </p>
                    }
                />
            )}
        </div>
    );
}
