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
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

REPO, TRUNK, VERDICT = "abaadapp/abaad.Saas", "node-production", "ABAAD Verify"
QUEUED, REPAIR, NIGHT = "release:queued", "release:repair", "release:night"      # night: it goes without his word, so in the night only
LEVELS = ["low", "medium", "high"]
ALONE = "verify and ci"      # what this copy asks of a release without his word; the policy must say the same
ASLEEP, TESTING = 5 * 60, 30 * 60     # one that could go and does not while the road is free lets the next pass, and keeps its place (its session looks every half minute); its checks may take longer
HERE = Path(__file__).resolve().parent
SELF = Path(__file__).read_text()     # what runs, and not what a later merge puts on the disk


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


def is_test(p): return bool(re.search(r"^(tests/.*(Test\.php|\.test\.tsx?)|node-migration/tests/[^/]+\.(test|browser)\.mjs)$", p))
def is_words(p): return p.endswith(".md")
def is_screen(p): return p.startswith(("resources/js/", "resources/css/", "lang/", "storefront/"))


HIDES = re.compile(r"hidden|invisible|collapse|opacity|sr-only|pointer-events|display|visibility|disabled|\b-?(?:z|h|w|size|scale|max-h|max-w|top|start|end|inset|translate)-|\b(?:fixed|absolute|contents)\b", re.I)


def only_looks(hunks):
    """The proof that a screen changed in its looks or words alone. In every place by itself, what was taken out equals what was put in, once classes, translated words,
    plain text and whole-line comments are left aside; so a line that moved is not a look. A class that can hide or cover something is not one either. A doubt is a no."""
    def bare(lines, sign):
        out = []
        for l in (l[1:].strip() for l in lines if l[0] == sign):
            if re.fullmatch(r"//.*|\{/\*(?:(?!\*/).)*\*/\}", l) or (re.search(r"[\u0600-\u06ff]", l) and not re.search(r"[(){}<>=;:&|?*/'\"`]", l)): continue
            l = re.sub(r"""className=("[^"]*"|'[^']*')""", "className", l); l = re.sub(r"""\bt\((['"])[^'"]*\1""", "t(w", l); l = re.sub(r">[^<>{}=&|;()*/]*</", "></", l)
            out.append(re.sub(r"\s+", " ", l))
        return out
    def classes(lines, sign): return [w for l in lines if l[0] == sign for c in re.findall(r"""className=["']([^"']*)""", l) for w in c.split()]
    for h in hunks:
        if any(re.search(r"/\*|\*/", re.sub(r"\{/\*(?:(?!\*/).)*\*/\}", "", l)) for l in h) or bare(h, "-") != bare(h, "+"): return False
        if any(HIDES.search(w) for w in set(classes(h, "-")) ^ set(classes(h, "+"))): return False
    return True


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
            elif any(re.search(r"\bskip|\bonly\b|\btodo\b|markTest|process\.exit", l) for l in lines): say("medium", p, "it may be passed over")
            else: say("low", p, "a test is added")
            continue
        if is_words(p): say("low", p, "a document"); continue
        code += len(lines)
        if status == "D": say("medium", p, "a file is deleted"); continue
        if status == "A": say("medium", p, "a new file: more than a repair"); continue
        if is_screen(p):
            looks = p.startswith("lang/") or (not p.endswith(".css") and only_looks(c.get("hunks") or [lines])); say("low" if looks else "medium", p, "a look or a word" if looks else "what the screen does"); continue
        word = next((m[0] for l in lines if (m := risky.search(l))), None)
        if p.startswith("node-migration/server/app/"):
            mine = [k for k, v in domains.items() if k != "_" and any(matches(p, x) for x in v.get("node", []))]
            hot = [k for k in mine if k in policy["high_domains"]]
            if hot: say("high", p, "belongs to " + ", ".join(hot))
            elif mine and all(k in policy["low_domains"] for k in mine) and not word and len(lines) <= policy["server_low_lines"]: say("low", p, "a small repair of " + ", ".join(mine))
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
        s, p = l.split("\t", 1); by[p] = {"path": p, "status": s[0], "lines": [], "hunks": []}; out.append(by[p])
    now = None
    for l in git("-c", "core.quotepath=off", "diff", "--no-renames", "--no-color", "-U0", f"{base}...{head}").splitlines():
        if l.startswith("diff --git "): now, body = by.get(l.split(" b/", 1)[-1]), False
        elif l.startswith("@@"):
            body = True
            if now is not None: now["hunks"].append([])
        elif now is not None and body and l[:1] in "+-" and l[1:].strip(): now["lines"].append(l); now["hunks"][-1].append(l)
    return out


