import { fireEvent, render, screen, within } from "@testing-library/react";
import { router } from "@inertiajs/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import BillingLogoAndTemplates from "@/Pages/Platform/Settings/partials/BillingLogoAndTemplates";
import "./setup";

/**
 * تبويبُ فوترة المنصّة — الشعارُ، ولا قوالب Meta:
 *  • بلا شعارٍ يُقال ذلك، ولا زرَّ إزالة.
 *  • ملفٌّ ليس صورةً أو أكبر من ٢ ميغابايت يُردّ في الشاشة ولا يُرسل.
 *  • الصورةُ تُرفع بطلبٍ مستقلّ عن «حفظ التغييرات».
 *  • لا كتلةَ قوالب: سطرٌ يقول إنّ الإرسال داخل النافذة بلا قوالب.
 */

const TEMPLATES = [
    {
        name: "abaad_signup_quote",
        language: "ar",
        category: "UTILITY",
        components: [{ type: "BODY", text: "مرحبًا {{1}}" }],
    },
    {
        name: "abaad_signup_quote_pdf",
        language: "ar",
        category: "UTILITY",
        components: [{ type: "BODY", text: "وثيقتكم {{1}}" }],
    },
];

const file = (name: string, type: string, size = 10) => {
    const f = new File(["x"], name, { type });
    Object.defineProperty(f, "size", { value: size });
    return f;
};

beforeEach(() => vi.mocked(router.post).mockClear());

describe("فوترة المنصّة: الشعار والقوالب", () => {
    it("بلا شعارٍ يقول ذلك ولا يعرض الإزالة", () => {
        render(
            <BillingLogoAndTemplates billing={{ logo: null, templates: [] }} />,
        );
        const logo = screen.getByTestId("billing-logo");
        expect(within(logo).queryByRole("img")).toBeNull();
        expect(within(logo).queryByRole("button")).toBeNull();
    });

    it("يردّ ما ليس صورةً وما تجاوز الحجم ولا يرسله", () => {
        render(
            <BillingLogoAndTemplates billing={{ logo: null, templates: [] }} />,
        );
        const input = screen.getByTestId("billing-logo-input");
        fireEvent.change(input, {
            target: { files: [file("a.pdf", "application/pdf")] },
        });
        fireEvent.change(input, {
            target: { files: [file("b.png", "image/png", 3 * 1024 * 1024)] },
        });
        expect(router.post).not.toHaveBeenCalled();
    });

    it("يرفع الصورةَ بطلبٍ مستقلّ ويعرض الإزالةَ حين يوجد شعار", () => {
        render(
            <BillingLogoAndTemplates
                billing={{ logo: "/logo.png", templates: [] }}
            />,
        );
        const logo = screen.getByTestId("billing-logo");
        expect(within(logo).getByRole("img")).toHaveAttribute(
            "src",
            "/logo.png",
        );
        expect(within(logo).getByRole("button")).toBeInTheDocument();

        fireEvent.change(screen.getByTestId("billing-logo-input"), {
            target: { files: [file("c.png", "image/png")] },
        });
        expect(router.post).toHaveBeenCalledTimes(1);
        const [, body, options] = vi.mocked(router.post).mock.calls[0];
        expect((body as { logo: File }).logo.name).toBe("c.png");
        expect(options).toMatchObject({ forceFormData: true });
    });

    it("لا يعرض قوالب Meta حتى لو وصلت، ويكتفي بسطر الإرسال داخل النافذة", () => {
        render(
            <BillingLogoAndTemplates
                billing={{ logo: null, templates: TEMPLATES }}
            />,
        );
        expect(screen.queryByTestId("billing-templates")).toBeNull();
        expect(screen.queryByText("abaad_signup_quote")).toBeNull();
        expect(screen.getByTestId("billing-sending-note")).toHaveTextContent(
            "بلا قوالب Meta",
        );
    });

    it("يعمل بلا templates في الخاصية", () => {
        render(<BillingLogoAndTemplates billing={{ logo: null }} />);
        expect(screen.getByTestId("billing-logo")).toBeInTheDocument();
        expect(screen.queryByTestId("billing-templates")).toBeNull();
    });
});
