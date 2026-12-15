import ActivityFeed from "@/Components/ActivityFeed";

export interface CompanyActivityItem {
    id: number;
    action: string;
    text: string;
    by: string | null;
    at: string | null;
}

export default function CompanyActivity({
    items,
}: {
    items: CompanyActivityItem[];
}) {
    return (
        <div className="p-5">
            <ActivityFeed
                empty="لا نشاط مسجّل لهذه الشركة بعد"
                items={items.map((a) => ({
                    text: a.text,
                    time: [a.by, a.at].filter(Boolean).join(" · "),
                    icon: "activity",
                    color: "gray",
                }))}
            />
        </div>
    );
}
