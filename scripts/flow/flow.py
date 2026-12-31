#!/usr/bin/env python3
"""How sessions work side by side and release one after another (DEC-008, docs/engineering/RELEASE-FLOW.md).

  flow.py tasks [--days 7]          who works on what now, from GitHub and the branches; what touches the files you changed
  flow.py risk [base]               the level of this change (low, medium, high) and why; it can be raised, never lowered
  flow.py status                    what is being released, what waits, and whether the queue is halted
  flow.py go <PR> [--approved "the owner's typed words"] [--repair] [--dry]
                                    takes the PR's turn: waits, brings it up to date, releases it, and stays until the server is seen
  flow.py turn <commit>             (deploy-node.yml) may this merge be installed: go, superseded, or halted
  flow.py notes <commit> <tag>      (deploy-node.yml) the text of the release, from the pull request

The queue is not a second record: it is the open pull requests to node-production that carry the label `release:queued`,
in the order in which they got it. Nobody is thrown out when another comes.
"""
import fnmatch, json, os, re, subprocess, sys, time
from datetime import datetime, timezone
from pathlib import Path

REPO, TRUNK, QUEUED, REPAIR, VERDICT = "abaadapp/abaad.Saas", "node-production", "release:queued", "release:repair", "ABAAD Verify"
LEVELS = ["low", "medium", "high"]
ASLEEP = 30 * 60     # a request that could go and does not, while the road is free, lets the next one pass; it keeps its place
HERE = Path(__file__).resolve().parent


def git(*a, ok=False):
    r = subprocess.run(["git", *a], capture_output=True, text=True)
    if r.returncode and not ok: sys.exit(f"git {' '.join(a)}: {r.stderr.strip()[-400:]}")
    return r.stdout if r.returncode == 0 else None


def gh(path, method="GET", **fields):
    cmd = ["gh", "api", "-X", method, f"repos/{REPO}/{path}"]
    for k, v in fields.items(): cmd += ["-f" if isinstance(v, str) else "-F", f"{k}={v if isinstance(v, str) else json.dumps(v)}"]
    for n in range(4):
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode == 0: return json.loads(r.stdout) if r.stdout.strip() else None
        if method != "GET" or not re.search(r"HTTP 5|timeout|connection", r.stderr, re.I): break
        time.sleep(2 ** n)
    raise RuntimeError(f"{method} {path}: {r.stderr.strip()[-300:]}")


def pages(path, key=None):
    out, n = [], 1
    while True:
        got = gh(f"{path}{'&' if '?' in path else '?'}per_page=100&page={n}")
        got = got[key] if key else got
        out += got; n += 1
        if len(got) < 100: return out


# ------------------------------------------------------------------ the level of a change

def matches(path, pattern):
    if pattern.startswith("**/"): return path.endswith(pattern[2:]) or path == pattern[3:]
    if pattern.endswith("/**"): return path.startswith(pattern[:-2])
    return fnmatch.fnmatchcase(path, pattern) and path.count("/") == pattern.count("/")


def is_test(p): return p.startswith("tests/") or bool(re.match(r"node-migration/tests/[^/]+\.mjs$", p))
def is_words(p): return p.endswith(".md") or p.startswith("docs/")
def is_screen(p): return p.startswith(("resources/js/", "resources/css/", "lang/", "storefront/"))