def level_of(base, head="HEAD", said=""):
    domains = of_base(base, ".claude/skills/verify/reference/domains.json", HERE.parents[1] / ".claude/skills/verify/reference/domains.json")
    level, why = classify(changes_of(base, head), policy_of(base), domains)
    m = re.search(r"^\W*Risk\W+(low|medium|high)\b", re.sub(r"<!--.*?-->", " ", said or "", flags=re.S), re.I | re.M)       # the session may raise it in the PR, never lower it
    if m and LEVELS.index(m[1].lower()) > LEVELS.index(level): level = m[1].lower(); why.insert(0, (level, "the request itself", "says so"))
    return level, why


# ------------------------------------------------------------------ the queue

def when(s): return datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp() if s else 0


def halted(runs):
    """The newest finished run that was not green, if none after it was. runs: newest first."""
    for r in runs:
        if r["status"] != "completed" or r["conclusion"] == "skipped": continue      # the road was closed: that says nothing of the server
        return None if r["conclusion"] == "success" else r
    return None


def night(policy, now):
    """(is it open, when this one began or the next one begins, its zone). None when the policy names no sound night: then nothing goes by itself"""
    try:
        n = policy["night"]; zone = ZoneInfo(n["zone"]); a, b = (datetime.strptime(n[k], "%H:%M").time() for k in ("from", "to"))
    except (KeyError, TypeError, ValueError, OSError): return None
    if a == b: return None
    here = datetime.fromtimestamp(now, zone)
    for day in (-1, 0, 1):
        d = here.date() + timedelta(days=day); start, end = datetime.combine(d, a, zone), datetime.combine(d + timedelta(days=b < a), b, zone)
        if now < end.timestamp(): return start.timestamp() <= now, start.timestamp(), n["zone"]


def decide(state, me, repair=False, alone=False):
    """What the request `me` does now -> (act, why). act: wait, stop, later, update, merge. `alone`: without the owner's word. Everything it needs is in `state`, so every case has its test."""
    q = sorted(state["queue"], key=lambda e: (e["at"], e["n"])); mine = next((e for e in q if e["n"] == me), None)
    if not mine: return "stop", "not in the queue"
    if mine["draft"]: return "stop", "it is a draft"
    dark, since, zone = state["night"] or (False, 0, None)
    if alone and not zone: return "stop", "the policy names no night"
    if alone and not dark:
        # What is wrong with it is found by day, when somebody can mend it; the night has one hour
        if mine["behind"]: return "update", f"{TRUNK} moved: {mine['behind']} commits"
        if mine["checks"] == "red": return "stop", f"«{VERDICT}» or CI is red"
        if mine["checks"] != "green": return "wait", f"«{VERDICT}» or CI has not finished"
        return "later", f"ready; without the owner's word it goes in the night: {datetime.fromtimestamp(since, ZoneInfo(zone)).strftime('%Y-%m-%dT%H:%M:%S')}[{zone}]"
    if state["running"]: return "wait", f"{state['running'][:9]} is being released"
    if state["halted"] and not repair: return "wait", f"the queue is halted: the release of {state['halted']['sha'][:9]} ended {state['halted']['conclusion']}. It opens when that run is green, or after a repair (--repair, the owner's word)"
    if repair and not state["halted"]: return "stop", "nothing is broken: take a turn like the others"
    if not repair:
        for e in q:
            if e["n"] == me: break
            if e["draft"] or e["checks"] in ("red", "none") or (e["night"] and not dark): continue                       # it cannot go now; it keeps its place
            if state["now"] - max(e["at"], e["moved"], state["free_since"], since if e["night"] else 0) > (TESTING if e["checks"] == "pending" else ASLEEP): continue
            return "wait", f"#{e['n']} is before it"
    if mine["behind"]: return "update", f"{TRUNK} moved: {mine['behind']} commits"
    if mine["checks"] == "red": return "stop", f"«{VERDICT}» or CI is red"
    if mine["checks"] != "green": return "wait", f"«{VERDICT}» or CI has not finished"
    return "merge", "its turn"


