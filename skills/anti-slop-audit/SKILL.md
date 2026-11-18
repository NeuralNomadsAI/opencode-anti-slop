---
name: anti-slop-audit
description: Checked batch cleanup for bulk anti-slop work or /anti-slop-audit.
---

# Anti-slop audit

Without a scope, report `Scope required.` and change nothing.

Work in homogeneous batches. Preserve unrelated edits; never publish or commit
unless asked.
Before the first batch, inventory every item in scope.

For each batch:

1. Keep an exact original. Search each key and literal for usages and affected
   tests in active sources only; skip frozen copies, archives and generated files.
2. Apply the ladder to each item: delete before rewording.
   For UI text, before any rewording, answer in your report: (a) What question does
   this text settle for the user? (b) Can the code answer it itself? Search for the
   identifier, state or data. (c) If the code already does it, delete the text. If the behavior is missing, write `proposed: <behavior>` with the code locations and leave the text unchanged. If the code cannot answer it, keep only what the user needs to act; a useful text still loses its internal mechanics.
   For code, delete dead code, unrequested abstractions and avoidable
   dependencies before rewriting anything.
   Preserve meaning, translations,
   licences and attributions. Update changed keys across locales and usages;
   update only the old-text assertions in tests.
3. Run affected tests and applicable project checks on the original, then the
   change; only new failures count. Write comparison scripts to files; never
   inline them in shell strings.
4. Compare meaning, number (singular/plural), scope (who or what is affected) and user actions with the original. On failure, repair and
   rerun once. Restore only your batch edits if failure persists, meaning is
   uncertain or no check can run on the change. A check that already fails or cannot run on the original never blocks the batch.

Per batch:

`<scope>: kept — <cut>; <checks>.`

or `<scope>: original kept — <reason>.`

End: `batches: <kept>/<total> kept.` Report `audited N/N`.
Continue until N/N; if blocked, list what remains.