def classify(changes, policy, domains):
    """changes: [{path, status A|M|D|R, lines: ['+…', '-…']}] -> (level, [(level, path, why)]). What is not known is medium, never low."""
    found, risky, code = [], re.compile(policy["risky_words"], re.I), 0
    def say(level, path, why): found.append((level, path, why))
    for c in changes:
        p, lines, status = c["path"], c["lines"], c["status"]
        rule = next(((lv, why) for lv in ("high", "medium") for pat, why in policy[lv] if matches(p, pat)), None)
        if rule: say(rule[0], p, rule[1]); continue
        if is_test(p):
            if status == "D": say("high", p, "a test is deleted")
            elif status != "A" and any(l.startswith("-") for l in lines): say("medium", p, "a test that was there is changed")
            else: say("low", p, "a test is added")
            continue
        if is_words(p): say("low", p, "a document"); continue
        code += len(lines)
        if status == "D": say("medium", p, "a file is deleted"); continue
        if status == "A": say("medium", p, "a new file: more than a repair"); continue
        word = next((m[0] for l in lines if not p.startswith("lang/") and (m := risky.search(l))), None)
        if is_screen(p): say("medium" if word else "low", p, f"the changed lines speak of «{word}»" if word else "a screen or its words"); continue
        if p.startswith("node-migration/server/app/"):
            mine = [k for k, v in domains.items() if k != "_" and any(matches(p, x) for x in v.get("node", []))]
            hot = [k for k in mine if k in policy["high_domains"] and k not in policy["low_domains"]]
            if [k for k in mine if k in policy["low_domains"]] and not word and len(lines) <= policy["server_low_lines"]: say("low", p, "a small repair of " + mine[0])
            elif hot: say("high", p, "belongs to " + ", ".join(hot))
            else: say("medium", p, f"the changed lines speak of «{word}»" if word else "code of the server")
            continue
        say("medium", p, "not known to the policy")
    if code > policy["low_lines"]: say("medium", f"{code} lines", f"more than {policy['low_lines']} lines of code")
    return LEVELS[max((LEVELS.index(f[0]) for f in found), default=0)], sorted(found, key=lambda f: -LEVELS.index(f[0]))


def of_base(base, path, fallback):
    """From the branch that is asked to receive the change. Only before the file exists there: from here."""
    t = git("show", f"{base}:{path}", ok=True)
    return json.loads(t if t is not None else fallback.read_text())


def policy_of(base): return of_base(base, "scripts/flow/policy.json", HERE / "policy.json")


def changes_of(base, head="HEAD"):
    out, by = [], {}
    for l in git("diff", "--no-renames", "--name-status", f"{base}...{head}").splitlines():
        s, p = l.split("\t", 1); by[p] = {"path": p, "status": s[0], "lines": []}; out.append(by[p])
    now = None
    for l in git("-c", "core.quotepath=off", "diff", "--no-renames", "--no-color", "-U0", f"{base}...{head}").splitlines():
        if l.startswith("diff --git "): now, body = by.get(l.split(" b/", 1)[-1]), False
        elif l.startswith("@@"): body = True
        elif now is not None and body and l[:1] in "+-" and l[1:].strip(): now["lines"].append(l)
    return out


def level_of(base, head="HEAD", said=""):
    domains = of_base(base, ".claude/skills/verify/reference/domains.json", HERE.parents[1] / ".claude/skills/verify/reference/domains.json")
    level, why = classify(changes_of(base, head), policy_of(base), domains)
    m = re.search(r"^\W*Risk\W+(low|medium|high)\b", said or "", re.I | re.M)       # the session may raise it in the PR, never lower it
    if m and LEVELS.index(m[1].lower()) > LEVELS.index(level): level = m[1].lower(); why.insert(0, (level, "the request itself", "says so"))
    return level, why


# ------------------------------------------------------------------ the queue

def when(s): return datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp() if s else 0


def halted(runs):
    """The newest finished run that was not green, if none after it was. runs: newest first."""
    for r in runs:
        if r["status"] != "completed": continue
        return None if r["conclusion"] in ("success", "skipped") else r
    return None