def runs_of_deploy(): return [{"id": r["id"], "sha": r["head_sha"], "status": r["status"], "conclusion": r["conclusion"], "try": r.get("run_attempt", 1), "at": when(r["created_at"]), "end": when(r["updated_at"])} for r in gh(f"actions/workflows/deploy-node.yml/runs?branch={TRUNK}&event=push&per_page=20")["workflow_runs"]]


def verdict(sha, ci=True):
    """Both must be green: ABAAD Verify, and (but for a repair, which must not wait on a test of the frozen Laravel) CI, whose older tests still guard the screens by their text and once caught what the browser did not.
    Asked of the whole run, for its last job is not on GitHub's list before it begins; and each of a run made for this very branch (its name says so)"""
    said = []
    for file, name in (("abaad-verify.yml", VERDICT), ("ci.yml", "CI"))[:2 if ci else 1]:
        runs = [r for r in gh(f"actions/workflows/{file}/runs?head_sha={sha}&event=pull_request&per_page=50")["workflow_runs"] if r["display_title"] == f"{name} for {TRUNK}"]
        if not runs: said.append(("none", 0)); continue
        r = max(runs, key=lambda r: r["created_at"])
        said.append(("pending" if r["status"] != "completed" else "green" if r["conclusion"] == "success" else "red", when(r["updated_at"] if r["status"] == "completed" else r["run_started_at"])))
    return next(w for w in ("red", "none", "pending", "green") if w in [s for s, _ in said]), max(t for _, t in said)


def same_work(old, new):
    """The approved head, or it with node-production merged in and nothing else: every step is a merge that git makes the same by itself"""
    while new != old:
        parents = git("rev-list", "--parents", "-n1", new).split()[1:]
        if len(parents) != 2 or git("merge-base", "--is-ancestor", parents[1], f"origin/{TRUNK}", ok=True) is None: return False
        made = git("merge-tree", "--write-tree", *parents, ok=True)
        if made is None or made.split()[0] != git("rev-parse", new + "^{tree}").strip(): return False
        new = parents[0]
    return True


def look(ci=True):
    runs = runs_of_deploy(); busy = next((r for r in runs if r["status"] != "completed"), None); queue = []
    for p in pages(f"pulls?state=open&base={TRUNK}"):
        if QUEUED not in [l["name"] for l in p["labels"]] or (p["head"]["repo"] or {}).get("full_name") != REPO: continue    # never a stranger's fork
        at = max(when(e["created_at"]) for e in pages(f"issues/{p['number']}/events") if e["event"] == "labeled" and e["label"]["name"] == QUEUED)
        checks, moved = verdict(p["head"]["sha"], ci)
        queue.append({"n": p["number"], "title": p["title"], "ref": p["head"]["ref"], "sha": p["head"]["sha"], "draft": p["draft"], "night": NIGHT in [l["name"] for l in p["labels"]], "at": at, "checks": checks, "moved": moved, "behind": gh(f"compare/{TRUNK}...{p['head']['sha']}")["behind_by"]})
    return {"running": busy and busy["sha"], "halted": halted(runs), "free_since": max((r["end"] for r in runs), default=0), "queue": queue, "now": time.time(), "night": night(policy_of(f"origin/{TRUNK}"), time.time())}


def status():
    git("fetch", "-q", "origin", f"+refs/heads/{TRUNK}:refs/remotes/origin/{TRUNK}"); s = look()
    print("Releasing:", s["running"] and s["running"][:9] or "nothing")
    if s["halted"]: print(f"HALTED: {s['halted']['sha'][:9]} ended {s['halted']['conclusion']}: https://github.com/{REPO}/actions/runs/{s['halted']['id']}")
    for i, e in enumerate(sorted(s["queue"], key=lambda e: (e["at"], e["n"])), 1): print(f"{i}. #{e['n']} {e['ref']} checks {e['checks']}{', behind ' + str(e['behind']) if e['behind'] else ''}{', for the night' if e['night'] else ''}  {e['title']}")
    if not s["queue"]: print("Nobody waits.")
    if s["night"]: print("The night of what goes without the owner's word:", "open now" if s["night"][0] else "opens " + datetime.fromtimestamp(s["night"][1], ZoneInfo(s["night"][2])).strftime("%d %b %H:%M"), s["night"][2])


