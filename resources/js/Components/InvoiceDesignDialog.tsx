import { useEffect, useRef, useState, type ReactNode } from "react";
import { useForm } from "@inertiajs/react";
import { Paperclip } from "lucide-react";
import Field, { Select } from "@/Components/Field";
import PaperFrame from "@/Components/PaperFrame";
import { Button } from "@/Components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/Components/ui/dialog";
import { Input, Textarea } from "@/Components/ui/input";
import { useTranslate } from "@/lib/i18n";

/**
 * «تخصيص التصميم» — ما يُطبع على كلّ ورقةٍ قادمة.
 *
 * ═══ ولمَ صارت مكوّنًا مشتركًا ═══
 *
 * كانت نافذةً محلّيةً في شاشة فاتورة العميل. وأبعادُ تحتاج النافذةَ نفسَها لورقتها هي: فمسارُ الحفظ ومسارُ
 * المعاينة والحقولُ المعروضة صارت خصائصَ، والتاجرُ يُمرّر ما كان مكتوبًا فيها بالحرف فلا يتغيّر عنده شيء.
 *
 * ═══ ولا محرّرَ سحبٍ وإفلات ═══
 *
 * أربعةٌ يُبدَّلن ولا خامس: الشعارُ والاسمُ واللغةُ وسطرُ الذيل. ومحرّرُ
 * تصميمٍ حرّ يعني ورقةً يخرج نصفُها خارج A4 ولا يكتشفه صاحبُه إلّا على ورق.
 *
 * ═══ والاسمُ المعروض لا الاسمُ المسجَّل ═══
 *
 * «أبعاد للورود ش.م.م» في السجلّ التجاريّ و«أبعاد للورود» على الفاتورة —
 * وتبديلُ الأوّل ليُجمَّل الطبع يغيّره في العقود والاشتراك معًا. فحقلان
 * منفصلان، والفراغُ في هذا يعني «استعمل المسجَّل» لا اسمًا خاويًا.
 */

/** ما تعرضه النافذة — وما سقط من `fields` لا يُرسم ولا يُرسل */
export type DesignField =
    | "logo"
    | "display_name"
    | "language"
    | "header"
    | "footer"
    | "font"
    | "colors"
    | "toggles"
    | "payment_instructions";

/** حقولُ فاتورة التاجر كما كانت */
export const MERCHANT_DESIGN_FIELDS: DesignField[] = [
    "logo",
    "display_name",
    "language",
    "header",
    "footer",
    "font",
];

export interface DesignToggle {
    key: string;
    label: string;
    /** إلزاميٌّ: يُعرض مشغَّلًا ولا يُقلب — ما يوجبه النظامُ على الورقة لا يُخفى */
    locked?: boolean;
    hint?: string;
}

export interface DesignValues {
    display_name: string;
    language: string;
    header: string;
    footer: string;
    /** جاهزًا للعرض: `data:` أو رابطٌ مطلق */
    logo: string | null;
    /** الاسمُ المسجَّل — يُعرض ليُعرف ما يحلّ محلّه المعروضُ حين يُترك فارغًا */
    legal_name: string;
}

interface Props {
    open: boolean;
    onOpenChange: (v: boolean) => void;
    design: DesignValues;
    /** مسارُ الحفظ (POST) */
    saveRoute: string;
    /** مسارُ معاينةٍ حيّةٍ لما لم يُحفظ بعد (POST) — بلا مسارٍ لا معاينة داخل النافذة */
    previewRoute?: string;
    fields?: DesignField[];
    /** اسمُ مفتاح حجم الخطّ: `font` عند التاجر و`font_scale` عند المنصّة */
    fontField?: string;
    toggles?: DesignToggle[];
    /** الفقرةُ التوضيحيّةُ أسفل الحقول — تختلف بين التاجر والمنصّة */
    note?: ReactNode;
    /** يُنادى بعد حفظٍ ناجح — تعيد به الشاشةُ رسمَ ورقتها */
    onSaved?: () => void;
    /** المنصّةُ تبقي حالةَ صفحتها بعد الحفظ؛ والتاجرُ يُعاد تحميلُ صفحته بالهويّة الجديدة */
    preserveState?: boolean;
    /** فاتورةُ المنصّة نفسِها: تسميتا الاسم والسطر تحته تقولان «المنصّة» لا «المتجر» */
    platform?: boolean;
}

