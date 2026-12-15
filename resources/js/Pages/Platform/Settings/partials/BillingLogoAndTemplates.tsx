import { useRef, useState } from "react";
import { router } from "@inertiajs/react";
import { Button } from "@/Components/ui/button";
import { useTranslate } from "@/lib/i18n";

export interface BillingTemplate {
    name: string;
    language: string;
    category?: string;
    components?: { type: string; format?: string; text?: string }[];
}

export interface BillingState {
    logo: string | null;
    templates: BillingTemplate[];
}

/**
 * شعارُ وثائق المنصّة وقالبا ميتا — خارج نموذج الإعدادات الرئيسي.
 *
 * الشعار يُرفع بطلبٍ مستقلّ (لا يُحفَظ مع «حفظ التغييرات»)، والقوالب للقراءة فقط:
 * مُعدَّة ولم تُقدَّم إلى ميتا.
 */
export default function BillingLogoAndTemplates({
    billing,
}: {
    billing?: BillingState;
}) {
    const t = useTranslate();
    const input = useRef<HTMLInputElement>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const upload = (file: File | undefined) => {
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            setError(t("الشعار صورة — PNG أو JPG أو WEBP"));
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            setError(t("أقصى حجمٍ للشعار ٢ ميغابايت"));
            return;
        }
        setError(null);
        router.post(
            route("super-admin.settings.billingLogo"),
            { logo: file },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
            },
        );
        if (input.current) input.current.value = "";
    };

    const remove = () =>
        router.post(
            route("super-admin.settings.billingLogo"),
            { remove: true },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
            },
        );

    const templates = billing?.templates ?? [];

    return (
        <>
            <div
                className="space-y-3 border-t border-[#f0f0f0] pt-5"
                data-testid="billing-logo"
            >
                <div className="text-[14px] font-semibold text-[#111]">
                    {t("شعار وثائق المنصّة")}
                </div>
                {billing?.logo ? (
                    <img
                        src={billing.logo}
                        alt={t("شعار وثائق المنصّة")}
                        className="h-16 max-w-[200px] object-contain"
                    />
                ) : (
                    <p className="text-[12px] text-[#9ca3af]">
                        {t("لا شعار مرفوعًا.")}
                    </p>
                )}
                <div className="flex flex-wrap items-center gap-2">
                    <input
                        ref={input}
                        type="file"
                        accept="image/*"
                        data-testid="billing-logo-input"
                        className="text-sm"
                        onChange={(e) => upload(e.target.files?.[0])}
                    />
                    {billing?.logo && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={remove}
                        >
                            {t("إزالة الشعار")}
                        </Button>
                    )}
                </div>
                {error && <p className="text-[12px] text-[#b91c1c]">{error}</p>}
                <p className="text-[12px] text-[#9ca3af]">
                    {t(
                        "صورة حتى 2 ميغابايت — يُحفظ فور رفعه دون «حفظ التغييرات».",
                    )}
                </p>
            </div>

            <div
                className="space-y-3 border-t border-[#f0f0f0] pt-5"
                data-testid="billing-templates"
            >
                <div className="text-[14px] font-semibold text-[#111]">
                    {t("قالبا Meta لإرسال الوثيقة")}
                </div>
                <p className="rounded-lg bg-[#fffbeb] px-3 py-2 text-[12px] text-[#92400e]">
                    {t(
                        "مُعدَّان فقط — لم يُقدَّما إلى Meta؛ لا تُرسَل رسالةٌ حقيقيّة حتى يعتمد المالك تقديمهما.",
                    )}
                </p>
                {templates.length === 0 && (
                    <p className="text-[12px] text-[#9ca3af]">
                        {t("لا قوالب.")}
                    </p>
                )}
                <ul className="space-y-2">
                    {templates.map((tpl) => {
                        const body =
                            tpl.components?.find((c) => c.type === "BODY")
                                ?.text ?? "";
                        const doc = tpl.components?.some(
                            (c) =>
                                c.type === "HEADER" && c.format === "DOCUMENT",
                        );

                        return (
                            <li
                                key={`${tpl.name}-${tpl.language}`}
                                className="rounded-lg border border-[#e8e8e8] p-3 text-[13px]"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-medium" dir="ltr">
                                        {tpl.name}
                                    </span>
                                    <span
                                        className="text-[12px] text-[#6b7280]"
                                        dir="ltr"
                                    >
                                        {tpl.language}
                                    </span>
                                </div>
                                <p className="mt-1 whitespace-pre-line text-[#374151]">
                                    {body}
                                </p>
                                <p className="mt-1 text-[12px] text-[#6b7280]">
                                    {doc
                                        ? t("ترويسة مستند (PDF)")
                                        : t("بلا ترويسة مستند")}
                                </p>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </>
    );
}
