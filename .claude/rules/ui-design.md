---
paths:
  - "resources/js/**"
  - "resources/css/**"
  - "lang/**"
---
# Screens, identity, words: adopted rules

The reference is `design-system/IMPLEMENTATION_GUIDE.md`, then `design-system/COMPONENTS.md`. Verify: domain `ui`, then `browser-check.cjs` in Arabic, in English and with `--phone`, and look at the picture.

- Accent is black `#111111`; colour speaks of status only. No dark mode, no breadcrumbs. The violet and pink scales left in the theme are not for use.
- Right to left first: logical properties only (`ms me ps pe start end`), never `left/right`.
- Use what is in `resources/js/Components/` and `resources/js/Components/ui/` before writing a component; React components before the old `.ui-*` classes. Tailwind 4, Radix, cva, lucide: no other UI library.
- `touch:`, never `pointer-coarse:` (`T:TheTabletIsTouchedNotClicked`). No `overflow-x: hidden` on the body, no `min-h-screen`, no `transition-all` on buttons.
- **The Arabic sentence is the translation key**; its English goes into `lang/en.json`. None may be missing: `T:TranslationCoverage`.
- Figures are Latin digits; Arabic digits typed by a user are converted: `resources/js/lib/numerals.ts`. Money through `resources/js/lib/format.ts`, 3 decimals for OMR.
- Every action has its loading, empty, error and disabled state, and shows the server's refusal.
- Behaviour that lives in the browser is proven by a render in `tests/js/`, not by reading the source (DEC-002).

## On Node

The same React files, served through Inertia by Node: there is no second copy to change. A screen's props are written on both sides, so a new prop needs both. `lang/en.json` is built into Node's package: a word added in the sources reaches the shops with the next package.