export default function InvoiceDesignDialog({
    open,
    onOpenChange,
    design,
    saveRoute,
    previewRoute,
    fields = MERCHANT_DESIGN_FIELDS,
    fontField = "font",
    toggles = [],
    note,
    onSaved,
    preserveState,
    platform = false,
}: Props) {
    const t = useTranslate();
    const has = (f: DesignField) => fields.includes(f);
    // قيمُ المنصّة تحمل مفاتيحَ زائدةً (ألوانٌ ومقابض) لا يعرفها نوعُ التاجر
    const dv = design as unknown as Record<string, any>;

    const initial: Record<string, unknown> = {
        display_name: design.display_name,
        language: design.language,
        // وهذه من سجلّ القوالب: تُكتب هنا وتُقرأ في «الإعدادات ‹ قوالب الأوراق»
        header: design.header,
        footer: design.footer,
        [fontField]: dv[fontField],
        logo: null as File | null,
        remove_logo: false as boolean,
    };

    if (has("colors")) {
        initial.primary = dv.primary ?? "";
        initial.accent = dv.accent ?? "";
    }

    if (has("payment_instructions")) {
        initial.payment_instructions = dv.payment_instructions ?? "";
    }

    for (const tg of toggles) {
        initial[tg.key] = tg.locked ? true : dv[tg.key] !== false;
    }

    // الشعارُ لا يُرسل إن لم يُعرض — فلا يُنشئ مفتاحًا لا يعرفه الخادم
    if (!has("logo")) {
        delete initial.logo;
        delete initial.remove_logo;
    }

    const form = useForm<Record<string, any>>(initial);
    const data = form.data;

    /*
     * والمعاينةُ في النافذة للشعار الجديد قبل حفظه.
     *
     * من رفع ملفًّا خطأً — لقطةَ شاشةٍ بدل الشعار — لا يجب أن يكتشفه على
     * أوّل فاتورةٍ يرسلها. و`URL.revokeObjectURL` عند التبديل: كلُّ اختيارٍ
     * يحجز ذاكرةً لا يحرّرها المتصفّح وحده.
     */
    const [localLogo, setLocalLogo] = useState<string | null>(null);

    useEffect(
        () => () => {
            if (localLogo) URL.revokeObjectURL(localLogo);
        },
        [localLogo],
    );

    const pickLogo = (file: File | null) => {
        if (localLogo) URL.revokeObjectURL(localLogo);
        setLocalLogo(file ? URL.createObjectURL(file) : null);
        form.setData((d: Record<string, any>) => ({
            ...d,
            logo: file,
            remove_logo: false,
        }));
    };

    const dropLogo = () => {
        if (localLogo) URL.revokeObjectURL(localLogo);
        setLocalLogo(null);
        form.setData((d: Record<string, any>) => ({
            ...d,
            logo: null,
            remove_logo: true,
        }));
    };

    /* والشعارُ المعروض: الجديدُ إن اختير، ثمّ المحفوظُ ما لم يُطلب رفعُه */
    const shown = localLogo ?? (data.remove_logo ? null : design.logo);

    /* ───── معاينةٌ حيّةٌ لما لم يُحفظ — الردودُ المتأخّرةُ تُسقَط كما في شاشة الفاتورة ───── */
    const [html, setHtml] = useState("");
    const ticket = useRef(0);

    useEffect(() => {
        if (!open || !previewRoute) return;

        const id = window.setTimeout(async () => {
            const mine = ++ticket.current;
            const { logo: _logo, remove_logo: _remove, ...rest } = data;

            try {
                const res = await fetch(previewRoute, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Accept: "application/json",
                        "X-Requested-With": "XMLHttpRequest",
                    },
                    credentials: "same-origin",
                    body: JSON.stringify(rest),
                });
                const body = await res.json();

                if (mine === ticket.current && typeof body.html === "string")
                    setHtml(body.html);
            } catch {
                /* شبكةٌ انقطعت: تبقى آخر ورقةٍ رُسمت */
            }
        }, 400);

        return () => window.clearTimeout(id);
    }, [open, previewRoute, data]);

    const save = () =>
        form.post(saveRoute, {
            preserveScroll: true,
            /*
             * ولا `preserveState` عند التاجر: الحفظُ يغيّر ما تُرسم به الورقة، والصفحةُ
             * تُعاد بالهويّة الجديدة فتُعاد المعاينةُ معها. وإبقاءُ الحالة
             * يترك في العين ورقةً بالاسم القديم بعد تنبيهٍ يقول «حُفظ».
             */
            preserveState,
            forceFormData: true,
            onSuccess: () => {
                onSaved?.();
                onOpenChange(false);
            },
        });

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t("تخصيص التصميم")}</DialogTitle>
                    <DialogDescription>
                        {t("يُطبَّق على كل فاتورة قادمة — ولا يغيّر فاتورةً صدرت.")}
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 px-5 pb-5">
                    {has("logo") && (
                        <Field label="شعار الفاتورة" error={form.errors.logo}>
                            <div className="flex items-center gap-3">
                                <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-dashed border-[var(--ui-border,#e8e8e8)] bg-[#fafafa]">
                                    {shown ? (
                                        <img
                                            src={shown}
                                            alt=""
                                            className="max-h-full max-w-full object-contain"
                                        />
                                    ) : (
                                        <span className="text-[11px] text-[#9ca3af]">
                                            {t("لا شعار")}
                                        </span>
                                    )}
                                </div>

                                <div className="min-w-0 space-y-1.5">
                                    <label
                                        htmlFor="brand-logo"
                                        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--border-strong,#dcdcdc)] bg-white px-3 text-[13px] font-medium text-[#111] hover:bg-[#fafafa]"
                                    >
                                        <Paperclip className="size-4" />
                                        {shown
                                            ? t("تغيير الشعار")
                                            : t("رفع شعار")}
                                    </label>
                                    <input
                                        id="brand-logo"
                                        type="file"
                                        className="hidden"
                                        accept="image/png,image/jpeg,image/webp"
                                        onChange={(e) =>
                                            pickLogo(
                                                e.target.files?.[0] ?? null,
                                            )
                                        }
                                    />
                                    <p className="text-[11px] text-[#9ca3af]">
                                        PNG · JPG · WEBP — {t("حتى ٢ ميغابايت")}
                                    </p>

                                    {shown && (
                                        <button
                                            type="button"
                                            className="text-[12px] font-medium text-[#b91c1c] hover:underline"
                                            onClick={dropLogo}
                                        >
                                            {t("إزالة الشعار")}
                                        </button>
                                    )}
                                </div>
                            </div>
                        </Field>
                    )}

                    {has("display_name") && (
                        <Field
                            label={
                                platform
                                    ? "اسم المنصّة في الفاتورة"
                                    : "اسم المتجر في الفاتورة"
                            }
                            hint={`${"اتركه فارغًا لاستعمال الاسم المسجَّل"}: ${design.legal_name}`}
                            error={form.errors.display_name}
                        >
                            <Input
                                value={data.display_name}
                                maxLength={120}
                                onChange={(e) =>
                                    form.setData("display_name", e.target.value)
                                }
                                placeholder={design.legal_name}
                            />
                        </Field>
                    )}

                    {has("language") && (
                        <Field
                            label="لغة الفاتورة"
                            error={form.errors.language}
                        >
                            <Select
                                value={data.language}
                                onChange={(e) =>
                                    form.setData("language", e.target.value)
                                }
                                options={[
                                    { label: "العربية", value: "ar" },
                                    { label: "English", value: "en" },
                                ]}
                            />
                        </Field>
                    )}

                    {has("header") && (
                        <Field
                            label={
                                platform
                                    ? "سطر تحت اسم المنصّة"
                                    : "سطر تحت اسم المتجر"
                            }
                            hint="تخصّصك أو شعارُك — يُطبع في الترويسة"
                            error={form.errors.header}
                        >
                            <Input
                                value={data.header}
                                maxLength={120}
                                onChange={(e) =>
                                    form.setData("header", e.target.value)
                                }
                            />
                        </Field>
                    )}

                    {has("footer") && (
                        <Field
                            label="سطر أسفل الفاتورة"
                            hint="شعارٌ أو عبارةُ شكر — يُطبع في ذيل الورقة"
                            error={form.errors.footer}
                        >
                            <Input
                                value={data.footer}
                                maxLength={500}
                                onChange={(e) =>
                                    form.setData("footer", e.target.value)
                                }
                                placeholder={t("نصنع الجمال لكل مناسبة")}
                            />
                        </Field>
                    )}

                    {has("font") && (
                        <Field label="حجم الخط" error={form.errors[fontField]}>
                            <Select
                                value={data[fontField]}
                                onChange={(e) =>
                                    form.setData(fontField, e.target.value)
                                }
                                options={[
                                    { label: "صغير", value: "صغير" },
                                    { label: "عادي", value: "عادي" },
                                    { label: "كبير", value: "كبير" },
                                ]}
                            />
                        </Field>
                    )}

                    {has("colors") && (
                        <div className="grid grid-cols-2 gap-3">
                            <Field
                                label="اللون الأساسي"
                                error={form.errors.primary}
                            >
                                <input
                                    type="color"
                                    aria-label={t("اللون الأساسي")}
                                    className="h-9 w-full cursor-pointer rounded-[10px] border border-[var(--border-strong,#dcdcdc)] bg-white"
                                    value={
                                        /^#[0-9a-fA-F]{6}$/.test(
                                            String(data.primary),
                                        )
                                            ? String(data.primary)
                                            : "#111827"
                                    }
                                    onChange={(e) =>
                                        form.setData("primary", e.target.value)
                                    }
                                />
                            </Field>
                            <Field
                                label="اللون الثانوي"
                                hint="اتركه كما هو ليُشتقّ من الأساسي"
                                error={form.errors.accent}
                            >
                                <input
                                    type="color"
                                    aria-label={t("اللون الثانوي")}
                                    className="h-9 w-full cursor-pointer rounded-[10px] border border-[var(--border-strong,#dcdcdc)] bg-white"
                                    value={
                                        /^#[0-9a-fA-F]{6}$/.test(
                                            String(data.accent),
                                        )
                                            ? String(data.accent)
                                            : "#6b7280"
                                    }
                                    onChange={(e) =>
                                        form.setData("accent", e.target.value)
                                    }
                                />
                            </Field>
                        </div>
                    )}

                    {has("payment_instructions") && (
                        <Field
                            label="تعليمات السداد"
                            hint="تُطبع قرب الإجمالي"
                            error={form.errors.payment_instructions}
                        >
                            <Textarea
                                rows={3}
                                maxLength={1000}
                                value={data.payment_instructions}
                                onChange={(e) =>
                                    form.setData(
                                        "payment_instructions",
                                        e.target.value,
                                    )
                                }
                            />
                        </Field>
                    )}

                    {has("toggles") && toggles.length > 0 && (
                        <div className="space-y-2">
                            {toggles.map((tg) => (
                                <label
                                    key={tg.key}
                                    className="flex items-start gap-2 text-[13px] text-[#111]"
                                >
                                    <input
                                        type="checkbox"
                                        className="mt-0.5"
                                        checked={
                                            tg.locked
                                                ? true
                                                : data[tg.key] !== false
                                        }
                                        disabled={tg.locked}
                                        onChange={(e) =>
                                            form.setData(
                                                tg.key,
                                                e.target.checked,
                                            )
                                        }
                                    />
                                    <span>
                                        {t(tg.label)}
                                        {tg.hint && (
                                            <span className="block text-[11px] text-[#9ca3af]">
                                                {t(tg.hint)}
                                            </span>
                                        )}
                                    </span>
                                </label>
                            ))}
                        </div>
                    )}

                    {previewRoute && (
                        <div
                            data-testid="design-preview"
                            className="max-h-[360px] overflow-auto rounded-[10px] border border-[var(--ui-border,#e8e8e8)]"
                        >
                            <PaperFrame
                                html={html}
                                paper="A4"
                                viewport="340px"
                                title={t("معاينة التصميم")}
                            />
                        </div>
                    )}

                    {note}
                </div>

                <DialogFooter>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                    >
                        {t("إلغاء")}
                    </Button>
                    <Button
                        type="button"
                        loading={form.processing}
                        onClick={save}
                    >
                        {t("حفظ")}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