def decide(state, me, repair=False):
    """What the request `me` does now -> (act, why). act: wait, stop, update, merge. Everything it needs is in `state`, so every case has its test."""
    q = sorted(state["queue"], key=lambda e: (e["at"], e["n"])); mine = next((e for e in q if e["n"] == me), None)
    if not mine: return "stop", "not in the queue"
    if mine["draft"]: return "stop", "it is a draft"
    if state["running"]: return "wait", f"{state['running'][:9]} is being released"
    if state["halted"] and not repair: return "wait", f"the queue is halted: the release of {state['halted']['sha'][:9]} ended {state['halted']['conclusion']}. It opens when that run is green, or after a repair (--repair, the owner's word)"
    if repair and not state["halted"]: return "stop", "nothing is broken: take a turn like the others"
    if not repair:
        for e in q:
            if e["n"] == me: break
            if e["draft"] or e["checks"] in ("red", "none"): continue                       # it cannot go now; it keeps its place
            if state["now"] - max(e["at"], e["moved"], state["free_since"]) > ASLEEP: continue
            return "wait", f"#{e['n']} is before it"
    if mine["behind"]: return "update", f"{TRUNK} moved: {mine['behind']} commits"
    if mine["checks"] == "red": return "stop", f"«{VERDICT}» is red"
    if mine["checks"] != "green": return "wait", f"«{VERDICT}» has not finished"
    return "merge", "its turn"


def runs_of_deploy(): return [{"id": r["id"], "sha": r["head_sha"], "status": r["status"], "conclusion": r["conclusion"], "at": when(r["created_at"]), "end": when(r["updated_at"])} for r in gh(f"actions/workflows/deploy-node.yml/runs?branch={TRUNK}&event=push&per_page=20")["workflow_runs"]]


def verdict(sha):
    runs = [r for r in pages(f"commits/{sha}/check-runs", "check_runs") if r["name"] == VERDICT and r["app"]["slug"] == "github-actions"]
    if not runs: return "none", 0
    r = max(runs, key=lambda r: r["started_at"] or "")
    return ("pending" if r["status"] != "completed" else "green" if r["conclusion"] == "success" else "red"), when(r["completed_at"] or r["started_at"])


def look():
    runs = runs_of_deploy(); busy = next((r for r in runs if r["status"] != "completed"), None); queue = []
    for p in pages(f"pulls?state=open&base={TRUNK}"):
        if QUEUED not in [l["name"] for l in p["labels"]] or (p["head"]["repo"] or {}).get("full_name") != REPO: continue    # never a stranger's fork
        at = max(when(e["created_at"]) for e in pages(f"issues/{p['number']}/events") if e["event"] == "labeled" and e["label"]["name"] == QUEUED)
        checks, moved = verdict(p["head"]["sha"])
        queue.append({"n": p["number"], "title": p["title"], "ref": p["head"]["ref"], "sha": p["head"]["sha"], "draft": p["draft"], "at": at, "checks": checks, "moved": moved, "behind": gh(f"compare/{TRUNK}...{p['head']['sha']}")["behind_by"]})
    return {"running": busy and busy["sha"], "halted": halted(runs), "free_since": max((r["end"] for r in runs), default=0), "queue": queue, "now": time.time()}


def status():
    s = look()
    print("Releasing:", s["running"] and s["running"][:9] or "nothing")
    if s["halted"]: print(f"HALTED: {s['halted']['sha'][:9]} ended {s['halted']['conclusion']}: https://github.com/{REPO}/actions/runs/{s['halted']['id']}")
    for i, e in enumerate(sorted(s["queue"], key=lambda e: (e["at"], e["n"])), 1): print(f"{i}. #{e['n']} {e['ref']} checks {e['checks']}{', behind ' + str(e['behind']) if e['behind'] else ''}  {e['title']}")
    if not s["queue"]: print("Nobody waits.")


