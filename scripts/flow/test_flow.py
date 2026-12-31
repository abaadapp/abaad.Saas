#!/usr/bin/env python3
"""python3 scripts/flow/test_flow.py : no network, a second. The rules of the queue and of the levels, each with its opposite."""
import json, os, subprocess, sys, tempfile, unittest
from pathlib import Path
from unittest import mock
sys.path.insert(0, str(Path(__file__).parent))
import flow

ROOT = Path(__file__).resolve().parents[2]
POLICY = json.loads((ROOT / "scripts/flow/policy.json").read_text())
DOMAINS = json.loads((ROOT / ".claude/skills/verify/reference/domains.json").read_text())
APP = "node-migration/server/app/"


def level(*changes): return flow.classify([dict(path=p, status=s, lines=list(l)) for p, s, l in changes], POLICY, DOMAINS)[0]


class Levels(unittest.TestCase):
    def test_words_and_looks_are_low(self):
        self.assertEqual(level(("lang/en.json", "M", ['-"السعر": "Prise"', '+"السعر": "Price"'])), "low")
        self.assertEqual(level(("resources/js/Pages/Admin/Finance/Index.tsx", "M", ['-<div className="p-2">', '+<div className="p-4">'])), "low")

    def test_a_screen_that_touches_money_or_sends_is_not(self):
        for line in ("+const total = a + b", "+router.post(url)", "+{can('x') && <b/>}"): self.assertEqual(level(("resources/js/Pages/Admin/X.tsx", "M", [line])), "medium", line)

    def test_a_look_is_proven_and_not_supposed(self):
        p = "resources/js/Pages/Admin/X.tsx"
        for a, b in (("cash - due", "due - cash"), ("{canApprove && <b/>}", "{<b/>}"), ("if (a > 1)", "if (a >= 1)"), ("s === 'paid'", "s === 'open'"), ("onClick={save}", "onClick={drop}"), ("disabled", "")): self.assertEqual(level((p, "M", ["-" + a, "+" + b])), "medium", a)
        for a, b in (("<b className='x'>قديم</b>", "<b className='y'>جديد</b>"), ("{t('حفظ')}", "{t('احفظ')}"), ("        نصّ قديم", "        نصّ جديد"), ("// why", "// because")): self.assertEqual(level((p, "M", ["-" + a, "+" + b])), "low", a)

    def test_high_wins_where_a_file_belongs_to_two(self):
        for f in ("invoices/render/announce.ts", "pos/support/print_jobs.ts", "products/reads.ts"): self.assertEqual(level((APP + f, "M", ["-a > b", "+a >= b"])), "high", f)

    def test_what_the_owner_named_is_high(self):
        for p in (APP + "finance/journal.ts", APP + "invoices/paymob_webhook.ts", APP + "pos/checkout.ts", APP + "t4/auth.ts", APP + "platform_accounts/plans.ts", "node-migration/tests/world/schema.sql", "node-migration/deploy/x/up.sql", "database/migrations/x.php",
                  "ops/backup/abaad-backup.sh", ".github/workflows/deploy-node.yml", "node-migration/server/package-lock.json", "package.json", "app/Support/Ledger.php"): self.assertEqual(level((p, "M", ["+x"])), "high", p)

    def test_the_rules_themselves_are_high(self):
        for p in ("CLAUDE.md", "AGENTS.md", ".claude/settings.json", ".claude/skills/verify/SKILL.md", ".claude/skills/verify/reference/domains.json", "scripts/flow/policy.json", "scripts/flow/flow.py", "docs/engineering/RELEASE-FLOW.md", "node-migration/tests/run.mjs", "node-migration/tests/kit.mjs", "node-migration/tests/browser-kit.mjs", "vitest.config.ts"): self.assertEqual(level((p, "M", ["+x"])), "high", p)

    def test_no_code_of_the_server_is_low(self):
        for p, a, b in ((APP + "reports/ledger.ts", "const profit = r3(gross - expenses)", "const profit = r3(gross)"), (APP + "reports/ledger.ts", "and status != ${STR.CANCELLED}", ""), (APP + "pdf/portal.ts", "if (!(await portalOn(bid))) return refuse(http, 404)", ""),
                        (APP + "pdf/generated/classes/CheckPlanFeature.ts", "['admin.reports.pdf', 'reports_advanced'],", ""), (APP + "t5/lang.ts", "a", "b"), ("node-migration/server/start/routes.ts", "a", "b")): self.assertNotEqual(level((p, "M", ["-" + a, "+" + b])), "low", p)
        everything = {p for v in DOMAINS.values() if isinstance(v, dict) for p in v.get("node", [])}; self.assertGreater(len(everything), 40)
        self.assertEqual([p for p in everything if level((p.replace("**", "x.ts").replace("*", "x"), "M", ["+x"])) == "low"], [])

    def test_what_only_seems_a_look(self):
        p = "resources/js/Pages/Admin/X.tsx"
        for lines in (["+/*", "+*/"], ["-  * qty", "+  * qty * 1.05"], ["-{/* pay */} {can('refund') && <Button onClick={refund} />}", "+{/* pay */} <Button onClick={refund} />"], ["-<Button className=''>", "+<Button className='hidden'>"], ["-<b className='p-2'>", "+<b className='p-2 opacity-0'>"],
                      ["-<b className='p-2 hidden'>", "+<b className='p-2'>"], ["-<b className='p-2'>", "+<b className='p-2 fixed inset-0'>"], ["+// a", "+drop()"], ["-a b", "+ab"]): self.assertEqual(level((p, "M", lines)), "medium", lines)
        self.assertEqual(level(("resources/css/app.css", "M", ["+.total { display: none }"])), "medium")

    def test_what_tells_the_sessions_what_to_do_is_not_low(self):
        for p in ("AI_COMMAND_CENTER/EXECUTION_PROTOCOL.md", "docs/engineering/STATUS.md", "DEPLOYMENT.md", ".claude/rules/node.md"): self.assertNotEqual(level((p, "M", ["+x"])), "low", p)
        self.assertEqual(level(("docs/run.sh", "M", ["+x"])), "medium", "a script is not words because of its folder"); self.assertEqual(level(("docs/engineering/LESSONS-LEARNED.md", "M", ["+x"])), "low")

    def test_what_is_not_known_a_new_file_and_much_code_are_never_low(self):
        for c in (("strange/file.xyz", "M", ["+x"]), (APP + "unknown/x.ts", "M", ["+x"]), ("resources/js/New.tsx", "A", ["+x"]), ("resources/js/A.tsx", "M", ["+x"] * 121), ("resources/js/A.tsx", "D", [])): self.assertEqual(level(c), "medium", c[0])

    def test_a_test_may_be_added_but_not_weakened(self):
        t = "node-migration/tests/selling.test.mjs"
        self.assertEqual(level((t, "A", ["+x"] * 300)), "low"); self.assertEqual(level((t, "M", ["+x"])), "low"); self.assertEqual(level((t, "M", ["-assert", "+x"])), "medium"); self.assertEqual(level((t, "D", ["-x"])), "high"); self.assertEqual(level((t, "M", ["+test.skip()"])), "medium")

    def test_the_highest_of_all_counts(self): self.assertEqual(level(("lang/en.json", "M", ["+x"]), (APP + "finance/a.ts", "M", ["+x"])), "high")
    def test_the_switch_is_off_or_names_what_this_copy_asks(self): self.assertIn(POLICY["alone_at_night"], (False, flow.ALONE)); self.assertTrue(flow.night(POLICY, 0))      # turned on by the owner, 2026-12-31
    def test_a_plain_yes_is_not_enough(self): self.assertIsNot(POLICY["alone_at_night"], True, "the copies of the first evening know True, and do not ask CI")
    def test_the_old_name_opens_nothing_for_an_old_copy_of_the_tool(self): self.assertIs(POLICY["auto_release"], False, "copies from before the night know this name alone and would release by day")
    def test_every_domain_it_names_exists(self): self.assertEqual([d for d in POLICY["high_domains"] + POLICY["low_domains"] if d not in DOMAINS], [])


