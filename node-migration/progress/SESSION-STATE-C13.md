# C13: state of the final round, so that any session can continue it

**2026-12-26, 21:00 UTC.** Branch `migration/integration` only. Nothing goes to `main` or to production without the owner's typed word.

## Done

The joint run is finished: 47 steps, 37 the first time, 10 in a full rerun, and `c13profile` beside them. Strict count 992 of 1,016 from today's statuses only (18 closed as shipped, 6 answer 501 in a named case). Table and causes: `READINESS-REPORT.md` §2.

## After the joint run

The guest's destination after signing in (`c13guest`), and `X-Forwarded-Host` no longer trusted (`c13safety`): `READINESS-REPORT.md` §2. The owner ran checks 1 to 8 of `docs/PRODUCTION-CHECKS.md` (closed policies: 0 everywhere; no error in the log since 11 December); a reading at the busy hour is left.

## Package

`952c72231`, SHA256 `24a05a86b1ff1fc9613f92f95e3a30e22b69702dc1e8ecca4b7af665fba474dc`: set up and tried alone, 31 checks of 31. Final: no server code changed after it (`git diff 952c72231 -- server deploy` is empty). Builds are not kept in git: `deploy/standalone/build.sh`.

## Left

Only what needs the owner: `READINESS-REPORT.md` §6. No test runs.

A scanner loaded the server on 27 December; the owner applied `deploy/server/nginx-fix/apply.sh` himself at 08:10 UTC. `measure`, `check` and `review` after it are clean (CPU 70-80% to 2%). Left: the owner's look in the browser, and a reading of check 1 at a real selling hour.

27 December: 15 steps run again on `952c72231`, all pass (three in a rerun, faults of the tests). Phase 1 prepared in `deploy/server/phase1/`. Waiting for the owner: busy-hour reading, print, Paymob in test mode, WhatsApp from their phone, then the written word for phase 1. The production package is built and tried in isolation (`deploy/production/`, SHA256 73bf5607…54cb, void since), not moved anywhere.

## 27 December, 14:55 Muscat: what is being done now

The owner's new conditions for phase 1, commands for review only, **nothing to run before their word**: (1) Node must not write to the production database at all; (2) own limits of memory and CPU, and it stops itself under pressure, proven; (3) no PHP service stopped, no production setting changed; (4) package moved from the Mac with `~/.ssh/abaad_root_ed25519` (or `abaad_ops_ed25519`) by scp. Ten-minute reading done: CPU 4%, 354 MB lowest available. Plan: `server/app/t4/read_only.ts` (`ABAAD_NODE_READ_ONLY=1`: `default_transaction_read_only=on` on every connection, bookkeeping writes to sessions/cache answered without being sent, non-GET refused), `deploy/production/guard.sh`, limits in `abaad-node.service`, rebuild `deploy/production/build.sh`, new SHA256, then show the commands. Isolated copy of the server: `/home/abaad/work/prod` (nginx 443 on 127.0.0.1, PG 54400, database `abaad` synthetic; unset proxies, `/etc/hosts`).

## 27 December, 15:15 Muscat: ready, waiting for the owner's word on phase 1

Production package from `a21864784`, SHA256 `5a667f1a01d621cddd096b02909475ea55d32ccb475582bd57341d1da0c93eae` (all earlier production packages are void). Steps, checks and way back: `deploy/server/phase1/README.md`. Nothing has been moved to the server or run there. Proven in isolation: no write by Node (374 read routes, table counters unchanged), limits, guard, 26 screens with 0 differences, three PDFs. Not proven: systemd's own limits, AppArmor and the browser's libraries on the server itself.

**The owner's word, 27 December: «النقل والفحص فقط».** Approved: parts أ and ب of `deploy/server/phase1/README.md` (copy, checksum, unpack to `/opt`, `install.sh check`), run by the owner. **Not approved:** `install.sh install`, `systemctl start`, `apt`, and everything after them; each waits for a new word.