def go(n, approved, repair, dry):
    p = gh(f"pulls/{n}")
    if p["state"] != "open" or p["base"]["ref"] != TRUNK: sys.exit(f"#{n} is not an open request to {TRUNK}")
    if (p["head"]["repo"] or {}).get("full_name") != REPO: sys.exit("A fork is never released from here")
    if p["draft"]: sys.exit(f"#{n} is a draft: it is released when its session says that it is ready")
    ref = p["head"]["ref"]
    def fetch(): git("fetch", "-q", "origin", f"+refs/heads/{TRUNK}:refs/remotes/origin/{TRUNK}", f"+refs/heads/{ref}:refs/remotes/origin/{ref}")
    def allowed():
        level, why = level_of(f"origin/{TRUNK}", f"origin/{ref}", p["body"])
        if repair: level = "high"
        if approved is None and (level != "low" or not policy_of(f"origin/{TRUNK}")["auto_release"]):
            print(*(f"  {l:6} {f}: {w}" for l, f, w in why[:12]), sep="\n")
            sys.exit(f"Level {level}: this release waits for the owner's typed word. With it: flow.py go {n} --approved \"…his words…\"")
        return level
    fetch(); level = allowed(); print(f"#{n}: level {level}")
    if QUEUED not in [l["name"] for l in p["labels"]]:
        if dry: print("dry: would take its place in the queue"); return
        gh(f"issues/{n}/labels", "POST", **{"labels[]": QUEUED})
        gh(f"issues/{n}/comments", "POST", body=f"In the queue of releases. Level: {level}." + (f" The owner's words, as the session quotes them: «{approved}»" if approved else "") + "\n\n---\n_Generated by [Claude Code](https://claude.ai/code)_")
    said, updated = None, None
    while True:
        act, why = decide(look(), n, repair)
        if (act, why) != said: print(datetime.now(timezone.utc).strftime("%H:%M"), act, "-", why, flush=True); said = (act, why)
        if act == "stop": sys.exit(1)
        if dry: return
        if act == "update":
            fetch(); tip = git("rev-parse", f"origin/{TRUNK}").strip()
            if updated != tip:
                # GitHub makes the merge itself, on the branch: nobody's working tree is touched. A conflict is refused and is the session's to solve
                try: gh(f"pulls/{n}/update-branch", "PUT", expected_head_sha=gh(f"pulls/{n}")["head"]["sha"])
                except RuntimeError as e: sys.exit(f"It cannot be brought up to date by itself: git merge origin/{TRUNK} in the branch, keep both meanings, push, run this again.\n{e}")
                updated = tip
        if act == "merge": break
        time.sleep(30)
    fetch(); level2 = allowed(); head = git("rev-parse", f"origin/{ref}").strip()
    if LEVELS.index(level2) > LEVELS.index(level): sys.exit(f"The level rose from {level} to {level2} since it was approved: ask again")
    if verdict(head)[0] != "green": sys.exit("The branch moved after its checks: run this again")
    sha = gh(f"pulls/{n}/merge", "PUT", sha=head, merge_method="merge")["sha"]; print("Merged", sha[:9], flush=True)
    for _ in range(120):
        time.sleep(20); r = next((r for r in runs_of_deploy() if r["sha"] == sha), None)
        if r and r["status"] == "completed": break
    else: sys.exit("No end of the release was seen in 40 minutes: look at the run")
    git("fetch", "-q", "--tags", "origin"); tag = (git("tag", "--points-at", sha) or "").split()
    print(f"Release {r['conclusion']}: https://github.com/{REPO}/actions/runs/{r['id']}\nTag: {tag[-1] if tag else 'none (nothing that runs has changed, or it was not installed)'}")
    if r["conclusion"] != "success": sys.exit("NOT released. The queue is halted until this run is green or repaired. The server returns to the version before by itself: node-migration/deploy/github/README.md")


def turn(sha):
    """One word for deploy-node.yml. A merge that a newer one already carries is not installed; after a failure only a repair is."""
    if gh(f"commits/{TRUNK}")["sha"] != sha: return "superseded"
    runs = runs_of_deploy(); mine = next((r["at"] for r in runs if r["sha"] == sha), time.time())
    if not halted([r for r in runs if r["at"] < mine and r["sha"] != sha]): return "go"
    return "go" if any(REPAIR in [l["name"] for l in p["labels"]] for p in gh(f"commits/{sha}/pulls")) else "halted"