class FromGit(unittest.TestCase):
    """On a repository of its own: the diff is read whole, and a branch cannot loosen the policy that judges it"""
    def setUp(self):
        self.d = tempfile.TemporaryDirectory(); self.was = os.getcwd(); os.chdir(self.d.name); self.addCleanup(lambda: (os.chdir(self.was), self.d.cleanup()))
        self.g("init", "-q", "-b", "base"); self.put("scripts/flow/policy.json", json.dumps(POLICY)); self.put(".claude/skills/verify/reference/domains.json", json.dumps(DOMAINS)); self.put("lang/en.json", "a\n"); self.put(APP + "finance/a.ts", "a\n"); self.commit(); self.g("checkout", "-qb", "work")
    def g(self, *a): subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", *a], check=True, capture_output=True)
    def put(self, p, t): Path(p).parent.mkdir(parents=True, exist_ok=True); Path(p).write_text(t)
    def commit(self): self.g("add", "-A"); self.g("commit", "-qm", "x")

    def test_a_branch_cannot_open_the_door_for_itself(self):
        self.put("scripts/flow/policy.json", json.dumps({**POLICY, "alone_at_night": "anything", "high": [], "medium": [], "high_domains": []})); self.put(APP + "finance/a.ts", "b\n"); self.commit()
        lv, why = flow.level_of("base"); self.assertEqual(lv, "high"); self.assertEqual({p for l, p, _ in why if l == "high"}, {"scripts/flow/policy.json", APP + "finance/a.ts"}); self.assertEqual(flow.policy_of("base")["alone_at_night"], POLICY["alone_at_night"])

    def test_a_file_moved_out_of_a_guarded_place_is_still_seen_there(self):
        self.g("mv", APP + "finance/a.ts", "resources.txt"); self.commit(); self.assertNotEqual(flow.level_of("base")[0], "low")

    def test_the_request_raises_and_never_lowers(self):
        self.put("lang/en.json", "b\n"); self.commit(); self.assertEqual(flow.level_of("base")[0], "low"); self.assertEqual(flow.level_of("base", said="Risk: high")[0], "high")
        self.assertEqual(flow.level_of("base", said="Risk: <!-- low | medium | high -->")[0], "low"); self.assertEqual(flow.level_of("base", said="Risk: <!-- low | medium\n | high --> high")[0], "high")
        self.put(APP + "finance/a.ts", "b\n"); self.commit(); self.assertEqual(flow.level_of("base", said="Risk: low")[0], "high")

    def test_a_line_that_moved_is_not_a_look(self):
        p = "resources/js/Pages/X.tsx"; self.put(p, "if (!canRefund) return\na()\nb()\n"); self.commit(); base = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip(); self.put(p, "a()\nb()\nif (!canRefund) return\n"); self.commit()
        c = flow.changes_of(base); self.assertEqual(len(c[0]["hunks"]), 2); self.assertEqual(flow.classify(c, POLICY, DOMAINS)[0], "medium")

    def test_a_changed_line_that_begins_with_dashes_is_not_lost(self):
        self.put("resources/x.css", "a\n"); self.commit(); base = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip(); self.put("resources/x.css", "++ price\n"); self.commit()
        self.assertEqual(flow.changes_of(base)[0]["lines"], ["-a", "+++ price"])


