# How code is written here

What the repository already does; no new policy.

- **A business rule is one class in `app/Support/`**, used by every door (till, invoice, website, import, command). A second copy of a rule is a fault. Controllers validate, ask, call, answer.
- Look for the existing class, component or helper first; `app/Support/` has several hundred.
- PHP: Pint, default preset, four spaces. TypeScript: `strict`, no unused names (`tsconfig.json`); CI runs `tsc --noEmit`.
- Comments are in Arabic and say **why**: the fault that led there, the decision and its date. Not what the line does.
- A commit is one Arabic sentence: what was wrong and what it is now (`git log` shows the manner). Tests are English sentences.
- History of a document is derived from the document, not stored beside it (DEC-004).
- User-visible words: Arabic key, English in `lang/en.json`.
- No drive-by refactoring; no new dependency when a few lines do. A dependency is a decision written in the request.
- On Node the hand-written code names, in a comment, the Laravel class it repeats (`/** BranchStock::refuseOverdraw */`): keep that line, `verify.py where` finds the places by it. ESLint and Prettier from `node-migration/server/package.json`.
- Dead code is removed only after routes, views, commands, schedule, strings, tests and Node were searched, in a request of its own.