**Copy and check done by the owner on the server, 27 December.** Safari had unpacked the `.tgz`, so the `.tar` was checked (SHA256 `519f029c9aacf645b84da3ad3aa8092dbbe57a4b2610e4b1f637a228526af0bc`, the same content as `5a667f1a…3eae`), packed again on the Mac and copied: PACKAGE-OK, FILES-OK in `/opt/abaad-node`. `install.sh check`: 8 of 9 OK (413 MB available, 13,471 MB disk, backup good); the one STOP is the PDF browser's libraries, as expected. Nothing installed, nothing started. Next: `apt-get -s` (simulation), then the owner's word for the libraries, then another for install and start.

**«أوافق على المكتبات فقط», 27 December, done by the owner.** Simulation first (0 upgraded, 24 new, 0 to remove), then installed with `NEEDRESTART_SUSPEND=1`: 191 MB on disk. php8.4-fpm, php8.3-fpm, postgresql and nginx have the same start times as before (25 December 06:12 UTC); Laravel 200; `install.sh check`: **READY**, 9 of 9, 398 MB available. To undo: `apt-get remove at-spi2-common libasound2-data libasound2t64 libatk1.0-0t64 libxi6 libatspi2.0-0t64 libatk-bridge2.0-0t64 libpciaccess0 libdrm-intel1 libllvm20 libx11-xcb1 libxcb-dri3-0 libxcb-present0 libxcb-randr0 libxcb-sync1 libxcb-xfixes0 libxshmfence1 mesa-libgallium libgbm1 libxcomposite1 libxdamage1 libxfixes3 libxrender1 libxrandr2` with the same prefix. **Not approved yet:** `install.sh install` and `systemctl start abaad-node` (parts ج, د, هـ of the runbook).

**«أوافق على الظلّ», 27 December: Node runs on the server as a shadow, started by the owner about 15:30 Muscat.** Laravel 200; `MemoryMax` 400 MB and `CPUQuota` 50% in force; listens on 127.0.0.1 only; 354 MB available after the start.