def notes(sha, tag):
    prs = [p for p in gh(f"commits/{sha}/pulls") if p["merge_commit_sha"] == sha]
    out = [f"Installed on the server and seen there. Commit `{sha[:9]}`.", ""]
    for p in prs:
        # Only what the request offers for it: a public page is not the place of a whole discussion
        part = re.search(r"^#+ *(?:Release notes|ملاحظات الإصدار)[^\n]*\n(.*?)(?=^#|\Z)", p["body"] or "", re.S | re.M)
        out += [f"## {p['title']} (#{p['number']})", *([part[1].strip()] if part and part[1].strip() else []), ""]
    run = os.environ.get("GITHUB_RUN_ID")
    if run: out.append(f"[Checks, install and readings](https://github.com/{REPO}/actions/runs/{run})")
    return "\n".join(out)


# ------------------------------------------------------------------ who works on what

def tasks(days):
    git("fetch", "-q", "origin", "+refs/heads/*:refs/remotes/origin/*")
    base, since, here = f"origin/{TRUNK}", time.time() - days * 86400, git("branch", "--show-current").strip()
    mine = set(git("diff", "--name-only", f"{base}...HEAD").split("\n") + git("diff", "--name-only", "HEAD").split("\n")) - {""}
    prs = {p["head"]["ref"]: p for p in pages("pulls?state=open")}
    for line in git("for-each-ref", "--sort=-committerdate", "--format=%(refname:lstrip=3) %(committerdate:unix) %(committerdate:relative)", "refs/remotes/origin").splitlines():
        ref, at, ago = line.split(" ", 2)
        if ref in ("HEAD", "main", TRUNK, "migration/integration", here) or (int(at) < since and ref not in prs): continue
        files = (git("diff", "--name-only", f"{base}...origin/{ref}", ok=True) or "").split()
        if not files: continue
        p, both, areas = prs.get(ref), sorted(mine & set(files)), {}
        for f in files: k = "/".join(f.split("/")[:4 if f.startswith(("node-migration/server", "resources/")) else 2]); areas[k] = areas.get(k, 0) + 1
        print(f"{'#' + str(p['number']) if p else '-':6} {ref}  ({ago}, {len(files)} files){'  ' + p['title'] if p else ''}\n         " + ", ".join(f"{k} {v}" for k, v in sorted(areas.items(), key=lambda x: -x[1])[:5]))
        if both: print("         SAME FILES AS YOU:", *both[:12])


if __name__ == "__main__":
    a = sys.argv[1:]; cmd = a.pop(0) if a else ""
    def take(name, default=None):
        if name not in a: return default
        i = a.index(name); a.pop(i); return a.pop(i) if i < len(a) else sys.exit(f"{name} needs a value")
    def flag(name): return name in a and (a.remove(name) or True)
    if cmd == "tasks": tasks(int(take("--days", 7)))
    elif cmd == "risk":
        level, why = level_of(a[0] if a else f"origin/{TRUNK}", said=os.environ.get("PR_BODY", ""))
        print("LEVEL", level); print(*(f"  {l:6} {p}: {w}" for l, p, w in why), sep="\n")
    elif cmd == "status": status()
    elif cmd == "go":
        ap, rp, dr = take("--approved"), bool(flag("--repair")), bool(flag("--dry"))
        if ap is not None and len(ap.strip()) < 3: sys.exit("--approved takes the owner's own words")
        if len(a) != 1 or not a[0].isdigit(): sys.exit(__doc__)
        go(int(a[0]), ap, rp, dr)
    elif cmd == "turn" and len(a) == 1: print(turn(a[0]))
    elif cmd == "notes" and len(a) == 2: print(notes(*a))
    else: sys.exit(__doc__)
