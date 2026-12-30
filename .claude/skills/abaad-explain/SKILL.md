---
name: abaad-explain
description: Make visual explanations of Abaad on request - before/after pictures, flow and architecture diagrams, step-by-step guides for merchants and staff, short feature videos - with demo data and free tools. Use when the owner asks to see, explain, document or present a feature.
argument-hint: "<what to explain> [for merchants | staff | developers]"
---
# Visual explanations

For: `$ARGUMENTS`. Say it in the reader's words, Arabic first. **Demo data only**: no real shop, customer, number or production screen.

| Wanted | How |
|---|---|
| Before and after | `demo-server.sh` on each version, `browser-check.cjs --out` on the same screen, size and account; put the two side by side |
| Flow or architecture | Mermaid in Markdown: GitHub draws it, and it changes with the code. Every box is something found in the code |
| Guide for merchants or staff | A page of numbered pictures, one action each, with what to press and what then appears. Follow it yourself once from the start |
| Short video | Playwright `recordVideo` at 1280x720 while a script performs the steps slowly; captions as a page overlay. Under 60 seconds, one idea. Remotion only if asked: check its licence for a company first |

- The files go to the owner in the session. In the repository, only what will be kept up to date, under `docs/`; no video or large picture in git.
- Colours and type from `design-system/IMPLEMENTATION_GUIDE.md`; the logo from `public/brand/`.
- Paid tools or credits (image, video or voice generation) are not used. Say what is missing instead.
- Look at every picture before sending. Broken pictures come from the blocked demo host; replace them or crop them out.
