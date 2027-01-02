# Lessons

Faults that taught something, newest first. Read the titles before a task in the same area. An entry is five lines: what happened, root cause, repair, the test that holds it, the lesson. If the lesson is a rule, it goes to `.claude/rules/` and stands here as a pointer. No secret, no merchant, no weakness still open: this repository is public.

## 2027-01-02: what was left for Laravel to do was done by nobody
- **Seen:** a cashier who had ticked «remember me» and came back after the session ended could not sell or open the till; a campaign of WhatsApp set for an hour left four hours before it.
- **Cause:** two leftovers of the move. The till and the inbox still handed the session to an address of Laravel that no longer exists, while every other guard had been switched; and `setTimezone` of the runtime changes nothing, which is right only for a time that is already in Muscat.
- **Repair:** both guards end or renew the session here (`t4/session_write.ts`), and the hour is read from its moment. The guard of the panel already ended it, without the reason at the door: left as it is.
- **Held by:** `till-session.test.mjs`, `campaign-hour.test.mjs`.
- **Lesson:** when an owner of something changes, search for the old owner's address in the whole code, not in the list of the plan. And test a remembered visitor and a time that carries `Z`.

## 2027-01-02: a phone's way to Meta passed every stand-in and opened the Facebook application
- **Seen:** request 563 linked WhatsApp from every emulated phone; on the owner's iPhone the Facebook application opened on its home page.
- **Cause:** the way to Meta carried his tap. iOS gives a link to an application when the host differs from the page shown and the navigation comes from a tap, and asks again at every redirect. An emulated phone has no such rule, and three earlier repairs were guesses about it.
- **Repair:** read from WebKit's own source: an isolated frame leaves after the tap has expired (`resources/js/lib/leave.ts`), and the platform's log says where a try stopped. Whether iOS then keeps quiet waits for a real iPhone.
- **Held by:** `node-migration/tests/whatsapp-phone.browser.mjs`, which asks the browser whether the navigation carried a tap. Its first version passed without the repair too.
- **Lesson:** a stand-in proves our half alone. For the other half, read the rule at its source and measure what it decides by; then take the repair away and see the test fail.

## 2027-01-01: a green request was merged and its install ran out of time
- **Seen:** request 552 passed ABAAD Verify in 234 seconds; the same code before the install was cut at 300, twice. Nothing was installed and the queue halted for everybody.
- **Cause:** the tests of the server had grown to 200 to 250 seconds on one machine, and two machines of GitHub differ by more than what was left. A pass close to the limit was read as a pass.
- **Repair:** the same files in two halves on two machines (`checks.sh server 1/2`, `2/2`), none taken away and the limit as it was.
- **Held by:** `scripts/flow/test_flow.py` (every part is run in both workflows).
- **Lesson:** time left under a limit is a result too: past two thirds of it, split before the next merge.

## 2026-12-31: what is harmless while a person looks is not harmless alone
- **Seen:** an hour before releases without a person were to begin, the independent reader changed `gross - expenses` to `gross` in the reports, and the tool called it low. So were a dropped permission after a comment, and a pay button given the class `hidden`.
- **Cause:** the levels were written while every release was read by the owner anyway; nobody had asked what the lowest one lets through by itself.
- **Repair:** the first, a longer list of what is forbidden, fell to the same reader within minutes («Unpaid» became «Paid», a button changed its label). The second gave up judging meaning: low is a document or a new test, and the rest waits for a person. The tool became shorter.
- **Held by:** `scripts/flow/test_flow.py` (`Levels`), which asks it of every file of the repository.
- **Lesson:** before a person is taken out of a road, try to pass the worst thing you can through it.

## 2026-12-31: a new limit does not bind the copies already out
- **Seen:** the night was written into the policy and the tool, and an older copy of the tool on another branch would still have released at noon once the switch was on. Found by the independent reader before the merge.
- **Cause:** the policy is read from `node-production`, and the code from each session's own branch.
- **Repair:** the permission has a new name that only the new code knows; the old name stays false.
- **Held by:** `test_the_old_name_opens_nothing_for_an_old_copy_of_the_tool`.
- **Lesson:** when a permission becomes narrower, ask what yesterday's code does with it.