class Approved(unittest.TestCase):
    """The word was given for one head: node-production merged into it is the same work, anything else is not"""
    setUp, g, put, commit = FromGit.setUp, FromGit.g, FromGit.put, FromGit.commit
    def head(self): return subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()

    def test_only_a_clean_merge_of_the_trunk_keeps_it(self):
        self.put("mine", "1\n"); self.commit(); given = self.head(); self.g("checkout", "-q", "base"); self.put("theirs", "1\n"); self.commit(); self.g("update-ref", "refs/remotes/origin/node-production", "base"); self.g("checkout", "-q", "work")
        self.g("merge", "-q", "--no-ff", "-m", "m", "base"); self.assertTrue(flow.same_work(given, given)); self.assertTrue(flow.same_work(given, self.head()))
        good = self.head(); self.put("mine", "2\n"); self.commit(); self.assertFalse(flow.same_work(given, self.head()), "a commit pushed after the word")
        self.g("reset", "-q", "--hard", good); self.put("mine", "3\n"); self.g("add", "-A"); self.g("commit", "-q", "--amend", "-m", "m"); self.assertFalse(flow.same_work(given, self.head()), "a change hidden inside the merge")
        self.g("reset", "-q", "--hard", given); self.g("checkout", "-qb", "other"); self.put("other", "1\n"); self.commit(); self.g("checkout", "-q", "work"); self.g("merge", "-q", "--no-ff", "-m", "m", "other"); self.assertFalse(flow.same_work(given, self.head()), "another branch merged in")


