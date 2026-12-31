# Phone notifications for platform conversations

Approved by the owner on 2026-12-31 in chat: merchants and new leads only; nothing goes live before he is asked again.

**Why.** A merchant or a lead writes to Abaad and nobody sees it until the panel is opened. The installed app must tell the phone, also while it is closed.

**What.** «تفعيل الإشعارات» on both conversation screens, once per device, with a test and a stop. A notification for every incoming message these screens show: support (WhatsApp and the help page) to platform admins, sales to admins and platform sales. Sender's name and the start of the text; a tap opens the conversation; messages of one conversation replace each other.

**Not.** Replies of shops' customers: they are not stored and stay so. Shops' own inboxes. No page or figure is cached: the worker only shows notifications, and its scope (`/brand/abaad/`) holds no page.

**Rules.** The message is written first; a push that fails changes nothing about it. Role and state of the account are read at each sending. Signing out on a device, or ending the account's sessions, ends its notifications. A push address is taken only from the four known services (Google, Apple, Mozilla, Microsoft). Without the table everything else works and the button is not shown.

**Approaches.** Standard Web Push, written on `node:crypto` (chosen: no new library, no cost). A sound inside the open page: silent once closed. A store app: far more work for the same result.

**Install.** `node-migration/deploy/push/up.sql`, then the code; either order is safe. The sending key is made by itself on first use and kept encrypted in `settings`. iPhone: iOS 16.4 or newer, from the installed app only.