## 2026-12-31: a PHP test guards a screen by its text
- **Seen:** a change of the till's search row was green on Node and in the browser, and fell in `CI`: `TabletKeyboardTest` refuses the words `lg:flex-row` anywhere in `resources/js/Pages/Pos/Index.tsx`.
- **Cause:** its rule (the cart stands beside the products on an upright tablet) is right and was kept; it reads the source, not the screen (DEC-002), and nobody ran it before the push.
- **Repair:** the same layout in other words; the test untouched.
- **Held by:** the rule itself is now measured in Chromium too, `node-migration/tests/acts.browser.mjs`.
- **Lesson:** before pushing a screen, `grep -rl <its path> tests/Feature tests/Unit` and run what names it. The screens are still guarded there.

## 2026-12-31: Node was tested only after its merge
- **Seen:** a request to `node-production` ran 17 shards of Laravel and not one test of Node; those ran inside the deploy, after the merge.
- **Cause:** `CI` was written for `main`. When production moved to another branch, nobody asked again what stands before the merge.
- **Repair:** `.github/workflows/abaad-verify.yml`.
- **Held by:** the verdict `ABAAD Verify`, once the branch requires it.
- **Lesson:** when the road to production moves, list its gates again and see each one refuse.

## 2026-12-31: a waiting deploy could be cancelled by the next
- **Seen:** `deploy-node.yml` had `cancel-in-progress: false`, taken to mean that nobody is cancelled.
- **Cause:** it protects the running one only. By default GitHub keeps a single waiting run and cancels the one before it.
- **Repair:** `queue: max`, and `flow.py turn` before anything is asked of the server.
- **Held by:** `scripts/flow/test_flow.py` (`Turn`, `Queue`); the difference was seen on GitHub in a drill.
- **Lesson:** a setting's name is not its contract. Try it with three at once.

## 2026-12-31: a guard that read words let logic through
- **Seen:** the first form of `flow.py risk` called `due - cash` instead of `cash - due` on the till a low change, and let a released failure be forgotten by a run that had installed nothing. The tests were green; an independent reader found both.
- **Cause:** low meant "nothing alarming was seen" and healthy meant "the last run is green".
- **Repair:** low must be proven (`only_looks`), and a run that installs nothing under a failure is red.
- **Held by:** `scripts/flow/test_flow.py`.
- **Lesson:** a guard asks for proof of safety, not for the absence of a warning. And its author is not its reviewer.

## 2026-12-31: a check that failed once in three runs
- **Seen:** the English screens failed with ECONNRESET after passing on the same code.
- **Cause:** the server closes a silent connection after six seconds; a request sent on it at that moment is cut. Reproduced: 2 of 120 at six seconds, 0 of 120 with a connection of its own.
- **Repair:** `ALONE` in `node-migration/tests/browser-kit.mjs`.
- **Held by:** the same file; every request beside the pages goes through it.
- **Lesson:** an unsteady check is reproduced and explained, not run again. The first guess (five seconds) did not reproduce it, and was wrong.

## 2026-12-31: a slow shard was blamed on the wrong test
- **Seen:** one shard of thirteen took 8 to 10 minutes, the others about 5. The name first in its log was of the deploy tests, which took 29 seconds.
- **Cause:** `.github/ci-weights.json` was two weeks old; tests born since weigh the median, and four heavy ones fell together (262 seconds).
- **Repair:** not made yet: `docs/engineering/STANDARDS-PLAN.md`. The tool that writes the weights no longer empties them when it reads nothing.
- **Held by:** the weekly pass looks at the slowest shard against the middle one.
- **Lesson:** read the times, not the names.

## 2026-12-31: nineteen screens fell in the test and not in production
- **Seen:** the first run in a browser showed every screen of the platform broken: a route's name was unknown to the screens.
- **Cause:** the tests read an old map of routes; the package ships a newer one.
- **Repair:** the browser's run uses the map that is shipped, brought up to date by the package's own tool.
- **Held by:** `node-migration/tests/screens-others.browser.mjs`.
- **Lesson:** before calling it a live fault, or a false alarm, find out what production really gets.

## 2026-12-30: memory was freed in the wrong place
- **Seen:** an install refused for memory; idle PHP workers were blamed and stopped, which gave 8 MB.
- **Cause:** a guess instead of a measurement.
- **Repair:** `install.sh room`, measured on a machine like the server; `node-migration/deploy/server/next/README.md`.
- **Held by:** the memory drill.
- **Lesson:** measure on the same size of machine before touching the server.

## Older
- A refused unique key inside a transaction kills it on PostgreSQL: DEC-003.
- Causes of unsteady tests: `.claude/rules/testing.md`.