class Verdict(unittest.TestCase):
    def ask(self, *runs, ci=(("completed", "success"),), to=flow.TRUNK, both=True):
        row = lambda i, title, s, c: {"display_title": title, "status": s, "conclusion": c, "created_at": f"2026-12-31T0{i}:00:00Z", "run_started_at": "", "updated_at": ""}
        def gh(path, *a, **k): return {"workflow_runs": [row(i, "CI for " + to, *r) for i, r in enumerate(ci)] if "/ci.yml/" in path else [row(i, "ABAAD Verify for " + r[0], *r[1:]) for i, r in enumerate(runs)]}
        with mock.patch.object(flow, "gh", gh): return flow.verdict("x", both)[0]

    def test_of_the_newest_run_for_this_branch(self):
        t = flow.TRUNK; self.assertEqual(self.ask((t, "completed", "failure"), (t, "completed", "success")), "green"); self.assertEqual(self.ask((t, "completed", "success"), (t, "in_progress", None)), "pending")
        self.assertEqual(self.ask((t, "completed", "cancelled")), "red"); self.assertEqual(self.ask(("migration/integration", "completed", "success")), "none")

    def test_ci_is_asked_too(self):
        good = (flow.TRUNK, "completed", "success")
        for ci, want in (((("completed", "failure"),), "red"), ((("completed", "cancelled"),), "red"), ((("in_progress", None),), "pending"), ((), "none"), ((("completed", "failure"), ("completed", "success")), "green")): self.assertEqual(self.ask(good, ci=ci), want, ci)
        self.assertEqual(self.ask((flow.TRUNK, "completed", "failure"), ci=(("in_progress", None),)), "red")
        self.assertEqual(self.ask(good, to="migration/integration"), "none", "the run of another request from the same commit"); self.assertEqual(self.ask(good, ci=(("completed", "failure"),), both=False), "green", "a repair asks ABAAD Verify alone")


def entry(n, at, **k): return {"n": n, "at": at, "draft": False, "night": False, "checks": "green", "behind": 0, "moved": at, **k}
def state(*q, **k): return {"running": None, "halted": None, "free_since": 0, "now": 100, "night": (False, 5000, "Asia/Muscat"), "queue": list(q), **k}


class Queue(unittest.TestCase):
    def act(self, s, n, **k): return flow.decide(s, n, **k)[0]

    def test_first_in_first_out_whatever_the_number(self):
        s = state(entry(9, 10), entry(3, 20), entry(5, 20)); self.assertEqual([self.act(s, n) for n in (9, 3, 5)], ["merge", "wait", "wait"])

    def test_nobody_goes_while_a_release_runs(self):
        s = state(entry(1, 1), running="abc"); self.assertEqual(self.act(s, 1), "wait")

    def test_a_failure_halts_everybody_but_the_repair_and_nobody_loses_the_place(self):
        s = state(entry(1, 1), entry(2, 2), halted={"sha": "abc", "conclusion": "failure"}); self.assertEqual([self.act(s, 1), self.act(s, 2)], ["wait", "wait"]); self.assertEqual(self.act(s, 2, repair=True), "merge")
        self.assertEqual(self.act(state(entry(1, 1), entry(2, 2)), 2, repair=True), "stop", "no repair when nothing is broken")

    def test_behind_is_brought_up_to_date_and_never_merged_untested(self):
        self.assertEqual(self.act(state(entry(1, 1, behind=2)), 1), "update"); self.assertEqual(self.act(state(entry(1, 1, checks="pending")), 1), "wait")
        for bad in ("red",): self.assertEqual(self.act(state(entry(1, 1, checks=bad)), 1), "stop")
        self.assertEqual(self.act(state(entry(1, 1, checks="none")), 1), "wait"); self.assertEqual(self.act(state(entry(1, 1, behind=1), halted={"sha": "a", "conclusion": "failure"}), 1, repair=True), "update")

    def test_one_that_cannot_go_does_not_hold_the_others(self):
        for k in ({"checks": "red"}, {"checks": "none"}, {"draft": True}): self.assertEqual(self.act(state(entry(1, 1, **k), entry(2, 2)), 2), "merge", k)
        self.assertEqual(self.act(state(entry(1, 1, checks="pending"), entry(2, 2)), 2), "wait")

    def test_a_session_that_fell_asleep_lets_the_next_one_pass_after_five_minutes(self):
        a, b = entry(1, 1), entry(2, 2); self.assertEqual(self.act(state(a, b, now=300), 2), "wait"); self.assertEqual(self.act(state(a, b, now=302), 2), "merge"); self.assertEqual(self.act(state(entry(1, 1, checks="pending"), b, now=302), 2), "wait", "its checks run"); self.assertEqual(self.act(state(a, b, now=302), 1), "merge", "it kept its place")
        self.assertEqual(self.act(state(a, b, now=5000, free_since=4900), 2), "wait", "the road was busy: that is not sleep")

    def test_who_is_not_in_it_does_not_go(self): self.assertEqual(self.act(state(entry(1, 1)), 7), "stop"); self.assertEqual(self.act(state(entry(1, 1, draft=True)), 1), "stop")

    def test_halted_until_a_green_run_comes_after(self):
        r = lambda c, s="completed": {"status": s, "conclusion": c, "sha": "x"}
        self.assertIsNone(flow.halted([r("success"), r("failure")])); self.assertIsNone(flow.halted([])); self.assertIsNone(flow.halted([r("skipped")])); self.assertTrue(flow.halted([r("skipped"), r("failure")]), "a closed road repairs nothing")
        for c in ("failure", "cancelled", "timed_out"): self.assertTrue(flow.halted([r(c), r("success")]), c)
        self.assertTrue(flow.halted([r(None, "in_progress"), r("failure")]))