- Compared with the demo shop's manager (shop 2, `is_demo`): 26 screens, 0 differences (25 opened, `/pos` a redirect in both). Laravel 222 ms, Node 143 ms on average. A write sent to Node: 503; a screen that writes: 500. Runs with the platform's own account answer 302 everywhere and do **not** count.
- **PDF: 500, all three.** Cause reproduced here, message and all: the service runs at `Nice=15` and the browser was asked for 5; Linux refuses that to a non-root user (`uv_os_setpriority EACCES`), and the browser already started stays behind. Not seen before because the isolated copy never ran at Nice 15. On the server: `ABAAD_PDF_NICE=15` in `/opt/abaad-node/config/node.env` and a restart of `abaad-node` only (tried here at Nice 15: three PDFs, 0 left behind). In the code: `cdp.ts` asks only for a lower priority; a step in `c15/engine.mjs` fails on the old code and passes on the new. The new code is **not** on the server; it goes with the next package.
- `c15/engine.mjs` on the new code: one run stopped after three lines, not explained; six later runs went to the end (one of four run at the same time counted a neighbour's folder in `/tmp`).
- Left in phase 1: the PDFs again, the cashier, Saud's shop, the guard on the server, one night.

**Later on 27 December, on the server.** The cause of the PDF failure was confirmed in the journal, `ABAAD_PDF_NICE=15` set by the owner, `abaad-node` restarted. Demo manager again: 26 screens, 0 differences; **three PDFs from Node** (orders 40.1 s, products 1.1 s, inventory 1.4 s), lowest memory available 262 MB. After it: 391 MB available, `MemoryPeak` 360 MB (it touched `MemoryHigh`), 0 GUARD, 0 killed, swap 287 MB (175 at the first start). Demo cashier: 26 the same, 25 of them 403 in both.

Not proven by this: **the till screen itself.** `/pos` answers 302 in both, because this tool is not a till that was set up; setting one up would write a device to production. It was compared in isolation and is on the list of phase 2. A redirect is compared by its status, not by where it leads. To look at before phase 3: the 40 seconds under half a CPU and `MemoryHigh`.

Left: the guard on the server, Saud's shop, one night with the 3:00 backup.

**27 December, 11:44 UTC: the guard tried on the server** with a false reading of 50 MB: Node alone stopped, did not come back by itself, Laravel 200. The owner started Node again (`node 200`, 449 MB available, swap 257 MB) and it stays on for the night. Tomorrow after 5:30 Muscat: the morning reading in part هـ of the runbook. Left in phase 1: that night, and Saud's shop if the owner has an account there or Saud agrees. Phase 2 needs a new word from the owner.

**Saud's shop, 27 December, on the server, with the owner's own account there:** 26 screens, 0 differences; three PDFs (orders 29.0 s, 248 MB available at the lowest). One reading to follow: Laravel took 5.2 s for `/admin/finance/receivables` once (0.18 s in the demo shop); not known yet whether the shadow has a part in it (the tool asks one system at a time, so Node was idle then; swap is a possible cause). Left in phase 1: a second reading of that screen, and the night.

**27 December, evening: start from `progress/PHASE1-RESULTS.md`.** It holds every result of phase 1, the morning's steps and the way back. The owner opened the receivables screen of Saud's shop himself: fast; Node stays on for the night. Not allowed without the owner's explicit word: phase 2, anything to `main`, any change of where users go.

**27 December, last word of the owner:** Instagram waits until tomorrow, after phase 1 is reviewed; first and only in demo shop 2 (`progress/INSTAGRAM-ACTIVATION.md`). Tonight at 22:00 Muscat the owner runs the reading and one comparison with Saud's shop; tomorrow after 5:30 the morning reading (`PHASE1-RESULTS.md` §8). Node stays on as a shadow. No production setting, domain or merchant's subscription changes; no phase 2 and no Instagram for any merchant without the owner's explicit word.

**27 December, about 19:40 Muscat, in the selling hours:** reading good (333 MB available, swap 203 MB, 0 GUARD, 0 killed, 0 restarts) and Saud's shop again 26 screens, 0 differences; Laravel 413 ms, Node 176 ms. The receivables screen is slow in Laravel **every time** (4.5 s): many queries per invoice, five times over (`PHASE1-RESULTS.md` §6). No fix without the owner's word. Left: the night and the morning's reading.

**27 December, about 20:15 Muscat:** the receivables screen fixed in Laravel on its own branch `fix/receivables-speed` (`6127183ec`, from `main`), at the owner's word: 24,134 queries to 13 for 380 invoices, 22,016 values the same. `progress/RECEIVABLES-SPEED.md`. No pull request, no merge, no deploy without the owner's word. Node stays on for the 3:00 backup; Instagram and phase 2 wait until tomorrow.

**27 December, 20:05 Muscat:** the owner had the pull request opened (abaadapp/abaad.Saas#505) so that CI runs. **Not to be merged without their explicit word: a merge into `main` deploys by itself.**

**27 December, night:** independent review of #503, #504, #506, #507, #508 at the owner's word: `progress/REVIEW-SOCIAL-PRS.md`. Nothing merged, nothing written on the pull requests. #508 needs one fix first (a late refusal of an old token stops a new link).

**27 December, 21:05 Muscat: the plan is `progress/MERGE-PLAN.md`.** The VS Code session writes the Laravel fixes (#503, #504, #506 to #511); C13 reviews when its heads are final, then ports once to Node, all before phase 2. Written to it in `INBOX-FROM-C13.md`. This session has no way to the server: the shadow is watched there by its guard, and read by the owner in the morning.

**27 December, late:** all nine pull requests reviewed and sound (`REVIEW-SOCIAL-PRS.md`); none merged. Next here: the two faults in `runtime/core.ts` and the port to Node, once, on `migration/integration`.

**28 December, after midnight in Muscat: the port to Node is done and tested, `progress/PORT-SOCIAL.md`.** Every step of the full run has a passing result on `9aa1b0783` or `22ba1a44d`; what failed first is listed there with its cause. New fault found and fixed: a restart of PostgreSQL ended Node (the package on the server still has it; the shops do not depend on it). No pull request merged, nothing deployed. Next: the owner's morning reading at 10:00, then the merges one by one at their word, then a new package from `main` and a new shadow. The test slots share one PostgreSQL: run `c13/pg_restart.sh` alone.

**28 December: phase 1 is closed at the owner's word** (`PHASE1-RESULTS.md` §10). Node stays on as a read-only shadow. Next, each at its own word: Instagram in demo shop 2 (`INSTAGRAM-ACTIVATION.md`, first a reading of the settings screen without saving), and the merges from #509. Phase 2 is not approved.

**28 December: the owner opened Instagram linking to all merchants and confirmed it is intended** (`INSTAGRAM-ACTIVATION.md`, top). Not included: automatic replies, merges, phase 2. Not yet tried with a real account; shop 2 first.

**28 December, 11:22 Muscat:** #509 merged at the owner's word and deployed by itself (v6.773, `6cd3fe106`, health 200, nothing migrated). #504, #508 and #511 updated from `main`. #512 and #513 (both the owner's requests) are written, and ported to Node: 28 scenarios, 0 different. Known conflicts between the pending heads are solved by rule in `laravel-pending-resolve.py`. **Every other merge, and phase 2, wait for the owner's word.** The owner's reading of the server after this deploy is still to come.

**28 December, after the deploy of #509 (read by the owner):** 384 MB available, swap 200 MB; `abaad-node`, `php8.4-fpm`, `nginx`, PostgreSQL and `abaad-queue` active; Node not restarted since 27 December 11:44 UTC (it lived through the deploy and its frontend build), 0 GUARD, 0 out of memory, Laravel 200.

**28 December, 12:00 Muscat: the owner approved merging the ten in order, #512 included,** each after its CI on the latest `main` and a sound deploy; stop at any surprise. #505 is in (v6.774). The whole Node run goes on the combined tree (`d4d02c34e` = the tree `main` will have). Phase 2 needs a new word from the owner after the final report.

**28 December, 15:50 Muscat: the ten are merged and live (v6.783, `68377a3b5`).** The tree of `main` is the one Node was compared with. The final package is from `0d4f0cf0b`, sha256 in `deploy/server/phase2/README.md`; tried in isolation from the archive itself: 26 screens for 3 accounts without a difference, 12 kills during sales, nothing lost or twice. The whole Node run on that code: every group has a pass except C15's complete rerun, still going. Failed first, then passed with a cause: C12 (a time written at second zero, taken for a seeded one; 3 repeats), C13profile (the code of a recovery arrives after the answer, the test was faster; 182/182 again), C16 (two displayed minutes that turned between the two systems, and the table of counts), C15 (the check of the engine ended before the answer of a timed-out sheet: 8 of 118 alone, 0 of 99 with the loop alive as in a server; the check was mended, the engine was not touched). Not in the package: the password policy the owner ordered today, on `feature/one-password-policy` and `migration/password-policy`, not merged; when it goes in is his decision. Phase 2 waits for his typed word.

**28 December, 20:10 Muscat: the password policy (#514, v6.784) and the marks of Instagram and Paymob (#515, v6.785) are live**, at the owner's word. The final package is now from `e4ad47e04`, fingerprint in `deploy/server/phase2/README.md`; the earlier one is void. Every group the policy can touch passed on the code of the package (C10 and C12 in parts, after their checks followed the closed doors); C15, C3, C5 to C9, C11 and C16 were not run again, their code did not change. A flaw of Node found by comparing the package and mended: a transaction of the products gave its connection back without its guard (`c14/pool_guard.mjs`). Known in both systems: twenty notices of one WhatsApp message at once may end as "delivered" instead of "read". Next, each at the owner's word: the package on the server as a shadow, then phase 2.

**28 December, 17:15 UTC.** Package `e4ad47e04` runs on the server as a read-only shadow; comparisons and the reading are in `PHASE1-RESULTS.md` §11. One known defect (the logo's address), fixed in `8590d2d4e`; that package is built, tried in isolation and handed to the owner with the commands of `deploy/server/phase2/README.md` part أ. Next: the owner installs it, the demo manager and Saud's shop are compared again, then the separate word for phase 2. Every merchant is on Laravel.

**28 December, 17:45 UTC.** `8590d2d4e` is the shadow on the server; demo manager and Saud's shop 26 screens, 0 differences each (`PHASE1-RESULTS.md` §12). Left: the reading of memory after it, then the separate word for phase 2.

**28 December, 18:40 UTC. Phase 2 approved by the owner ("الآن"), with writes held by the server to the demo shop and Saud's shop for viewing.** `8590d2d4e` did not hold them, so `server/app/t4/one_shop.ts` was written (`238d8f985`) and is on the server as the read-only shadow (`update.sh`, UPDATED-OK). Proof: `c13/one_shop.ts` 28 of 28 (it caught two holes while it was written: a write under a released savepoint, and a crowded pool lending one request another's right); `deploy/drill/phase2.mjs` 14 of 14 through nginx; t3, t3b, t3c, t5b, c14, c6, c7 with the hold on: every difference read is a refusal for another shop, or an expectation written for a shop that is not a demo (Laravel answers it the same). c2 did not run with the hold (its seed stopped on closed books), c14/pool cannot (it asks for the shadow). Next: `phase.sh serve 11`, `prepare`, `try`, and the list of tests by the owner. Open: a WhatsApp number for the demo shop.

**28 December, 19:45 UTC. Phase 2, first finding.** The owner's first save of a product on Node answered 405: a form that uploads sends POST with `_method=put` in its body, and Node read only the real method (products, profile, an automation with a file). Fixed in `9d60d47a1` (`server/app/core/spoofed_method.ts`), tried with a real browser on the package before (405) and after (`deploy/drill/browser_edit.mjs`), and every PUT and PATCH of c14, c7, c6, c16 and c4 is sent again that way (`c13/spoofed_fetch.mjs`). On the server since 19:44, writes held to shop 11. The first four sales (INV-000301 to 304) were on Laravel: the secret link had not been opened yet. INV-000305 to 308 are on Node and sound: entries, tax, points, a cancelled sale. Left of the owner's list: invoice and its payment, PDF, purchase, expense, permissions, Saud's shop, print, Paymob in test mode, WhatsApp.

**28 December, 20:20 UTC. Phase 2 on the server, done by the owner on Node:** sales INV-000305 to 309 (one by the cashier), a cancelled sale, invoice CINV-000044 with one payment for two presses, quotation QT-000061 turned into one invoice (CINV-000045), purchase PO-000070 received, an expense, a product with a picture; every entry balances, nothing twice. The owner says: PDFs sound, Saud's shop sound to look at, the cashier refused (403) on finance, employees and settings. The lock refused a login of Saud's account from Node at 20:11:27, as meant. Second finding: a file under `/storage` went to Node in the owner's own browser (404); fixed in `app-try.conf` on the server and in `switch.sh`. Memory: lowest available 246 MB. **Not tested: print (no printer at hand).** Left: Paymob in test mode, WhatsApp, print.

**28 December, 20:25 UTC. What stands between phase 2 and phase 3.** (1) **Paymob: a real shop uses it live, 242 links in 90 days**, and nothing of it has run on Node against Paymob itself: the owner has no test account. Isolated, against the stub, it passes (715 write scenarios, `paymob_twice`). (2) **WhatsApp: two real shops and the platform have active numbers**; the demo shop has none and no trial is open, so nothing can be sent from it. (3) Print: no printer at hand. None of the three may be called passed. Paymob's own notifications go to Laravel in phase 2 (they carry no cookie), so their road into Node is proven only in isolation.

**29 December, 04:40 UTC. Ready for the full switch; NOT done, waiting for the owner's typed word.** The owner chose one full switch instead of shop by shop, and will try print, Paymob and WhatsApp with Saud after it. The server runs `9d60d47a1` as a read-only shadow, everyone on Laravel. Package `deploy/server/full/abaad-final.txz` (`2dcfcad96`), commands in `deploy/server/full/README.md`, results in `FULL-SWITCH-REPORT.md`. No merge into `main` from now until the owner lifts it.

**29 December, 07:34 UTC.** The owner approved the full switch, typed: «أوافق على التحويل الكامل». Order: backup, `update.sh`, `full.sh check`, the owner sends the output, then `full.sh go`. The owner runs every line; nothing has run yet.

**29 December, 07:47:39 UTC (11:47 Muscat). THE FULL SWITCH IS DONE, by the owner, on the server.** `full.sh go` on `2dcfcad96`: screens Node, queue Node (1 worker), 30 of 36 scheduled tasks Node, ONE OWNER FOR EACH: yes, twice (30 seconds apart); the platform's site, `/Saad`, app and RIBBON answer 200; 5 services active; 317 MB available after it. Backup `abaad-20261229-073544`. Way back: `bash /opt/abaad-node/full.sh back`.
To have the 350 MB the check asks for, three services nobody uses were stopped (not disabled; a restart brings them back): `fwupd`, `php8.3-fpm`, `multipathd`. `/Saad` runs on PHP 8.4, pool `saad`.
**No merge into `main` while Node serves** (a deploy restarts `abaad-queue`). NOT yet tried on Node: print, Paymob, WhatsApp.

**29 December, 12:00 Muscat, first readings after the switch:** reconcile all 0; INV-000310 sold on Node by the owner in the demo shop (11:50:59), its email job done once; four scheduled commands ran with exit 0; 41 answers, no 5xx; 0 restarts, 306 MB available. Next: a small real Paymob link, then WhatsApp, then print.

**29 December, 14:32 Muscat: Paymob proven on Node with a real payment.** Shop 5, a live link of 20.000 made 14:30:59, paid 14:31:52, collected 20.000, one notice answered 200; reconcile all 0, one owner for each. Refund through Paymob: not tried. Left: WhatsApp, print.
The finance fixes and the guard against counting a purchase twice (`claude/gifted-keller-ebqgf5`, `789f30388`) are being ported on `migration/bill-overlap`, local until the round is done; no merge, no deploy.

**29 December, 14:56 Muscat: WhatsApp conversations proven on Node.** Shop 5: a message in (Meta to Node, 6 notices, all 200), the automatic reply sent, an employee's reply from the panel delivered within a second; the owner confirms each arrived once. No WhatsApp error in Node's log. Not seen yet: an order-status template message, a campaign. Left: print.

**29 December, evening. DECISION of the owner («اعتمد Node وحده»): from now on changes are made in Node only.** Laravel is frozen as the way back until 5 January, then the owner decides whether to retire it and where Node's code and deploy live. What it means:
- New work goes to `migration/integration` by its own branch: Node's code, and the shared screens in `resources/js`. No Laravel half, no merge into `main`.
- Generated files (`*/generated/`) are no longer made again from PHP for a new change: they are edited as ordinary code from the first change on, and the generator is not run over them again.
- Tests: the area that changed, on Node, plus a short regression of selling, money and permissions. Money and permissions stay fully tested. The comparison with Laravel ends with the round now running.
- No change of the database's shape before 5 January, so that `full.sh back` stays safe. After a return the new changes are absent and the data stay.
- The last double round: the bank fixes and the duplicate-purchase guard, the shared WhatsApp pages, the stock refresh. One package, at the owner's word.

**29 December, 18:30 UTC. The next package is ready and NOT installed; it waits for the owner's typed word.** `7b2b1c825` over `2dcfcad96`, branch `migration/next-package`: the bank and cheque fixes, the guard against counting a purchase twice, the WhatsApp pages, the stock refresh. File, commands and proof: `deploy/server/next/README.md` on that branch. No change of the database's shape. Areas run again on its code: c1, c3, c5, c6, c7, t3, t4, t5b, gate PASS; t11 PASS on a rerun (one race of two WhatsApp statuses); c11 1,616 of 1,617, the one left is the order of two activity-log rows of two simultaneous requests (one expense and one entry on both sides).