def go(n, approved, repair, dry):
    p = gh(f"pulls/{n}")
    if p["state"] != "open" or p["base"]["ref"] != TRUNK: sys.exit(f"#{n} is not an open request to {TRUNK}")
    if (p["head"]["repo"] or {}).get("full_name") != REPO: sys.exit("A fork is never released from here")
    if p["draft"]: sys.exit(f"#{n} is a draft: it is released when its session says that it is ready")
    ref = p["head"]["ref"]
    def fetch(): git("fetch", "-q", "origin", f"+refs/heads/{TRUNK}:refs/remotes/origin/{TRUNK}", f"+refs/heads/{ref}:refs/remotes/origin/{ref}")
    def allowed():
        level, why = level_of(f"origin/{TRUNK}", f"origin/{ref}", gh(f"pulls/{n}")["body"])
        if repair: level = "high"
        if approved is None and (level != "low" or policy_of(f"origin/{TRUNK}").get("alone_at_night") != ALONE or not night(policy_of(f"origin/{TRUNK}"), time.time())):
            print(*(f"  {l:6} {f}: {w}" for l, f, w in why[:12]), sep="\n")
            sys.exit(f"Level {level}: this release waits for the owner's typed word. With it: flow.py go {n} --approved \"…his words…\"")
        if approved is None and git("show", f"origin/{TRUNK}:scripts/flow/flow.py") != SELF: sys.exit(f"This is not the flow.py of {TRUNK}: a rule may have been added since. Without the owner's word only the newest one releases: git merge origin/{TRUNK}")
        return level
    fetch(); level = allowed(); given = git("rev-parse", f"origin/{ref}").strip(); print(f"#{n}: level {level}, at {given[:9]}")
    if repair and not dry: gh(f"issues/{n}/labels", "POST", **{"labels[]": REPAIR})        # deploy-node.yml asks for it
    has = [l["name"] for l in p["labels"]]
    if not dry and approved is None and NIGHT not in has: gh(f"issues/{n}/labels", "POST", **{"labels[]": NIGHT})
    if not dry and approved is not None and NIGHT in has: gh(f"issues/{n}/labels/{NIGHT}", "DELETE")      # his word has come: any hour
    if QUEUED not in has:
        if dry: print("dry: would take its place in the queue"); return
        gh(f"issues/{n}/labels", "POST", **{"labels[]": QUEUED})
        gh(f"issues/{n}/comments", "POST", body=f"In the queue of releases. Level: {level}." + (f" The owner's words, as the session quotes them: «{approved}»" if approved else "") + "\n\n---\n_Generated by [Claude Code](https://claude.ai/code)_")
    said, updated = None, None
    while True:
        act, why = decide(look(not repair), n, repair, approved is None)
        if (act, why) != said: print(datetime.now(timezone.utc).strftime("%H:%M"), act, "-", why, flush=True); said = (act, why)
        if act == "stop": sys.exit(1)
        if act == "later": print("It keeps its place. Run this again then; a session asks to be woken at that hour and does not wait for it"); sys.exit(3)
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
    if not same_work(given, head): sys.exit(f"The branch is no longer what it was at {given[:9]}: what was checked and approved is not what would be merged. Run this again, with a new word if one is due")
    if LEVELS.index(level2) > LEVELS.index(level): sys.exit(f"The level rose from {level} to {level2} since it was approved: ask again")
    if verdict(head, not repair)[0] != "green": sys.exit("The branch moved after its checks: run this again")
    if approved is None and not night(policy_of(f"origin/{TRUNK}"), time.time())[0]: print("The night ended meanwhile. It keeps its place"); sys.exit(3)      # asked last of all, of the clock itself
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
    runs = runs_of_deploy(); mine = next((r for r in runs if r["sha"] == sha), {"at": time.time(), "try": 1})
    if halted([r for r in runs if r["at"] < mine["at"] and r["sha"] != sha]) and not any(REPAIR in [l["name"] for l in p["labels"]] for p in gh(f"commits/{sha}/pulls")): return "halted"
    if gh(f"commits/{TRUNK}")["sha"] == sha: return "go"
    return "superseded" if mine["try"] == 1 else "halted"      # a failed one run again under a newer merge installs nothing, so it must not turn green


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
