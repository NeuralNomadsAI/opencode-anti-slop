# OpenCode anti-slop

Keep the essential in replies, UI, comments and code; review verbosity and
over-engineering, or shorten existing work in checked batches. It includes
Ponytail's code rules: uninstall Ponytail to avoid two injected rules.

## Install

Requires OpenCode >=2.3.0 and GitHub access to this private repository.
Git must be able to authenticate over HTTPS (an existing credential helper,
or `gh auth login` followed by `gh auth setup-git`).

Add to `opencode.json`, preserving any existing plugin entries:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["git+https://github.com/NeuralNomadsAI/opencode-anti-slop.git"]
}
```

In CodeNomad, open **Plugins**, add that same Git source, and choose the
Global or Project scope. OpenCode reloads the configuration automatically.

For a local checkout, use the absolute path to the cloned repository instead.

| Entry | Action |
| --- | --- |
| `anti-slop` | Injected into every main request, except `explore` |
| `/anti-slop-review [target]` | List cuts without editing; defaults to the current diff |
| `/anti-slop-audit <scope>` | Explicit batch cleanup; keep changes only when checks pass |

Claude support relies on an OpenCode 2.3.0 adapter option.

Disable from the Plugins page, or append `"-anti-slop"` after its source in
`plugins`.

Run `npm test` in this directory.