class Night(unittest.TestCase):
    """What goes without the owner's word goes in the night; what has his word goes at any hour"""
    act = Queue.act
    def at(self, text, **n): return flow.night({"night": {"from": "00:15", "to": "01:15", "zone": "Asia/Muscat", **n}}, flow.when(text))

    def test_its_hours_are_those_of_the_shops(self):
        for utc, is_open in (("2026-12-31T20:14:59Z", False), ("2026-12-31T20:15:00Z", True), ("2026-12-31T21:14:59Z", True), ("2026-12-31T21:15:00Z", False), ("2027-01-01T00:30:00Z", False)): self.assertIs(self.at(utc)[0], is_open, utc)
        self.assertEqual(self.at("2026-12-31T17:00:00Z")[1], flow.when("2026-12-31T20:15:00Z")); self.assertEqual(self.at("2026-12-31T21:15:00Z")[1], flow.when("2027-01-01T20:15:00Z"), "the next one")

    def test_one_that_passes_midnight(self):
        n = {"from": "23:00", "to": "01:00"}
        for utc, is_open in (("2026-12-31T18:59:00Z", False), ("2026-12-31T19:00:00Z", True), ("2026-12-31T20:30:00Z", True), ("2026-12-31T21:00:00Z", False)): self.assertIs(self.at(utc, **n)[0], is_open, utc)

    def test_a_policy_without_a_sound_night_opens_none(self):
        for bad in ({}, {"night": None}, {"night": {"from": "00:15"}}, {"night": {"from": "25:00", "to": "01:00", "zone": "Asia/Muscat"}}, {"night": {"from": "00:15", "to": "01:15", "zone": "Nowhere/X"}}, {"night": {"from": "01:00", "to": "01:00", "zone": "Asia/Muscat"}}): self.assertIsNone(flow.night(bad, 0), bad)
        self.assertEqual(flow.decide(state(entry(1, 1), night=None), 1, alone=True)[0], "stop"); self.assertEqual(self.act(state(entry(1, 1), night=None), 1), "merge", "with his word")

    def test_by_day_it_keeps_its_place_and_holds_nobody(self):
        day, dark = state(entry(1, 1, night=True), entry(2, 2)), state(entry(1, 1, night=True), entry(2, 2), night=(True, 90, "Asia/Muscat"))
        self.assertEqual(self.act(day, 1), "merge", "his word is enough, whatever the label says"); self.assertEqual(self.act(day, 1, alone=True), "later"); self.assertEqual(self.act(day, 2), "merge"); self.assertEqual([self.act(dark, 1, alone=True), self.act(dark, 2)], ["merge", "wait"])

    def test_the_label_is_not_needed_for_the_rule(self): self.assertEqual(self.act(state(entry(1, 1)), 1, alone=True), "later"); self.assertEqual(self.act(state(entry(1, 1)), 1), "merge")
    def test_what_is_wrong_is_found_by_day(self):
        for k, want in (({"checks": "red"}, "stop"), ({"checks": "pending"}, "wait"), ({"checks": "none"}, "wait"), ({"behind": 9}, "update"), ({}, "later")): self.assertEqual(self.act(state(entry(1, 1, **k)), 1, alone=True), want, k)

    def test_it_says_when(self): self.assertIn("1970-01-01T05:23:20[Asia/Muscat]", flow.decide(state(entry(1, 1)), 1, alone=True)[1])

    def test_a_night_one_is_not_asleep_because_it_waited_for_the_night(self):
        q = (entry(1, 1, night=True), entry(2, 2)); self.assertEqual(self.act(state(*q, now=9000, night=(True, 8900, "Asia/Muscat")), 2), "wait"); self.assertEqual(self.act(state(*q, now=9201, night=(True, 8900, "Asia/Muscat")), 2), "merge")

    def test_a_failure_halts_the_night_too(self): self.assertEqual(self.act(state(entry(1, 1, night=True), night=(True, 90, "Asia/Muscat"), halted={"sha": "a", "conclusion": "failure"}), 1, alone=True), "wait")

    def test_the_policy_shipped_has_a_night_clear_of_the_fixed_work(self):
        n = POLICY["night"]; self.assertTrue(flow.night(POLICY, 0)); self.assertEqual(n["zone"], "Asia/Muscat"); minutes = lambda t: int(t[:2]) * 60 + int(t[3:])
        php = (ROOT / "routes/console.php"); cron = ROOT / "ops/backup"
        if not php.exists() or not cron.exists(): self.skipTest("the schedule is not here")
        import re
        fixed = [m for m in re.findall(r"(?:dailyAt|monthlyOn|weeklyOn)\((?:\d+, )?'(\d\d:\d\d)'", php.read_text())]
        fixed += [f"{(int(h) + 4) % 24:02}:{int(m):02}" for f in cron.glob("*.cron") for m, h in re.findall(r"^(\d+) (\d+) ", f.read_text(), re.M)]     # UTC there
        self.assertGreater(len(fixed), 15); self.assertEqual([t for t in fixed if minutes(n["from"]) <= minutes(t) < minutes(n["to"]) + 10], [], "a release begun at the last minute ends before the next work")


