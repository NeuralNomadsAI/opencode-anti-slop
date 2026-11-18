---
name: anti-slop-review
description: Review text, screens or diffs for unnecessary work. Use for shortening suggestions or /anti-slop-review.
---

# Anti-slop review

Read the whole target; default to the current diff. For UI, try the screen.
Report findings without editing.

- `behavior:` the product can make this text unnecessary; name the behavior,
  control or state.
- `delete:` remove unnecessary words.
- `lead:` move the essential first.
- `shrink:` show the shorter equivalent.
- `reuse:` existing code, the standard library or an installed dependency does it.
- `cut:` unrequested abstraction, dependency, option or dead code.

`<N>. <location>: <tag> <what>. <replacement>.`

Number across the report. End with `net: -<N> words, -<M> lines possible.`
Without findings: `Lean already.`
