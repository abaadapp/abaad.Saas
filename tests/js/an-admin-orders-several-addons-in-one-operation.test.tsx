import { useState } from "react";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import "./setup";

const posts: { url: string; body: unknown }[] = [];
let fakeErrors: Record<string, string> = {};

/** useForm بديلٌ صغير: حالةٌ محلّيّة + transform + تسجيلُ ما يُرسَل */
vi.mock("@inertiajs/react", async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>("@inertiajs/react");

    return {
        ...actual,
        usePage: () => ({
            props: {
                translations: {},
                auth: { abilities: [], mayActions: [] },
            },
            url: "/",
            component: "Test",
        }),
        router: { post: vi.fn(), put: vi.fn() },
        useForm: <T extends Record<string, unknown>>(initial: T) => {
            const [data, setAll] = useState<T>(initial);
            let tx: (d: T) => unknown = (d) => d;
            const api = {
                data,
                errors: fakeErrors,
                processing: false,
                setData: (k: keyof T, v: unknown) =>
                    setAll((d) => ({ ...d, [k]: v })),
                transform: (fn: (d: T) => unknown) => {
                    tx = fn;

                    return api;
                },
                post: (url: string) => {
                    posts.push({ url, body: tx(data) });
                },
            };

            return api;
        },
    };
});
vi.mock("@/Components/Field", async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>("@/Components/Field");

    return {
        ...actual,
        Select: ({
            options,
            value,
            onChange,
            "aria-label": label,
        }: {
            options: {
                label: string;
                value: string | number;
                disabled?: boolean;
            }[];
            value?: string | number | null;
            onChange?: (e: { target: { value: string; name: string } }) => void;
            "aria-label"?: string;
        }) => (
            <select
                aria-label={label}
                value={value ?? ""}
                onChange={(e) =>
                    onChange?.({ target: { value: e.target.value, name: "" } })
                }
            >
                <option value="" />
                {options.map((o) => (
                    <option key={o.value} value={o.value} disabled={o.disabled}>
                        {o.label}
                    </option>
                ))}
            </select>
        ),
    };
});

const { default: AddonsPanel } =
    await import("@/Pages/Platform/Businesses/partials/AddonsPanel");

const data = {
    policy: "addons_v1" as const,
    entitlements: [],
    orders: [],
    grantable: [],
    orderable: [
        {
            id: 1,
            name: "تغليف",
            pricing: "paid" as const,
            counted: false,
            prices: { monthly: 2, semiannual: 10, yearly: 18 },
        },
        {
            id: 2,
            name: "مخزن",
            pricing: "paid" as const,
            counted: false,
            prices: { monthly: 3, semiannual: 15, yearly: 27 },
        },
    ].map((a) => ({ ...a })),
};
const currency = { code: "OMR", symbol: "ر.ع", decimals: 3 };

const open = () => {
    render(
        <AddonsPanel
            businessId={7}
            data={data as never}
            currency={currency as never}
        />,
    );
    fireEvent.click(screen.getByTestId("order-addon"));
};
const addonSelect = (row: number) =>
    within(
        screen.getAllByTestId("order-addon-row")[row] ??
            screen.getByTestId("order-addon-form"),
    ).getAllByRole("combobox")[0];

afterEach(() => {
    cleanup();
    posts.length = 0;
    fakeErrors = {};
});

describe("طلب عدّة إضافات في عملية واحدة", () => {
    it("one row keeps the single route and flat body", () => {
        open();
        fireEvent.change(screen.getAllByRole("combobox")[0], {
            target: { value: "1" },
        });
        fireEvent.submit(screen.getByTestId("order-addon-form"));

        expect(posts).toHaveLength(1);
        expect(posts[0].url).toBe("/super-admin.businesses.addons.order/7");
        expect(posts[0].body).toMatchObject({
            addon_id: "1",
            cycle: "monthly",
        });
        expect(screen.queryByText(/فاتورة واحدة وملحق واحد/)).toBeNull();
    });

    it("two rows post items to order-many, the same add-on cannot be picked twice and the hint appears", () => {
        open();
        fireEvent.change(screen.getAllByRole("combobox")[0], {
            target: { value: "1" },
        });
        fireEvent.click(screen.getByTestId("order-addon-add-row"));

        expect(screen.getByText(/فاتورة واحدة وملحق واحد/)).toBeInTheDocument();
        const second = within(
            screen.getAllByTestId("order-addon-row")[1],
        ).getAllByRole("combobox")[0];
        expect(
            within(second).getByRole("option", { name: "تغليف" }),
        ).toBeDisabled();
        fireEvent.change(second, { target: { value: "2" } });
        expect(addonSelect(0)).toBeTruthy();

        fireEvent.submit(screen.getByTestId("order-addon-form"));
        expect(posts).toHaveLength(1);
        expect(posts[0].url).toBe(
            "/super-admin.businesses.addons.order-many/7",
        );
        expect(
            (posts[0].body as { items: { addon_id: string }[] }).items.map(
                (i) => i.addon_id,
            ),
        ).toEqual(["1", "2"]);
    });

    it("removing a row returns to the single route; server errors show on their row", () => {
        fakeErrors = { "items.1.unit_price": "سعرٌ غير صالح" };
        open();
        fireEvent.click(screen.getByTestId("order-addon-add-row"));
        expect(
            within(screen.getAllByTestId("order-addon-row")[1]).getByText(
                "سعرٌ غير صالح",
            ),
        ).toBeInTheDocument();
        expect(
            within(screen.getAllByTestId("order-addon-row")[0]).queryByText(
                "سعرٌ غير صالح",
            ),
        ).toBeNull();

        fireEvent.click(screen.getAllByTestId("order-addon-remove")[1]);
        expect(screen.getAllByTestId("order-addon-row")).toHaveLength(1);
        fireEvent.change(screen.getAllByRole("combobox")[0], {
            target: { value: "2" },
        });
        fireEvent.submit(screen.getByTestId("order-addon-form"));
        expect(posts[0].url).toBe("/super-admin.businesses.addons.order/7");
    });
});