class Go(unittest.TestCase):
    """The whole of `go`, GitHub and git being stand-ins: what is written there, and that nothing is merged when it must not be"""
    def run_(self, approved, is_open, auto=True, level="low", labels=(), policy=None, torn=False, clock=None, old=False):
        wrote, names = [], set(labels); pr = {"state": "open", "base": {"ref": flow.TRUNK}, "head": {"repo": {"full_name": flow.REPO}, "ref": "b", "sha": "h"}, "draft": False, "body": "", "labels": [{"name": l} for l in labels]}
        def gh(path, method="GET", **f):
            if method == "GET": return pr
            wrote.append((method, path)); names.update([f["labels[]"]] if "labels[]" in f else []); names.discard(path.rsplit("/", 1)[-1]) if method == "DELETE" else None
            return {"sha": "merged00"}
        look = lambda ci=True: state(entry(5, 1, night=flow.NIGHT in names and not torn), night=(is_open, 5000, "Asia/Muscat"))
        with mock.patch.multiple(flow, gh=gh, git=lambda *a, **k: (Path(flow.__file__).read_text() + ("#" if old else "")) if a[0] == "show" else "h\n", look=look, level_of=lambda *a: (level, []), policy_of=lambda b: policy or {**POLICY, "alone_at_night": flow.ALONE if auto is True else auto}, verdict=lambda s, ci=True: ("green", 0), same_work=lambda a, b: True, runs_of_deploy=lambda: [{"id": 1, "sha": "merged00", "status": "completed", "conclusion": "success"}]), \
             mock.patch.object(flow.time, "sleep", lambda s: None), mock.patch.object(flow.time, "time", lambda: flow.when(clock or ("2026-12-31T20:20:00Z" if is_open else "2026-12-31T08:00:00Z"))), mock.patch("builtins.print"):
            try: flow.go(5, approved, False, False); code = 0
            except SystemExit as e: code = e.code
        return code, any(m == "PUT" and p.endswith("/merge") for m, p in wrote), names

    def test_without_his_word_by_day_it_waits_in_the_queue_and_in_the_night_it_goes(self):
        self.assertEqual(self.run_(None, False), (3, False, {flow.QUEUED, flow.NIGHT})); self.assertEqual(self.run_(None, False, torn=True)[:2], (3, False), "the label taken off by hand opens no day"); code, merged, _ = self.run_(None, True); self.assertEqual((code, merged), (0, True))

    def test_with_his_word_it_goes_by_day_and_is_no_longer_of_the_night(self): self.assertEqual(self.run_("ادمج", False, labels=[flow.QUEUED, flow.NIGHT]), (0, True, {flow.QUEUED})); self.assertEqual(self.run_("ادمج", False, level="high", auto=False)[:2], (0, True))

    def test_an_older_copy_of_the_tool_releases_nothing_without_his_word(self):
        code, merged, names = self.run_(None, True, old=True); self.assertFalse(merged); self.assertIn("not the flow.py of", str(code)); self.assertEqual(names, set()); self.assertEqual(self.run_("ادمج", True, old=True)[:2], (0, True))

    def test_the_clock_is_asked_last_of_all(self): self.assertEqual(self.run_(None, True, clock="2026-12-31T21:15:01Z")[:2], (3, False)); self.assertEqual(self.run_("ادمج", True, clock="2026-12-31T08:00:00Z")[:2], (0, True)); self.assertEqual(self.run_(None, False, clock="2026-12-31T20:20:00Z")[:2], (3, False), "and the queue is asked too: each guard by itself")

    def test_the_night_opens_nothing_that_was_closed(self):
        for k in ({"auto": False}, {"level": "medium"}, {"level": "high"}, {"policy": {**{a: b for a, b in POLICY.items() if a != "night"}, "alone_at_night": flow.ALONE}}, {"auto": 1}, {"policy": {**POLICY, "alone_at_night": True}}, {"auto": "verify"}, {"policy": {k: v for k, v in {**POLICY, "auto_release": True}.items() if k != "alone_at_night"}}):
            code, merged, names = self.run_(None, True, **k); self.assertFalse(merged, k); self.assertIn("owner's typed word", str(code)); self.assertEqual(names, set(), "it does not even take a place")


