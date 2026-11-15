# OpenCode anti-slop

Keep the essential in replies, UI, comments and code; review verbosity or shorten
existing work in checked batches.

## Install

Requires OpenCode >=2.3.0 and GitHub access to this private repository.
Git must be able to authenticate over HTTPS (an existing credential helper,
or `gh auth login` followed by `gh auth setup-git`).

Add to `opencode.json`, preserving any existing plugin entries:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["git+https://github.com/NeuralNomadsAI/opencode-anti-slop.git#v0.1.0"]
}
```

In CodeNomad, open **Plugins**, add that same Git source, and choose the
Global or Project scope. OpenCode reloads the configuration automatically.

For a local checkout, use the absolute path to the cloned repository instead.

| Entry | Action |
| --- | --- |
| `anti-slop` | Rules injected every response, except explore and auxiliary requests |
| `/anti-slop-review [target]` | List cuts without editing; defaults to the current diff |
| `/anti-slop-audit <scope>` | Explicit batch cleanup; keep changes only when checks pass |

Disable from the Plugins page, or append `"-anti-slop"` after its source in
`plugins`.

Run `npm test` in this directory.
