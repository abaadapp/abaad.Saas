#!/usr/bin/env python3
"""Which checks does this change need, and run them.

  verify.py plan [base]              changed files (against base, default origin/main) -> domains, tests, screens, review
  verify.py run <domain...> [--pg]   the core tests of those domains, on SQLite, or on PostgreSQL with --pg
  verify.py changed [base] [--pg]    tests that the change itself added or edited
  verify.py check                    every path and test named by the skill, the rules and docs/engineering still exists

The core tests are a floor, not the whole: also run the tests that name the class you changed (grep -rl <Class> tests).
"""
import fnmatch, json, os, queue, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(subprocess.check_output(["git", "rev-parse", "--show-toplevel"], text=True).strip())
os.chdir(ROOT)
DOMAINS = {k: v for k, v in json.loads(Path(".claude/skills/verify/reference/domains.json").read_text()).items() if k != "_"}
WORKERS = min(4, os.cpu_count() or 1)
PHP = "/opt/abaad-harness/php/bin"
if Path(PHP).is_dir():
    os.environ["PATH"] = PHP + os.pathsep + os.environ["PATH"]


def matches(path, pattern):
    if pattern.endswith("/**"):
        return path.startswith(pattern[:-2])
    return fnmatch.fnmatchcase(path, pattern) and path.count("/") == pattern.count("/")


def changed(base):
    out = subprocess.check_output(["git", "diff", "--name-only", "--diff-filter=ACMRD", f"{base}...HEAD"], text=True)
    out += subprocess.check_output(["git", "diff", "--name-only", "HEAD"], text=True)
    out += subprocess.check_output(["git", "ls-files", "--others", "--exclude-standard"], text=True)
    return sorted(set(filter(None, out.splitlines())))


def feature(name):
    unit = f"tests/Unit/{name}Test.php"
    return unit if Path(unit).exists() else f"tests/Feature/{name}Test.php"


def vitest(name):
    return next((p for p in (f"tests/js/{name}.test.tsx", f"tests/js/{name}.test.ts") if Path(p).exists()), None)


def plan(base):
    files = changed(base)
    if not files:
        print("No change against", base); return
    hit, loose = {}, []
    for f in files:
        ds = [k for k, v in DOMAINS.items() if any(matches(f, p) for p in v["files"])]
        for k in ds: hit.setdefault(k, []).append(f)
        if not ds and not f.endswith(".md") and not f.startswith((".claude/", "tests/", "node-migration/")): loose.append(f)
    print(f"{len(files)} files changed against {base}")
    for k, fs in hit.items():
        v = DOMAINS[k]
        print(f"\n[{k}] {v['title']}  ({len(fs)} files){'  SENSITIVE: independent review' if v['sensitive'] else ''}")
        print("  tests  :", len(v["tests"]), "PHP" + (", also on PostgreSQL" if v["pg"] else ""), "+", len(v["js"]), "Vitest")
        if v["screens"]: print("  screens:", " ".join(v["screens"]))
    if any(f.startswith("node-migration/") for f in files):
        print("\n[node] node-migration/ changed: use its own tools, see .claude/rules/node-migration.md")
    if loose:
        print("\nNo domain claims these; choose their tests yourself:"); [print("  ", f) for f in loose]
    if hit: print("\nNext: verify.py run", " ".join(hit), "&& verify.py changed")


def workers_databases(env):
    """testing (migrated) -> testing_w0..n, as .github/scripts/ci-run-workers.sh does, shop ids starting past 5 (Saud's) too."""
    psql = ["psql", "-h", env["DB_HOST"], "-p", env["DB_PORT"], "-U", env["DB_USERNAME"], "-v", "ON_ERROR_STOP=1", "-qAt"]
    env["PGPASSWORD"], name = env["DB_PASSWORD"], env["DB_DATABASE"]
    steps = [["php", "artisan", "migrate", "--force", "--quiet"]]
    for k in range(WORKERS):
        steps += [[*psql, "-d", "postgres", "-c", f"drop database if exists {name}_w{k}"], [*psql, "-d", "postgres", "-c", f"create database {name}_w{k} template {name}"],
                  [*psql, "-d", f"{name}_w{k}", "-c", "select setval(pg_get_serial_sequence('businesses','id'), 1000)"]]
    for step in steps:
        r = subprocess.run(step, env=env, text=True, capture_output=True)
        if r.returncode: print("PostgreSQL is not ready (cloud-setup.sh --pg):", (r.stdout + r.stderr)[-600:]); return False
    return True