class Turn(unittest.TestCase):
    def ask(self, sha, head, runs, labels=(), again=1):
        runs = [{"id": i, "head_sha": s, "status": "completed" if c else "in_progress", "conclusion": c, "run_attempt": again if s == sha else 1, "created_at": f"2026-12-31T0{9 - i}:00:00Z", "updated_at": f"2026-12-31T0{9 - i}:05:00Z"} for i, (s, c) in enumerate(runs)]
        def gh(path, *a, **k): return {"workflow_runs": runs} if "runs" in path else [{"labels": [{"name": l} for l in labels]}] if path.endswith("/pulls") else {"sha": head}
        with mock.patch.object(flow, "gh", gh): return flow.turn(sha)

    def test_go_superseded_halted_repair(self):
        self.assertEqual(self.ask("b", "b", [("b", None), ("a", "success")]), "go"); self.assertEqual(self.ask("b", "c", [("c", None), ("b", None)]), "superseded")
        self.assertEqual(self.ask("b", "b", [("b", None), ("a", "failure")]), "halted"); self.assertEqual(self.ask("b", "b", [("b", None), ("a", "failure")], ["release:repair"]), "go")
        self.assertEqual(self.ask("a", "a", [("a", "failure"), ("z", "success")]), "go", "the same one run again is not halted by itself")

    def test_a_failure_is_not_forgotten_through_one_that_installed_nothing(self):
        self.assertEqual(self.ask("b", "c", [("c", None), ("b", None), ("a", "failure")]), "halted", "red, not superseded and green"); self.assertEqual(self.ask("a", "b", [("b", "failure"), ("a", None), ("z", "success")], again=2), "halted", "run again under a newer merge")


if __name__ == "__main__": unittest.main()
