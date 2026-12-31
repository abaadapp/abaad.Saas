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
        self.assertEqual(level(("docs/engineering/STATUS.md", "M", ["+x"])), "low")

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

    def test_a_small_repair_of_the_server_is_low_and_a_large_one_is_not(self):
        p = APP + "reports/list.ts"
        self.assertEqual(level((p, "M", ["+x"] * 5)), "low"); self.assertNotEqual(level((p, "M", ["+x"] * 41)), "low"); self.assertNotEqual(level((p, "M", ["+const amount = 1"])), "low")

    def test_what_is_not_known_a_new_file_and_much_code_are_never_low(self):
        for c in (("strange/file.xyz", "M", ["+x"]), (APP + "unknown/x.ts", "M", ["+x"]), ("resources/js/New.tsx", "A", ["+x"]), ("resources/js/A.tsx", "M", ["+x"] * 121), ("resources/js/A.tsx", "D", [])): self.assertEqual(level(c), "medium", c[0])

    def test_a_test_may_be_added_but_not_weakened(self):
        t = "node-migration/tests/selling.test.mjs"
        self.assertEqual(level((t, "A", ["+x"] * 300)), "low"); self.assertEqual(level((t, "M", ["+x"])), "low"); self.assertEqual(level((t, "M", ["-assert", "+x"])), "medium"); self.assertEqual(level((t, "D", ["-x"])), "high"); self.assertEqual(level((t, "M", ["+test.skip()"])), "medium")

    def test_the_highest_of_all_counts(self): self.assertEqual(level(("lang/en.json", "M", ["+x"]), (APP + "finance/a.ts", "M", ["+x"])), "high")
    def test_it_is_shipped_switched_off(self): self.assertIs(POLICY["auto_release"], False)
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
        self.put("scripts/flow/policy.json", json.dumps({**POLICY, "auto_release": True, "high": [], "medium": [], "high_domains": []})); self.put(APP + "finance/a.ts", "b\n"); self.commit()
        lv, why = flow.level_of("base"); self.assertEqual(lv, "high"); self.assertEqual({p for l, p, _ in why if l == "high"}, {"scripts/flow/policy.json", APP + "finance/a.ts"}); self.assertIs(flow.policy_of("base")["auto_release"], False)

    def test_a_file_moved_out_of_a_guarded_place_is_still_seen_there(self):
        self.g("mv", APP + "finance/a.ts", "resources.txt"); self.commit(); self.assertNotEqual(flow.level_of("base")[0], "low")

    def test_the_request_raises_and_never_lowers(self):
        self.put("lang/en.json", "b\n"); self.commit(); self.assertEqual(flow.level_of("base")[0], "low"); self.assertEqual(flow.level_of("base", said="Risk: high")[0], "high")
        self.assertEqual(flow.level_of("base", said="Risk: <!-- low | medium | high -->")[0], "low"); self.assertEqual(flow.level_of("base", said="Risk: <!-- low | medium\n | high --> high")[0], "high")
        self.put(APP + "finance/a.ts", "b\n"); self.commit(); self.assertEqual(flow.level_of("base", said="Risk: low")[0], "high")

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
    def ask(self, *runs):
        with mock.patch.object(flow, "gh", lambda *a, **k: {"workflow_runs": [{"display_title": "ABAAD Verify for " + b, "status": s, "conclusion": c, "created_at": f"2026-12-31T0{i}:00:00Z", "run_started_at": "", "updated_at": ""} for i, (b, s, c) in enumerate(runs)]}): return flow.verdict("x")[0]

    def test_of_the_newest_run_for_this_branch(self):
        t = flow.TRUNK; self.assertEqual(self.ask((t, "completed", "failure"), (t, "completed", "success")), "green"); self.assertEqual(self.ask((t, "completed", "success"), (t, "in_progress", None)), "pending")
        self.assertEqual(self.ask((t, "completed", "cancelled")), "red"); self.assertEqual(self.ask(("migration/integration", "completed", "success")), "none")


def entry(n, at, **k): return {"n": n, "at": at, "draft": False, "checks": "green", "behind": 0, "moved": at, **k}
def state(*q, **k): return {"running": None, "halted": None, "free_since": 0, "now": 100, "queue": list(q), **k}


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