def php(tests, pg, label):
    missing = [t for t in tests if not Path(t).exists()]
    if missing: print("MISSING (renamed or deleted?):", *missing, sep="\n  "); return False
    if not Path("vendor/autoload.php").exists(): print("Not prepared: bash .claude/skills/verify/scripts/cloud-setup.sh", "--pg" if pg else ""); return False
    env, conf, tmp = dict(os.environ), "phpunit.xml", None
    if pg:
        # <env> in phpunit.xml beats shell variables: without this copy the run would silently be SQLite.
        text = re.sub(r'(?m)^\s*<env name="DB_(CONNECTION|DATABASE|URL)".*\n', "", Path("phpunit.xml").read_text())
        fd, tmp = tempfile.mkstemp(prefix="phpunit.pg.", suffix=".xml", dir=ROOT); os.write(fd, text.encode()); os.close(fd); conf = tmp
        for k, d in dict(DB_CONNECTION="pgsql", DB_HOST="127.0.0.1", DB_PORT="54340", DB_DATABASE="testing", DB_USERNAME="abaad", DB_PASSWORD="").items():
            env[k] = os.environ.get("VERIFY_" + k, d)
        if env["DB_HOST"] not in ("127.0.0.1", "localhost") or not env["DB_DATABASE"].startswith("testing"):
            print("Refused: PostgreSQL tests run only on this machine, on a database named testing*"); os.unlink(tmp); return False
        if not workers_databases(env): os.unlink(tmp); return False
    try:
        # One process per file, so each file has its own verdict and count. SQLite is :memory: per process and may
        # run in parallel; on PostgreSQL each worker has its own clone of the migrated database.
        free = queue.Queue(); [free.put(k) for k in range(WORKERS)]
        def one(t):
            k = free.get()
            try:
                e = {**env, "DB_DATABASE": f"{env['DB_DATABASE']}_w{k}"} if pg else env
                r = subprocess.run(["vendor/bin/phpunit", "-c", conf, "--colors=never", "--no-progress", t], env=e, text=True, capture_output=True)
                return t, r.returncode, r.stdout + r.stderr
            finally: free.put(k)
        with ThreadPoolExecutor(WORKERS) as ex: results = list(ex.map(one, tests))
    finally:
        if tmp: os.unlink(tmp)
    bad, unproven = 0, []
    for t, code, out in results:
        n = re.search(r'"tests":(\d+)', out) or re.search(r"OK \((\d+) test", out) or re.search(r"Tests: (\d+)", out)
        ran = int(n.group(1)) if n else 0
        ok = code == 0 and ran > 0          # "no tests ran" is not a pass
        skipped = re.search(r'"skipped":(\d+)', out) or re.search(r"Skipped: (\d+)", out)
        n_skip = int(skipped.group(1)) if skipped else 0
        if ok and n_skip >= ran: unproven.append(t)
        print(f"{'FAIL' if not ok else 'SKIP' if n_skip >= ran else 'ok  '} {ran:4} {Path(t).stem}" + (f"  ({n_skip} skipped)" if n_skip else ""))
        if not ok: bad += 1; print(out[-3000:] + ("\n  (this session is root: deploy.sh refuses root, so tests that run it fail here and pass in CI)" if os.geteuid() == 0 and "Deploy" in t else ""))
    print(f"{label}: {len(results) - bad - len(unproven)} of {len(results)} files passed on {'PostgreSQL' if pg else 'SQLite'}"
          + (f", {bad} failed" if bad else "") + (f", {len(unproven)} skipped every test and prove nothing" + ("" if pg else ": run again with --pg") if unproven else ""))
    return bad == 0


def js(files):
    return not files or subprocess.run(["npx", "vitest", "run", *files]).returncode == 0


def run(names, pg):
    unknown = [n for n in names if n not in DOMAINS]
    if unknown or not names: print("Domains:", " ".join(DOMAINS)); return False
    tests = list(dict.fromkeys(feature(t) for n in names for t in DOMAINS[n]["tests"]))
    ok = php(tests, pg, " ".join(names))
    return (js([p for n in names for p in map(vitest, DOMAINS[n]["js"]) if p]) if not pg else True) and ok


def check():
    problems = []
    tracked = subprocess.check_output(["git", "ls-files", "-co", "--exclude-standard"], text=True).splitlines()
    for k, v in DOMAINS.items():
        problems += [f"domains.json [{k}]: no test {t}" for t in v["tests"] if not Path(feature(t)).exists()]
        problems += [f"domains.json [{k}]: no Vitest file {t}" for t in v["js"] if not vitest(t)]
        problems += [f"domains.json [{k}]: matches no file: {p}" for p in v["files"] if not any(matches(f, p) for f in tracked)]
    docs = [Path("CLAUDE.md"), *Path(".claude").rglob("*.md"), *Path("docs/engineering").rglob("*.md")]
    tops = {f.split("/")[0] for f in tracked if "/" in f}
    for doc in docs:
        for ref in re.findall(r"`([^`\n]+)`", doc.read_text()):
            m = re.fullmatch(r"([\w.\-]+/[\w./\-*]+?)(?::\d+|::[\w()]+)?", ref)
            if m and m[1].split("/")[0] in tops and m[1].split("/")[0] != "node-migration":
                p = m[1].rstrip("/")
                if not (any(ROOT.glob(p)) if "*" in p else Path(p).exists()): problems.append(f"{doc}: `{ref}` does not exist")
            m = re.fullmatch(r"T:(\w+)", ref)
            if m and not Path(feature(m[1])).exists(): problems.append(f"{doc}: no test {m[1]}")
            m = re.fullmatch(r"S/([\w./*]+?)(?:::\w+)?", ref)
            if m and not any(ROOT.glob("app/Support/" + m[1])): problems.append(f"{doc}: no app/Support/{m[1]}")
    print(*problems, sep="\n") if problems else print(f"ok: {len(DOMAINS)} domains and {len(docs)} documents name only what exists")
    return not problems


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if x != "--pg"]; pg = "--pg" in sys.argv; cmd = a[0] if a else ""
    base = a[1] if len(a) > 1 else "origin/main"
    if cmd == "plan": plan(base)
    elif cmd == "run": sys.exit(not run(a[1:], pg))
    elif cmd == "changed":
        fs = [f for f in changed(base) if Path(f).exists()]
        p = [f for f in fs if re.fullmatch(r"tests/(Feature|Unit)/.*Test\.php", f)]; j = [f for f in fs if re.fullmatch(r"tests/js/.*\.test\.tsx?", f)]
        if not p and not j: print("The change adds or edits no test. If it changes behaviour, that is a gap."); sys.exit(0)
        sys.exit(not ((not p or php(p, pg, "changed")) and (pg or js(j))))
    elif cmd == "check": sys.exit(not check())
    else: print(__doc__); sys.exit(2)
