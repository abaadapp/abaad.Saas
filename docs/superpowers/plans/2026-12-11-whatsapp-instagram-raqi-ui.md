# WhatsApp / Instagram screens, Raqi-style (batch 2)

**Spec (approved in chat by the owner, 2026-12-11):** channel pages with tabs; "before your first campaign" checklist; linking via the WhatsApp Business app only (no API option) in plain words, saying the merchant pays Meta; Instagram page with the same layout and the permissions listed. Abaad colours and components. Saud's own-app link untouched. No merge or deploy without the owner.

## Global constraints
- Business-app only applies when `coexistence_open`; when closed, today's behaviour. A number already linked as API keeps the API card (re-authorise must not change its type).
- Server behaviour for linking is unchanged. No migration.
- Every query is scoped to the current business.
- Templates tab arrives with the WhatsApp-features batch. "Send link to client" stays super-admin only.

## Review focus
API-linked shop re-authorising; switch closed; tab shown for a feature the shop does not have; checklist counting another shop's rows.

## Tasks
1. `LinkKinds`: `initialKind(config, keepApi)`, single card when open, keep-open and free-from-phone wording; used by `WhatsappLinkCard` and `Auth/WhatsappLink`.
2. `ChannelTabs` component + `ChannelTabs::whatsapp()` server flags on connection, automations and campaigns pages; Instagram automation/settings tabs.
3. `FirstCampaignSteps` on the WhatsApp page (`connected`, `template`, `customers`), hidden when all done.
4. Instagram connect section lists the three permissions.
Tests: `tests/js/channel-pages-like-raqi.test.tsx`, `tests/Feature/TheChannelPagesShareTabsTest.php`, plus the existing tests of the touched screens.
